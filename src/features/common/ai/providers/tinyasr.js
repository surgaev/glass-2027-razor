const path = require('node:path');
const { Worker } = require('node:worker_threads');
const { computeRms } = require('./pcm');
const { ReviewSignals } = require('./tinyasrRisk');
const { tinyModels, tinyHybrid, tinySmart, requiresTurbo } = require('../../config/tinyasrModels');
const { defaultWhisperModel } = require('../../config/whisperModels');

const FRAME = 4800; // 100 ms of 24 kHz mono PCM16
const PRE_ROLL = 3;
const PAUSE = 9;
const MAX_FRAMES = 150;
const MAX_PENDING = 8;

function createWorker(lang, greedy) {
    const packaged = __dirname.includes('app.asar' + path.sep);
    const workerDir = packaged ? __dirname.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep) : __dirname;
    const assets = packaged ? path.join(process.resourcesPath, 'tinyasr') : path.resolve(__dirname, '../../../../../tinyasr');
    return new Worker(path.join(workerDir, 'tinyasrWorker.js'), {
        workerData: { assets, lang, beam: greedy ? 1 : 4 },
    });
}

// One sequence of turn IDs per speaker. Both engines consume identical boundaries.
// A pending Turbo result can only replace the caption for its own turn.
class TinySession {
    constructor(worker, callbacks, refine, smart = false) {
        this.worker = worker;
        this.callbacks = callbacks;
        this.refine = refine;
        this.smart = smart;
        this.tail = Buffer.alloc(0);
        this.preRoll = [];
        this.turns = new Map();
        this.sequence = 0;
        this.refinements = Promise.resolve();
        this.ready = new Promise((resolve, reject) => {
            this.rejectReady = reject;
            const timer = setTimeout(() => this.fail(new Error('TinyASR startup timed out')), 20000);
            this.clearStartup = () => clearTimeout(timer);
            worker.on('message', data => {
                if (data.ready) {
                    this.clearStartup();
                    resolve();
                } else {
                    this.receive(data);
                }
            });
        });
        worker.once('error', error => this.fail(error));
        worker.once('exit', code => {
            if (!this.terminated) this.fail(new Error('TinyASR worker stopped (' + code + ')'));
        });
    }

    fail(error) {
        if (this.failure) return;
        this.failure = error;
        this.clearStartup();
        this.rejectReady(error);
        this.callbacks.onerror?.(error);
        for (const turn of this.turns.values()) {
            clearTimeout(turn.timer);
            turn.finishTiny(turn.caption);
        }
        this.terminate();
    }

    terminate() {
        if (!this.terminated) this.terminated = this.worker.terminate();
        return this.terminated;
    }

    notify(turn, text, isFinal) {
        this.callbacks.onmessage?.({ text, segmentId: turn.id, isFinal, isPartial: !isFinal });
    }

    receive({ id, text, end }) {
        const turn = this.turns.get(id);
        if (!turn || this.failure) return;
        turn.signals?.observe(text, end);
        if (end) {
            clearTimeout(turn.timer);
            turn.finishTiny(text);
        }
        if (text !== turn.caption && (!end || this.refine)) {
            turn.caption = text;
            this.notify(turn, text, false);
        }
    }

    sendRealtimeInput(input) {
        if (this.closing) return;
        if (this.failure) throw this.failure;
        const data = typeof input === 'string' ? Buffer.from(input, 'base64') : Buffer.from(input);
        this.tail = Buffer.concat([this.tail, data]);
        while (this.tail.length >= FRAME) {
            const frame = this.tail.subarray(0, FRAME);
            this.tail = this.tail.subarray(FRAME);
            this.push(frame);
        }
    }

    push(frame) {
        const speech = computeRms(frame) > 120;
        if (!this.active && !speech) {
            this.preRoll.push(frame);
            if (this.preRoll.length > PRE_ROLL) this.preRoll.shift();
            return;
        }
        if (!this.active) {
            if (this.turns.size >= MAX_PENDING) {
                this.fail(new Error('TinyASR cannot keep up with incoming speech'));
                throw this.failure;
            }
            const turn = { id: ++this.sequence, frames: [], silence: 0, caption: '', voicedMs: 0 };
            if (this.smart) turn.signals = new ReviewSignals();
            turn.tiny = new Promise(resolve => { turn.finishTiny = resolve; });
            this.active = turn;
            this.turns.set(turn.id, turn);
            for (const chunk of this.preRoll) this.feed(chunk);
            this.preRoll = [];
        }
        this.feed(frame);
        const turn = this.active;
        if (speech) turn.voicedMs += frame.byteLength / 48;
        turn.silence = speech ? 0 : turn.silence + 1;
        if (turn.silence >= PAUSE || turn.frames.length >= MAX_FRAMES ||
            (turn.frames.length >= 100 && turn.silence >= 2)) this.finishTurn();
    }

    feed(frame) {
        this.active.frames.push(frame);
        if (!this.failure) this.worker.postMessage({ id: this.active.id, frame });
    }

    finishTurn() {
        const turn = this.active;
        if (!turn) return;
        this.active = null;
        if (!this.failure) {
            this.worker.postMessage({ id: turn.id, end: true });
            turn.timer = setTimeout(() => this.fail(new Error('TinyASR transcription timed out')), 45000);
        }
        const audio = this.refine && Buffer.concat(turn.frames);
        turn.frames = [];
        // Never start two CLI instances for the same speaker. Captions keep
        // streaming on the worker while the preceding turn is being refined.
        this.refinements = this.refinements.then(async () => {
            let text;
            let review = !!this.refine;
            if (turn.signals) {
                await turn.tiny;
                const reasons = this.failure ? ['worker'] : turn.signals.reasons(turn.voicedMs);
                review = reasons.length > 0;
                this.callbacks.ondecision?.({ segmentId: turn.id, reasons });
            }
            if (review) {
                try {
                    text = await this.refine(audio);
                    // In mixed speech, avoid silently losing every Latin term
                    // when the second decoder rewrites the sentence in Cyrillic.
                    if (this.smart && text && !/[a-z]/i.test(text) && /[a-z]{2}/i.test(await turn.tiny)) {
                        text = await turn.tiny;
                    }
                } catch (error) {
                    this.callbacks.onerror?.(new Error('Whisper Turbo unavailable, using TinyASR. ' + error.message));
                }
            }
            // If Turbo is already done we can discard any late preview events.
            if (!text) text = await turn.tiny;
            clearTimeout(turn.timer);
            this.turns.delete(turn.id);
            this.notify(turn, text, true);
        });
    }

    close() {
        if (!this.closing) this.closing = this.drain();
        return this.closing;
    }

    async drain() {
        try {
            const bytes = this.tail.length - this.tail.length % 2;
            if (bytes && !this.failure) this.push(this.tail.subarray(0, bytes));
            this.finishTurn();
            await this.refinements;
            if (this.failure) throw this.failure;
        } finally {
            for (const turn of this.turns.values()) clearTimeout(turn.timer);
            await this.terminate();
            this.callbacks.onclose?.({ reason: this.failure?.message || 'Stop' });
        }
    }
}

async function createSTT({ model, sessionType, callbacks = {}, language = 'ru' }) {
    if (!tinyModels.some(m => m.id === model)) throw new Error('Unsupported TinyASR mode');
    let refine;
    if (requiresTurbo(model)) {
        const service = require('../../services/whisperService');
        const { transcribePcm } = require('./whisper');
        await service.ensureModelAvailable(defaultWhisperModel);
        refine = pcm => transcribePcm(service, defaultWhisperModel, sessionType, pcm, 30000);
    }
    const session = new TinySession(createWorker(language, model === tinyHybrid), callbacks, refine, model === tinySmart);
    await session.ready;
    return session;
}

module.exports = { createSTT, TinySession };

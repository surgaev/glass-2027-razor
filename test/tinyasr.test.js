const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { TinySession, createSTT } = require('../src/features/common/ai/providers/tinyasr');
const { tinyFast } = require('../src/features/common/config/tinyasrModels');
const { defaultWhisperModel } = require('../src/features/common/config/whisperModels');

class TestWorker extends EventEmitter {
    constructor() {
        super();
        this.frames = [];
        process.nextTick(() => this.emit('message', { ready: true }));
    }
    postMessage({ id, frame, end }) {
        if (frame) this.frames.push(frame);
        process.nextTick(() => this.emit('message', { id, text: 'Tiny ' + id, end }));
    }
    async terminate() { this.stopped = true; }
}
const voiced = Buffer.alloc(4800, 7);
const quiet = Buffer.alloc(4800 * 9);
const tick = () => new Promise(resolve => setImmediate(resolve));

test('Hybrid isolates overlapping turns, waits for corrections and only finalizes each turn once', async () => {
    const updates = [], corrections = [];
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    const worker = new TestWorker();
    const session = new TinySession(worker, {onmessage: e => updates.push(e)}, async audio => {
        corrections.push(audio);
        if (corrections.length === 1) await pending;
        return 'Turbo ' + corrections.length;
    });
    await session.ready;
    session.sendRealtimeInput(Buffer.concat([voiced, quiet, voiced]).toString('base64'));
    session.sendRealtimeInput(voiced.subarray(0, 190));
    const stopped = session.close();
    assert.equal(stopped, session.close());
    await tick();
    assert.deepEqual(updates.map(e => e.text), ['Tiny 1', 'Tiny 2']);
    assert.ok(!worker.stopped);
    release();
    await stopped;
    assert.equal(worker.stopped, true);
    assert.deepEqual(corrections.map(c => c.length), [48000, 4990]);
    assert.deepEqual(updates.filter(e => e.isFinal).map(e => [e.segmentId, e.text]), [[1,'Turbo 1'],[2,'Turbo 2']]);
});

test('Hybrid falls back to the final TinyASR text on empty and failed corrections', async () => {
    const updates = [], warnings = [];
    let n = 0;
    const session = new TinySession(new TestWorker(), {
        onmessage: e => { if (e.isFinal) updates.push(e.text); }, onerror: e => warnings.push(e.message),
    }, async () => { if (n++) throw Error('unavailable'); return ''; });
    await session.ready;
    session.sendRealtimeInput(Buffer.concat([voiced, quiet, voiced]));
    await session.close();
    assert.deepEqual(updates, ['Tiny 1', 'Tiny 2']);
    assert.equal(warnings.length, 1);
});

test('Worker failure during Stop does not strand a session or lose a valid correction', async () => {
    const worker = new TestWorker();
    const finals = [];
    const session = new TinySession(worker, {onmessage: e => { if (e.isFinal) finals.push(e.text); }}, async () => 'Turbo');
    await session.ready;
    session.sendRealtimeInput(voiced);
    const closed = session.close();
    worker.emit('error', Error('decoder failed'));
    await assert.rejects(closed, /decoder failed/);
    assert.deepEqual(finals, ['Turbo']);
    assert.equal(worker.stopped, true);
});

test('Lite opens the bundled real model without Whisper and silence makes no notes', async () => {
    assert.equal(defaultWhisperModel, 'whisper-large-v3-turbo-q5_0');
    const events = [];
    const session = await createSTT({model: tinyFast, language: 'ru', callbacks:{onmessage: m => events.push(m)}});
    session.sendRealtimeInput(quiet);
    await session.close();
    assert.deepEqual(events, []);
});

test('Hybrid finishes on a successful Turbo result even when the preview worker lags', async () => {
    const worker = new TestWorker();
    worker.postMessage = () => {};
    const events = [];
    const session = new TinySession(worker, {onmessage: e => events.push(e)}, async () => 'Готово');
    await session.ready;
    session.sendRealtimeInput(voiced);
    await session.close();
    worker.emit('message', {id: 1, text: 'Поздний черновик', end: true});
    assert.deepEqual(events.map(e => e.text), ['Готово']);
});

test('Checking installed models does not initialize or install Whisper', async t => {
    const service = require('../src/features/common/services/whisperService');
    t.mock.method(service, 'initialize', async () => { throw Error('attempted to install'); });
    const check = await service.handleGetInstalledModels();
    assert.equal(check.success, true);
    assert.equal(service.initialize.mock.callCount(), 0);
});

test('Smart review ignores punctuation, growing captions, and a pending last word', () => {
    const { ReviewSignals } = require('../src/features/common/ai/providers/tinyasrRisk');
    const risk = new ReviewSignals();
    for (const text of ['Мы.', 'Мы буд', '', 'Мы будем', 'Мы будем ждать отчёт.']) risk.observe(text,false);
    risk.observe('Мы будем ждать отчет!',true);
    assert.deepEqual(risk.reasons(1500), []);
    risk.observe('Мы будем сдавать отчет!',true);
    assert.deepEqual(risk.reasons(1500), ['revision']);
    const check = (text,ms) => {
        const flags = new ReviewSignals();
        flags.observe(text,true);
        return flags.reasons(ms);
    };
    assert.deepEqual(check('',500),[]);
    assert.deepEqual(check('',700),['empty']);
    assert.deepEqual(check('Проверим Google Ads завтра', 1700),['latin']);
    assert.deepEqual(check('Готово',3400),['sparse']);
    assert.deepEqual(check('Скидка пятнадцать процентов', 1500),['number']);
});

test('Smart routes only risky turns and saves the Tiny result when Turbo returns nothing', async () => {
    const worker = new TestWorker();
    const events = [], decisions = [], calls = [];
    const words = ['Встреча завтра', 'Проверим в Zoom', 'Оплатили 50 рублей', 'Всё готово'];
    worker.postMessage = ({id,end}) => process.nextTick(() =>
        worker.emit('message', {id, text:words[id-1], end}));
    const session = new TinySession(worker,{
        onmessage: e => { if (e.isFinal) events.push(e.text); },
        ondecision: ({segmentId,reasons}) => decisions.push([segmentId,...reasons]),
    }, async audio => {
        calls.push(audio);
        return calls.length === 1 ? 'Проверим в Zoom завтра' : '';
    },true);
    await session.ready;
    session.sendRealtimeInput(Buffer.concat([voiced,quiet,voiced,quiet,voiced,quiet,voiced]));
    await session.close();
    assert.equal(calls.length,2);
    assert.deepEqual(decisions,[[1],[2,'latin'],[3,'number'],[4]]);
    assert.deepEqual(events,[words[0],'Проверим в Zoom завтра',words[2],words[3]]);
});

test('Smart handles a lost final worker reply on Stop via local Turbo', async () => {
    const worker = new TestWorker();
    worker.postMessage = () => {};
    const finals = [];
    const session = new TinySession(worker,{onmessage:e=>{if(e.isFinal) finals.push(e.text);}},
        async () => 'Финальная реплика',true);
    await session.ready;
    session.sendRealtimeInput(voiced);
    const stopped = session.close();
    worker.emit('error', Error('lost decoder'));
    await assert.rejects(stopped,/lost decoder/);
    assert.deepEqual(finals,['Финальная реплика']);
});

test('Smart ignores one speculative draft but reviews a changed persistent word', () => {
    const { ReviewSignals } = require('../src/features/common/ai/providers/tinyasrRisk');
    const risk = new ReviewSignals();
    risk.observe('Марина отправила меня.');
    risk.observe('Марина отправит договор.');
    risk.observe('Марина отправит договор сегодня.');
    assert.deepEqual(risk.reasons(1400),[]);
    risk.observe('Марина получит договор сегодня.');
    assert.deepEqual(risk.reasons(1600),['revision']);
});

test('Smart keeps mixed text if Turbo loses all Latin terms', async () => {
    const worker = new TestWorker();
    worker.postMessage = ({id,end}) => process.nextTick(() =>
        worker.emit('message', {id, text:'Ссылку на Zoom пришлю в чат', end}));
    const saved = [];
    let called = 0;
    const session = new TinySession(worker,{onmessage:e=>{if(e.isFinal) saved.push(e.text);}},
        async () => { called++; return 'Ссылку на семь пришлю в чат'; }, true);
    await session.ready;
    session.sendRealtimeInput(voiced);
    await session.close();
    assert.equal(called,1);
    assert.deepEqual(saved,['Ссылку на Zoom пришлю в чат']);
});

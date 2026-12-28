const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { WhisperSTTSession } = require('../src/features/common/ai/providers/whisper');
const { defaultKeywords, parseKeywords, speechLanguages } = require('../src/features/common/config/openaiSpeech');
const { twoChannelHour } = require('../src/features/common/config/speechPrices');
const { speechComparison } = require('../src/features/common/config/speechBenchmark');

test('Speech menu uses absolute word accuracy and CPU time relative to TinyASR Fast', () => {
    assert.equal(speechComparison('whisper-tiny').accuracy, 58.7);
    assert.equal(speechComparison('tinyasr-fast').cpu, 0);
    assert.equal(speechComparison('tinyasr-hybrid').cpu, 35);
    assert.equal(speechComparison('tinyasr-smart').cpu, 33);
    assert.equal(speechComparison('whisper-large-v3-turbo-q5_0').cpu, -55);
    assert.equal(speechComparison('tinyasr-fast').accuracy, 84.3);
    assert.equal(speechComparison('tinyasr-smart').accuracy, 88.5);
    assert.equal(speechComparison('tinyasr-hybrid').accuracy, 90.6);
    assert.equal(speechComparison('tinyasr-hybrid').turboRatio, 3);
    assert.equal(speechComparison('whisper-large-v3-turbo-q5_0').accuracy, 90.6);
    assert.equal(speechComparison('gpt-transcribe'), null);
});

test('Speech glossary preserves phrases and casing, validates hints and allows opting out', () => {
    assert.deepEqual(parseKeywords(' GitHub, GitHub, github, Google  Ads\r\nМетрика, '), ['GitHub', 'Google Ads', 'Метрика']);
    assert.deepEqual(parseKeywords(''), []);
    assert.throws(() => parseKeywords(['one\ntwo']));
    assert.throws(() => parseKeywords('<tag>'));
    assert.throws(() => parseKeywords('x'.repeat(65)));
    assert.throws(() => parseKeywords(Array.from({ length: 51 }, (_, i) => String(i))));
    assert.deepEqual(parseKeywords(), defaultKeywords);
    assert.deepEqual(speechLanguages('en, RU,fr,fr'), ['ru','en','fr']);
});

test('List prices cover both channels for one hour, rounded only at the end', () => {
    assert.equal(twoChannelHour('gpt-transcribe'), '0.54');
    assert.equal(twoChannelHour('gpt-live-transcribe'), '2.04');
    assert.equal(twoChannelHour('nova-3'), '0.58');
    assert.equal(twoChannelHour('tinyasr-fast'), null);
});

test('Stop drains in-flight and buffered audio and preserves mixed-language speech', async t => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'glass-whisper-'));
    t.after(() => fs.rm(directory, { recursive: true, force: true }));
    const cli = path.join(directory, 'whisper-cli');
    await fs.writeFile(cli, '#!/bin/sh\ncat "$4"\n', { mode: 0o700 });
    const lines = ['Первая реплика', 'Проверим GitHub Actions завтра'];
    let index = 0;
    const service = {
        ensureModelAvailable: async () => {},
        getWhisperPath: async () => cli,
        getModelPath: async id => id,
        async saveAudioToTemp() {
            const file = path.join(directory, String(index));
            await fs.writeFile(file, lines[index++]);
            return file;
        },
        cleanupTempFile: file => fs.unlink(file)
    };
    const session = new WhisperSTTSession('test', service, 'test');
    const received = [];
    session.on('transcription', event => received.push(event.text));
    await session.initialize();
    session.sendRealtimeInput(Buffer.alloc(4800, 12));
    session.processAudioChunk();
    session.sendRealtimeInput(Buffer.alloc(4800, 12));
    await session.close();
    assert.deepEqual(received, lines);
    assert.deepEqual(await fs.readdir(directory), ['whisper-cli']);
});

test('Realtime waits for setup, commits on a pause and drains the final turn on Stop', async t => {
    const wsPath = require.resolve('ws');
    const original = require('ws');
    let socket;
    const sent = [];
    class FakeSocket {
        static OPEN = 1;
        readyState = 1;
        constructor() { socket = this; }
        send(raw) { sent.push(JSON.parse(raw)); }
        close() { this.readyState = 3; this.onclose({}); }
        receive(event) { this.onmessage({ data: JSON.stringify(event) }); }
    }
    require.cache[wsPath].exports = FakeSocket;
    const { createSTT, PROVIDERS } = require('../src/features/common/ai/factory');
    t.after(() => { require.cache[wsPath].exports = original; });
    const finals = [];
    let ready = false;
    const opening = createSTT('openai', { apiKey: 'test', model: 'gpt-transcribe', language: 'ru,en', callbacks: {
        onmessage: event => { if (event.transcript) finals.push(event.transcript); }
    }}).then(session => { ready = true; return session; });
    socket.onopen();
    await Promise.resolve();
    assert.equal(ready, false);
    const config = sent[0].session.audio.input;
    assert.equal(config.turn_detection, null);
    assert.equal(config.transcription.model, 'gpt-transcribe');
    assert.deepEqual(config.transcription.languages, ['ru', 'en']);
    assert.deepEqual(config.transcription.keywords, defaultKeywords);
    socket.receive({ type: 'session.updated' });
    const session = await opening;
    const audio = Buffer.alloc(4800, 30).toString('base64');
    session.sendRealtimeInput(audio);
    session.sendRealtimeInput(Buffer.alloc(33600).toString('base64'));
    session.sendRealtimeInput(audio);
    const closing = session.close();
    assert.equal(sent.filter(e => e.type === 'input_audio_buffer.commit').length, 2);
    const complete = transcript => socket.receive({ type: 'conversation.item.input_audio_transcription.completed', transcript });
    complete('Первая');
    assert.equal(socket.readyState, 1);
    complete('Последняя');
    await closing;
    assert.deepEqual(finals, ['Первая', 'Последняя']);
    assert.equal(socket.readyState, 3);

    assert.deepEqual(PROVIDERS.openai.sttModels.map(m => m.id), ['gpt-transcribe', 'gpt-live-transcribe']);
    for (const { id } of PROVIDERS.openai.sttModels) {
      for (const keywords of [['C++', 'Power BI'], []]) {
        const sessionReady = createSTT('openai', { apiKey: 'test', model: id, keywords });
        socket.onopen();
        const transcription = sent.at(-1).session.audio.input.transcription;
        assert.equal(transcription.model, id);
        assert.deepEqual(transcription.languages, ['ru', 'en']);
        assert.equal('language' in transcription, false);
        assert.deepEqual(transcription.keywords, keywords.length ? keywords : undefined);
        socket.receive({ type: 'session.updated' });
        await (await sessionReady).close();
      }
    }
    await assert.rejects(createSTT('openai', { apiKey: 'test', model: 'gpt-4o-mini-transcribe-2025-12-15' }), /Unsupported/);

    const rejected = createSTT('openai', { apiKey: 'test' });
    socket.onopen();
    socket.receive({ type: 'error', error: { message: 'Invalid session configuration' } });
    await assert.rejects(rejected, /Invalid session configuration/);
});

// Run via Electron with sources or a .app path. Offline, disposable profile.
const { app } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glass-speech-config-'));
app.setPath('userData', dir);
app.dock?.hide();
const archive = process.argv[2] ? path.resolve(process.argv[2], 'Contents/Resources/app.asar') : path.resolve(__dirname, '..');
const fromApp = file => require(path.join(archive, 'src/features', file));
const configurations = [];

class OfflineSocket {
    static OPEN = 1;
    readyState = 1;
    constructor() { queueMicrotask(() => this.onopen()); }
    send(raw) {
        const event = JSON.parse(raw);
        if (event.type !== 'session.update') return;
        configurations.push(event.session.audio.input.transcription);
        queueMicrotask(() => this.onmessage({ data: JSON.stringify({ type: 'session.updated' }) }));
    }
    close() { this.readyState = 3; this.onclose({}); }
}

async function main() {
    const ws = require.resolve('ws', { paths: [archive] });
    require(ws);
    require.cache[ws].exports = OfflineSocket;
    const db = fromApp('common/services/sqliteClient');
    db.connect(path.join(dir, 'test.sqlite'));
    await db.initTables();
    const settings = fromApp('common/services/modelStateService');
    const { tinyFast } = fromApp('common/config/tinyasrModels');
    const { defaultKeywords } = fromApp('common/config/openaiSpeech');
    const stt = fromApp('listen/listenService').sttService;
    db.getDb().prepare(`INSERT INTO provider_settings
        (provider, api_key, selected_llm_model, selected_stt_model, is_active_llm, is_active_stt, created_at, updated_at)
        VALUES ('openai', 'offline-test', 'gpt-6-luna', ?, 1, 1, 0, 0)`).run('gpt-4o-mini-transcribe-2025-12-15');
    await settings._autoSelectAvailableModels([], true);
    assert.equal((await settings.getSelectedModels()).stt, tinyFast);
    assert.equal((await settings.getSelectedModels()).llm, 'gpt-6-luna');
    assert.deepEqual(settings.getSpeechKeywords(), defaultKeywords);
    const keywords = ['GitHub Actions', 'Метрика'];
    settings.setSpeechKeywords('GitHub Actions, Метрика, метрика');
    assert.deepEqual(settings.getSpeechKeywords(), keywords);
    assert.throws(() => settings.setSpeechKeywords('<invalid>'));
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'pickle-glass-model-state.json'), 'utf8'));
    assert.deepEqual(saved.openaiSpeechKeywords, keywords);
    for (const model of ['gpt-transcribe', 'gpt-live-transcribe']) {
        assert(await settings.setSelectedModel('stt', model));
        await stt.initializeSttSessions('en');
        await stt.renewSessions('ru');
        await stt.closeSessions();
        assert.equal(configurations.length, 4);
        for (const config of configurations.splice(0)) {
            assert.deepEqual(config, { model, languages: ['ru', 'en'], keywords });
        }
    }
    settings.setSpeechKeywords([]);
    assert.deepEqual(settings.getSpeechKeywords(), []);
    await settings.setSelectedModel('stt', tinyFast);
    const previous = db.getDb().prepare("UPDATE provider_settings SET selected_stt_model='tinyasr-hybrid' WHERE provider='tinyasr'");
    previous.run();
    await settings._autoSelectAvailableModels([], true);
    assert.equal((await settings.getSelectedModels()).stt, tinyFast);
    db.getDb().prepare("INSERT INTO provider_settings (provider, api_key, created_at, updated_at) VALUES ('whisper','local',0,0)").run();
    previous.run();
    await settings._autoSelectAvailableModels([], true);
    assert.equal((await settings.getSelectedModels()).stt, 'tinyasr-hybrid');
    assert.equal((await settings.getCurrentModelInfo('stt')).provider, 'tinyasr');
    assert((await settings.getAvailableModels('stt')).some(m => m.id === 'tinyasr-hybrid'));
    db.close();
    console.log('Verified Mini fallback, saved glossary, both models, both channels and renewal.');
}
app.whenReady().then(main).then(() => app.exit(0), err => { console.error(err); app.exit(1); });

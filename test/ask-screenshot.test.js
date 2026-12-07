const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { compileFunction } = require('node:vm');

function askFixture() {
    const captures = [];
    const requests = [];
    const events = [];
    let access = 'granted';
    let visible = false;
    const window = {
        isDestroyed: () => false,
        isVisible: () => visible,
        webContents: { send: (...args) => events.push(args) },
    };
    const dependencies = {
        electron: { systemPreferences: { getMediaAccessStatus: () => access } },
        'child_process': { execFile: (_name, args, done) => { captures.push(args); done(null); } },
        'node:fs': { promises: { readFile: async () => Buffer.from('synthetic image'), unlink: async () => {} } },
        sharp: null,
        '../../window/windowManager': { windowPool: new Map([['ask', window]]) },
        '../../bridge/internalBridge': { emit: (_event, data) => { visible = data.visible; } },
        '../common/repositories/session': { getOrCreateActive: async () => 'test' },
        './repositories': { addAiMessage: async () => {} },
        '../common/services/modelStateService': { getCurrentModelInfo: async () => ({provider: 'ollama', model: 'test', apiKey: 'local'}) },
        '../common/ai/factory': {
            createStreamingLLM: () => ({ streamChat: async messages => {
                requests.push(messages);
                return { body: new ReadableStream({ start(c) { c.close(); } }) };
            } }),
        },
        '../settings/settingsService': { applySelectedPreset: async value => value },
        '../listen/listenService': { getConversationHistory: () => ['them: Friday'], getCurrentSessionData: () => ({}) },
    };
    const file = require.resolve('../src/features/ask/askService');
    const localRequire = createRequire(file);
    const mod = {exports: {}};
    compileFunction(readFileSync(file, 'utf8'), ['require','module','process'], {filename: file})(
        name => Object.hasOwn(dependencies, name) ? dependencies[name] : localRequire(name),
        mod, {platform: 'darwin'}
    );
    return { ask: mod.exports, captures, requests, events, deny: () => { access = 'denied'; } };
}

test('Ask captures only with explicit consent and never reuses a previous image', async () => {
    const { ask, captures, requests, deny } = askFixture();
    for (const choice of [undefined, true, false, 'true']) {
        assert.equal((await ask.sendMessage('Deadline?', undefined, choice)).success, true);
        const [system, user] = requests.at(-1);
        assert.match(system.content, /them: Friday/);
        assert.equal(user.content.some(part => part.type === 'image_url'), choice === true);
    }
    assert.equal(captures.length, 1);
    deny();
    assert.equal((await ask.sendMessage('Show code', undefined, true)).success, false);
    assert.match(ask.state.requestError, /System Settings/);
    assert.equal(requests.length, 4);
    assert.equal((await ask.sendMessage('Text only')).success, true);
    assert.equal(captures.length, 1);
});

test('both shortcuts open the composer and send its actual draft with their explicit choice', () => {
    const { ask, events, captures } = askFixture();
    for (const enabled of [false, true]) {
        ask.handleAskShortcut(enabled);
        assert.equal(events.at(-1)[1].screenshotForDraft, enabled);
        ask.handleAskShortcut(!enabled);
        assert.deepEqual(events.at(-1), ['ask:submitDraft', !enabled]);
        ask.closeAskWindow();
    }
    assert.equal(captures.length, 0);
});

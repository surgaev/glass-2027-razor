const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { defaultWhisperModel } = require('../config/whisperModels');
const { DOWNLOAD_CHECKSUMS } = require('../config/checksums');
const ollama = require('./ollamaService');
const whisper = require('./whisperService');
const models = require('./modelStateService');
const catalog = require('../repositories/ollamaModel');
const run = promisify(execFile);
const gemma = 'gemma4:e4b';
const vad = 'ggml-silero-v6.2.0';

async function read(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response;
}

function newer(version, latest) {
    if (!/^\d+\.\d+\.\d+$/.test(version) || !/^\d+\.\d+\.\d+$/.test(latest)) return null;
    const a = version.split('.').map(Number);
    const b = latest.split('.').map(Number);
    const index = a.findIndex((value, i) => value !== b[i]);
    return index >= 0 && b[index] > a[index];
}

async function remoteGemmaDigest() {
    const response = await read('https://registry.ollama.ai/v2/library/gemma4/manifests/e4b');
    const bytes = Buffer.from(await response.arrayBuffer());
    const manifest = JSON.parse(bytes);
    if (!manifest.layers?.some(layer => layer.mediaType === 'application/vnd.ollama.image.model')) return null;
    return crypto.createHash('sha256').update(bytes).digest('hex');
}

async function installedGemma() {
    const data = await (await read(ollama.baseUrl + '/api/tags')).json();
    if (!Array.isArray(data.models)) throw new Error('Could not read the installed Ollama models.');
    return data.models.find(model => model.name === gemma);
}

async function inspect(checkUpdates = false) {
    const installedApp = await ollama.isInstalled();
    const [server, cli, brew] = await Promise.all([
        read(ollama.baseUrl + '/api/version').then(r => r.json()).catch(() => null),
        whisper.findWhisperBinary(),
        whisper.checkCommand('brew')
    ]);
    const hasWhisper = !!cli;
    const whisperVersion = hasWhisper ? await run(cli, ['--version'], {timeout: 3000}).then(
        ({stdout, stderr}) => (stdout + stderr).match(/whisper(?:\.cpp)? version:\s*v?(\d+\.\d+\.\d+)/i)?.[1], () => null) : null;
    const assets = await Promise.all([defaultWhisperModel, vad].map(async id => {
        try {
            return await whisper.verifyChecksum(whisper.modelFile(id), DOWNLOAD_CHECKSUMS.whisper.models[id].sha256) ? 'ready' : 'repair';
        } catch (error) {
            if (error.code === 'ENOENT') return 'missing';
            throw error;
        }
    }));
    const model = server ? await installedGemma() : null;
    const state = {
        ollama: { installed: !!server || installedApp, running: !!server, version: server?.version },
        gemma: { installed: server ? !!model : null, size: model?.size },
        whisper: { installed: hasWhisper, version: whisperVersion, canInstall: !!brew, bundled: !!whisper.bundledDirectory() },
        assets
    };
    if (checkUpdates) {
        const [ollamaLatest, whisperLatest, digest] = await Promise.all([
            server && read('https://api.github.com/repos/ollama/ollama/releases/latest').then(r => r.json()).then(j => j.tag_name.replace(/^v/, '')).catch(() => null),
            hasWhisper && read('https://formulae.brew.sh/api/formula/whisper.cpp.json').then(r => r.json()).then(j => j.versions.stable).catch(() => null),
            model?.details?.format === 'gguf' && remoteGemmaDigest().catch(() => null)
        ]);
        state.ollama.update = newer(server?.version, ollamaLatest);
        state.whisper.update = newer(whisperVersion, whisperLatest);
        state.gemma.update = digest && /^[a-f0-9]{64}$/i.test(model?.digest) ? digest !== model.digest : null;
    }
    return state;
}

async function selectLocalModels() {
    const state = await inspect();
    if (!state.gemma.installed || !state.whisper.installed || !state.assets.every(s => s === 'ready')) {
        throw new Error('Check the local components before selecting these models.');
    }
    catalog.upsertModel({name: gemma, size: state.gemma.size, installed: true});
    for (const provider of ['ollama', 'whisper']) {
        const result = await models.setApiKey(provider, 'local');
        if (!result.success) throw new Error(result.error || 'Could not enable ' + provider);
    }
    for (const [type, id] of [['llm', gemma], ['summary', gemma], ['ask', gemma], ['stt', defaultWhisperModel]]) {
        if (!await models.setSelectedModel(type, id)) throw new Error('Could not select the ' + type + ' model.');
    }
    return { success: true };
}

module.exports = { inspect, selectLocalModels };

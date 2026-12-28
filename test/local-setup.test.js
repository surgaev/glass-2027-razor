const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const whisper = require('../src/features/common/services/whisperService');
const { defaultWhisperModel } = require('../src/features/common/config/whisperModels');
const { DOWNLOAD_CHECKSUMS } = require('../src/features/common/config/checksums');

test('Whisper setup reuses verified weights and replaces only a changed asset', async t => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'glass-weights-'));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    const id = defaultWhisperModel;
    const dest = path.join(dir, id + '.bin');
    const good = Buffer.from('local test weights');
    const info = DOWNLOAD_CHECKSUMS.whisper.models[id];
    const original = info.sha256;
    info.sha256 = crypto.createHash('sha256').update(good).digest('hex');
    t.after(() => { info.sha256 = original; });
    t.mock.method(whisper, 'getModelPath', async () => dest);
    const download = t.mock.method(whisper, 'downloadWithRetry', async (_url, tmp, options) => {
        assert.equal(options.expectedChecksum, info.sha256);
        await fs.writeFile(tmp, good);
    });
    await fs.writeFile(dest, good);
    await whisper.ensureAsset(id, info);
    await whisper.ensureAsset(id, info);
    assert.equal(download.mock.callCount(), 0);
    await fs.writeFile(dest, 'wrong');
    await Promise.all([whisper.ensureAsset(id, info), whisper.ensureAsset(id, info)]);
    assert.equal(download.mock.callCount(), 1);
    assert.deepEqual(await fs.readFile(dest), good);
});

test('full edition uses read-only bundled speech files, Lite uses the local model directory', async t => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'glass-editions-'));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    const bundled = t.mock.method(whisper, 'bundledDirectory', () => dir);
    const id = defaultWhisperModel;
    const file = path.join(dir, 'models', id + '.bin');
    await fs.mkdir(path.dirname(file));
    await fs.writeFile(file, 'damaged');
    assert.equal(whisper.modelFile(id), file);
    assert.equal(whisper.modelFile('ggml-silero-v6.2.0'), path.join(dir, 'models/ggml-silero-v6.2.0.bin'));
    t.mock.method(whisper, 'getModelPath', async model => whisper.modelFile(model));
    const download = t.mock.method(whisper, 'downloadWithRetry', async () => {});
    await assert.rejects(whisper.ensureAsset(id, DOWNLOAD_CHECKSUMS.whisper.models[id]), /bundled Whisper/);
    assert.equal(download.mock.callCount(), 0);
    assert.equal(await fs.readFile(file, 'utf8'), 'damaged');
    assert.equal(whisper.modelFile('whisper-tiny'), path.join(os.homedir(), '.glass/whisper/models/whisper-tiny.bin'));
    bundled.mock.mockImplementation(() => null);
    assert.equal(whisper.modelFile(id), path.join(os.homedir(), '.glass/whisper/models', id + '.bin'));
});

test('universal build uses the bundled executable and writable on-demand model cache', async t => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'glass-engine-'));
    const cache = path.join(dir,'cache');
    const bundle = path.join(dir,'whisper');
    const cli = path.join(bundle,'bin','whisper-cli');
    await fs.mkdir(path.dirname(cli),{recursive:true});
    await fs.writeFile(cli,'test',{mode:0o755});
    await fs.mkdir(cache);
    const prev = {modelsDir:whisper.modelsDir, initialized:whisper.installState.isInitialized};
    t.after(async () => {
        whisper.modelsDir = prev.modelsDir;
        whisper.installState.isInitialized = prev.initialized;
        await fs.rm(dir,{recursive:true,force:true});
    });
    t.mock.method(whisper,'bundledDirectory',()=>bundle);
    t.mock.method(whisper,'checkCommand',()=>{throw Error('Homebrew is not needed');});
    whisper.modelsDir=cache;
    whisper.installState.isInitialized = true;
    const downloads=[];
    t.mock.method(whisper,'downloadWithRetry',async (_url,tmp,options)=>{
        assert.equal(path.dirname(tmp),cache);
        assert.equal(options.expectedChecksum,DOWNLOAD_CHECKSUMS.whisper.models[options.modelId].sha256);
        downloads.push(options.modelId);
        await fs.writeFile(tmp,'fake');
    });
    assert.equal(await whisper.findWhisperBinary(),cli);
    assert.equal(whisper.hasBundledWeights(),false);
    assert.equal((await whisper.getInstalledModels()).some(m=>m.installed),false);
    assert.deepEqual(downloads,[]);
    await Promise.all([whisper.ensureModelAvailable(defaultWhisperModel),whisper.ensureModelAvailable(defaultWhisperModel)]);
    assert.deepEqual(downloads,[defaultWhisperModel,'ggml-silero-v6.2.0']);
    assert.deepEqual(await fs.readdir(bundle),['bin']);
    assert.equal((await whisper.getInstalledModels()).find(m=>m.id===defaultWhisperModel).installed,true);
});

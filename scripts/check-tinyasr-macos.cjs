// Run with Electron. Feed synthetic 24 kHz mono s16le to both STT inputs.
// No capture devices, API keys, real meetings, or live user database.
const { app } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'glass-tinyasr-smoke-'));
app.setPath('userData', root);
app.dock?.hide();
const packaged = process.argv[2] !== 'source';
const archive = packaged ? path.resolve(process.argv[2], 'Contents/Resources/app.asar') : path.resolve(__dirname, '..');
// The test runner is the development Electron binary. Resolve the real package resources.
if (packaged) Object.defineProperty(process, 'resourcesPath', {value:path.dirname(archive)});
const fromApp = file => require(path.join(archive, 'src/features', file));
const tick = ms => new Promise(resolve => setTimeout(resolve, ms));
// Pass a fixture directory containing final.wav and switch.wav or generate the pair offline.
const fixtures = process.argv[3] || root;
function generate() {
    const say = (name, voice, text) => execFileSync('/usr/bin/say', ['-v', voice, '-r', '170', '-o', path.join(root,name+'.aiff'), text]);
    say('final', 'Milena', 'И последнее. Релиз переносим на понедельник.');
    say('prefix', 'Milena', 'Завтра проверим');
    say('term', 'Samantha', 'Google Analytics');
    say('suffix', 'Milena', 'и обсудим результаты теста.');
    const convert = (files, name) => execFileSync('ffmpeg', ['-loglevel','error',
        ...files.flatMap(id=>['-i',path.join(root,id+'.aiff')]),
        ...(files.length > 1 ? ['-filter_complex','[0:a][1:a][2:a]concat=n=3:v=0:a=1'] : []),
        '-ar','24000','-ac','1',path.join(root,name+'.wav')]);
    convert(['final'], 'final');
    convert(['prefix','term','suffix'], 'switch');
}
const pcm = name => execFileSync('ffmpeg', ['-loglevel','error','-i',path.join(fixtures,name+'.wav'),'-ar','24000','-ac','1','-f','s16le','-']);
async function main() {
    const { defaultWhisperModel } = fromApp('common/config/whisperModels');
    const { tinyFast, tinyHybrid, tinySmart } = fromApp('common/config/tinyasrModels');
    const db = fromApp('common/services/sqliteClient');
    db.connect(path.join(root, 'test.sqlite'));
    await db.initTables();
    const settings = fromApp('common/services/modelStateService');
    const whisper = fromApp('common/services/whisperService');
    const listen = fromApp('listen/listenService');
    const stt = listen.sttService;
    const profile = path.join(root, 'whisper');
    const modelIds = [defaultWhisperModel, 'ggml-silero-v6.2.0'];
    // Keep Whisper files out of the Fast test, even when they exist on this computer.
    whisper.modelsDir = profile;
    whisper.tempDir = profile;
    whisper.downloadWithRetry = async () => { throw Error('Unexpected network request'); };
    fs.mkdirSync(profile);
    let runs = 0;
    const save = whisper.saveAudioToTemp.bind(whisper);
    whisper.saveAudioToTemp = (...args) => { runs++; return save(...args); };
    const engine = await whisper.findWhisperBinary();
    if (packaged && whisper.bundledDirectory()) {
        assert.equal(engine, path.join(process.resourcesPath,'whisper','bin','whisper-cli'));
        assert.equal(whisper.hasBundledWeights(),false);
        assert.equal(whisper.modelFile(defaultWhisperModel),path.join(profile,defaultWhisperModel+'.bin'));
        console.log('Engine checked',execFileSync(engine,['--version'],{encoding:'utf8'}).trim());
    }
    const realModels = path.join(os.homedir(), '.glass/whisper/models');
    assert.equal((await whisper.handleGetInstalledModels()).success, true);
    assert.equal(whisper.installState.isInitialized, false);
    assert.equal((await settings.getAvailableModels('stt')).some(m => m.id === tinyFast), true);
    await settings._autoSelectAvailableModels([],true);
    assert.equal(await settings.areProvidersConfigured(), false);
    assert.equal((await settings.getSelectedModels()).stt,tinyFast);
    assert.equal((await settings.getCurrentModelInfo('stt')).model,tinyFast);
    assert.equal(await settings.setSelectedModel('stt',tinySmart), false);
    assert.equal(await settings.setSelectedModel('stt',tinyHybrid), false);
    if (!process.argv[3]) generate();
    const mic = pcm('final'), sys = pcm('switch');
    const size = Math.max(mic.length, sys.length);
    const pad = buffer => Buffer.concat([Buffer.alloc(size-buffer.length),buffer]);
    const audio = [pad(mic),pad(sys)];
    for (const mode of [tinyFast, tinyHybrid, tinySmart, defaultWhisperModel]) {
        if (mode === tinyHybrid) {
            assert(engine);
            for (const id of modelIds) fs.symlinkSync(path.join(realModels,id+'.bin'),path.join(profile,id+'.bin'));
            whisper.whisperPath = engine;
            whisper.installState.isInitialized = true;
            await settings.setApiKey('whisper', 'local');
            assert((await settings.getAvailableModels('stt')).some(m => m.id === tinyHybrid));
            assert.deepEqual((await settings.getAvailableModels('stt')).slice(0,3).map(m=>m.id),[tinyFast,tinySmart,tinyHybrid]);
            assert.equal((await settings.getSelectedModels()).stt, tinyFast);
        }
        assert(await settings.setSelectedModel('stt',mode));
        await settings._autoSelectAvailableModels([],true);
        assert(await settings.areProvidersConfigured());
        assert.equal((await settings.getCurrentModelInfo('stt')).model,mode);
        runs = 0;
        const updates = [], errors = [];
        stt.sendToRenderer = (event, data) => { if (event === 'stt-update') updates.push(data); };
        stt.onStatusUpdate = status => { if (/error|unavailable/i.test(status)) errors.push(status); };
        assert(await listen.initializeNewSession());
        const id = listen.currentSessionId;
        await stt.initializeSttSessions();
        const started = Date.now();
        for (let i=0; i<size; i+=4800) {
            const end = Math.min(size,i+4800);
            await tick(Math.max(0,started+end/48-Date.now()));
            await Promise.all([
                listen.sendMicAudioContent(audio[0].subarray(i,end).toString('base64')),
                stt.sendSystemAudioContent(audio[1].subarray(i,end).toString('base64')),
            ]);
        }
        const stopped = Date.now();
        const close = await listen.closeSession();
        assert.equal(close.success, true, close.error);
        assert.equal(listen.currentSessionId, null);
        const rows = db.getDb().prepare('SELECT speaker,text FROM transcripts WHERE session_id=? ORDER BY speaker').all(id);
        const captions = updates.filter(u => u.isPartial && u.text && u.timestamp<=stopped);
        console.log('RESULT',JSON.stringify({mode, rows, errors, whisperCalls:runs, captions:captions.length, stopMs:Date.now()-stopped,firstMs:captions[0]?.timestamp-started}));
        assert.deepEqual(errors,[]);
        if (mode===tinySmart) assert(runs>=1 && runs<=2);
        else assert.equal(runs, mode===tinyFast ? 0 : 2);
        assert.equal(fs.readdirSync(profile).filter(n => n.endsWith('.wav')).length, 0);
        assert.deepEqual(rows.map(r => r.speaker),['Me','Them']);
        assert.match(rows[0].text,/понедельник/i);
        assert.match(rows[1].text,/Google Analytics.*теста/i);
        assert.equal(updates.filter(u=>u.isFinal).length,2);
        if (mode!==defaultWhisperModel) assert.equal(new Set(captions.map(e=>e.speaker)).size,2);
        if (mode===tinyFast) assert.deepEqual(fs.readdirSync(profile),[]);
        listen.summaryService.resetConversationHistory();
    }
    assert.equal(db.getDb().prepare('SELECT COUNT(*) AS n FROM transcripts').get().n,8);
    assert.equal(db.dbPath, path.join(root, 'test.sqlite'));
    assert(await settings.setSelectedModel('stt',tinySmart));
    await settings.removeApiKey('whisper');
    assert.equal((await settings.getCurrentModelInfo('stt')).model,tinyFast);
    db.getDb().prepare('DELETE FROM provider_settings').run();
    await settings.setApiKey('whisper', 'local');
    assert.equal((await settings.getCurrentModelInfo('stt')).model,tinyFast);
    console.log('Fresh default',tinyFast);
    db.close();
}
app.whenReady().then(main).then(()=>app.exit(0),err=>{ console.error(err); app.exit(1); });

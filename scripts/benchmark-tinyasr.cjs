// macOS only. Generate the fixed set with node scripts/tinyasr-samples.cjs DIR,
// then node scripts/benchmark-tinyasr.cjs DIR. Uses a local whisper.cpp cache.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { setTimeout: sleep } = require('node:timers/promises');
const { createSTT } = require('../src/features/common/ai/providers/tinyasr');
const { tinySmart, tinyFast, tinyHybrid } = require('../src/features/common/config/tinyasrModels');
const { defaultWhisperModel } = require('../src/features/common/config/whisperModels');
const service = require('../src/features/common/services/whisperService');
const dir = path.resolve(process.argv[2]);
const samples = JSON.parse(fs.readFileSync(path.join(dir,'samples.json')));
const modes = [tinyFast,tinyHybrid,tinySmart];

async function block(model, from) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'glass-benchmark-'));
    const cli = await service.findWhisperBinary();
    assert(cli);
    service.modelsDir = tmp;
    service.tempDir = tmp;
    for (const id of [defaultWhisperModel,'ggml-silero-v6.2.0']) {
        const name = id+'.bin';
        fs.symlinkSync(path.join(os.homedir(),'.glass','whisper','models',name),path.join(tmp,name));
    }
    service.downloadWithRetry = async () => { throw Error('Missing local assets'); };
    service.installState.isInitialized = true;
    service.whisperPath = path.join(tmp, 'meter');
    process.env.BENCH_CLI = cli;
    process.env.BENCH_DIR = tmp;
    fs.writeFileSync(service.whisperPath, '#!/bin/sh\nexec /usr/bin/time -l "$BENCH_CLI" "$@" 2>"$BENCH_DIR/$$.meter"\n',{mode:0o700});
    await service.ensureModelAvailable(defaultWhisperModel);
    let resolve, reject, draft, reasons;
    const session = await createSTT({model,sessionType:'bench',callbacks:{
        onmessage(e) {
            if (e.isFinal) resolve(e.text);
            else draft = e.text;
        },
        ondecision(e) { reasons = e.reasons; },
        onerror(e) { if (reject) reject(e); else throw e; },
    }});
    const rows = [];
    for (const sample of samples.slice(from,from+8)) {
        const data = fs.readFileSync(path.join(dir,sample.id+'.raw'));
        const padded = Buffer.concat([data,Buffer.alloc((4800-data.length%4800)%4800)]);
        const result = new Promise((ok,fail) => {resolve=ok;reject=fail;});
        reasons = null;
        draft = '';
        const start = performance.now(), cpu = process.cpuUsage();
        for (let i=0;i<padded.length;i+=4800) {
            await sleep(Math.max(0,start+(i+4800)/48-performance.now()));
            session.sendRealtimeInput(padded.subarray(i,i+4800));
        }
        // Equivalent to Stop at the boundary, reusing the loaded worker.
        const ended = performance.now();
        session.finishTurn();
        const text = await result;
        const latency = performance.now()-ended;
        const usage = process.cpuUsage(cpu);
        const logs = fs.readdirSync(tmp).filter(n=>n.endsWith('.meter'));
        const calls = model===tinyHybrid || reasons?.length ? 1 : 0;
        assert.equal(logs.length,calls);
        let whisperCPU=0, whisperRSS=0;
        if (calls) {
            const file = path.join(tmp,logs[0]);
            const log = fs.readFileSync(file,'utf8');
            const time = log.match(/([\d.]+) user\s+([\d.]+) sys/);
            whisperCPU = Number(time[1])+Number(time[2]);
            whisperRSS = Number(log.match(/(\d+)\s+maximum resident set size/)[1])/1048576;
            fs.unlinkSync(file);
        }
        assert.equal(session.sequence,rows.length+1);
        rows.push({...sample,model,text,draft,reasons,calls,latency,whisperCPU,whisperRSS,
            nodeCPU:(usage.user+usage.system)/1e6,nodeRSS:process.resourceUsage().maxRSS/1024});
        console.log(model,sample.id,'ms',Math.round(latency),'calls',calls,reasons?.join(',')||'-');
    }
    await session.close();
    fs.writeFileSync(path.join(dir,model+'-'+from+'.json'),JSON.stringify(rows,null,2));
    fs.rmSync(tmp,{recursive:true,force:true});
}
if (process.argv[3]) {
    block(process.argv[3],Number(process.argv[4])).catch(err=>{console.error(err);process.exit(1);});
} else {
    assert.equal(samples.length % 8,0);
    for (let round=0;round<samples.length/8;round++) {
        for (let i=0;i<3;i++) {
            const model = modes[(round+i)%3];
            execFileSync(process.execPath,[__filename,dir,model,String(round*8)],{stdio:'inherit'});
        }
    }
}

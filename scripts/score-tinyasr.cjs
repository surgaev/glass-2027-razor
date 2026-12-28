// Calculate aligned word edits against the fixed references, plus routing outcomes.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const numbers = {8:'восемь',10:'десять',15:'пятнадцать',27:'двадцать семь',30:'тридцать'};
function tokens(text) {
    return text.toLowerCase().replaceAll('ё','е').replaceAll('%',' процентов ')
        .replace(/\d+/g, n => numbers[n] || n).match(/[\p{L}\p{N}]+/gu) || [];
}
function edits(a,b) {
    let dp = Array.from({length:b.length+1},(_,i)=>i);
    for (const word of a) {
        const next = [dp[0]+1];
        for (let i=0;i<b.length;i++) {
            next.push(Math.min(next[i]+1, dp[i+1]+1, dp[i]+Number(word!==b[i])));
        }
        dp=next;
    }
    return dp[b.length];
}
const modes = ['fast','smart','hybrid'];
const load = name => JSON.parse(fs.readFileSync(name,'utf8'));
function rows(dir) {
    const samples = load(path.join(dir,'samples.json'));
    return samples.map(sample=>{
        const {id,reference} = sample;
        const row = {...sample, words:tokens(reference).length};
        for (const model of modes) {
            const block = id - id%8;
            const r = load(path.join(dir,'tinyasr-'+model+'-'+block+'.json'))[id%8];
            assert.equal(r.reference,reference);
            assert.equal(r.id,id);
            row[model]={...r,edits:edits(tokens(reference),tokens(r.text))};
        }
        assert.equal(row.smart.draft,row.fast.text);
        if (!row.smart.calls) assert.equal(row.smart.text,row.fast.text);
        return row;
    });
}
function score(list) {
    const sum = fn => list.reduce((n,r)=>n+fn(r),0);
    const count = fn => list.filter(fn).length;
    const words = sum(r=>r.words);
    const scored = {n:list.length,seconds:sum(r=>r.seconds),words};
    for (const mode of modes) {
        const edits=sum(r=>r[mode].edits);
        const times=list.map(r=>r[mode].latency).sort((a,b)=>a-b);
        scored[mode]={edits, WER:edits/words, faulty:count(r=>r[mode].edits>0),
            calls:sum(r=>r[mode].calls), cpu:sum(r=>r[mode].whisperCPU+r[mode].nodeCPU),
            nodeCPU:sum(r=>r[mode].nodeCPU), avg:sum(r=>r[mode].latency)/list.length,
            median:(times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2,
            p90:times[Math.ceil(times.length*.9)-1],
            peakNode:Math.max(...list.map(r=>r[mode].nodeRSS)),
            peakWhisper:Math.max(...list.map(r=>r[mode].whisperRSS))};
    }
    scored.flags = {caught:count(r=>r.fast.edits && r.smart.calls),missed:count(r=>r.fast.edits && !r.smart.calls),
        falseAlarm:count(r=>!r.fast.edits && r.smart.calls),clean:count(r=>!r.fast.edits && !r.smart.calls),
        better:count(r=>r.fast.edits>r.smart.edits),worse:count(r=>r.fast.edits<r.smart.edits)};
    scored.triggers={};
    for (const key of ['revision','latin','number','sparse','empty']) {
        const flagged=r=>r.smart.reasons.includes(key);
        scored.triggers[key]=[count(r=>flagged(r)&&r.fast.edits),count(flagged)];
    }
    return scored;
}
if (require.main===module) {
    const data=process.argv.slice(2).flatMap(rows);
    console.log(JSON.stringify(score(data),null,2));
}
module.exports={rows,score};

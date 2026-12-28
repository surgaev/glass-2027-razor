// One isolated decoder per channel. No Electron APIs, network or filesystem writes.
const { parentPort, workerData } = require('node:worker_threads');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { gunzipSync } = require('node:zlib');

const asset = name => readFileSync(join(workerData.assets, name));
const fast = asset('tinyasr-relaxed.wasm');
const binary = WebAssembly.validate(fast) ? fast : asset('tinyasr.wasm');
const wasm = new WebAssembly.Instance(new WebAssembly.Module(binary), {
    env: { now: () => performance.now() / 1000 },
}).exports;
const memory = () => new Uint8Array(wasm.memory.buffer);

function string(addr) {
    if (!addr) throw new Error('Missing TinyASR response');
    const buf = memory();
    const end = buf.indexOf(0, addr);
    if (end < 0) throw new Error('Invalid TinyASR output');
    return Buffer.from(buf.buffer, addr, end - addr).toString('utf8');
}
function put(buf) {
    const ptr = wasm.tinyasr_alloc(buf.length);
    memory().set(buf, ptr);
    return [ptr, buf.length];
}
function load() {
    const a = put(gunzipSync(asset('en-ru-uk.tzf.gz')));
    const v = put(gunzipSync(asset('silero_vad.onnx.gz')));
    try {
        const handle = wasm.tinyasr_load(...a, ...v, err, 512);
        if (!handle) throw new Error(string(err));
        return handle;
    } finally {
        wasm.tinyasr_dealloc(...a);
        wasm.tinyasr_dealloc(...v);
    }
}
const err = wasm.tinyasr_alloc(512);
const model = load();
const [language] = put(Buffer.from(workerData.lang + '\0'));
const pcm = wasm.tinyasr_alloc(1600 * 4);
let session = 0;
let committed = [], draft = [], previous = '';
function apply(pointer) {
    for (const event of JSON.parse(string(pointer))) {
        if (event.type === 'partial') {
            draft = [...event.open, ...event.tail];
        } else if (event.type === 'commit' || event.type === 'replace') {
            if (event.type === 'replace') committed = [];
            committed.push(...event.words);
            draft = [];
        }
    }
}
function render(words) {
    return words.map(w => (w.join ? '' : ' ') + w.text).join('').trim();
}

// Glass sends 24 kHz mono s16le in 100 ms frames. Keep the low-pass filter
// continuous across frames, then sample at 2/3 rate. Only the last frame may be short.
const taps = Array.from({ length: 31 }, (_, i) => {
    const n = i - 15;
    const sinc = n ? Math.sin(Math.PI * 0.62 * n) / (Math.PI * n) : 0.62;
    return sinc * (0.54 - 0.46 * Math.cos(2 * Math.PI * i / 30));
});
let history = new Float32Array(taps.length);
function resample(bytes) {
    const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const count = data.length >> 1;
    const samples = new Float32Array(history.length + count);
    samples.set(history);
    for (let i = 0; i < count; i++) samples[history.length + i] = data.readInt16LE(2*i) / 32768;
    const out = new Float32Array(wasm.memory.buffer, pcm, 1600);
    const size = Math.floor(count * 2 / 3);
    for (let i = 0; i < size; i++) {
        const index = history.length + Math.floor(1.5 * i);
        let y = 0;
        for (let j = 0; j < taps.length; j++) {
            const k = index - j;
            y += taps[j] * (i % 2 ? (samples[k] + samples[k + 1]) / 2 : samples[k]);
        }
        out[i] = Math.min(1, Math.max(-1, y));
    }
    history.set(samples.subarray(count));
    return size;
}

parentPort.on('message', ({ id, frame, end }) => {
    if (!session) {
        session = wasm.tinyasr_session_new(model, language, wasm.tinyasr_clock(), workerData.beam, 0, err, 512);
        if (!session) throw new Error(string(err));
    }
    if (frame) {
        const size = resample(frame);
        if (size) apply(wasm.tinyasr_session_push(session, pcm, size));
        const text = render([...committed, ...draft]);
        if (text !== previous) {
            previous = text;
            parentPort.postMessage({ id, text });
        }
    }
    if (end) {
        apply(wasm.tinyasr_session_finish(session));
        const text = render(committed);
        wasm.tinyasr_session_free(session);
        session = 0;
        committed = [];
        draft = [];
        previous = '';
        history.fill(0);
        parentPort.postMessage({ id, end: true, text });
    }
});
parentPort.postMessage({ ready: true });

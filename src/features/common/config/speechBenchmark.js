const { tinyFast, tinyHybrid, tinySmart } = require('./tinyasrModels');
const { defaultWhisperModel } = require('./whisperModels');

// 2026-12-28, M1 Pro 16 GB. One channel, same 40 synthetic turns, 235 words.
// Word edits use scripts/score-tinyasr.cjs normalization. CPU = user + system
// seconds across the recognizer and its CLI children. No GPU or battery estimate.
const scores = {
    'whisper-tiny': { edits: 97, cpu: 9.66978 },
    'whisper-base': { edits: 72, cpu: 10.74690 },
    'whisper-small': { edits: 53, cpu: 17.32579 },
    'whisper-medium': { edits: 39, cpu: 41.20321 },
    [defaultWhisperModel]: { edits: 22, cpu: 19.23839 },
    [tinyFast]: { edits: 37, cpu: 42.90333 },
    [tinySmart]: { edits: 27, cpu: 57.08116 },
    [tinyHybrid]: { edits: 22, cpu: 57.94996 },
};
const referenceWords = 235;
const cpuBaseline = scores[tinyFast];
function speechComparison(id) {
    if (!Object.hasOwn(scores, id)) return null;
    const sample = scores[id];
    return {
        accuracy: Math.round(1000 * (1 - sample.edits / referenceWords)) / 10,
        cpu: Math.round(100 * (sample.cpu / cpuBaseline.cpu - 1)),
        turboRatio: id === tinyHybrid ? Math.round(sample.cpu / scores[defaultWhisperModel].cpu) : null,
    };
}
module.exports = { speechComparison };

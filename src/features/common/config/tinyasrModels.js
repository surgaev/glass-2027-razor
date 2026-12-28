const tinyFast = 'tinyasr-fast';
const tinyHybrid = 'tinyasr-hybrid';
const tinySmart = 'tinyasr-smart';
const requiresTurbo = id => id === tinyHybrid || id === tinySmart;
const tinyModels = [
    { id: tinyFast, name: 'TinyASR Fast', description: 'Live captions · built in, no download' },
    { id: tinySmart, name: 'Smart Hybrid · Beta', description: 'Turbo checks selected turns only' },
    { id: tinyHybrid, name: 'Hybrid · TinyASR + Turbo', description: 'Live captions, then Whisper Turbo for notes' },
];

module.exports = { tinyFast, tinyHybrid, tinySmart, tinyModels, requiresTurbo };

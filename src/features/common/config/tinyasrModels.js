const tinyFast = 'tinyasr-fast';
const tinyHybrid = 'tinyasr-hybrid';
const tinySmart = 'tinyasr-smart';
const requiresTurbo = id => id === tinyHybrid || id === tinySmart;
const tinyModels = [
    { id: tinyFast, name: 'TinyASR Fast' },
    { id: tinySmart, name: 'Smart Hybrid · Beta', description: 'Turbo checks selected turns' },
    { id: tinyHybrid, name: 'Standard Hybrid', description: 'Text appears as you speak. Turbo refines every turn.' },
];

module.exports = { tinyFast, tinyHybrid, tinySmart, tinyModels, requiresTurbo };

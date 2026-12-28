// Shared by the settings editor and the two OpenAI transcription sessions.
const defaultKeywords = Object.freeze([
    'API', 'SDK', 'SQL', 'CRM', 'KPI', 'CTR', 'CAC', 'LTV', 'ROI', 'A/B-тест',
    'backend', 'frontend', 'roadmap', 'GitHub', 'Jira', 'Figma', 'Slack', 'Zoom',
    'Google Ads', 'Google Analytics', 'Power BI', 'Excel', 'Яндекс Метрика', 'Яндекс Директ',
    'бэклог', 'спринт', 'релиз', 'деплой', 'конверсия', 'когорта', 'ретеншн',
]);

function parseKeywords(input = defaultKeywords) {
    const items = typeof input === 'string' ? input.split(/[,\r\n]/) : input;
    if (!Array.isArray(items)) throw new TypeError('Invalid glossary');
    const seen = new Set();
    const result = [];
    for (const item of items) {
        if (typeof item !== 'string' || /[<>\r\n\0]/.test(item)) throw new TypeError('Invalid speech term');
        const term = item.trim().replace(/\s+/g, ' ');
        const key = term.toLowerCase();
        if (!term || seen.has(key)) continue;
        // Glass editor limits, to keep the context focused.
        if (term.length > 64 || result.length >= 50) throw new RangeError('Glossary too long');
        result.push(term);
        seen.add(key);
    }
    return result;
}

function speechLanguages(extra = '') {
    const codes = (extra || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    return [...new Set(['ru', 'en', ...codes])];
}

module.exports = { defaultKeywords, parseKeywords, speechLanguages };

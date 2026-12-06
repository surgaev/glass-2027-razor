const { randomUUID } = require('node:crypto');
const sqlite = require('./sqliteClient');

// Standard USD per million tokens, verified 2026-12-06 against developers.openai.com/api/docs/pricing.
// Save each estimate at request time so later price changes cannot reprice old meetings.
const textRates = {
    'gpt-6.1-terra': [1, 0.05, 5],
    'gpt-6-luna': [0.10, 0.01, 0.50],
    'gpt-5.6-terra': [2, 0.20, 12],
    'gpt-5.5': [5, 0.50, 30],
};
const audioPerMinute = {
    'gpt-transcribe': 0.0045,
    'gpt-live-transcribe': 0.017,
    'gpt-4o-mini-transcribe-2025-12-15': 0.003,
};

function estimateText(model, usage) {
    const rates = textRates[model];
    if (!rates || !Number.isSafeInteger(usage?.prompt_tokens) || !Number.isSafeInteger(usage?.completion_tokens)) return null;
    const input = usage.prompt_tokens;
    const output = usage.completion_tokens;
    const cached = usage.prompt_tokens_details?.cached_tokens ?? 0;
    if (input < 0 || output < 0 || !Number.isSafeInteger(cached) || cached < 0 || cached > input) return null;
    const long = input > 272000;
    return (((input - cached) * rates[0] + cached * rates[1]) * (long ? 2 : 1)
        + output * rates[2] * (long ? 1.5 : 1)) / 1e6;
}

function record(sessionId, model, kind, dollars, id = randomUUID()) {
    if (!sessionId) return;
    try {
        sqlite.getDb().prepare(`
            INSERT INTO openai_usage (id, session_id, model, kind, incurred_at, usd)
            VALUES (?, ?, ?, ?, unixepoch(), ?)
            ON CONFLICT(id) DO UPDATE SET usd = excluded.usd
        `).run(id, sessionId, model, kind, dollars);
    } catch (error) {
        console.warn('[Usage] Could not record OpenAI usage:', error.message);
    }
    return id;
}

function recordText(sessionId, model, kind, usage, id) {
    return record(sessionId, model, kind, estimateText(model, usage), id);
}

function recordAudio(sessionId, model, seconds) {
    if (seconds > 0) record(sessionId, model, 'transcription',
        audioPerMinute[model] == null ? null : audioPerMinute[model] * seconds / 60);
}

const categoryCostColumns = `
        TOTAL(u.usd) FILTER (WHERE u.kind = 'summary') AS summary_usd,
        COUNT(*) FILTER (WHERE u.kind = 'summary' AND u.usd IS NULL) AS summary_missing,
        TOTAL(u.usd) FILTER (WHERE u.kind = 'ask') AS ask_usd,
        COUNT(*) FILTER (WHERE u.kind = 'ask' AND u.usd IS NULL) AS ask_missing,
        TOTAL(u.usd) FILTER (WHERE u.kind = 'transcription') AS transcription_usd,
        COUNT(*) FILTER (WHERE u.kind = 'transcription' AND u.usd IS NULL) AS transcription_missing
`;

function monthToDate(now = new Date()) {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const db = sqlite.getDb();
    const totals = db.prepare(`
        SELECT COALESCE(SUM(usd), 0) AS usd, COUNT(*) - COUNT(usd) AS missing,
            ${categoryCostColumns}
        FROM openai_usage u WHERE u.incurred_at >= ? AND u.incurred_at <= ?
    `).get(Math.floor(start.getTime()/1000), Math.floor(now.getTime()/1000));
    const { started_at } = db.prepare('SELECT started_at FROM usage_tracking WHERE id = 1').get();
    return { ...totals, trackingSince: started_at, monthStart: start.getTime()/1000 };
}

module.exports = { categoryCostColumns, estimateText, recordText, recordAudio, monthToDate };

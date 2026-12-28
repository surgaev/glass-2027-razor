// USD per minute per channel, checked 2026-12-28.
// https://developers.openai.com/api/docs/models/gpt-transcribe
// https://developers.openai.com/api/docs/models/gpt-live-transcribe
// https://deepgram.com/pricing (monolingual Nova-3, promotional pay-as-you-go)
const audioPerMinute = Object.freeze({
    'gpt-transcribe': 0.0045,
    'gpt-live-transcribe': 0.017,
    'nova-3': 0.0048,
});

function twoChannelHour(model) {
    if (!Object.hasOwn(audioPerMinute, model)) return null;
    return (audioPerMinute[model] * 60 * 2).toFixed(2);
}

module.exports = { audioPerMinute, twoChannelHour };

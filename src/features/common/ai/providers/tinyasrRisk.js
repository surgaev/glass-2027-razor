// The bundled TinyASR events report end-of-utterance probability, not word
// confidence. These are review rules for Russian speech, never probabilities.
const NUMBER = /\d|^(?:ноль|один|одна|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|\p{L}+надцать|\p{L}+дцать|сорок|\p{L}+десят|сто|тысяч\p{L}*)$/u;
function words(text) {
    return text.toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) || [];
}

class ReviewSignals {
    previous = [];
    earlier = [];
    revised = false;

    observe(text, final) {
        const current = words(text);
        // Ignore blanks between partials. Only count a rewrite of a word that
        // persisted across two distinct drafts, or a revision at finalization.
        // Appending words or completing the last live token is normal.
        if (!current.length && !final) return;
        const prior = this.previous;
        if (prior.length === current.length && prior.every((word,i) => word === current[i])) return;
        for (let i = 0; i < prior.length; i++) {
            if (prior[i] === current[i]) continue;
            const last = i === prior.length - 1;
            if (last && (!final || current[i]?.startsWith(prior[i]))) continue;
            if (final || this.earlier[i] === prior[i]) {
                this.revised = true;
                break;
            }
        }
        this.earlier = prior;
        this.previous = current;
    }

    reasons(voicedMs) {
        if (!this.previous.length) return voicedMs >= 600 ? ['empty'] : [];
        const flags = [];
        if (this.revised) flags.push('revision');
        if (this.previous.some(word => /[a-z]/.test(word))) flags.push('latin');
        if (this.previous.some(word => NUMBER.test(word))) flags.push('number');
        if (voicedMs >= 3000 && this.previous.length * 1000 < voicedMs) flags.push('sparse');
        return flags;
    }
}

module.exports = { ReviewSignals };

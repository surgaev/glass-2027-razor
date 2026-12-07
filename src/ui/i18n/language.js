import { LitElement } from '../assets/lit-core-2.7.4.min.js';
import russian from '../../../pickleglass_web/utils/ru.json';

let language = 'en';
const components = new Set();
let unsubscribe;
let revision = 0;

export function getInterfaceLanguage() {
    return language;
}

export function t(message) {
    return language === 'ru' && Object.hasOwn(russian, message) ? russian[message] : message;
}

function applyLanguage(next) {
    if (next !== 'ru' && next !== 'en') return;
    document.documentElement.lang = next;
    if (language === next) return;
    language = next;
    for (const component of components) component.requestUpdate();
}

export class LocalizedElement extends LitElement {
    connectedCallback() {
        super.connectedCallback();
        components.add(this);
        if (components.size !== 1 || !window.api?.common?.getInterfaceLanguage) return;
        const request = ++revision;
        unsubscribe = window.api.common.onInterfaceLanguageChanged(next => {
            revision++;
            applyLanguage(next);
        });
        window.api.common.getInterfaceLanguage().then(next => {
            if (request === revision) applyLanguage(next);
        }).catch(console.warn);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        components.delete(this);
        if (!components.size) {
            revision++;
            unsubscribe?.();
            unsubscribe = undefined;
        }
    }
}

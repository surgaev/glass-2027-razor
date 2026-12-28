import { html, css } from '../assets/lit-core-2.7.4.min.js';
import { t, LocalizedElement } from '../i18n/language.js';
import { defaultWhisperModel } from '../../features/common/config/whisperModels';

import { tinyFast } from '../../features/common/config/tinyasrModels';

const gemma = 'gemma4:e4b';
const api = () => window.api.apiKeyHeader;

export class LocalModelSetup extends LocalizedElement {
    static properties = { state: {state: true}, busy: {state: true}, error: {state: true}, progress: {state: true} };
    static styles = css`
        :host { display: grid; width: 100%; gap: 10px; color: white; font-size: 13px; -webkit-app-region: no-drag; }
        .row, .buttons { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
        .status { font-size: 12px; color: #ddd; }
        .buttons { flex-wrap: wrap; justify-content: flex-start; }
        button { font: inherit; color: white; border: 1px solid #888; background: #454545; padding: 5px 10px; border-radius: 7px; cursor: pointer; }
        button:disabled { opacity: .6; cursor: default; }
        p { margin: 0; line-height: 1.4; }
        [role=alert] { color: #ffd1c9; overflow-wrap: anywhere; }
    `;

    connectedCallback() {
        super.connectedCallback();
        this.onProgress = (_event, data) => {
            if (this.busy && [gemma, defaultWhisperModel, 'ggml-silero-v6.2.0'].includes(data.model) && Number.isFinite(data.progress)) {
                this.progress = Math.round(data.progress) + '%';
            }
        };
        api().onLocalAIProgress(this.onProgress);
        this.run('Checking this Mac', () => api().inspectLocalSetup(true), false);
    }

    disconnectedCallback() {
        api().removeOnLocalAIProgress(this.onProgress);
        super.disconnectedCallback();
    }

    async run(label, action, refresh = true) {
        if (this.busy) return;
        this.busy = label;
        this.error = '';
        this.progress = '';
        try {
            const result = await action();
            if (result?.success === false) throw new Error(result.error || label + ' failed.');
            this.state = refresh ? await api().inspectLocalSetup(false) : result;
        } catch (error) {
            this.error = error.message;
        } finally {
            this.busy = '';
            this.progress = '';
        }
    }

    action(label, fn) {
        return html`<button ?disabled=${!!this.busy} @click=${fn}>${t(label)}</button>`;
    }

    row(name, status, action) {
        return html`<div class="row"><div><strong>${t(name)}</strong><div class="status">${t(status)}</div></div>${action}</div>`;
    }

    versionStatus(item) {
        const version = item.version ? ' ' + item.version : '';
        if (item.update === true) return t('Installed') + version + ' · ' + t('Update available');
        if (item.update === false) return t('Up to date') + version;
        if (item.update === null) return t('Installed') + version + ' · ' + t('Update status unknown');
        return t('Installed') + version;
    }

    render() {
        const state = this.state;
        let rows;
        if (state) {
            const {ollama, gemma: model, whisper, assets} = state;
            const assetsReady = assets.every(status => status === 'ready');
            const ollamaDownload = () => window.api.common.openExternal('https://ollama.com/download/mac');
            rows = html`
                ${this.row('TinyASR Fast', 'Built-in Russian captions. Summary and Ask need a separate model.',
                    this.action('Use TinyASR', () => this.run('Selecting models', async () => {
                        if (!await api().setSelectedModel({ type: 'stt', modelId: tinyFast })) throw new Error(t('Could not select TinyASR.'));
                        this.dispatchEvent(new CustomEvent('local-setup-complete', { bubbles: true, composed: true }));
                        return state;
                    }, false)))}
                ${this.row('Ollama', ollama.installed ? this.versionStatus(ollama) : 'Required to run Gemma',
                    !ollama.installed ? this.action('Get Ollama', ollamaDownload) :
                    !ollama.running ? this.action('Start Ollama', () => this.run('Starting Ollama', () => api().startOllamaService())) :
                    ollama.update ? this.action('Get update', ollamaDownload) : '')}
                ${this.row('Gemma 4 E4B', !ollama.running ? 'Start Ollama to check the model' : model.installed ? this.versionStatus(model) : 'Optional download · about 6.6–9.5 GB',
                    ollama.running && (!model.installed || model.update) ?
                    this.action(model.installed ? 'Update Gemma' : 'Download Gemma', () => this.run('Downloading Gemma', async () => {
                        const result = await api().pullOllamaModel(gemma);
                        if (!result.success) throw new Error(result.error);
                        const now = await api().inspectLocalSetup(false);
                        if (!now.gemma.installed) throw new Error('The download did not finish. Try again.');
                        return now;
                    }, false)) : '')}
                ${this.row('Whisper speech engine', whisper.installed ? this.versionStatus(whisper) : 'Required for Turbo and Hybrid',
                    !whisper.installed && whisper.canInstall ? this.action('Install Whisper', () => this.run('Installing Whisper', () => api().installLocalAI('whisper'))) :
                    whisper.update && whisper.bundled ? this.action('Glass releases', () => window.api.common.openExternal('https://github.com/surgaev/glass-2027-razor/releases')) :
                    whisper.update || !whisper.installed ? this.action('Setup guide', () => window.api.common.openExternal('https://formulae.brew.sh/formula/whisper.cpp')) : '')}
                ${whisper.update && !whisper.bundled ? html`<p class="status">${t("For Homebrew installs, run")} <code>brew upgrade whisper.cpp</code> ${t("to update.")}</p>` : ''}
                ${this.row('Whisper Large v3 Turbo + Silero VAD', assetsReady ? (whisper.bundledWeights ? 'Included in Glass · Verified' : 'Verified on this Mac') : assets.includes('repair') ? 'Local files need repair' : 'Optional for Turbo and both hybrids · up to 575 MB',
                    !assetsReady && whisper.installed ? this.action('Get speech files', () => this.run('Preparing speech files', () => api().downloadWhisperModel(defaultWhisperModel))) : '')}
                <p>${t("Use TinyASR Fast for speech and Gemma for Summary and Ask. Both hybrid modes are optional in Settings.")}</p>
                <div class="buttons">
                    <button ?disabled=${!!this.busy || !model.installed} @click=${() => this.run('Selecting models', async () => {
                        await api().selectLocalModels();
                        this.dispatchEvent(new CustomEvent('local-setup-complete', {bubbles:true, composed:true}));
                        return state;
                    }, false)}>${t("Use these models")}</button>
                </div>`;
        }
        return html`${rows}
            <div class="buttons">
                ${this.action('Check for updates', () => this.run('Checking versions', () => api().inspectLocalSetup(true), false))}
                ${this.action('Back', () => this.dispatchEvent(new CustomEvent('local-setup-back', {bubbles:true, composed:true})))}
            </div>
            ${this.busy ? html`<p role="status">${t(this.busy)}… ${this.progress}</p>` : ''}
            ${this.error ? html`<p role="alert">${t(this.error)}</p>` : ''}`;
    }
}
customElements.define('local-model-setup', LocalModelSetup);

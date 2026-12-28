import { defaultWhisperModel } from '../../features/common/config/whisperModels';
import { requiresTurbo } from '../../features/common/config/tinyasrModels';
import { defaultKeywords, parseKeywords } from '../../features/common/config/openaiSpeech';
import { twoChannelHour } from '../../features/common/config/speechPrices';
import { speechComparison } from '../../features/common/config/speechBenchmark';
import { html, css } from '../assets/lit-core-2.7.4.min.js';
import { getInterfaceLanguage, t, LocalizedElement } from '../i18n/language.js';
// import { getOllamaProgressTracker } from '../../features/common/services/localProgressTracker.js'; // 제거됨

export class SettingsView extends LocalizedElement {
    static styles = css`
        * {
            font-family: 'Helvetica Neue', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            cursor: default;
            user-select: none;
        }

        :host {
            display: block;
            width: 240px;
            height: 100%;
            color: white;
        }

        .settings-container {
            display: flex;
            flex-direction: column;
            height: 100%;
            width: 100%;
            background: rgba(20, 20, 20, 0.8);
            border-radius: 12px;
            outline: 0.5px rgba(255, 255, 255, 0.2) solid;
            outline-offset: -1px;
            box-sizing: border-box;
            position: relative;
            overflow-y: auto;
            padding: 12px 12px;
            z-index: 1000;
        }

        .settings-container::-webkit-scrollbar {
            width: 6px;
        }

        .settings-container::-webkit-scrollbar-track {
            background: rgba(255, 255, 255, 0.05);
            border-radius: 3px;
        }

        .settings-container::-webkit-scrollbar-thumb {
            background: rgba(255, 255, 255, 0.2);
            border-radius: 3px;
        }

        .settings-container::-webkit-scrollbar-thumb:hover {
            background: rgba(255, 255, 255, 0.3);
        }

        .settings-container::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.15);
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
            border-radius: 12px;
            filter: blur(10px);
            z-index: -1;
        }
            
        .settings-button[disabled],
        .api-key-section input[disabled] {
            opacity: 0.4;
            cursor: not-allowed;
            pointer-events: none;
        }

        .header-section {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            padding-bottom: 6px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
            position: relative;
            z-index: 1;
        }

        .title-line {
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .app-title {
            font-size: 13px;
            font-weight: 500;
            color: white;
            margin: 0 0 4px 0;
        }


        .invisibility-icon {
            padding-top: 2px;
            opacity: 0;
            transition: opacity 0.3s ease;
        }

        .invisibility-icon.visible {
            opacity: 1;
        }

        .invisibility-icon svg {
            width: 16px;
            height: 16px;
        }

        .language-section {
            min-width: 0;
            margin: 4px 0 0;
            padding: 0;
            border: 0;
            font-size: 11px;
            color: white;
        }

        .language-section legend {
            padding: 0 0 4px;
        }

        .language-options {
            display: flex;
            gap: 4px;
        }

        .language-options button[aria-pressed="true"] {
            border-color: white;
        }

        .shortcuts-section {
            display: flex;
            flex-direction: column;
            gap: 2px;
            padding: 4px 0;
            position: relative;
            z-index: 1;
        }

        .shortcut-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 4px 0;
            color: white;
            font-size: 11px;
        }

        .shortcut-name {
            font-weight: 300;
        }

        .shortcut-keys {
            display: flex;
            align-items: center;
            gap: 3px;
        }

        .cmd-key, .shortcut-key {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 3px;
            width: 16px;
            height: 16px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 11px;
            font-weight: 500;
            color: rgba(255, 255, 255, 0.9);
        }

        /* Buttons Section */
        .buttons-section {
            display: flex;
            flex-direction: column;
            gap: 4px;
            padding-top: 6px;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
            position: relative;
            z-index: 1;
            flex: 1;
        }

        .settings-button {
            background: rgba(255, 255, 255, 0.1);
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 4px;
            color: white;
            padding: 5px 10px;
            font-size: 11px;
            font-weight: 400;
            cursor: pointer;
            transition: all 0.15s ease;
            display: flex;
            align-items: center;
            justify-content: center;
            white-space: nowrap;
        }

        .settings-button:hover {
            background: rgba(255, 255, 255, 0.15);
            border-color: rgba(255, 255, 255, 0.3);
        }

        .settings-button:active {
            transform: translateY(1px);
        }

        .settings-button.full-width {
            width: 100%;
        }

        .settings-button.half-width {
            flex: 1;
        }

        .settings-button.danger {
            background: rgba(255, 59, 48, 0.1);
            border-color: rgba(255, 59, 48, 0.3);
            color: rgba(255, 59, 48, 0.9);
        }

        .settings-button.danger:hover {
            background: rgba(255, 59, 48, 0.15);
            border-color: rgba(255, 59, 48, 0.4);
        }

        .move-buttons, .bottom-buttons {
            display: flex;
            gap: 4px;
        }

        .api-key-section {
            padding: 6px 0;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
        }

        .api-key-section input {
            width: 100%;
            background: rgba(0,0,0,0.2);
            border: 1px solid rgba(255,255,255,0.2);
            color: white;
            border-radius: 4px;
            padding: 4px;
            font-size: 11px;
            margin-bottom: 4px;
            box-sizing: border-box;
        }

        .api-key-section input::placeholder {
            color: rgba(255, 255, 255, 0.4);
        }

        /* Preset Management Section */
        .preset-section {
            padding: 6px 0;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
        }

        .preset-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            width: 100%;
            box-sizing: border-box;
            margin-bottom: 4px;
            padding: 4px;
            border: 0;
            border-radius: 3px;
            background: transparent;
            font: inherit;
            cursor: pointer;
        }

        .preset-header:hover {
            background: rgba(255, 255, 255, 0.1);
        }

        .preset-header span {
            cursor: inherit;
        }

        .preset-header:focus-visible {
            outline: 1px solid white;
            outline-offset: -1px;
        }

        .preset-title {
            font-size: 11px;
            font-weight: 500;
            color: white;
        }

        .preset-count {
            font-size: 9px;
            color: rgba(255, 255, 255, 0.5);
            margin-left: 4px;
        }

        .preset-toggle {
            font-size: 10px;
            color: rgba(255, 255, 255, 0.6);
        }

        .preset-list {
            display: flex;
            flex-direction: column;
            gap: 2px;
            max-height: 120px;
            overflow-y: auto;
        }

        .preset-item {
            width: 100%;
            text-align: left;
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 4px 6px;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 3px;
            cursor: pointer;
            transition: all 0.15s ease;
            font-size: 11px;
            border: 1px solid transparent;
        }

        .preset-item:hover {
            background: rgba(255, 255, 255, 0.1);
            border-color: rgba(255, 255, 255, 0.1);
        }

        .preset-item.selected {
            background: rgba(0, 122, 255, 0.25);
            border-color: rgba(0, 122, 255, 0.6);
            box-shadow: 0 0 0 1px rgba(0, 122, 255, 0.3);
        }

        .preset-name {
            color: white;
            flex: 1;
            text-overflow: ellipsis;
            overflow: hidden;
            white-space: nowrap;
            font-weight: 300;
        }

        .preset-item.selected .preset-name {
            font-weight: 500;
        }

        .preset-status {
            font-size: 9px;
            color: rgba(0, 122, 255, 0.8);
            font-weight: 500;
            margin-left: 6px;
        }

        .no-presets-message {
            padding: 12px 8px;
            text-align: center;
            color: rgba(255, 255, 255, 0.5);
            font-size: 10px;
            line-height: 1.4;
        }

        .no-presets-message .web-link {
            color: rgba(0, 122, 255, 0.8);
            text-decoration: underline;
            cursor: pointer;
        }

        .no-presets-message .web-link:hover {
            color: rgba(0, 122, 255, 1);
        }

        .loading-state {
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            color: rgba(255, 255, 255, 0.7);
            font-size: 11px;
        }

        .loading-spinner {
            width: 12px;
            height: 12px;
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-top: 1px solid rgba(255, 255, 255, 0.8);
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin-right: 6px;
        }

        .hidden {
            display: none;
        }

        .api-key-section, .model-selection-section {
            padding: 8px 0;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        .provider-key-group, .model-select-group {
            display: flex;
            flex-direction: column;
            gap: 4px;
        }
        label {
            font-size: 11px;
            font-weight: 500;
            color: rgba(255, 255, 255, 0.8);
            margin-left: 2px;
        }
        label > strong {
            color: white;
            font-weight: 600;
        }
        .provider-key-group input {
            width: 100%; background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.2);
            color: white; border-radius: 4px; padding: 5px 8px; font-size: 11px; box-sizing: border-box;
        }
        .key-buttons { display: flex; gap: 4px; }
        .key-buttons .settings-button { flex: 1; padding: 4px; }
        .model-list {
            display: flex; flex-direction: column; gap: 2px; max-height: 120px;
            overflow-y: auto; background: rgba(0,0,0,0.3); border-radius: 4px;
            padding: 4px; margin-top: 4px;
        }
        .model-item { 
            padding: 5px 8px; 
            font-size: 11px; 
            border-radius: 3px; 
            cursor: pointer; 
            transition: background-color 0.15s; 
            display: flex; 
            justify-content: space-between; 
            align-items: center; 
        }
        .model-item::before {
            content: '';
            flex: 0 0 14px;
            margin-right: 4px;
            color: white;
            font-weight: 700;
        }
        .model-item.selected::before { content: '✓'; }
        .model-item > span:first-child { flex: 1; }
        .model-item small { display: block; opacity: 0.84; font-size: 10px; line-height: 1.35; margin-top: 2px; white-space: normal; }
        .model-item:hover { background-color: rgba(255,255,255,0.1); }
        .model-item.selected { background-color: rgba(0, 122, 255, 0.4); font-weight: 500; }
        .speech-list { max-height: 282px; }
        .model-select-group:has(.speech-list) { scroll-margin-block: 10px; }
        .speech-note {
            padding: 3px 8px 4px;
            font-size: 10px;
            line-height: 1.35;
            color: rgba(255,255,255,0.78);
        }
        .speech-benefit {
            display: block;
            margin-top: 3px;
            font-size: 10.5px;
            font-variant-numeric: tabular-nums;
            font-weight: 600;
            color: #97edc6;
        }
        .speech-benefit .cpu { color: #e0e7f2; margin-left: 9px; }
        .speech-price { color: #b7d8ff; }
        .glossary { font-size: 11px; line-height: 1.4; scroll-margin-block: 10px; }
        .glossary p { margin: 6px 1px; color: #e0e7f2; }
        .glossary textarea {
            display: block;
            box-sizing: border-box;
            width: 100%;
            height: 110px;
            margin: 6px 0;
            resize: none;
            background: rgba(0,0,0,.35);
            color: white;
            padding: 6px;
            border: 1px solid rgba(255,255,255,.28);
            border-radius: 5px;
            font-size: 12px;
            line-height: 1.4;
            cursor: text;
            user-select: text;
        }
        .glossary [role="alert"] { color: #ffc2b3; }
        .glossary [role="status"] { color: #97edc6; }
        .glossary .save-terms { background: #18684f; }
        .speech-option {
            display: grid;
            grid-template-columns: 17px minmax(0, 1fr) auto;
            padding-inline: 5px;
        }
        .speech-option::before { grid-area: 1 / 1 / 4 / 2; }
        .speech-option .speech-benefit,
        .speech-option small { grid-column: 2 / -1; }
        .speech-option .model-status,
        .speech-option .install-progress { grid-area: 1 / 3; margin-left: 4px; }
        .speech-option .install-progress { width: 42px; }
        .model-status { 
            font-size: 9px; 
            color: rgba(255,255,255,0.6); 
            margin-left: 8px; 
        }
        .model-status.installed { color: rgba(0, 255, 0, 0.8); }
        .model-status.not-installed { color: rgba(255, 200, 0, 0.8); }
        .install-progress {
            flex: 1;
            height: 4px;
            background: rgba(255,255,255,0.1);
            border-radius: 2px;
            margin-left: 8px;
            overflow: hidden;
        }
        .install-progress-bar {
            height: 100%;
            background: rgba(0, 122, 255, 0.8);
            transition: width 0.3s ease;
        }
        
        /* Dropdown styles */
        select.model-dropdown {
            background: rgba(0,0,0,0.2);
            color: white;
            cursor: pointer;
        }
        
        select.model-dropdown option {
            background: #1a1a1a;
            color: white;
        }
        
        select.model-dropdown option:disabled {
            color: rgba(255,255,255,0.4);
        }
            
        /* ────────────────[ GLASS BYPASS ]─────────────── */
        :host-context(body.has-glass) {
            animation: none !important;
            transition: none !important;
            transform: none !important;
            will-change: auto !important;
        }

        :host-context(body.has-glass) * {
            background: transparent !important;
            filter: none !important;
            backdrop-filter: none !important;
            box-shadow: none !important;
            outline: none !important;
            border: none !important;
            border-radius: 0 !important;
            transition: none !important;
            animation: none !important;
        }

        :host-context(body.has-glass) .settings-container::before {
            display: none !important;
        }
    `;


    //////// after_modelStateService ////////
    static properties = {
        glossaryOpen: { state: true },
        glossaryDraft: { state: true },
        glossaryBusy: { state: true },
        glossaryError: { state: true },
        glossarySaved: { state: true },
        savingLanguage: { type: Boolean, state: true },
        languageSaveError: { type: Boolean, state: true },
        shortcuts: { type: Object, state: true },
        isLoading: { type: Boolean, state: true },
        isContentProtectionOn: { type: Boolean, state: true },
        saving: { type: Boolean, state: true },
        providerConfig: { type: Object, state: true },
        apiKeys: { type: Object, state: true },
        availableLlmModels: { type: Array, state: true },
        availableSttModels: { type: Array, state: true },
        selectedAsk: { type: String, state: true },
        selectedSummary: { type: String, state: true },
        selectedStt: { type: String, state: true },
        visibleLlmRole: { type: String },
        isSttListVisible: { type: Boolean },
        presets: { type: Array, state: true },
        selectedPresetId: { type: String, state: true },
        presetError: { type: String, state: true },
        showPresets: { type: Boolean, state: true },
        // Ollama related properties
        ollamaStatus: { type: Object, state: true },
        ollamaModels: { type: Array, state: true },
        installingModels: { type: Object, state: true },
        // Whisper related properties
        whisperModels: { type: Array, state: true },
        askResponseFontSize: { type: Number, state: true },
    };
    //////// after_modelStateService ////////

    constructor() {
        super();
        this.savingLanguage = false;
        this.languageSaveError = false;
        //////// after_modelStateService ////////
        this.shortcuts = {};
        this.apiKeys = { openai: '', gemini: '', anthropic: '', whisper: '' };
        this.providerConfig = {};
        this.isLoading = true;
        this.isContentProtectionOn = true;
        this.saving = false;
        this.availableLlmModels = [];
        this.availableSttModels = [];
        this.selectedAsk = null;
        this.selectedSummary = null;
        this.selectedStt = null;
        this.visibleLlmRole = '';
        this.isSttListVisible = false;
        this.presets = [];
        this.selectedPresetId = null;
        this.presetError = '';
        this.showPresets = false;
        // Ollama related
        this.ollamaStatus = { installed: false, running: false };
        this.ollamaModels = [];
        this.installingModels = {}; // { modelName: progress }
        // Whisper related
        this.whisperModels = [];
        this.whisperProgressTracker = null; // Will be initialized when needed
        this.askResponseFontSize = 14;
        this.handleFontSizeChange = this.handleFontSizeChange.bind(this);
        if (window.api?.settingsView?.getFontSize) {
            window.api.settingsView.getFontSize().then(size => {
                this.askResponseFontSize = size;
            });
        }
        this.loadInitialData();
        //////// after_modelStateService ////////
    }

    async loadLocalAIStatus() {
        try {
            // Load Ollama status
            const ollamaStatus = await window.api.settingsView.getOllamaStatus();
            if (ollamaStatus?.success) {
                this.ollamaStatus = { installed: ollamaStatus.installed, running: ollamaStatus.running };
                this.ollamaModels = ollamaStatus.models || [];
            }
            
            // Load Whisper models status only if Whisper is enabled
            if (this.apiKeys?.whisper === 'local') {
                const whisperModelsResult = await window.api.settingsView.getWhisperInstalledModels();
                if (whisperModelsResult?.success) {
                    const installedWhisperModels = whisperModelsResult.models;
                    if (this.providerConfig?.whisper) {
                        this.providerConfig.whisper.sttModels.forEach(m => {
                            const installedInfo = installedWhisperModels.find(i => i.id === m.id);
                            if (installedInfo) {
                                m.installed = installedInfo.installed;
                            }
                        });
                    }
                }
            }
            
            // Trigger UI update
            this.requestUpdate();
        } catch (error) {
            console.error('Error loading LocalAI status:', error);
        }
    }

    //////// after_modelStateService ////////
    async loadInitialData() {
        if (!window.api) return;
        this.isLoading = true;
        try {
            // Load essential data first
            const [modelSettings, presets, contentProtection, shortcuts, selectedPresetId] = await Promise.all([
                window.api.settingsView.getModelSettings(), // Facade call
                window.api.settingsView.getPresets(),
                window.api.settingsView.getContentProtectionStatus(),
                window.api.settingsView.getCurrentShortcuts(),
                window.api.settingsView.getSelectedPresetId()
            ]);
            
            
            if (modelSettings.success) {
                const { config, storedKeys, availableLlm, availableStt, selectedModels } = modelSettings.data;
                this.providerConfig = config;
                this.apiKeys = storedKeys;
                this.availableLlmModels = availableLlm;
                this.availableSttModels = availableStt;
                this.selectedAsk = selectedModels.ask;
                this.selectedSummary = selectedModels.summary;
                this.selectedStt = selectedModels.stt;
            }

            this.presets = presets || [];
            this.isContentProtectionOn = contentProtection;
            this.shortcuts = shortcuts || {};
            this.selectedPresetId = selectedPresetId;

            // Load LocalAI status asynchronously to improve initial load time
            this.loadLocalAIStatus();
        } catch (error) {
            console.error('Error loading initial settings data:', error);
        } finally {
            this.isLoading = false;
        }
    }


    async handleSaveKey(provider) {
        // For Ollama, we need to ensure it's ready first
        if (provider === 'ollama') {
        this.saving = true;
            
            // First ensure Ollama is installed and running
            const ensureResult = await window.api.settingsView.ensureOllamaReady();
            if (!ensureResult.success) {
                alert(`Failed to setup Ollama: ${ensureResult.error}`);
                this.saving = false;
                return;
            }
            
            // Now validate (which will check if service is running)
            const result = await window.api.settingsView.validateKey({ provider, key: 'local' });
            
            if (result.success) {
                await this.refreshModelData();
                await this.refreshOllamaStatus();
            } else {
                alert(`Failed to connect to Ollama: ${result.error}`);
            }
            this.saving = false;
            return;
        }
        
        if (provider === 'whisper') {
            this.saving = true;
            try {
                const result = await window.api.settingsView.validateKey({ provider, key: 'local' });
                if (!result.success) throw new Error(result.error);
                await this.refreshModelData();
                await this.loadLocalAIStatus();
            } catch (error) {
                alert(`Failed to enable Whisper: ${error.message}`);
            } finally {
                this.saving = false;
            }
            return;
        }

        const input = this.shadowRoot.querySelector(`#key-input-${provider}`);
        if (!input) return;
        const key = input.value;
        this.saving = true;
        const result = await window.api.settingsView.validateKey({ provider, key });
        
        if (result.success) {
            await this.refreshModelData();
        } else {
            alert(`Failed to save ${provider} key: ${result.error}`);
            input.value = this.apiKeys[provider] || '';
        }
        this.saving = false;
    }
    
    async handleClearKey(provider) {
        console.log(`[SettingsView] handleClearKey: ${provider}`);
        this.saving = true;
        await window.api.settingsView.removeApiKey(provider);
        this.apiKeys = { ...this.apiKeys, [provider]: '' };
        await this.refreshModelData();
        this.saving = false;
    }

    async refreshModelData() {
        const [availableLlm, availableStt, selected, storedKeys] = await Promise.all([
            window.api.settingsView.getAvailableModels({ type: 'llm' }),
            window.api.settingsView.getAvailableModels({ type: 'stt' }),
            window.api.settingsView.getSelectedModels(),
            window.api.settingsView.getAllKeys()
        ]);
        this.availableLlmModels = availableLlm;
        this.availableSttModels = availableStt;
        this.selectedAsk = selected.ask;
        this.selectedSummary = selected.summary;
        this.selectedStt = selected.stt;
        this.apiKeys = storedKeys;
        this.requestUpdate();
    }
    
    async toggleGlossary() {
        this.glossaryOpen = !this.glossaryOpen;
        if (!this.glossaryOpen) return;
        this.glossarySaved = false;
        this.glossaryError = '';
        if (this.glossaryDraft === undefined) {
            this.glossaryBusy = true;
            try {
                this.glossaryDraft = (await window.api.settingsView.getSpeechKeywords()).join(', ');
            } catch {
                this.glossaryError = 'Could not load the glossary. Close it and try again.';
            } finally {
                this.glossaryBusy = false;
            }
        }
        await this.updateComplete;
        this.shadowRoot.querySelector('.glossary')?.scrollIntoView({ block: 'nearest' });
    }

    editGlossary(text) {
        this.glossaryDraft = text;
        this.glossaryError = '';
        this.glossarySaved = false;
    }

    async saveGlossary() {
        this.glossaryError = '';
        this.glossarySaved = false;
        this.glossaryBusy = true;
        try {
            const terms = parseKeywords(this.glossaryDraft);
            const saved = await window.api.settingsView.setSpeechKeywords(terms);
            this.glossaryDraft = saved.join(', ');
            this.glossarySaved = true;
        } catch (error) {
            this.glossaryError = error instanceof RangeError || error instanceof TypeError
                ? 'Use up to 50 terms, 64 characters each. Remove < and >.'
                : 'Could not save the glossary. Try again.';
        } finally {
            this.glossaryBusy = false;
            await this.updateComplete;
            this.shadowRoot.querySelector('.glossary')?.scrollIntoView({ block: 'nearest' });
        }
    }

    renderGlossary() {
        return html`
            <div class="glossary">
                <button class="settings-button full-width" type="button" aria-expanded=${String(!!this.glossaryOpen)}
                    @click=${this.toggleGlossary}>${t('OpenAI speech glossary')} ${this.glossaryOpen ? '▴' : '▾'}</button>
                ${this.glossaryOpen ? html`
                    <p>${t('Russian + English. Only OpenAI transcription receives these terms. Separate with commas or new lines. Clear and save to turn hints off.')}</p>
                    ${this.glossaryDraft !== undefined ? html`
                        <textarea aria-label=${t('OpenAI speech glossary')} spellcheck="false" ?disabled=${this.glossaryBusy}
                            .value=${this.glossaryDraft} @input=${e => this.editGlossary(e.target.value)}></textarea>
                        <div class="key-buttons">
                            <button class="settings-button reset-terms" ?disabled=${this.glossaryBusy}
                                @click=${() => this.editGlossary(defaultKeywords.join(', '))}>${t('Defaults')}</button>
                            <button class="settings-button save-terms" ?disabled=${this.glossaryBusy} @click=${this.saveGlossary}>${t('Save')}</button>
                        </div>
                    ` : ''}
                    ${this.glossaryError ? html`<p role="alert">${t(this.glossaryError)}</p>` : ''}
                    ${this.glossarySaved ? html`<p role="status">${t('Saved for the next transcription session.')}</p>` : ''}
                ` : ''}
            </div>
        `;
    }

    async toggleModelList(type) {
        const isOpen = type === 'stt' ? this.isSttListVisible : this.visibleLlmRole === type;
        if (!isOpen) {
            this.saving = true;
            try {
                await this.refreshModelData();
            } finally {
                this.saving = false;
            }
        }
        this.isSttListVisible = type === 'stt' && !isOpen;
        this.visibleLlmRole = type !== 'stt' && !isOpen ? type : '';
        this.requestUpdate();
        if (this.isSttListVisible) {
            await this.updateComplete;
            this.shadowRoot.querySelector('.speech-list')?.parentElement.scrollIntoView({ block: 'nearest' });
        }
    }
    
    async selectModel(type, modelId) {
        // Check if this is an Ollama model that needs to be installed
        const provider = this.getProviderForModel(type === 'stt' ? 'stt' : 'llm', modelId);
        if (provider === 'ollama') {
            const ollamaModel = this.ollamaModels.find(m => m.name === modelId);
            if (ollamaModel && !ollamaModel.installed && !ollamaModel.installing) {
                // Need to install the model first
                await this.installOllamaModel(modelId);
                return;
            }
        }
        
        if (type === 'stt' && requiresTurbo(modelId)) {
            if (this.installingModels[defaultWhisperModel] !== undefined) return;
            const turbo = this.providerConfig.whisper.sttModels.find(m => m.id === defaultWhisperModel);
            if (!turbo?.installed) {
                await this.downloadWhisperModel(defaultWhisperModel, modelId);
                return;
            }
        }

        // Check if this is a Whisper model that needs to be downloaded
        if (provider === 'whisper' && type === 'stt') {
            if (this.installingModels[modelId] !== undefined) return;
            const whisperModelInfo = this.providerConfig.whisper.sttModels.find(m => m.id === modelId);
            
            if (whisperModelInfo && !whisperModelInfo.installed) {
                await this.downloadWhisperModel(modelId);
                return;
            }
        }
        
        this.saving = true;
        try {
            const saved = await window.api.settingsView.setSelectedModel({ type, modelId });
            if (!saved) throw new Error('Model is no longer available.');
            if (type === 'ask') this.selectedAsk = modelId;
            if (type === 'summary') this.selectedSummary = modelId;
            if (type === 'stt') this.selectedStt = modelId;
            this.visibleLlmRole = '';
            this.isSttListVisible = false;
        } catch (error) {
            alert(`Could not save model: ${error.message}`);
        } finally {
            this.saving = false;
        }
        this.requestUpdate();
    }
    
    async refreshOllamaStatus() {
        const ollamaStatus = await window.api.settingsView.getOllamaStatus();
        if (ollamaStatus?.success) {
            this.ollamaStatus = { installed: ollamaStatus.installed, running: ollamaStatus.running };
            this.ollamaModels = ollamaStatus.models || [];
        }
    }
    
    async installOllamaModel(modelName) {
        try {
            // Ollama 모델 다운로드 시작
            this.installingModels = { ...this.installingModels, [modelName]: 0 };
            this.requestUpdate();

            // 진행률 이벤트 리스너 설정 - 통합 LocalAI 이벤트 사용
            const progressHandler = (event, data) => {
                if (data.service === 'ollama' && data.model === modelName) {
                    this.installingModels = { ...this.installingModels, [modelName]: data.progress || 0 };
                    this.requestUpdate();
                }
            };

            // 통합 LocalAI 이벤트 리스너 등록
            window.api.settingsView.onLocalAIInstallProgress(progressHandler);

            try {
                const result = await window.api.settingsView.pullOllamaModel(modelName);
                
                if (result.success) {
                    console.log(`[SettingsView] Model ${modelName} installed successfully`);
                    delete this.installingModels[modelName];
                    this.requestUpdate();
                    
                    // 상태 새로고침
                    await this.refreshOllamaStatus();
                    await this.refreshModelData();
                } else {
                    throw new Error(result.error || 'Installation failed');
                }
            } finally {
                // 통합 LocalAI 이벤트 리스너 제거
                window.api.settingsView.removeOnLocalAIInstallProgress(progressHandler);
            }
        } catch (error) {
            console.error(`[SettingsView] Error installing model ${modelName}:`, error);
            delete this.installingModels[modelName];
            this.requestUpdate();
        }
    }
    
    async downloadWhisperModel(modelId, selectAfter = modelId) {
        // Mark as installing
        this.installingModels = { ...this.installingModels, [modelId]: 0 };
        this.requestUpdate();
        
        try {
            // Set up progress listener - 통합 LocalAI 이벤트 사용
            const progressHandler = (event, data) => {
                if (data.service === 'whisper' && data.model === modelId) {
                    this.installingModels = { ...this.installingModels, [modelId]: data.progress || 0 };
                    this.requestUpdate();
                }
            };
            
            window.api.settingsView.onLocalAIInstallProgress(progressHandler);
            
            // Start download
            const result = await window.api.settingsView.downloadWhisperModel(modelId);
            
            if (result.success) {
                // Update the model's installed status
                if (this.providerConfig?.whisper?.sttModels) {
                    const modelInfo = this.providerConfig.whisper.sttModels.find(m => m.id === modelId);
                    if (modelInfo) {
                        modelInfo.installed = true;
                    }
                }
                
                // Remove from installing models
                delete this.installingModels[modelId];
                this.requestUpdate();
                
                // Reload LocalAI status to get fresh data
                await this.loadLocalAIStatus();
                
                // Auto-select the model after download
                if (!requiresTurbo(selectAfter) || this.apiKeys.whisper === 'local') {
                    await this.selectModel('stt', selectAfter);
                }
            } else {
                // Remove from installing models on failure too
                delete this.installingModels[modelId];
                this.requestUpdate();
                alert(`Failed to download Whisper model: ${result.error}`);
            }
            
            // Cleanup
            window.api.settingsView.removeOnLocalAIInstallProgress(progressHandler);
        } catch (error) {
            console.error(`[SettingsView] Error downloading Whisper model ${modelId}:`, error);
            // Remove from installing models on error
            delete this.installingModels[modelId];
            this.requestUpdate();
            alert(`Error downloading ${modelId}: ${error.message}`);
        }
    }
    
    getProviderForModel(type, modelId) {
        for (const [providerId, config] of Object.entries(this.providerConfig)) {
            const models = type === 'llm' ? config.llmModels : config.sttModels;
            if (models?.some(m => m.id === modelId)) {
                return providerId;
            }
        }
        return null;
    }


    //////// after_modelStateService ////////

    async changeInterfaceLanguage(language) {
        if (this.savingLanguage || language === getInterfaceLanguage()) return;
        this.savingLanguage = true;
        this.languageSaveError = false;
        try {
            await window.api.common.setInterfaceLanguage(language);
        } catch {
            this.languageSaveError = true;
        } finally {
            this.savingLanguage = false;
        }
    }

    handleFontSizeChange(e) {
        const size = parseInt(e.target.value, 10);
        this.askResponseFontSize = size;
        window.api?.settingsView?.setFontSize?.(size);
    }

    openShortcutEditor() {
        window.api.settingsView.openShortcutSettingsWindow();
    }

    connectedCallback() {
        super.connectedCallback();
        
        this.setupEventListeners();
        this.setupIpcListeners();
        this.setupWindowResize();
        // Force one height calculation immediately (innerHeight may be 0 at first)
        setTimeout(() => this.updateScrollHeight(), 0);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this.cleanupEventListeners();
        this.cleanupIpcListeners();
        this.cleanupWindowResize();
        
        // Cancel any ongoing Ollama installations when component is destroyed
        const installingModels = Object.keys(this.installingModels);
        if (installingModels.length > 0) {
            installingModels.forEach(modelName => {
                window.api.settingsView.cancelOllamaInstallation(modelName);
            });
        }
    }

    setupEventListeners() {
        this.addEventListener('mouseenter', this.handleMouseEnter);
        this.addEventListener('mouseleave', this.handleMouseLeave);
    }

    cleanupEventListeners() {
        this.removeEventListener('mouseenter', this.handleMouseEnter);
        this.removeEventListener('mouseleave', this.handleMouseLeave);
    }

    setupIpcListeners() {
        if (!window.api) return;
        
        
        this._settingsUpdatedListener = (event, settings) => {
            console.log('[SettingsView] Received settings-updated');
            this.settings = settings;
            this.selectedPresetId = settings.selectedPresetId || null;
            this.requestUpdate();
        };

        // 프리셋 업데이트 리스너 추가
        this._presetsUpdatedListener = async (event) => {
            console.log('[SettingsView] Received presets-updated, refreshing presets');
            try {
                const presets = await window.api.settingsView.getPresets();
                this.presets = presets || [];
                
                this.selectedPresetId = await window.api.settingsView.getSelectedPresetId();
                this.requestUpdate();
            } catch (error) {
                console.error('[SettingsView] Failed to refresh presets:', error);
            }
        };
        this._shortcutListener = (event, keybinds) => {
            console.log('[SettingsView] Received updated shortcuts:', keybinds);
            this.shortcuts = keybinds;
        };
        
        window.api.settingsView.onSettingsUpdated(this._settingsUpdatedListener);
        window.api.settingsView.onPresetsUpdated(this._presetsUpdatedListener);
        window.api.settingsView.onShortcutsUpdated(this._shortcutListener);
    }

    cleanupIpcListeners() {
        if (!window.api) return;
        
        if (this._settingsUpdatedListener) {
            window.api.settingsView.removeOnSettingsUpdated(this._settingsUpdatedListener);
        }
        if (this._presetsUpdatedListener) {
            window.api.settingsView.removeOnPresetsUpdated(this._presetsUpdatedListener);
        }
        if (this._shortcutListener) {
            window.api.settingsView.removeOnShortcutsUpdated(this._shortcutListener);
        }
    }

    setupWindowResize() {
        this.resizeHandler = () => {
            this.requestUpdate();
            this.updateScrollHeight();
        };
        window.addEventListener('resize', this.resizeHandler);
        
        // Initial setup
        setTimeout(() => this.updateScrollHeight(), 100);
    }

    cleanupWindowResize() {
        if (this.resizeHandler) {
            window.removeEventListener('resize', this.resizeHandler);
        }
    }

    updateScrollHeight() {
        // Electron 일부 시점에서 window.innerHeight 가 0 으로 보고되는 버그 보호
        const rawHeight = window.innerHeight || (window.screen ? window.screen.height : 0);
        const MIN_HEIGHT = 300; // 최소 보장 높이
        const maxHeight = Math.max(MIN_HEIGHT, rawHeight);

        this.style.maxHeight = `${maxHeight}px`;

        const container = this.shadowRoot?.querySelector('.settings-container');
        if (container) {
            container.style.maxHeight = `${maxHeight}px`;
        }
    }

    handleMouseEnter = () => {
        window.api.settingsView.cancelHideSettingsWindow();
        // Recalculate height in case it was set to 0 before
        this.updateScrollHeight();
    }

    handleMouseLeave = () => {
        window.api.settingsView.hideSettingsWindow();
    }


    getMainShortcuts() {
        return [
            { name: 'Show / Hide', accelerator: this.shortcuts.toggleVisibility },
            { name: 'Listen / Stop', accelerator: this.shortcuts.toggleListen },
            { name: 'Ask without screenshot', accelerator: this.shortcuts.nextStep },
            { name: 'Ask with screenshot', accelerator: this.shortcuts.askWithScreenshot },
            { name: 'Scroll Up Response', accelerator: this.shortcuts.scrollUp },
            { name: 'Scroll Down Response', accelerator: this.shortcuts.scrollDown },
        ];
    }

    renderShortcutKeys(accelerator) {
        if (!accelerator) return html`N/A`;
        
        const keyMap = {
            'Cmd': '⌘', 'Command': '⌘', 'Ctrl': '⌃', 'Alt': '⌥', 'Shift': '⇧', 'Enter': '↵',
            'Up': '↑', 'Down': '↓', 'Left': '←', 'Right': '→'
        };

        // scrollDown/scrollUp의 특수 처리
        if (accelerator.includes('↕')) {
            const keys = accelerator.replace('↕','').split('+');
            keys.push('↕');
             return html`${keys.map(key => html`<span class="shortcut-key">${keyMap[key] || key}</span>`)}`;
        }

        const keys = accelerator.split('+');
        return html`${keys.map(key => html`<span class="shortcut-key">${keyMap[key] || key}</span>`)}`;
    }

    togglePresets() {
        this.showPresets = !this.showPresets;
    }

    async handlePresetSelect(preset) {
        if (this.saving) return;
        this.saving = true;
        this.presetError = '';
        try {
            const id = preset.id === this.selectedPresetId ? null : preset.id;
            this.selectedPresetId = await window.api.settingsView.setSelectedPresetId(id);
        } catch {
            this.presetError = 'Could not save your preset selection.';
        } finally {
            this.saving = false;
        }
    }

    handleMoveLeft() {
        console.log('Move Left clicked');
        window.api.settingsView.moveWindowStep('left');
    }

    handleMoveRight() {
        console.log('Move Right clicked');
        window.api.settingsView.moveWindowStep('right');
    }

    async handlePersonalize() {
        console.log('Personalize clicked');
        try {
            await window.api.settingsView.openPersonalizePage();
        } catch (error) {
            console.error('Failed to open personalize page:', error);
        }
    }

    async handleToggleInvisibility() {
        console.log('Toggle Invisibility clicked');
        this.isContentProtectionOn = await window.api.settingsView.toggleContentProtection();
        this.requestUpdate();
    }

    async handleSaveApiKey() {
        const input = this.shadowRoot.getElementById('api-key-input');
        if (!input || !input.value) return;

        const newApiKey = input.value;
        try {
            const result = await window.api.settingsView.saveApiKey(newApiKey);
            if (result.success) {
                console.log('API Key saved successfully via IPC.');
                this.apiKey = newApiKey;
                this.requestUpdate();
            } else {
                 console.error('Failed to save API Key via IPC:', result.error);
            }
        } catch(e) {
            console.error('Error invoking save-api-key IPC:', e);
        }
    }

    handleQuit() {
        console.log('Quit clicked');
        window.api.settingsView.quitApplication();
    }


    async handleOllamaShutdown() {
        console.log('[SettingsView] Shutting down Ollama service...');
        
        if (!window.api) return;
        
        try {
            // Show loading state
            this.ollamaStatus = { ...this.ollamaStatus, running: false };
            this.requestUpdate();
            
            const result = await window.api.settingsView.shutdownOllama(false); // Graceful shutdown
            
            if (result.success) {
                console.log('[SettingsView] Ollama shut down successfully');
                // Refresh status to reflect the change
                await this.refreshOllamaStatus();
            } else {
                console.error('[SettingsView] Failed to shutdown Ollama:', result.error);
                // Restore previous state on error
                await this.refreshOllamaStatus();
            }
        } catch (error) {
            console.error('[SettingsView] Error during Ollama shutdown:', error);
            // Restore previous state on error
            await this.refreshOllamaStatus();
        }
    }

    //////// after_modelStateService ////////
    render() {
        if (this.isLoading) {
            return html`
                <div class="settings-container">
                    <div class="loading-state">
                        <div class="loading-spinner"></div>
                        <span>${t("Loading...")}</span>
                    </div>
                </div>
            `;
        }


        const localServices = html`
            <div class="api-key-section">
                ${this.providerConfig.ollama ? html`
            <div class="provider-key-group">
                <label>${this.providerConfig.ollama.name} ${t("(Local)")}</label>
                ${this.ollamaStatus.installed && this.ollamaStatus.running ? html`
                    <div style="padding: 8px; background: rgba(0,255,0,0.1); border-radius: 4px; font-size: 11px; color: rgba(0,255,0,0.8);">
                        ${t("✓ Ollama is running")}
                    </div>
                    <button class="settings-button full-width danger" @click=${this.handleOllamaShutdown}>
                        ${t("Stop Ollama Service")}
                    </button>
                ` : this.ollamaStatus.installed ? html`
                    <div style="padding: 8px; background: rgba(255,200,0,0.1); border-radius: 4px; font-size: 11px; color: rgba(255,200,0,0.8);">
                        ${t("⚠ Ollama installed but not running")}
                    </div>
                    <button class="settings-button full-width" @click=${() => this.handleSaveKey('ollama')}>
                        ${t("Start Ollama")}
                    </button>
                ` : html`
                    <div style="padding: 8px; background: rgba(255,100,100,0.1); border-radius: 4px; font-size: 11px; color: rgba(255,100,100,0.8);">
                        ${t("✗ Ollama not installed")}
                    </div>
                    <button class="settings-button full-width" @click=${() => this.handleSaveKey('ollama')}>
                        ${t("Install & Setup Ollama")}
                    </button>
                `}
            </div>
        ` : ''}
                ${this.providerConfig.whisper ? html`
            <div class="provider-key-group">
                <label>${this.providerConfig.whisper.name} ${t("(Local STT)")}</label>
                ${this.apiKeys.whisper === 'local' ? html`
                    <div style="padding: 8px; background: rgba(0,255,0,0.1); border-radius: 4px; font-size: 11px; color: rgba(0,255,0,0.8); margin-bottom: 8px;">
                        ${t("✓ Whisper is enabled")}
                    </div>
                    <button class="settings-button full-width danger" @click=${() => this.handleClearKey('whisper')}>
                        ${t("Disable Whisper")}
                    </button>
                ` : html`
                    <button class="settings-button full-width" @click=${() => this.handleSaveKey('whisper')}>
                        ${t("Enable Whisper STT")}
                    </button>
                    <small>${t("Enable Whisper to choose Hybrid or Smart Hybrid.")}</small>
                `}
            </div>
        ` : ''}
            </div>
        `;

        const apiKeyManagementHTML = html`
            <div class="api-key-section">
                ${Object.entries(this.providerConfig)
                    .filter(([id, config]) => id !== 'ollama' && id !== 'whisper' && id !== 'tinyasr' && !id.includes('-glass'))
                    .map(([id, config]) => {
                        // Regular providers
                        return html`
                        <div class="provider-key-group">
                            <label for="key-input-${id}">${config.name} ${t("API Key")}</label>
                            <input type="password" id="key-input-${id}"
                                placeholder=${`${t('Enter API key for')} ${config.name}`}
                                .value=${this.apiKeys[id] || ''}
                            >
                            <div class="key-buttons">
                               <button class="settings-button" @click=${() => this.handleSaveKey(id)} >${t("Save")}</button>
                               <button class="settings-button danger" @click=${() => this.handleClearKey(id)}>${t("Clear")}</button>
                            </div>
                        </div>
                        `;
                    })}
            </div>
        `;
        
        const getModelName = (type, id) => {
            const models = type === 'llm' ? this.availableLlmModels : this.availableSttModels;
            const model = models.find(m => m.id === id);
            return model ? t(model.name) : id;
        }

        const compareSpeech = this.isSttListVisible && this.availableSttModels.filter(model => speechComparison(model.id)).length > 1;
        const renderLlmSelection = (role, label, selected) => html`
                <div class="model-select-group">
                    <label>${t(label)}: <strong>${getModelName('llm', selected) || t('Not Set')}</strong></label>
                    <button class="settings-button full-width" @click=${() => this.toggleModelList(role)} ?disabled=${this.saving || this.availableLlmModels.length === 0}>
                        ${t('Change ' + label)}
                    </button>
                    ${this.visibleLlmRole === role ? html`
                        <div class="model-list">
                            ${this.availableLlmModels.map(model => {
                                const isOllama = this.getProviderForModel('llm', model.id) === 'ollama';
                                const ollamaModel = isOllama ? this.ollamaModels.find(m => m.name === model.id) : null;
                                const isInstalling = this.installingModels[model.id] !== undefined;
                                const installProgress = this.installingModels[model.id] || 0;
                                
                                return html`
                                    <div class="model-item ${selected === model.id ? 'selected' : ''}"
                                         aria-current=${selected === model.id ? 'true' : 'false'}
                                         @click=${() => this.selectModel(role, model.id)}>
                                        <span>${model.name}</span>
                                        ${isOllama ? html`
                                            ${isInstalling ? html`
                                                <div class="install-progress">
                                                    <div class="install-progress-bar" style="width: ${installProgress}%"></div>
                                </div>
                                            ` : ollamaModel?.installed ? html`
                                                <span class="model-status installed">${t("Installed")}</span>
                                            ` : html`
                                                <span class="model-status not-installed">${t("Click to install")}</span>
                                            `}
                                        ` : ''}
                                    </div>
                                `;
                            })}
                        </div>
                    ` : ''}
                </div>
        `;

        const modelSelectionHTML = html`
            <div class="model-selection-section">
                ${renderLlmSelection('summary', 'Summary model', this.selectedSummary)}
                ${renderLlmSelection('ask', 'Ask model', this.selectedAsk)}
                <div class="model-select-group">
                    <label>${t("STT Model:")} <strong>${getModelName('stt', this.selectedStt) || t('Not Set')}</strong></label>
                    <button class="settings-button full-width" @click=${() => this.toggleModelList('stt')} ?disabled=${this.saving || this.availableSttModels.length === 0}>
                        ${t("Change STT Model")}
                    </button>
                    ${this.isSttListVisible ? html`
                        <div class="model-list speech-list">
                            ${compareSpeech ? html`<div class="speech-note">${t('Word accuracy · 235 words')}<br>${t('CPU time vs TinyASR Fast')}<br>${t('40 synthetic phrases · M1 Pro')}</div>` : ''}
                            ${this.availableSttModels.map(model => {
                                const isHybrid = requiresTurbo(model.id);
                                const asset = isHybrid ? defaultWhisperModel : model.id;
                                const isWhisper = isHybrid || this.getProviderForModel('stt', model.id) === 'whisper';
                                const whisperModel = isWhisper && this.providerConfig?.whisper?.sttModels 
                                    ? this.providerConfig.whisper.sttModels.find(m => m.id === asset)
                                    : null;
                                const isInstalling = this.installingModels[asset] !== undefined;
                                const installProgress = this.installingModels[asset] || 0;
                                const hint = model.description;
                                const benefit = compareSpeech && speechComparison(model.id);
                                const hourly = twoChannelHour(model.id);
                                const price = hourly && (getInterfaceLanguage() === 'ru' ? hourly.replace('.', ',') : hourly);
                                return html`
                                    <div class="model-item ${benefit || price ? 'speech-option' : ''} ${this.selectedStt === model.id ? 'selected' : ''}"
                                         data-model=${model.id}
                                         aria-current=${this.selectedStt === model.id ? 'true' : 'false'}
                                         @click=${() => this.selectModel('stt', model.id)}>
                                        <span>${t(model.name)}${!benefit && hint ? html`<small>${t(hint)}</small>` : ''}</span>
                                        ${benefit ? html`
                                            <span class="speech-benefit">
                                                <span title=${t('100% minus the word error rate, including substitutions, insertions and deletions.')}>
                                                    ${t('Correct')} ${benefit.accuracy.toLocaleString(getInterfaceLanguage(), { minimumFractionDigits: 1 })}%
                                                </span><span class="cpu">CPU ${benefit.cpu > 0 ? '+' : benefit.cpu < 0 ? '−' : ''}${Math.abs(benefit.cpu)}%</span>
                                            </span>
                                            ${hint ? html`<small>${t(hint)}</small>` : ''}
                                            ${benefit.turboRatio ? html`<small class="versus-turbo">${t('≈ {ratio}× the CPU time of Turbo').replace('{ratio}', benefit.turboRatio)}</small>` : ''}
                                        ` : ''}
                                        ${price ? html`
                                            <span class="speech-benefit speech-price">${t('≈ ${price}/h for both channels').replace('{price}', price)}</span>
                                            ${model.id === 'nova-3' ? html`<small>${t('One language · promo rate')}</small>` : ''}
                                        ` : ''}
                                        ${isWhisper ? html`
                                            ${isInstalling ? html`
                                                <div class="install-progress">
                                                    <div class="install-progress-bar" style="width: ${installProgress}%"></div>
                                                </div>
                                            ` : whisperModel?.installed ? html`
                                                <span class="model-status installed">${t("Installed")}</span>
                                            ` : html`
                                                <span class="model-status not-installed">${t(isHybrid ? 'Download · 575 MB' : 'Not Installed')}</span>
                                            `}
                                        ` : ''}
                                    </div>
                                `;
                            })}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;

        return html`
            <div class="settings-container">
                <div class="header-section">
                    <h1 class="app-title">Razor</h1>
                    <div class="invisibility-icon ${this.isContentProtectionOn ? 'visible' : ''}" title=${t("Invisibility is On")}>
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M9.785 7.41787C8.7 7.41787 7.79 8.19371 7.55667 9.22621C7.0025 8.98704 6.495 9.05121 6.11 9.22037C5.87083 8.18204 4.96083 7.41787 3.88167 7.41787C2.61583 7.41787 1.58333 8.46204 1.58333 9.75121C1.58333 11.0404 2.61583 12.0845 3.88167 12.0845C5.08333 12.0845 6.06333 11.1395 6.15667 9.93787C6.355 9.79787 6.87417 9.53537 7.51 9.94954C7.615 11.1454 8.58333 12.0845 9.785 12.0845C11.0508 12.0845 12.0833 11.0404 12.0833 9.75121C12.0833 8.46204 11.0508 7.41787 9.785 7.41787ZM3.88167 11.4195C2.97167 11.4195 2.2425 10.6729 2.2425 9.75121C2.2425 8.82954 2.9775 8.08287 3.88167 8.08287C4.79167 8.08287 5.52083 8.82954 5.52083 9.75121C5.52083 10.6729 4.79167 11.4195 3.88167 11.4195ZM9.785 11.4195C8.875 11.4195 8.14583 10.6729 8.14583 9.75121C8.14583 8.82954 8.875 8.08287 9.785 8.08287C10.695 8.08287 11.43 8.82954 11.43 9.75121C11.43 10.6729 10.6892 11.4195 9.785 11.4195ZM12.6667 5.95954H1V6.83454H12.6667V5.95954ZM8.8925 1.36871C8.76417 1.08287 8.4375 0.931207 8.12833 1.03037L6.83333 1.46204L5.5325 1.03037L5.50333 1.02454C5.19417 0.93704 4.8675 1.10037 4.75083 1.39787L3.33333 5.08454H10.3333L8.91 1.39787L8.8925 1.36871Z" fill="white"/>
                        </svg>
                    </div>
                </div>

                <div class="buttons-section">
                    <button class="settings-button full-width" @click=${() => window.api.settingsView.openMeetingNotesPage()}>
                        <span>${t("Meeting Notes")}</span>
                    </button>
                    
                    <div class="move-buttons">
                        <button class="settings-button half-width" @click=${this.handleMoveLeft}>
                            <span>${t("Move Left")}</span>
                        </button>
                        <button class="settings-button half-width" @click=${this.handleMoveRight}>
                            <span>${t("Move Right")}</span>
                        </button>
                    </div>
                    
                    <button class="settings-button full-width" @click=${this.handleToggleInvisibility}>
                        <span>${t(this.isContentProtectionOn ? 'Disable Invisibility' : 'Enable Invisibility')}</span>
                    </button>
                </div>

                <div class="preset-section">
                    <button type="button" class="preset-header" aria-expanded=${this.showPresets ? 'true' : 'false'}
                            aria-controls="preset-list" @click=${this.togglePresets}>
                        <span class="preset-title">
                            ${t("My Presets")}
                            <span class="preset-count">(${this.presets.length})</span>
                        </span>
                        <span class="preset-toggle" aria-hidden="true">
                            ${this.showPresets ? '▼' : '▶'}
                        </span>
                    </button>
                    
                    ${this.presetError ? html`<p role="alert">${t(this.presetError)}</p>` : ''}
                    <div id="preset-list" class="preset-list ${this.showPresets ? '' : 'hidden'}">
                        ${this.presets.length === 0 ? html`
                            <div class="no-presets-message">
                                ${t("No presets available.")}<br>
                                <span class="web-link" @click=${this.handlePersonalize}>
                                    ${t("Create your first preset")}
                                </span>
                            </div>
                        ` : this.presets.map(preset => html`
                            <button type="button" aria-pressed=${this.selectedPresetId === preset.id} ?disabled=${this.saving}
                                 title=${t(this.selectedPresetId === preset.id ? 'Click to turn off this preset' : 'Use for meeting summaries and Ask')}
                                 class="preset-item ${this.selectedPresetId === preset.id ? 'selected' : ''}"
                                 @click=${() => this.handlePresetSelect(preset)}>
                                <span class="preset-name">${preset.is_default ? t(preset.title) : preset.title}</span>
                                ${this.selectedPresetId === preset.id ? html`<span class="preset-status">${t("✓ Selected")}</span>` : ''}
                            </button>
                        `)}
                    </div>
                </div>

                <div class="appearance-section" style="border-top: 1px solid rgba(255, 255, 255, 0.1); padding-top: 6px; margin-top: 6px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; margin-bottom: 4px;">
                        <span>${t("Response Font Size")}</span>
                        <span>${this.askResponseFontSize}px</span>
                    </div>
                    <input
                        type="range"
                        min="11"
                        max="24"
                        step="1"
                        .value=${this.askResponseFontSize}
                        @input=${this.handleFontSizeChange}
                        style="width: 100%;"
                    />
                </div>


                ${localServices}
                ${modelSelectionHTML}
                ${this.renderGlossary()}
                ${apiKeyManagementHTML}

                <fieldset class="language-section">
                    <legend>${t('Interface language')}</legend>
                    <div class="language-options">
                        ${[['en', 'English'], ['ru', 'Русский']].map(([code, name]) => html`
                            <button type="button" class="settings-button half-width" lang=${code}
                                    aria-pressed=${getInterfaceLanguage() === code ? 'true' : 'false'}
                                    ?disabled=${this.savingLanguage} @click=${() => this.changeInterfaceLanguage(code)}>
                                ${getInterfaceLanguage() === code ? html`<span aria-hidden="true">✓&nbsp;</span>` : ''}${name}
                            </button>
                        `)}
                    </div>
                    ${this.languageSaveError ? html`<p role="alert">${t('Could not save the language. Try again.')}</p>` : ''}
                </fieldset>

                <div class="shortcuts-section">
                    ${this.getMainShortcuts().map(shortcut => html`
                        <div class="shortcut-item">
                            <span class="shortcut-name">${t(shortcut.name)}</span>
                            <div class="shortcut-keys">
                                ${this.renderShortcutKeys(shortcut.accelerator)}
                            </div>
                        </div>
                    `)}
                </div>

                <div class="buttons-section" style="border-top: 1px solid rgba(255, 255, 255, 0.1); padding-top: 6px; margin-top: 6px;">
                    <button class="settings-button full-width" @click=${this.openShortcutEditor}>
                        ${t("Edit Shortcuts")}
                    </button>
                </div>

                <div class="buttons-section">
                    <div class="bottom-buttons">
                        <button class="settings-button full-width danger" @click=${this.handleQuit}>
                            <span>${t("Quit")}</span>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }
    //////// after_modelStateService ////////
}

customElements.define('settings-view', SettingsView);

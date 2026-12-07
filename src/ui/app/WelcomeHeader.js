import './LocalModelSetup.js';
import { html, css } from '../assets/lit-core-2.7.4.min.js';
import { t, LocalizedElement } from '../i18n/language.js';

export class WelcomeHeader extends LocalizedElement {
    static styles = css`
        :host {
            display: block;
            max-height: 100vh;
            overflow-y: auto;
            font-family:
                'Inter',
                -apple-system,
                BlinkMacSystemFont,
                'Segoe UI',
                Roboto,
                sans-serif;
        }
        .container {
            width: 100%;
            box-sizing: border-box;
            height: auto;
            padding: 24px 16px;
            background: rgba(0, 0, 0, 0.64);
            box-shadow: 0px 0px 0px 1.5px rgba(255, 255, 255, 0.64) inset;
            border-radius: 16px;
            flex-direction: column;
            justify-content: flex-start;
            align-items: flex-start;
            gap: 16px;
            display: flex;
            -webkit-app-region: drag;
        }
        .close-button {
            -webkit-app-region: no-drag;
            position: absolute;
            top: 16px;
            right: 16px;
            width: 20px;
            height: 20px;
            background: rgba(255, 255, 255, 0.1);
            border: none;
            border-radius: 5px;
            color: rgba(255, 255, 255, 0.7);
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.15s ease;
            z-index: 10;
            font-size: 16px;
            line-height: 1;
            padding: 0;
        }
        .close-button:hover {
            background: rgba(255, 255, 255, 0.2);
            color: rgba(255, 255, 255, 0.9);
        }
        .header-section {
            flex-direction: column;
            justify-content: flex-start;
            align-items: flex-start;
            gap: 4px;
            display: flex;
        }
        .title {
            color: white;
            font-size: 18px;
            font-weight: 700;
        }
        .subtitle {
            color: white;
            font-size: 14px;
            font-weight: 500;
        }
        .option-card {
            width: 100%;
            justify-content: flex-start;
            align-items: flex-start;
            gap: 8px;
            display: inline-flex;
        }
        .divider {
            width: 1px;
            align-self: stretch;
            position: relative;
            background: #bebebe;
            border-radius: 2px;
        }
        .option-content {
            flex: 1 1 0;
            flex-direction: column;
            justify-content: flex-start;
            align-items: flex-start;
            gap: 8px;
            display: inline-flex;
            min-width: 0;
        }
        .option-title {
            color: white;
            font-size: 14px;
            font-weight: 700;
        }
        .option-description {
            color: #dcdcdc;
            font-size: 12px;
            font-weight: 400;
            line-height: 18px;
            letter-spacing: 0.12px;
            white-space: normal;
        }
        .action-button {
            -webkit-app-region: no-drag;
            padding: 8px 10px;
            background: rgba(132.6, 132.6, 132.6, 0.8);
            box-shadow: 0px 2px 2px rgba(0, 0, 0, 0.16);
            border-radius: 16px;
            border: 1px solid rgba(255, 255, 255, 0.5);
            justify-content: center;
            align-items: center;
            gap: 6px;
            display: flex;
            cursor: pointer;
            transition: background-color 0.2s;
        }
        .action-button:hover {
            background: rgba(150, 150, 150, 0.9);
        }
        .action-button.primary { background: white; border-color: white; }
        .action-button.primary .button-text { color: #191d24; }
        .action-button:focus-visible { outline: 2px solid #9dc4ff; outline-offset: 3px; }
        .button-text {
            color: white;
            font-size: 12px;
            font-weight: 600;
        }
        .button-icon {
            width: 12px;
            height: 12px;
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .arrow-icon {
            border: solid white;
            border-width: 0 1.2px 1.2px 0;
            display: inline-block;
            padding: 3px;
            transform: rotate(-45deg);
            -webkit-transform: rotate(-45deg);
        }
        .footer {
            align-self: stretch;
            text-align: center;
            color: #dcdcdc;
            font-size: 12px;
            font-weight: 500;
            line-height: 19.2px;
        }
        .footer-link {
            text-decoration: underline;
            cursor: pointer;
            -webkit-app-region: no-drag;
        }
    `;

    static properties = {
        apiKeyCallback: { type: Function },
        localSetupComplete: { type: Function },
        showLocalSetup: { state: true },
    };

    constructor() {
        super();
        this.apiKeyCallback = () => {};
        this.handleClose = this.handleClose.bind(this);
    }

    firstUpdated() {
        const container = this.shadowRoot.querySelector('.container');
        this.sizeObserver = new ResizeObserver(() => {
            if (!this.isConnected) return;
            const height = Math.ceil(container.getBoundingClientRect().height);
            if (height > 0 && height !== this.contentHeight) {
                this.contentHeight = height;
                this.dispatchEvent(new CustomEvent('local-setup-resize', { detail: { height } }));
            }
        });
        this.sizeObserver.observe(container);
    }

    disconnectedCallback() {
        this.sizeObserver?.disconnect();
        super.disconnectedCallback();
    }

    updated(changedProperties) {
        super.updated(changedProperties);
        if (!this.showLocalSetup && (changedProperties.has('showLocalSetup') || !this.hasFocusedSetup)) {
            const primary = this.shadowRoot.querySelector('button.primary');
            if (primary) {
                primary.focus({ preventScroll: true });
                this.hasFocusedSetup = true;
            }
        }
        this.dispatchEvent(new CustomEvent('content-changed', { bubbles: true, composed: true }));
    }

    handleClose() {
        if (window.api?.common) {
            window.api.common.quitApplication();
        }
    }

    toggleLocalSetup(show) {
        this.showLocalSetup = show;
    }

    render() {
        return html`
            <div class="container">
                <button class="close-button" @click=${this.handleClose}>×</button>
                <div class="header-section">
                    <div class="title">${t(this.showLocalSetup ? 'Local AI setup' : 'Welcome to Glass')}</div>
                    <div class="subtitle">${t(this.showLocalSetup ? 'Ollama runs Gemma on your Mac.' : 'Choose how to connect your AI model')}</div>
                </div>
                ${this.showLocalSetup ? html`
                    <local-model-setup @local-setup-back=${() => this.toggleLocalSetup(false)}
                        @local-setup-complete=${this.localSetupComplete}></local-model-setup>
                ` : html`
                ${window.api?.platform?.isMacOS ? html`
                    <div class="option-card">
                        <div class="divider"></div>
                        <div class="option-content">
                            <div class="option-title">${t("Local AI with Gemma 4")}</div>
                            <div class="option-description">${t("Glass uses Ollama to run Gemma on your Mac. Get meeting summaries and Ask answers with no API fees. You can select Gemma later in Settings.")}</div>
                        </div>
                        <button class="action-button primary" @click=${() => this.toggleLocalSetup(true)}><span class="button-text">${t("Set up local AI")}</span></button>
                    </div>` : ''}
                <div class="option-card">
                    <div class="divider"></div>
                    <div class="option-content">
                        <div class="option-title">${t("Choose your models")}</div>
                        <div class="option-description">
                            ${t("Choose local models or connect a cloud provider with your API key.")}
                        </div>
                    </div>
                    <button class="action-button" @click=${this.apiKeyCallback}>
                        <div class="button-text">${t("Set up models")}</div>
                        <div class="button-icon"><div class="arrow-icon"></div></div>
                    </button>
                </div>
                `}
                <div class="footer">

                    <span class="footer-link" @click=${this.openPrivacyPolicy}>${t("Data &amp; privacy")}</span>
                </div>
            </div>
        `;
    }

    openPrivacyPolicy() {
        console.log('🔊 openPrivacyPolicy WelcomeHeader');
        if (window.api?.common) {
            window.api.common.openPrivacyPage();
        }
    }
}

customElements.define('welcome-header', WelcomeHeader);
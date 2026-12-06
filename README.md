<p align="center">
  <a href="https://github.com/pickle-com/glass">
   <img src="./public/assets/banner.gif" alt="Logo">
  </a>

  <h1 align="center">Glass 2027 Razor 🪒🧠</h1>
  <p align="center"><i>Live video call summaries on macOS · A fork of <a href="https://github.com/pickle-com/glass">Glass by Pickle</a></i></p>

</p>

> This is a personal fork of [pickle-com/glass](https://github.com/pickle-com/glass), which is itself a fork of [CheatingDaddy](https://github.com/sohzm/cheating-daddy). Thanks to the Pickle team, [Soham](https://x.com/soham_btw), and all the open-source contributors who made the original project possible.

**Glass writes a running summary of your video call.** Press **⌘⇧Enter** to start listening. Glass transcribes your microphone and the other side of the call separately. Every five completed turns, Insights updates the key points and suggests follow-up questions. Press the shortcut again to stop and save the last turns.

Use **Ask** to ask a question about the conversation or what is on screen. In the current source, Settings lets you choose separate models for summaries and Ask. Whisper Large v3 Turbo transcribes locally. For local summaries and answers as well, choose an installed Ollama model for both tasks. An OpenAI selection sends the relevant context to the API.

## Install Glass 2027 Razor

### Option A — download the pre-built app (fastest)

Choose a universal macOS DMG for Apple Silicon or Intel from [Releases](https://github.com/surgaev/glass-2027-razor/releases/latest).

| Download | Choose it when |
| --- | --- |
| **With-Whisper** | You want offline speech recognition on a fresh Mac. Includes the engine, Whisper Large v3 Turbo Q5 and Silero VAD. |
| **Lite** | You already have Whisper, prefer cloud transcription, or want a smaller download. Glass can reuse your local engine and its cached models. |

Both editions offer **Set up local AI** as the primary first-run action. Gemma 4 E4B is an optional download through Ollama for local summaries and Ask without API fees. Existing model selections are preserved on upgrade.

> **This build is unsigned** (no Apple Developer certificate — see [Choosing an OpenAI model, topping up...](#choosing-an-openai-model-topping-up-and-tracking-spend) above for why that's a real recurring cost, not a one-time thing worth passing on for a personal fork). macOS Gatekeeper will refuse to open it with "Glass 2027 Razor is damaged and can't be opened" or similar. To run it anyway:
> 1. Move `Glass 2027 Razor.app` to `/Applications`.
> 2. Either **right-click → Open** (not double-click) and confirm in the dialog that appears, **or** if that doesn't work, run once in Terminal: `xattr -cr "/Applications/Glass 2027 Razor.app"` — this strips the quarantine flag macOS puts on downloaded apps, which is what triggers the "damaged" message on unsigned builds.
> This is standard for any unsigned/unnotarized macOS app, not something specific to this build — verify what you're running before doing this for anything you didn't build yourself.

### Option B — build this fork from source

Building from source gets you this fork's exact code (including all the fixes in [This Fork's Changes](#this-forks-changes) below) rather than whatever binary happens to be attached to the latest release — useful if you want to modify something, or just don't want to trust a downloaded binary.

To package both macOS editions from a clean checkout, build the web dashboard and renderers, then use Electron Builder to generate an unsigned universal app. Install both architectures of native dependencies before packaging. The offline payload needs CMake, Xcode command line tools and the pinned whisper.cpp sources.

```bash
npm run build:all
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac dir --universal --publish never
git clone --depth 1 --branch v1.9.6 https://github.com/ggml-org/whisper.cpp.git /tmp/glass-whisper-v1.9.6
scripts/build-whisper-macos.sh /tmp/glass-whisper-v1.9.6 dist/whisper-payload
scripts/make-macos-dmgs.sh "dist/mac-universal/Glass 2027 Razor.app" dist/whisper-payload dist/releases
```

The payload builder verifies the SHA-256 of Turbo and Silero and reuses matching files in your Glass cache. The image builder creates and verifies two ad hoc signed DMGs.

#### Prerequisites

First download & install [Python](https://www.python.org/downloads/) and [Node](https://nodejs.org/en/download).
If you are using Windows, you need to also install [Build Tools for Visual Studio](https://visualstudio.microsoft.com/downloads/)

Ensure you're using Node.js version 20.x.x to avoid build errors with native dependencies.

```bash
# Check your Node.js version
node --version

# If you need to install Node.js 20.x.x, we recommend using nvm:
# curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
# nvm install 20
# nvm use 20
```

#### Build & run

```bash
npm run setup
```

This clones-in-place (you're already in the repo), installs dependencies, builds the renderer and web UI, and launches Glass 2027 Razor — not a generic "install some app" command, this specifically builds *this* repository's code as it sits on your disk right now.

## Support the project

If Glass helps with your meetings, you can donate **USDT on the TON network**. Select USDT and the TON network in your wallet, then scan the QR code or copy the address below.

<img src="./pickleglass_web/public/usdt-ton.png" width="179" alt="QR code for the USDT donation address on TON">

```text
UQC_0QGpF97iaG2i_bQLLW2WiaGGj0xKY5ooiTeAPI3KNUix
```

## Highlights

### Ask: get answers based on all your previous screen actions & audio

<img width="100%" alt="booking-screen" src="./public/assets/00.gif">

### Meetings: real-time meeting notes, live summaries, session records

<img width="100%" alt="booking-screen" src="./public/assets/01.gif">

### Use your own API key

<img width="100%" alt="booking-screen" src="./public/assets/02.gif">

**Currently Supporting:**
- OpenAI API: Get an OpenAI API Key [here](https://platform.openai.com/api-keys) — includes the July 2026 `gpt-live-transcribe` model for low-latency, noise-robust live transcription
- Gemini API: Get a Gemini API Key [here](https://aistudio.google.com/apikey)
- Local LLM via Ollama, local STT via Whisper + Silero VAD (fully offline, no API key needed)

## Keyboard Shortcuts

`Cmd + Shift + Enter` (Windows/Linux: `Ctrl + Shift + Enter`) starts or stops Listen, including when the panel is hidden. Change it in Settings → Edit Shortcuts.

`Ctrl/Cmd + \` : show and hide main window

`Ctrl/Cmd + Enter` : ask AI using all your previous screen and audio

`Ctrl/Cmd + Arrows` : move main window position

## This Fork's Changes

This is a personal fork with fixes and improvements made while debugging local-first usage on macOS:

- **Local Whisper + VAD for accurate offline STT** — real-time chunking now splits on detected speech pauses (energy-based VAD in `src/features/common/ai/providers/whisper.js`) instead of a fixed timer, fixing mid-word cutoffs. Added [Silero VAD](https://huggingface.co/ggml-org/whisper-vad) at the `whisper-cli` level to eliminate hallucinated captions on silence/background music, plus a hallucination-phrase blocklist (`src/features/listen/stt/sttService.js`) for the ones that still slip through.
- **Fixed sample-rate mismatch** between the renderer's audio capture (24kHz) and the WAV header Whisper receives (was hardcoded to 16kHz) in `src/features/common/services/whisperService.js`.
- **Fixed duplicate transcript lines** in the Listen UI — the OpenAI Whisper branch of `sttService.js` was sending every transcription to the renderer twice (once immediately, once again via the debounce/flush path).
- **Migrated OpenAI Realtime STT (`src/features/common/ai/providers/openai.js`) from the deprecated Beta API to the GA API** (OpenAI retired the beta shape in May 2026) — new `session.update` event shape, no more `OpenAI-Beta` header, `?intent=transcription` query param restored.
- **Separate OpenAI models for Summary and Ask.** Glass defaults to `gpt-6-luna` for meeting summaries and `gpt-6.1-terra` for Ask. You can change either in Settings. Both request paths use `max_completion_tokens` and leave `temperature` at the model default.
- **Fixed a streaming-response parsing bug** in `src/features/ask/askService.js` — `TextDecoder.decode()` was called without `{ stream: true }` and SSE lines weren't buffered across network chunks, silently corrupting or dropping multi-byte (Cyrillic etc.) characters mid-stream.
- **Shortened the Insights analysis prompt for a much smaller token footprint**, added a persistent question list (previously each 5-turn analysis cycle replaced the whole list; now new questions accumulate instead of disappearing), and removed the redundant "Current Summary" block from the Insights panel.
- **Two cloud transcription modes.** Choose `gpt-transcribe` for text after each utterance or `gpt-live-transcribe` for live captions. Whisper Large v3 Turbo remains the default for local transcription.
- **Added a configurable Ask response font size** (Settings → Response Font Size slider), synced across windows via IPC + `electron-store` rather than `localStorage` (which isn't reliably shared across separate `BrowserWindow`s here).
- **Disabled auto-opening DevTools** on every window in dev mode (`GLASS_DEVTOOLS=1` env var now gates it, off by default).

For the optional Portkey gateway, set `PORTKEY_API_KEY` in the environment that starts Glass.

### Setting up local Whisper + VAD from scratch

With the **With-Whisper** DMG, the engine and default speech files run directly from Glass. In **Lite**, install the engine with `brew install whisper.cpp` if needed. Enable Whisper in Settings. Glass reuses matching Turbo and Silero files in `~/.glass/whisper/models` and downloads missing files when requested.

**What's automatic vs. what you configure yourself:** every code-level fix and tuning value described above (VAD thresholds, pause-based chunking, sample-rate fix, hallucination blocklist, `gpt-live-transcribe` model, shorter Insights prompt, accumulating question list, font-size setting) is baked into the source and applies the moment you build this fork — nothing to set up for those. What is **not** part of the repo, and still needs to be done per-installation, is provider selection and API keys: which LLM/STT provider is active (OpenAI / Ollama / Whisper) and any API keys live in Glass's local app-data SQLite database (`~/Library/Application Support/Glass 2027 Razor/pickleglass.db` on macOS), not in git. Pick your provider and enter your key(s) in Settings after building.

### Choosing an OpenAI model, topping up, and tracking spend

**Model choices in the current source.** With OpenAI configured, Summary uses `gpt-6-luna` and Ask uses `gpt-6.1-terra` by default. Change either independently in Settings. For cloud speech recognition, choose `gpt-transcribe` for text after a turn or `gpt-live-transcribe` for live captions.

**Project access.** If the API reports that a model is unavailable, check whether your OpenAI project has access to the model you selected in Glass. [OpenAI project settings](https://platform.openai.com/settings/organization/projects)

**Topping up your balance:** [platform.openai.com/settings/organization/billing/overview](https://platform.openai.com/settings/organization/billing/overview) — add a payment method or credits here. Without a balance, every request fails with `insufficient_quota` regardless of which model or API key you use.

**Tracking how much you're spending:** [platform.openai.com/usage](https://platform.openai.com/usage) shows a cost breakdown by day/model in your browser. There is **no API endpoint** that returns your remaining USD balance or spend with a standard project-scoped API key — the billing endpoints (`/v1/dashboard/billing/...`) require a browser session, and `/v1/organization/usage/*` needs an org-admin key with a scope regular secret keys don't have. The `/usage` dashboard page above is the only reliable way to check.

### Running local models with Ollama — hardware guide

Ollama runs any LLM you point it at, but **model size vs. your RAM is the real constraint**, not anything Glass-specific. Reference point from tuning this fork on a **MacBook Pro, Apple M1 Pro, 16GB unified memory**:

| Model | Size on disk | Fits in 16GB? | Notes |
|---|---|---|---|
| `qwen3:14b` | 9.3GB | ✅ Comfortably | Best all-round pick at this size — good reasoning, handles Russian well, `--think=false` flag available for instant (non-reasoning) answers |
| `gemma4:e4b` | 9.6GB | ✅ Comfortably | Lighter/faster alternative, also has a thinking mode disable-able the same way |
| `deepseek-r1:7b` | 4.7GB on disk, **~11GB in RAM once loaded** | ⚠️ Tight | Strong at math/step-by-step reasoning (chain-of-thought), but always "thinks" — can't disable it, and its large default context window balloons RAM well past the file size |
| `qwen3.6:27b`, `gemma4:26b`+ | 15–20GB+ | ❌ Does not fit | Anything above ~14B dense parameters is off the table on 16GB — don't bother downloading |

**Key lessons learned tuning this on 16GB:**
- **RAM usage at runtime is much higher than the file size on disk** — it's driven mostly by the context window (KV cache). The Ollama desktop app's default context length is 64K, which alone can push a 9GB model to 15GB+ resident memory. For a Glass-style short-Q&A workload, dropping context length to **8K** in Ollama's settings (Context length slider) frees several GB with no real downside.
- **Watch for swap thrashing**: if `Load Average` shoots past ~50 and the whole Mac feels sluggish while a model is "thinking," that's swap, not the model being slow — kill the runaway process (`pkill -9 -f llama-server`) and lower context length or model size rather than waiting it out.
- **14B dense parameters is roughly the ceiling for smooth day-to-day use on 16GB.** Bigger models will technically load (macOS will swap to disk) but responses become painfully slow.
- If you're on 16GB and want speed over depth, `gemma4:e4b` with `--think=false` is close to instant; if you want better reasoning at the cost of some speed, `qwen3:14b` is the better default.

## Credits & Upstream

This fork tracks [pickle-com/glass](https://github.com/pickle-com/glass) — all credit for the original app, design, and architecture goes to the Pickle team. This fork exists to bring it up to date with current realities (OpenAI's Beta→GA Realtime API migration, separate model selection for summaries, Ask, and speech recognition) and to fix the local Whisper+VAD path for real day-to-day use — see [This Fork's Changes](#this-forks-changes) above for the full list. For the upstream project's roadmap, contributing guide, and community, see the [original repository](https://github.com/pickle-com/glass) and their [Discord](https://discord.gg/UCZH5B5Hpd).

See [what's different from upstream](https://github.com/pickle-com/glass/compare/main...surgaev:glass-2027-razor:main) for a live, generated diff.

## Maintainer & Contact

Maintained by **Surgaev** — [www.surgaev.ru/eng](https://www.surgaev.ru/eng/) · Telegram: [@surgaev](https://t.me/surgaev)

Bug reports and feature requests: [Issues](https://github.com/surgaev/glass-2027-razor/issues). General questions and ideas: [Discussions](https://github.com/surgaev/glass-2027-razor/discussions). See [CONTRIBUTING.md](./CONTRIBUTING.md) and [ROADMAP.md](./ROADMAP.md) before opening a PR.

---

<h1 align="center">Glass 2027 Razor 🪒🧠 (Русская версия)</h1>
<p align="center"><i>Резюме видеосозвонов на macOS · Форк <a href="https://github.com/pickle-com/glass">Glass by Pickle</a></i></p>

> Это личный форк [pickle-com/glass](https://github.com/pickle-com/glass), который сам является форком [CheatingDaddy](https://github.com/sohzm/cheating-daddy). Спасибо команде Pickle, [Soham](https://x.com/soham_btw) и всем opensource-контрибьюторам, благодаря которым появился оригинальный проект.

**Glass составляет резюме видеосозвона прямо во время разговора.** Нажми **⌘⇧Enter** в начале встречи. Glass отдельно распознаёт твой микрофон и голоса из системного звука. После каждых пяти завершённых реплик в Insights обновляются основные тезисы и появляются вопросы для продолжения обсуждения. Повторное нажатие останавливает запись и сохраняет последние реплики.

В **Ask** можно задать вопрос по разговору или содержимому экрана. В актуальном исходном коде для резюме и Ask доступны отдельные настройки моделей. Whisper Large v3 Turbo распознаёт речь на Mac. Чтобы текст и вопросы тоже обрабатывались локально, выбери Ollama для обеих задач. При выборе OpenAI соответствующий контекст передаётся в API.

## Установка Glass 2027 Razor

[Как выбрать локальные модели Ollama для резюме и Ask по объёму памяти компьютера](./docs/local-models.ru.md).

### Вариант A — скачать готовую сборку (быстрее всего)

В [Releases](https://github.com/surgaev/glass-2027-razor/releases/latest) есть два универсальных DMG для Apple Silicon и Intel. **With-Whisper** содержит движок, Whisper Large v3 Turbo Q5 и Silero VAD для офлайн-распознавания. **Lite** подойдёт, если Whisper уже установлен, нужен меньший файл или используется облачное распознавание. В обеих версиях кнопка **Set up local AI** открывает мастер. Установка Gemma 4 E4B через Ollama для резюме и Ask остаётся добровольной.

> **Эта сборка без цифровой подписи** (нет сертификата Apple Developer — см. раздел про OpenAI выше насчёт того, почему платные подписки не одноразовая история для личного форка). macOS Gatekeeper откажется её открывать с сообщением вроде "Glass 2027 Razor повреждено и не может быть открыто". Чтобы всё же запустить:
> 1. Перетащи `Glass 2027 Razor.app` в `/Applications`.
> 2. Либо **правый клик → Открыть** (не двойной клик) и подтверди в появившемся диалоге, **либо**, если не сработало — выполни один раз в Терминале: `xattr -cr "/Applications/Glass 2027 Razor.app"` — это снимает флаг карантина, который macOS ставит на скачанные приложения, именно он вызывает сообщение "повреждено" на неподписанных сборках.
> Это стандартная процедура для любого неподписанного/ненотаризованного macOS-приложения, не специфика конкретно этой сборки — проверяй, что именно запускаешь, прежде чем так делать для чужого софта, который сам не собирал.

### Вариант B — собрать этот форк из исходников

Сборка из исходников даёт тебе именно код этого форка (включая все правки из раздела [Что изменено в этом форке](#что-изменено-в-этом-форке) ниже), а не то, что случайно оказалось прикреплено к последнему релизу — полезно, если хочешь что-то поменять сам, или просто не хочешь доверять скачанному бинарнику.

#### Предварительные требования

Сначала скачай и установи [Python](https://www.python.org/downloads/) и [Node](https://nodejs.org/en/download).
Если используешь Windows, дополнительно понадобятся [Build Tools for Visual Studio](https://visualstudio.microsoft.com/downloads/).

Убедись, что используешь Node.js версии 20.x.x — иначе возможны ошибки сборки нативных зависимостей.

```bash
# Проверить версию Node.js
node --version

# Если нужно установить Node.js 20.x.x, рекомендуем через nvm:
# curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
# nvm install 20
# nvm use 20
```

#### Сборка и запуск

```bash
npm run setup
```

Это (раз ты уже внутри репозитория) ставит зависимости, собирает рендерер и веб-часть, и запускает Glass 2027 Razor — не абстрактная команда "поставь какое-то приложение", а сборка именно кода этого репозитория, который сейчас у тебя на диске.

## Поддержать проект

Если Glass помогает вам на встречах, вы можете поддержать проект переводом **USDT в сети TON**. Выберите USDT и сеть TON в кошельке, затем отсканируйте QR-код или скопируйте адрес.

<img src="./pickleglass_web/public/usdt-ton.png" width="179" alt="QR-код для перевода USDT в сети TON">

```text
UQC_0QGpF97iaG2i_bQLLW2WiaGGj0xKY5ooiTeAPI3KNUix
```

## Возможности

### Ask: получай ответы на основе всей истории экрана и звука

<img width="100%" alt="booking-screen" src="./public/assets/00.gif">

### Встречи: заметки в реальном времени, живые саммари, записи сессий

<img width="100%" alt="booking-screen" src="./public/assets/01.gif">

### Используй свой собственный API-ключ

<img width="100%" alt="booking-screen" src="./public/assets/02.gif">

**Сейчас поддерживается:**
- OpenAI API: получить ключ можно [здесь](https://platform.openai.com/api-keys) — включая модель `gpt-live-transcribe` (июль 2026) для быстрой, устойчивой к шуму живой транскрипции
- Gemini API: получить ключ можно [здесь](https://aistudio.google.com/apikey)
- Локальный LLM через Ollama, локальный STT через Whisper + Silero VAD (полностью офлайн, без API-ключа)

## Горячие клавиши

`⌘ + Shift + Enter` (Windows/Linux: `Ctrl + Shift + Enter`) начинает и останавливает запись даже при скрытой панели. Сочетание меняется в Settings → Edit Shortcuts.

`Ctrl/Cmd + \` : показать/скрыть главное окно

`Ctrl/Cmd + Enter` : задать вопрос ИИ на основе всей истории экрана и звука

`Ctrl/Cmd + стрелки` : переместить главное окно

## Что изменено в этом форке

Это личный форк с исправлениями и улучшениями, сделанными в процессе отладки локальной работы на macOS:

- **Локальный Whisper + VAD для точного офлайн-распознавания** — нарезка живого потока теперь идёт по обнаруженным паузам речи (энергетический VAD в `src/features/common/ai/providers/whisper.js`) вместо жёсткого таймера — устранены обрывы слов посередине. Добавлена [Silero VAD](https://huggingface.co/ggml-org/whisper-vad) на уровне `whisper-cli`, чтобы убрать выдуманные субтитры на тишине/фоновой музыке, плюс чёрный список типичных фраз-галлюцинаций (`src/features/listen/stt/sttService.js`) для тех, что всё же проскакивают.
- **Исправлено несовпадение частоты дискретизации** между захватом звука в рендерере (24kHz) и WAV-заголовком, который получал Whisper (был жёстко прописан как 16kHz) в `src/features/common/services/whisperService.js`.
- **Исправлено дублирование строк транскрипта** в интерфейсе Listen — ветка OpenAI Whisper в `sttService.js` отправляла каждую транскрипцию в интерфейс дважды (сразу и повторно через debounce/flush).
- **Миграция OpenAI Realtime STT (`src/features/common/ai/providers/openai.js`) со старого Beta API на новый GA API** (OpenAI отключили бета-версию в мае 2026) — новый формат события `session.update`, убран заголовок `OpenAI-Beta`, возвращён параметр `?intent=transcription`.
- **Отдельные модели OpenAI для резюме и Ask.** По умолчанию Glass использует `gpt-6-luna` для резюме встреч и `gpt-6.1-terra` для Ask. Каждую модель можно сменить в Settings. В обоих случаях Glass передаёт `max_completion_tokens` и использует температуру модели по умолчанию.
- **Исправлен баг парсинга потокового ответа** в `src/features/ask/askService.js` — `TextDecoder.decode()` вызывался без `{ stream: true }`, а строки SSE не буферизовались между сетевыми чанками, из-за чего многобайтовые символы (кириллица и т.д.) молча портились или терялись посреди потока.
- **Сокращён промпт анализа Insights** для существенно меньшего расхода токенов, добавлен накапливающийся список вопросов (раньше каждый 5-реплико́вый цикл анализа полностью заменял список; теперь новые вопросы добавляются, а не стирают старые), и убран избыточный блок "Current Summary" из панели Insights.
- **Два режима облачного распознавания.** В Settings можно выбрать `gpt-transcribe` для текста после каждой реплики или `gpt-live-transcribe` для живых субтитров. Для локального распознавания по умолчанию используется Whisper Large v3 Turbo.
- **Добавлена настраиваемая величина шрифта ответов Ask** (Settings → слайдер Response Font Size), синхронизируется между окнами через IPC + `electron-store`, а не через `localStorage` (который здесь ненадёжно шарится между отдельными `BrowserWindow`).
- **Отключено автоматическое открытие DevTools** на каждом окне в dev-режиме (теперь управляется переменной окружения `GLASS_DEVTOOLS=1`, по умолчанию выключено).

### Настройка локального Whisper + VAD с нуля

В **With-Whisper** движок и модели для речи уже входят в приложение. В **Lite** при необходимости установи движок командой `brew install whisper.cpp` и включи Whisper в Settings. Glass использует имеющиеся файлы Turbo и Silero в `~/.glass/whisper/models` и при настройке скачивает недостающие.

**Что подтягивается автоматически, а что нужно настроить самому:** все правки и калибровка на уровне кода, описанные выше (пороги VAD, нарезка по паузам, фикс частоты дискретизации, чёрный список галлюцинаций, модель `gpt-live-transcribe`, укороченный промпт Insights, накапливающийся список вопросов, настройка размера шрифта) — уже зашиты в исходный код и применяются сразу, как только соберёшь этот форк — тут ничего дополнительно настраивать не нужно. А вот что **не входит** в репозиторий и всё равно нужно сделать самому на каждой установке — это выбор провайдера и API-ключи: какой LLM/STT провайдер активен (OpenAI / Ollama / Whisper) и сами ключи хранятся в локальной SQLite-базе данных приложения Glass (`~/Library/Application Support/Glass 2027 Razor/pickleglass.db` на macOS), а не в git. Выбери провайдера и введи ключ(и) в Settings после сборки.

### Какую модель OpenAI выбрать, где пополнить баланс и смотреть траты

**Выбор моделей в актуальном исходном коде.** При настроенном OpenAI для резюме по умолчанию используется `gpt-6-luna`, для Ask — `gpt-6.1-terra`. Обе модели можно менять отдельно в Settings. Для облачного распознавания доступны `gpt-transcribe` после реплики и `gpt-live-transcribe` для живых субтитров.

**Доступ к моделям.** Если API сообщает, что модель недоступна, проверьте, есть ли у вашего проекта OpenAI доступ к модели, выбранной в Glass. [Настройки проектов OpenAI](https://platform.openai.com/settings/organization/projects)

**Пополнение баланса:** [platform.openai.com/settings/organization/billing/overview](https://platform.openai.com/settings/organization/billing/overview) — здесь добавляется способ оплаты или пополняются кредиты. Без баланса любой запрос упадёт с `insufficient_quota`, независимо от модели или ключа.

**Отслеживание трат:** [platform.openai.com/usage](https://platform.openai.com/usage) показывает разбивку расходов по дням/моделям прямо в браузере. **API-эндпоинта**, который бы возвращал остаток баланса в долларах при обычном ключе уровня проекта, **не существует** — биллинг-эндпоинты (`/v1/dashboard/billing/...`) требуют входа через браузерную сессию, а `/v1/organization/usage/*` требует ключ уровня администратора организации со scope, которого у обычных secret-ключей нет. Страница `/usage` выше — единственный надёжный способ проверить траты.

### Локальные модели через Ollama — по железу

Ollama запустит любую LLM, на которую её направишь, но **реальное ограничение — это размер модели против твоей RAM**, а не что-то специфичное для Glass. Ориентир по итогам настройки этого форка на **MacBook Pro, Apple M1 Pro, 16GB unified memory**:

| Модель | Размер на диске | Помещается в 16GB? | Заметки |
|---|---|---|---|
| `qwen3:14b` | 9.3GB | ✅ Комфортно | Лучший универсальный выбор такого размера — хорошее рассуждение, нормально работает с русским, есть флаг `--think=false` для мгновенных (без раздумий) ответов |
| `gemma4:e4b` | 9.6GB | ✅ Комфортно | Более лёгкая/быстрая альтернатива, thinking-режим тоже можно отключить тем же флагом |
| `deepseek-r1:7b` | 4.7GB на диске, **~11GB в RAM при загрузке** | ⚠️ Впритык | Сильна в математике/пошаговых рассуждениях (chain-of-thought), но всегда "думает" — отключить нельзя, а большое окно контекста по умолчанию раздувает RAM намного больше размера файла |
| `qwen3.6:27b`, `gemma4:26b`+ | 15–20GB+ | ❌ Не помещается | Всё выше ~14B dense-параметров не вариант для 16GB — даже не стоит скачивать |

**Ключевые выводы по итогам настройки на 16GB:**
- **Реальный расход RAM в рантайме намного выше размера файла на диске** — это в основном определяется окном контекста (KV-cache). Дефолтная длина контекста в приложении Ollama — 64K, из-за чего даже 9GB-модель может занять 15GB+ реальной памяти. Для сценария коротких вопросов-ответов, как в Glass, снижение длины контекста до **8K** (слайдер Context length в настройках Ollama) освобождает несколько GB без реальных потерь.
- **Следи за уходом в своп**: если `Load Average` резко подскакивает выше ~50, а весь Mac тормозит, пока модель "думает" — это своп, а не медленная модель сама по себе. Убей зависший процесс (`pkill -9 -f llama-server`) и снижай длину контекста или размер модели, а не жди.
- **14B dense-параметров — это примерно потолок для комфортной повседневной работы на 16GB.** Модели крупнее технически загрузятся (macOS уйдёт в своп), но ответы станут мучительно медленными.
- Если на 16GB важнее скорость, чем глубина рассуждений — `gemma4:e4b` с `--think=false` почти мгновенная; если важнее качество рассуждений ценой скорости — `qwen3:14b` лучший вариант по умолчанию.

## Благодарности и оригинальный проект

Этот форк отслеживает [pickle-com/glass](https://github.com/pickle-com/glass) — вся заслуга за оригинальное приложение, дизайн и архитектуру принадлежит команде Pickle. Этот форк существует, чтобы довести проект до текущих реалий (миграция OpenAI Beta→GA Realtime API, раздельный выбор моделей для резюме, Ask и распознавания речи) и починить путь локального Whisper+VAD для реального повседневного использования — полный список см. в разделе [Что изменено в этом форке](#что-изменено-в-этом-форке) выше. Дорожную карту, гайд по контрибьютингу и сообщество оригинального проекта смотри в [исходном репозитории](https://github.com/pickle-com/glass) и их [Discord](https://discord.gg/UCZH5B5Hpd).

Смотри [чем этот форк отличается от оригинала](https://github.com/pickle-com/glass/compare/main...surgaev:glass-2027-razor:main) — живой, автоматически формируемый diff.

## Автор и контакты

Ведёт **Surgaev** — [www.surgaev.ru/eng](https://www.surgaev.ru/eng/) · Telegram: [@surgaev](https://t.me/surgaev)

Баг-репорты и предложения фич: [Issues](https://github.com/surgaev/glass-2027-razor/issues). Общие вопросы и идеи: [Discussions](https://github.com/surgaev/glass-2027-razor/discussions). Перед PR смотри [CONTRIBUTING.md](./CONTRIBUTING.md) и [ROADMAP.md](./ROADMAP.md).

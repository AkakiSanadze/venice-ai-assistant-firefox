# Venice AI Assistant Chrome Extension (v5.1.2) - Module Analysis

This document provides a comprehensive technical breakdown of all core JavaScript modules in the Venice AI Assistant Chrome Extension (v5.1.2). It details their purpose, key functions, dependencies, data flow, and user-facing features following the modular ECMAScript Modules (ESM) architecture.

---

## 1. Application Entry Point & Core Orchestration

### `app.js`
- **Purpose**: Main application bootstrap and modal coordinator (`VeniceAssistantApp`). Initializes the bilingual i18n subsystem, theme and typography engines, instantiates modal controllers, binds UI events to `ChatController`, and coordinates background price checks and new model discovery.
- **Key Classes / Functions**: `VeniceAssistantApp.init()`, `initPriceMonitoring()`, `updatePriceAlertBanner()`, `showSetupNotice()`.
- **Dependencies**: `src/ui/chat.js`, `src/ui/model-modal.js`, `src/ui/history-modal.js`, `src/ui/settings-modal.js`, `src/ui/prompt-modal.js`, `src/ui/image-modal.js`, `src/ui/workflow-modal.js`, `src/ui/price-modal.js`, `src/ui/balance-widget.js`, `src/models/price-monitor.js`, `src/api/venice.js`, `src/storage/settings.js`, `src/i18n/translations.js`.
- **Data Flow**: Bootstrapped on `DOMContentLoaded`. Manages the top-level lifecycle, cross-tab storage changes, and broadcasts events between the background service worker and UI components.

---

## 2. API Communication Layer (`src/api/`)

### `src/api/venice.js`
- **Purpose**: Encapsulates all network communication with `api.venice.ai`. Handles streaming chat completions (SSE), model catalog discovery, multimodal vision payloads, image generation, web search citations extraction, and Venice Cloud TTS (Kokoro).
- **Key Functions**:
  - `VeniceAPI.streamChat({ model, messages, systemPrompt, webSearch, ... })`: Parses Server-Sent Events, tracks `<think>` blocks, usage metrics, duration, and extracts `web_search_citations`.
  - `fetchModels(forceRefresh)`: Synchronizes model catalog with capabilities and pricing.
  - `generateImage(params)`: Sends prompt, aspect ratio, model, and style requests to `/image/generate`.
  - `generateSpeech(text, options)`: Interacts with the Kokoro Cloud TTS endpoint.

### `src/api/free-tts.js`
- **Purpose**: Zero-token Neural Audio Synthesizer utilizing Microsoft Edge TTS neural voices with Georgian (`ka-GE-EkaNeural`, `ka-GE-GiorgiNeural`) and international language support.
- **Key Functions**: `freeTTS.speak(text, options)`, `getVoices()`, `detectLanguage(text)`.

---

## 3. UI Layer (`src/ui/`)

### `src/ui/chat.js`
- **Purpose**: Primary chat interface controller (`ChatController`). Manages the conversation lifecycle, user message submission, page/PDF/YouTube/Twitter context injection, SSE streaming display, prompt pill rendering, slash commands, screenshot capture, voice typing dictation, and metrics calculation.
- **Key Functions**: `handleSend()`, `stopGeneration()`, `startNewChat()`, `startIncognitoChat()`, `executeWorkflow()`, `renderPromptButtons()`, `updateContextMeter()`, `handleYouTubeSeek()`.

### `src/ui/balance-widget.js`
- **Purpose**: Header balance pill and interactive popover. Visualizes daily DIEM allocation from staked VVV, inference key limits, and total account deposit balance ($), along with the 24-hour epoch reset countdown (`resetsIn`).
- **Key Functions**: `init()`, `fetchAndRender()`, `updatePopover()`, `scheduleRefresh()`.

### `src/ui/price-modal.js`
- **Purpose**: Model Price Changes & New Model Release Alert Modal. Displays interactive price diffs, percentage changes, highlights for favorite models, and new model release badges.
- **Key Functions**: `open(initialFilter)`, `refresh()`, `renderList()`, `markAllRead()`.

### `src/ui/model-modal.js`
- **Purpose**: Searchable model browser and command palette (`Alt+M`). Filters models by category (All, Starred, New, Private Cloud, TEE Enclave, Reasoning, Coding, Fast, Vision, Image, Uncensored), manages pinned favorites, and displays privacy tier badges.

### `src/ui/workflow-modal.js`
- **Purpose**: Multi-step AI reasoning workflows dialog (`/chain`). Lets users configure and execute 3-stage agentic pipelines (*Deep Research & Fact-Check*, *Code Review & Refactor*, *Translation & Localization*).

### `src/ui/tts-player.js`
- **Purpose**: Advanced ElevenReader-style audio player controller. Provides sample-accurate real-time sentence highlighting, click-to-seek playback, speed controls (`0.75x–2.0x`), timeline scrubbing, gapless audio merging, and MP3/WAV export.

### `src/ui/image-modal.js`
- **Purpose**: Dedicated Image Studio modal. Provides controls for Venice image models, aspect ratios (`1:1`, `16:9`, `9:16`, `3:2`, `21:9`), artistic styles, and Safe Mode.

### `src/ui/prompt-modal.js`
- **Purpose**: Prompt Manager modal. Allows creating, editing, duplicating, reordering, and importing/exporting custom prompt templates as JSON.

### `src/ui/history-modal.js`
- **Purpose**: Searchable conversation history explorer. Resumes, renames, exports, and deletes past chat threads stored in IndexedDB.

### `src/ui/settings-modal.js`
- **Purpose**: Comprehensive preferences modal: API keys, dual currency display (Auto/DIEM/USD), 7 appearance themes, 9 typography presets with live preview, AI personas, TTS engines, and backup import/export.

### `src/ui/markdown.js`
- **Purpose**: High-performance streaming Markdown renderer. Handles GFM tables, KaTeX math notation (`$$...$$`, `$..$`), code syntax highlighting with copy buttons, collapsible `<think>` blocks, interactive YouTube timestamp buttons (`.yt-timestamp-btn`), and citations drawers.

### `src/ui/icons.js`
- **Purpose**: Lightweight SVG icon factory and brand logos (Venice, DeepSeek, Qwen, Meta Llama, Grok, Mistral).

---

## 4. Workflows Layer (`src/workflows/`)

### `src/workflows/chain-runner.js`
- **Purpose**: Multi-step reasoning pipeline orchestrator (`ChainRunner`). Executes multi-phase prompt chains with sequential token streaming, web search toggles per step, citations extraction, and intermediate step caching.
- **Built-in Pipelines**:
  1. **Deep Research & Fact-Check**: Claim extraction $\rightarrow$ Live web verification with citations $\rightarrow$ Executive verdict synthesis.
  2. **Code Review & Clean Refactor**: Security/bug audit $\rightarrow$ Modern refactoring $\rightarrow$ Unit tests.
  3. **Translation & Cultural Localization**: Tone analysis $\rightarrow$ Idiomatic localization $\rightarrow$ Bilingual glossary.

---

## 5. Context Extraction Layer (`src/context/`)

### `src/context/page-reader.js`
- **Purpose**: Orchestrates context extraction across active tabs, background tabs, browser PDF tabs, YouTube videos, and Twitter/X pages.
- **Key Functions**:
  - `extractContext(options)`: Detects page type and routes to specialized extractors.
  - `extractYouTubeTranscript(tabId, url, fallbackTitle, options)`: 4-tier high-resilience YouTube transcript extraction with caching.
  - `extractPdfTab(tab, options)`: Direct client-side PDF extraction with memory cache.
  - `getMultiTabContext(tabIds)`: Aggregates context across multiple selected tabs.

### `src/context/document-reader.js`
- **Purpose**: Client-side document parser for user-uploaded files (`.pdf` via PDF.js worker, `.docx` via Mammoth.js, `.txt`, `.md`, `.json`, `.csv`, `.js`, `.py`).

---

## 6. Internationalization & Models (`src/i18n/`, `src/models/`)

### `src/i18n/translations.js`
- **Purpose**: Bilingual internationalization subsystem supporting Georgian (`ka`) and English (`en`). Provides reactive translation helpers (`t()`), DOM auto-translation (`updateDOMTranslations()`), and language change subscriptions.

### `src/models/registry.js`
- **Purpose**: Dynamic model catalog, capabilities, context limits, privacy classifications (Zero-Log Private Cloud vs. TEE Hardware Enclave), and pricing metadata.

### `src/models/price-monitor.js`
- **Purpose**: Background pricing monitor and new model discovery engine. Compares live Venice catalog snapshots against stored baselines, logs price change diffs, and fires notification alerts.

---

## 7. Storage Layer (`src/storage/`)

### `src/storage/db.js`
- **Purpose**: IndexedDB wrapper for persistent conversation sessions, message history, token metrics, cost calculations, and active chat states.

### `src/storage/settings.js`
- **Purpose**: Type-safe storage wrapper around `chrome.storage.local`. Manages preferences, API keys, AI personas, typography, themes (`Theme` manager with macOS dynamic appearance listener), and alert events.

### `src/storage/prompts.js`
- **Purpose**: Persistent storage for the 16 curated default prompts and user custom prompt templates.

---

## 8. Service Worker & Injected Scripts

### `background.js`
- **Purpose**: Manifest V3 Service Worker. Manages native Side Panel behavior (`chrome.sidePanel`), right-click context menus with dynamic KA/EN localization, alarm scheduling for periodic price checks, and CORS bypass for YouTube timedtext API calls.

### `content-script.js`
- **Purpose**: Content script running in web pages. Implements DOM readability extraction, YouTube transcript extraction, and Twitter/X thread extraction with sender ID security validation.

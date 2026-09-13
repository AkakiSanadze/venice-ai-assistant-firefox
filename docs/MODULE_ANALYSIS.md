# Venice AI Assistant Chrome Extension (v4.2.2) - Module Analysis

This document provides a comprehensive technical breakdown of all core JavaScript modules in the Venice AI Assistant Chrome Extension (v4.2.2). It details their purpose, key functions, dependencies, data flow, and user-facing features following the modular ECMAScript Modules (ESM) rebuild.

---

## 1. Application Entry Point & Core

### `app.js`
- **Purpose**: Main bootstrap and modal coordinator (`VeniceAssistantApp`). Initializes the theme, instantiates all modal controllers, wires UI events to the `ChatController`, and initiates background model fetching.
- **Key Classes / Functions**: `VeniceAssistantApp.init()`, `applyTheme(theme)`, `showSetupNotice()`.
- **Dependencies**: `src/ui/chat.js`, `src/ui/model-modal.js`, `src/ui/history-modal.js`, `src/ui/settings-modal.js`, `src/ui/prompt-modal.js`, `src/ui/image-modal.js`, `src/api/venice.js`, `src/storage/settings.js`.
- **Data Flow**: Bootstrapped on `DOMContentLoaded`. Coordinates data exchanges between modals and the active chat controller.

---

## 2. API Communication Layer (`src/api/`)

### `src/api/venice.js`
- **Purpose**: Encapsulates all network communication with `api.venice.ai`. Handles streaming chat completions (SSE), model discovery, image generation, and chunked Text-to-Speech (TTS).
- **Key Classes / Functions**:
  - `VeniceAPI`: `streamChat({ model, messages, systemPrompt, ... })`, `fetchModels(forceRefresh)`, `generateImage(params)`, `generateSpeechChunked(text, options)`.
  - `TextChunker`: Intelligently splits long text into natural sentences for TTS synthesis without buffer overflows.
  - `AudioConcatenator`: Stitches multiple synthesized MP3 audio buffers into a seamless, playable audio blob.
- **Data Flow**: Receives requests from `chat.js` and `image-modal.js`, sends authorized HTTP requests with Bearer tokens to Venice AI endpoints, parses Server-Sent Events, and feeds parsed tokens/thought chunks back in real time.

---

## 3. UI Layer (`src/ui/`)

### `src/ui/chat.js`
- **Purpose**: Primary chat interface controller (`ChatController`). Manages the conversation lifecycle, user message submission, page/document context injection, SSE streaming display, prompt button rendering, and action buttons (copy, retry, TTS).
- **Key Classes / Functions**: `ChatController.handleSend()`, `renderPromptButtons()`, `executePrompt(text)`, `handleTTS(text, btn)`, `updateContextMeter()`.
- **Dependencies**: `src/api/venice.js`, `src/storage/db.js`, `src/storage/prompts.js`, `src/storage/settings.js`, `src/context/page-reader.js`, `src/context/document-reader.js`, `src/ui/markdown.js`.

### `src/ui/prompt-modal.js`
- **Purpose**: Interactive Prompt Manager modal. Empowers users to create, view, edit, duplicate, search, reorder, and import/export custom prompts via JSON, as well as restore default curated prompts.
- **Key Classes / Functions**: `PromptModal.open()`, `saveCurrentPrompt()`, `exportPrompts()`, `importPrompts()`.

### `src/ui/image-modal.js`
- **Purpose**: Standalone Image Studio modal. Provides dedicated controls for text-to-image generation: model selection (`flux-dev`, `z-image-turbo`), aspect ratios (`16:9`, `1:1`, `9:16`, `4:3`, `3:4`), styles, and resolution.
- **Key Classes / Functions**: `ImageModal.open(prompt)`, `handleGenerate()`, `populateModels()`.

### `src/ui/model-modal.js`
- **Purpose**: Searchable model browser and favorite pinning manager. Allows users to switch models, filter by category (Text, Code, Reasoning, Image), and pin favorites to the top header bar.

### `src/ui/history-modal.js`
- **Purpose**: Conversation history explorer. Allows searching, resuming, renaming, exporting, and deleting past chat threads stored in local storage.

### `src/ui/settings-modal.js`
- **Purpose**: Preferences configuration modal for API key management, default model selections, TTS voice configurations, and theme switching (Light / Dark / System).

### `src/ui/markdown.js`
- **Purpose**: High-performance streaming Markdown renderer. Parses Markdown syntax, formats code blocks with language tags and copy buttons, and renders collapsible `<think>` blocks for reasoning models.

### `src/ui/icons.js`
- **Purpose**: Lightweight SVG icon factory based on Lucide design specifications for consistent, zero-dependency UI iconography.

---

## 4. Context Extraction Layer (`src/context/`)

### `src/context/page-reader.js`
- **Purpose**: Coordinates webpage and multi-tab context gathering. Dispatches messages to `content-script.js` to extract article text or YouTube transcripts from the active tab or multiple selected tabs.
- **Key Functions**: `PageReader.getActiveTabContext()`, `PageReader.getMultiTabContext(tabIds)`.

### `src/context/document-reader.js`
- **Purpose**: Handles client-side parsing of uploaded documents. Uses `libs/pdf.worker.min.mjs` for PDF parsing and `libs/mammoth.js` for DOCX parsing without sending files to external servers.
- **Key Functions**: `DocumentReader.parseFile(file)`.

---

## 5. Storage Layer (`src/storage/`)

### `src/storage/prompts.js`
- **Purpose**: Manages persistent prompt storage and provides the 16 curated default English prompts (`DEFAULT_PROMPTS`) for the quick action pills.
- **Key Classes / Functions**: `PromptStorage.getAll()`, `add()`, `update()`, `duplicate()`, `delete()`, `move()`, `resetDefaults()`, `exportJSON()`, `importJSON()`.

### `src/storage/db.js`
- **Purpose**: Manages conversation history threads, message contents, token metrics, and active session states in `chrome.storage.local`.

### `src/storage/settings.js`
- **Purpose**: Manages persistent user preferences, active model IDs, API keys, and theme selections.

---

## 6. Utilities & Service Workers

### `src/utils/tokens.js`
- **Purpose**: Token counter and context window calculation utility. Estimates token usage for prompt templates, conversation histories, and system prompts against model context limits.

### `background.js`
- **Purpose**: Manifest V3 Service Worker. Manages browser action clicks, Side Panel opening behaviors (`chrome.sidePanel`), and bypasses CORS restrictions to query the YouTube InnerTube API for transcripts.

### `content-script.js`
- **Purpose**: Injected content script running in web pages. Implements readability heuristics for articles and a 4-tier transcript extraction pipeline for YouTube videos (0ms DOM check, MutationObserver UI interaction, InnerTube API fallback, and timedtext captions).


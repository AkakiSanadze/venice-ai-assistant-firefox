<div align="center">
  <img src="icons/icon-128.png" alt="Venice AI Logo" width="128" height="128" />
  <h1>Venice AI Assistant (Firefox Edition)</h1>
  <p><em>Your intelligent, privacy-first, context-aware companion for Mozilla Firefox.</em></p>

  <!-- Badges -->
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
  <a href="#"><img src="https://img.shields.io/badge/Firefox-WebExtension%20(MV3)-orange.svg" alt="Firefox WebExtension MV3"></a>
  <a href="#"><img src="https://img.shields.io/badge/Version-5.7.5-informational.svg" alt="Version 5.7.5"></a>
  <a href="https://venice.ai"><img src="https://img.shields.io/badge/Powered_by-Venice_AI-purple.svg" alt="Venice AI"></a>
  <a href="#"><img src="https://img.shields.io/badge/Architecture-Modular_ESM-brightgreen.svg" alt="Modular ESM"></a>
  <a href="#"><img src="https://img.shields.io/badge/Privacy-100%25_Local_Storage-success.svg" alt="Privacy First"></a>
</div>

---

## 🌟 What's New in v5.7.5 & v5.7.x

### 🎯 Model Switcher Anchoring, Summary Bar & Refined Filters (v5.7.5)
- **Active Model Summary Bar & Anchoring:** `ModelModal` now anchors/scrolls to the currently active model and displays a pinned **Selected** summary bar with a 1-click **Locate** button and **Current** badge.
- **Recent Models Category (`🕒`):** Added a dedicated **Recent** filter preserving recently used text and image models in order.
- **Search UX & Refined Filters:** Added a clear-search button, a "Search in All Models" empty-state fallback, improved `coding`/`fast`/brand filtering, and relevance-ranked search prioritizing direct name/ID matches.
- **UI Sync & Settings Fix:** Synced Quick Favorites highlighting on new chat and conversation switches, and fixed the Settings default model dropdown filter (`!m.isImageModel`).

### 🚀 Highlighter, Capability-based Classification & Deprecation (v5.7.4)
- **Single-Pass Code Highlighter:** Replaced multi-pass chained regexes in `Markdown.highlightCode` with a single-pass tokenizer, preventing broken nested span tags (e.g. `<span <span class=...>`) and escaping issues.
- **Authoritative Model Classification:** Coding and Reasoning categories now use authoritative API capability flags (`capabilities.optimizedForCode`, `capabilities.supportsReasoning`) when available. Default fallback no longer mislabels general models as reasoning.
- **Brand Filters & Deprecation Handling:** Added GLM, Kimi, and MiniMax brand filters. Models past scheduled removal dates are automatically hidden, while soon-to-be-deprecated models display a clear `⚠️ Deprecated` badge with replacement model hints.
- **Full Testing & QA Guide:** Added comprehensive pre-release QA checklist in `TESTING_GUIDE.md` covering automated checks and smoke testing for Firefox & Chrome.

### 🌐 Full Venice Model Catalog & Public Loading (v5.7.3)
- **Full Catalog Sync:** Fixed undefined variable reference in `registry.js` that previously triggered a fallback to 26 static models, unlocking the full 140+ text and 50+ image model catalog.
- **Public `/models` Support:** The model catalog now loads freely even without entering an API key.

### 🛡️ Security Hardening, Debate Closing & Unit Tests (v5.7.2)
- **XSS, CSP & Protocol Hardening:** Removed raw HTML `<details>` passthrough in Markdown rendering, enforced strict `http(s):` citation/scrape validation, HTML-escaped model/price modals, and replaced `new Function()` in agent math evaluation with a CSP-safe recursive-descent parser (`safeEvaluateMath`).
- **Debate Closing Statements & Next-Turn Stepping:** Added dedicated Pro/Con closing statements before final moderator synthesis and wired the inline `Next ⏭️` step control.
- **Configurable Free TTS Endpoint & Privacy Notice:** Added custom Free TTS endpoint input (`freeTTSEndpoint`) and clear external proxy privacy disclosure in Settings.
- **Zero-Dependency Unit Test Suite:** Added `tests/unit.test.mjs` (`node --test`) verifying math parser, action parsing, XSS/citation safety, TTS sentence splitting, token estimation, metric parsing, and 100% bilingual i18n parity.
- **Dead Code & Race Condition Cleanup:** Removed legacy YouTube/Twitter message handlers from `background.js` and `content-script.js`, serialized `Settings.update()`, and prevented background price checks from overwriting concurrent UI changes.

### 🧹 Prompt Manager Improvements (v5.7.1)
- **Persistent Empty State & Delete All:** Fixed default prompt re-seeding after user clears all prompts, added **Delete All** action in Prompt Manager, and added a quick **+ Add Prompt** button in the toolbar.

### 👁️ Dedicated Vision Model & Facebook Integration (v5.7.0)
- **Dedicated Vision Model Fallback:** Automatically switches to an ultra-fast vision model (`e2ee-glm-5-3-flash` by default) whenever social media posts contain images or diagrams, even when the user's active chat model is text-only.
- **Facebook Post & Comment Analysis:** Extracts post text, author handle, engagement metrics (reactions, comments, shares), multi-image galleries, and audience discussions.
- **Visual OCR & Image Descriptions:** Verbatim transcription and visual understanding integrated into prompt context without manual image re-uploading.

### 🎵 TikTok Captions, Comments & Audio Transcription (v5.6.0)
- **TikTok Metadata & Native Subtitles:** Extracts creator info, caption, metrics (likes, comments, shares), and native closed captions (CC / WebVTT).
- **Whisper Transcription Option:** When native closed captions are unavailable, optionally transcribes TikTok audio streams via Venice Whisper Large v3.

### 🎙️ Video Transcription with Whisper Large v3 (v5.5.0)
- **Audio/Video Stream Transcription:** Directly downloads media audio/video and transcribes timestamped segments via Venice ASR (`openai/whisper-large-v3`).
- **Interactive Cost Confirmation Dialog:** Displays duration and estimated cost (~$0.006/min) with *Transcribe & Analyze* or *Skip Video* options before initiating API calls.

---

## 🌟 What's New in v5.4.0

### 💬 YouTube & X/Twitter Comments & Audience Sentiment Analysis (v5.4.0)
- **YouTube Top Comments Extraction:** Automatically pulls top viewer comments and reactions via InnerTube continuation or DOM, providing audience perspective alongside the video transcript.
- **X/Twitter Post & Reply Extraction:** Context reader seamlessly extracts original tweets, author handles, engagement metrics (likes, retweets, replies), and top conversation replies without disrupting scroll position.
- **Audience Sentiment in Summaries:** Summaries on YouTube or X/Twitter automatically synthesize public sentiment, trending opinions, controversies, and top audience questions into a dedicated analysis section.
- **Context-Aware Mode Support:** Integrates across Standard chat, Autonomous Agent, AI Council, and AI Debate modes with instant status updates (`status.analyzingTwitter`).

---

## 🌟 What's New in v5.3.0 & v5.2.x

### 🏛️ Native AI Council & Deliberation Engine (v5.3.0)
- **Multi-Expert Parallel Deliberation:** Coordinates 2–4 specialized Venice models (e.g., DeepSeek V3.2, Llama 3.3 70B, Kimi K2, Qwen 2.5 Coder) analyzing complex questions concurrently.
- **100% Verifiable & Transparent Reasoning:** Each expert's internal thinking process (`<think>` reasoning trace) is displayed openly and verbatim in the chat, allowing complete fact-checking of the logic.
- **Authoritative Chairman Synthesis:** The Council Chairman synthesizes points of consensus, pinpoints irreconcilable tensions, evaluates evidentiary strength, and provides an actionable final recommendation.
- **Smart Expert Presets:** Includes 1-click curated teams for Strategic Executive Board, Software Architecture Audit, Scientific Empirical Research, and Hardware-Isolated TEE enclaves.
- **Multimodal & Web Grounding:** Analyzes active web tabs, YouTube transcripts, uploaded PDFs/code, with optional live Venice web search.

### ⚔️ Interactive AI Debate Engine (v5.3.0)
- **Adversarial Intellectual Clash:** Pits Pro (Affirmative) and Con (Opposition) models against each other under the guidance of an impartial AI Moderator (Host).
- **Structured 5-Phase Debate Flow:**
  1. *Host Introduction:* Core stakes & 3 incisive debate questions.
  2. *Opening Statements:* Foundational theses & strategic arguments.
  3. *Rebuttal Rounds (1–3 rounds):* Direct counter-attacks addressing opponent arguments.
  4. *Closing Statements:* Decisive summaries of enduring points.
  5. *Host Balanced Synthesis:* Impartial evaluation of argument strengths without superficial winner declarations.
- **Live Controls & User Interventions:** Real-time `Pause ⏸️`, `Resume ▶️`, `Next Turn ⏭️`, `Stop ⏹️` controls, plus the ability for the user to intervene with audience questions/comments that debaters immediately address.
- **Comprehensive Verbatim Markdown Export:** 1-click export containing all debater and council turns, reasoning traces, citations, and syntheses.

### 🤖 Autonomous ReAct Browser Agent & Command Palette (v5.2.0 – v5.2.6)
- **Autonomous Multi-Step ReAct Loop:** Executes tool calls (`read_active_tab`, `search_web`, `list_open_tabs`, `read_tab_by_id`, `scrape_url`, `calculate`, `generate_image`) with iterative self-correction.
- **Command Palette (`Cmd+K` / `Ctrl+K`):** Instant keyboard launcher to switch models, trigger workflows, start incognito chats, or toggle agent/webSearch modes.
- **Budget Ceiling & Confirmation Dialog:** Pre-flight cost estimation dialog with customizable max steps (1–25) and budget cap ($ USD) to prevent unexpected token spend.

---

## 🦊 Firefox Features & Optimizations

- 🦊 **Native Firefox Sidebar (`sidebar_action`):** Fits cleanly into Firefox's native sidebar panel, accessible with `Ctrl+Shift+K` (Win/Linux) or `Cmd+Shift+K` (Mac).
- 🎙️ **Free Neural TTS Engine (v4.6.0):** 100% Free Neural Text-to-Speech powered by Edge Neural Voices (0 Venice Tokens). Includes high-fidelity Georgian voices (**🇬🇪 ეკა** and **🇬🇪 გიორგი**), multi-language auto-detection, and a voice test button.
- 🔤 **Custom Typography & Font Size Controls (v4.6.0):** Comprehensive font customization including Georgian-optimized presets (FiraGO, Noto Sans Georgian, BPG Classic), modern UI fonts (Inter, Roboto), monospace (JetBrains Mono/Fira Code), custom font entry, font size slider (11–22px), and keyboard shortcuts (`Cmd/Ctrl+Shift++/-`).
- 🎧 **Advanced TTS Audio Player:** ElevenReader-style real-time sentence highlighting, timeline scrubbing, interactive click-to-seek, speed control, gapless audio merging, and cost breakdown (marked FREE for neural voices).
- 🔄 **Cross-Browser Service Worker / Background Script:** Fully compatible with Firefox Manifest V3 event page architecture.
- ⚡ **YouTube Transcript Engine:** Enhanced with Firefox `window.wrappedJSObject` access and resilient fallbacks for instant transcript extraction.
- 🎨 **Firefox-Native Scrollbars:** Styled with modern CSS `scrollbar-width` and `scrollbar-color` properties.
- 🔒 **Secure API Key Handling & Sanitized Backups:** API keys are strictly excluded from backup exports to prevent leaks, imported settings are schema-whitelisted, and YouTube context requests are restricted to HTTPS YouTube origins.

---

## 📋 16 Curated Quick Prompts Suite

Venice AI Assistant comes pre-loaded with **16 production-grade, highly practical prompts** accessible as 1-click buttons directly above the chat input:

| Button Label | Category | Purpose |
| :--- | :--- | :--- |
| **`Summarize`** | General | High-level summary followed by 3-5 bulleted key takeaways. |
| **`Key Points`** | Analysis | Extracts essential findings and arguments with bold section headers. |
| **`Brief`** | Executive | Executive summary, metrics, risks/opportunities, and recommended next steps. |
| **`Mindmap`** | Structure | Hierarchical text-based mindmap breaking down central and sub-themes. |
| **`ELI5`** | Explanatory | Explains complex topics in plain, accessible language using analogies. |
| **`Deep Dive`** | Analysis | Rigorous analytical breakdown evaluating underlying assumptions and evidence. |
| **`Action Items`** | Productivity | Extracts all to-dos, decisions, and tasks organized by priority. |
| **`Q&A`** | Learning | Top 10 most insightful questions answered directly from the source text. |
| **`Critique`** | Fact-Check | Assesses logical validity, potential bias, and unverified claims. |
| **`Tutorial`** | How-To | Step-by-step instructional guide with clear numbered actions. |
| **`Compress`** | Distillation | Condenses text into ultra-dense information density for knowledge bases. |
| **`Code Review`** | Engineering | Identifies bugs, security vulnerabilities, and style optimizations with diffs. |
| **`Interview Notes`** | Research | Structures interviews by key topics, notable speaker quotes, and conclusions. |
| **`Counterpoint`** | Debate | Formulates strong, well-reasoned counterarguments and opposing perspectives. |
| **`Social Post`** | Content | Crafts engaging Twitter/X threads or LinkedIn posts with key takeaways. |
| **`Polish`** | Writing | Proofreads and elevates tone, vocabulary, and flow while preserving voice. |

*(All prompts can be customized, edited, duplicated, or reset via the **Prompt Manager**).*

---

## ⌨️ Keyboard Shortcuts & Quick Actions

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+Shift+Y` (Win/Linux) / `Cmd+Shift+Y` (Mac) | Toggle Venice AI Assistant Sidebar |
| `Enter` | Send message |
| `Shift + Enter` | Insert newline in chat input |
| `Cmd/Ctrl + N` | Start a fresh new chat session |
| `Cmd/Ctrl + M` | Open Model Selector & Favorites |
| `Cmd/Ctrl + Shift + S` | Capture Tab Screenshot for multimodal vision |
| `Cmd/Ctrl + Shift + C` | Copy last assistant response to clipboard |
| `Esc` | Close any active modal or popover menu |
| Click Quick Prompt Pill | Send prompt template with active context immediately |

---

## ⚡ Quick Start Guide for Firefox

### Installation in Firefox

1. **Open Firefox Debugging:**
   In Firefox address bar, navigate to:
   ```
   about:debugging#/runtime/this-firefox
   ```
2. **Load Temporary Add-on:**
   Click the **"Load Temporary Add-on..."** button.
3. **Select `manifest.json`:**
   Browse to this project folder and choose the `manifest.json` file:
   `/Users/akakisanadze/Desktop/Firefox - Venice AI Assistant Project/manifest.json`
4. **Open the Sidebar:**
   - Press `Cmd+Shift+Y` (Mac) or `Ctrl+Shift+Y` (Windows/Linux), OR
   - Click the Venice AI Assistant icon in the Firefox toolbar.

### Configuration

1. Open the Sidebar.
2. Click the **Settings** gear icon (⚙️).
3. Paste your **Venice AI API Key** ([get your key from Venice.ai](https://venice.ai/settings/api)).
4. Choose your preferred Default Model, Voice, Theme, and AI Persona.

---

## 🏗️ Technical Architecture

```
├── app.js                   # Application entry point, modal orchestrator, & event bus
├── manifest.json            # Firefox Manifest V3 configuration & sidebar_action
├── sidebar.html             # Clean, semantic Sidebar layout
├── styles.css               # Modern, accessible styling with full theming & Firefox scrollbars
├── background.js            # Background script (sidebarAction, price alarms, & context menus)
├── content-script.js        # DOM extraction heuristics (articles, X/Twitter, TikTok, Facebook, YouTube metadata)
├── tests/
│   └── unit.test.mjs        # Zero-dependency Node unit test suite (node --test)
├── libs/                    # Local parsers (PDF.js worker, Mammoth.js)
├── icons/                   # Extension icons (16px, 48px, 128px)
└── src/
    ├── agent/
    │   └── agent-engine.js  # ReAct Autonomous Agent, CSP-safe math, & browser/search tools
    ├── api/
    │   ├── free-tts.js      # Free neural TTS audio synthesizer (configurable Edge TTS endpoint)
    │   └── venice.js        # Venice API client (SSE streaming, web search citations, vision, models, Kokoro TTS)
    ├── context/
    │   ├── page-reader.js   # Active tab, MAIN-world YouTube transcript/comments, PDF, & social extractor
    │   └── document-reader.js # Local PDF & DOCX file reader
    ├── i18n/
    │   └── translations.js  # Bilingual Internationalization subsystem (🇬🇪 KA / 🇺🇸 EN)
    ├── models/
    │   ├── price-monitor.js # Model price check & new model discovery engine
    │   └── registry.js      # Dynamic model catalog, capabilities, context limits, & pricing
    ├── modes/
    │   ├── council-engine.js# Multi-expert parallel council & Chairman synthesis engine
    │   ├── debate-engine.js # 5-phase adversarial debate engine (step, pause/resume, closing, interventions)
    │   ├── presets.js       # Curated Council & Debate expert presets
    │   └── prompts.js       # Structured mode prompts
    ├── storage/
    │   ├── db.js            # IndexedDB conversation store & message metrics
    │   ├── prompts.js       # 16 Curated default prompts & prompt storage CRUD
    │   └── settings.js      # Serialized settings persistence, DIEM cache, & encrypted API keys
    ├── ui/
    │   ├── balance-widget.js# Header DIEM/USD balance pill, popover, & epoch reset countdown
    │   ├── chat.js          # Primary chat controller, streaming coordinator, & metrics
    │   ├── command-palette.js# Keyboard launcher (Cmd/Ctrl+K)
    │   ├── history-modal.js # Searchable chat history & session manager
    │   ├── icons.js         # Lightweight SVG icon factory & brand logos
    │   ├── image-modal.js   # Image Studio modal controller
    │   ├── markdown.js      # Safe Markdown renderer (tables, math, <think>, citations, timestamps)
    │   ├── model-modal.js   # Model selector & favorite manager
    │   ├── price-modal.js   # Model price changes & new model release alerts modal
    │   ├── prompt-modal.js  # Prompt management modal (CRUD, Delete All, & JSON import/export)
    │   ├── settings-modal.js# Comprehensive settings dialog (API Keys, Currency, Typography, TTS, Personas)
    │   ├── tts-player.js    # Audio player with real-time word-boundary sentence highlighting
    │   └── workflow-modal.js# AI Reasoning Chains & Workflows configuration modal
    ├── utils/
    │   └── tokens.js        # Token estimation, currency formatting, & search surcharge calculation
    └── workflows/
        └── chain-runner.js  # Multi-pass sequential AI reasoning pipeline executor
```

### Data Flow Diagram

```mermaid
graph TD
    User([User in Browser]) -->|Opens Side Panel| App[app.js]
    App --> Chat[src/ui/chat.js]
    App --> Modals[Modals: Models, Prompts, Images, Settings]
    
    Chat -->|Request Page / Video Context| PR[src/context/page-reader.js]
    PR -->|Query Tab DOM| CS[content-script.js]
    CS -->|Bypass CORS via Worker| BG[background.js]
    BG -->|InnerTube API| YT[YouTube Service]
    
    Chat -->|Stream Request| API[src/api/venice.js]
    API -->|SSE Stream| Venice[Venice AI Servers]
    Venice -->|Response Chunks| API
    API -->|Render Markdown & Think Blocks| MD[src/ui/markdown.js]
    MD --> Chat
    
    Chat -->|Persist History| DB[src/storage/db.js]
    DB --> Local[(chrome.storage.local)]
```

---

## 🔒 Security & Privacy

- **No Third-Party Telemetry:** We collect zero tracking data, analytics, or behavioral telemetry.
- **Direct API Connection:** All requests are sent directly from your browser to `api.venice.ai`.
- **Local Sandbox Storage:** Your API key, custom prompts, and conversation history are stored exclusively in Chrome's sandboxed `chrome.storage.local`.
- **Protected Environment:** `.gitignore` rules strictly prevent accidental commits of local backup files, environment files, or personal chat exports.

---

## 🤝 Contributing

Contributions, feedback, and feature requests are welcome!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'feat: Add AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the [MIT License](LICENSE).

<div align="center">
  <p>Built with ❤️ for the Venice AI & open-source AI community.</p>
</div>

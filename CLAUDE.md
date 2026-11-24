# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Venice AI Assistant (Firefox Edition, v5.7.5) is a Firefox WebExtension (Manifest V3) that provides an AI-powered sidebar for context-aware chat, document analysis, image generation, and text-to-speech using the Venice AI API.

## Architecture

The extension uses standard Manifest V3 architecture with modular ECMAScript Modules (ESM) and Firefox `sidebar_action`:

- **`app.js`** - Application bootstrap, command palette, and modal coordinator (`VeniceAssistantApp`)
- **`src/ui/chat.js`** - Main chat controller (`ChatController`), handling messaging, streaming SSE, prompt execution, screenshots, voice dictation, shortcuts, agent execution, council deliberation, debate clash, and export
- **`src/ui/`** - Modals and UI helpers (`model-modal.js`, `prompt-modal.js`, `image-modal.js`, `history-modal.js`, `settings-modal.js`, `workflow-modal.js`, `price-modal.js`, `balance-widget.js`, `command-palette.js`, `tts-player.js`, `markdown.js`, `icons.js`)
- **`src/modes/`** - Native multi-model intelligence engines (`council-engine.js`, `debate-engine.js`, `presets.js`, `prompts.js`)
- **`src/agent/`** - Autonomous ReAct browser agent engine (`agent-engine.js`)
- **`src/workflows/`** - Sequential reasoning chains (`chain-runner.js` with `DEFAULT_WORKFLOWS` and `ChainRunner`)
- **`src/api/`** - API clients: `venice.js` (streaming completions, vision, image generation, Kokoro TTS, web search citations, agent tool calling) and `free-tts.js` (Free Neural Edge TTS with Georgian studio voices)
- **`src/context/`** - Context extractors: `page-reader.js` (active tab, PDF tabs, YouTube transcripts, Twitter threads, multi-tab) and `document-reader.js` (PDF.js and Mammoth.js)
- **`src/models/`** - Model registry (`registry.js`) and background price/new model monitor (`price-monitor.js`)
- **`src/storage/`** - Local storage wrappers: `db.js` (IndexedDB conversations), `prompts.js` (curated defaults & CRUD), `settings.js` (preferences, personas, council/debate presets & keys)
- **`src/i18n/`** - Bilingual internationalization subsystem (`translations.js` with Georgian KA / English EN)
- **`src/utils/tokens.js`** - Context token estimation, limit checking, web search surcharge, and DIEM/USD currency formatting
- **`content-script.js`** - DOM content extraction (articles, X/Twitter threads, TikTok, Facebook, YouTube metadata)
- **`background.js`** - Background script handling native Firefox sidebar behavior (`sidebarAction`), context menus, and background price/new-model alarms
- **`tests/unit.test.mjs`** - Zero-dependency Node unit test suite (`node --test tests/unit.test.mjs`)

## Data Flow

```
User → app.js → src/ui/chat.js → src/context/page-reader.js (content-script.js) → src/api/venice.js (SSE) → src/ui/markdown.js → src/storage/db.js
```

For YouTube & Fact-Check: `chat.js` → `chain-runner.js` → `page-reader.js` → `content-script.js` → `background.js` → transcript → `venice.js`
For Autonomous Agent: `chat.js` → `src/agent/agent-engine.js` → `PageReader` / `veniceAPI` (iterative ReAct loop)
For AI Council: `chat.js` → `src/modes/council-engine.js` → parallel model queries → chairman synthesis
For AI Debate: `chat.js` → `src/modes/debate-engine.js` → host intro → opening statements → rebuttal rounds → host synthesis
For Workflows: `chat.js` → `src/workflows/chain-runner.js` → `veniceAPI.streamChat` (sequential pipeline)
For TTS: `chat.js` → `src/ui/tts-player.js` → `freeTTS.speak` / `veniceAPI.generateSpeech` (gapless WAV merge + real-time sentence highlight)

## Key Patterns

- **ES Modules**: Pure ESM architecture loaded via `<script type="module" src="app.js"></script>`
- **Firefox Sidebar (`sidebar_action`)**: Native sidebar integration in Firefox (`_execute_sidebar_action`)
- **Command Palette (`Cmd+K` / `Ctrl+K`)**: Global keyboard launcher for quick actions, models, workflows, and tools
- **AI Council & Deliberation Engine**: Multi-expert parallel reasoning with visible `<think>` traces and chairman consensus
- **Interactive AI Debate Engine**: Adversarial clash between Pro & Con with real-time pause/resume/intervene controls
- **Autonomous ReAct Browser Agent**: Multi-step investigation, tab inspection, live web search, and auto-synthesis
- **Hermes-Style Fact-Checking**: 3-stage autonomous claim extraction, live web search verification, and executive verdict matrix with interactive YouTube timestamp seek
- **Bilingual i18n Subsystem**: Instant 1-click toggle between Georgian (🇬🇪 KA) and English (🇺🇸 EN) across the entire UI
- **DIEM & USD Tracker**: Dual accounting for staked VVV DIEM allowance, resets countdown, and account deposit balance
- **Advanced TTS Player**: Real-time ElevenReader-style sentence highlighting, interactive click-to-seek, timeline scrubber, gapless audio merging, and Markdown normalization
- **Streaming SSE & Citations**: Event-stream parsing with collapsible `<think>` reasoning blocks and live web search source proof drawer
- **Multimodal Vision**: Screenshot capture (`captureVisibleTab`) and file uploads formatted as OpenAI/Venice image_url payloads
- **Reasoning Chains**: Multi-step workflows (`/chain`) chaining context and assertions sequentially
- **Chat Export**: Instant export to Markdown, TXT, JSON, or system clipboard
- **System Personas**: Built-in persona profiles (*Senior Architect*, *Fact Checker*, *Writer*, *Translator*) with custom system prompt overrides
- **Markdown & Syntax Highlighting**: GFM tables, LaTeX math (`$$...$$`), and lightweight zero-dependency syntax highlighting
- **Voice Typing**: Web Speech API dictation with multilingual popover (Georgian ka-GE default)
- **Context Menus**: Right-click integration on web selection (Summarize, Explain, Translate, Fact-check)
- **Multi-Tab Context**: Parallel tab extraction via `browser.tabs` / `chrome.tabs`
- **Zero-Trace Incognito**: Ephemeral in-memory chat session (`Alt+Shift+N`) with optional *Save to History*

## Testing in Firefox

Run the extension:
1. Open `about:debugging#/runtime/this-firefox` in Firefox
2. Click "Load Temporary Add-on..."
3. Select `manifest.json` from this project folder
4. Toggle sidebar with `Ctrl+Shift+K` (Windows) or `Cmd+Shift+K` (Mac)
5. Add Venice AI API key in Settings

## External Dependencies

- Venice AI API (`api.venice.ai`) - chat, images, TTS
- YouTube InnerTube API - transcript fetching
- PDF.js - PDF parsing
- Mammoth.js - DOCX parsing

## Versioning Policy

- Always maintain the current version in `manifest.json`.
- When implementing new updates, features, or bug fixes, automatically increment the version number in `manifest.json` (e.g., `4.0` -> `4.0.1` for patches/fixes, `4.1` for new features, `5.0` for major releases).

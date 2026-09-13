# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Venice AI Assistant (Firefox Edition) is a Firefox WebExtension (Manifest V3) that provides an AI-powered sidebar for context-aware chat, document analysis, image generation, and text-to-speech using the Venice AI API.

## Architecture

The extension uses standard Manifest V3 architecture with modular ECMAScript Modules (ESM) and Firefox `sidebar_action`:

- **`app.js`** - Application bootstrap and modal coordinator (`VeniceAssistantApp`)
- **`src/ui/chat.js`** - Main chat controller (`ChatController`), handling messaging, streaming SSE, prompt execution, screenshots, voice dictation, shortcuts, and export
- **`src/ui/`** - Modals and UI helpers (`model-modal.js`, `prompt-modal.js`, `image-modal.js`, `history-modal.js`, `settings-modal.js`, `workflow-modal.js`, `markdown.js`, `icons.js`)
- **`src/workflows/`** - Sequential reasoning chains (`chain-runner.js` with `DEFAULT_WORKFLOWS` and `ChainRunner`)
- **`src/api/venice.js`** - Venice AI API client (`VeniceAPI`), handling streaming completions with multimodal vision support, image generation, TTS, and live model fetching
- **`src/context/`** - Page extraction (`page-reader.js` with multi-tab support) and document parsing for PDF/DOCX (`document-reader.js`)
- **`src/models/registry.js`** - Model catalog, categories, dynamic updates from API, and capabilities
- **`src/storage/`** - Local storage wrappers: `db.js` (conversations), `prompts.js` (curated defaults & CRUD), `settings.js` (preferences, AI personas & keys)
- **`src/utils/tokens.js`** - Context token estimation and limit checking
- **`content-script.js`** - DOM content extraction and YouTube transcript extraction (DOM, InnerTube, timedtext)
- **`background.js`** - Background script handling native Firefox sidebar behavior (`sidebarAction`), context menus, and YouTube transcript access

## Data Flow

```
User → app.js → src/ui/chat.js → src/context/page-reader.js (content-script.js) → src/api/venice.js (SSE) → src/ui/markdown.js → src/storage/db.js
```

For YouTube: `chat.js` → `page-reader.js` → `content-script.js` → `background.js` (InnerTube API) → transcript
For Workflows: `chat.js` → `src/workflows/chain-runner.js` → `veniceAPI.streamChat` (sequential pipeline)

## Key Patterns

- **ES Modules**: Pure ESM architecture loaded via `<script type="module" src="app.js"></script>`
- **Firefox Sidebar (`sidebar_action`)**: Native sidebar integration in Firefox
- **Streaming SSE**: Event-stream parsing with dedicated collapsible `<think>` reasoning blocks
- **Multimodal Vision**: Screenshot capture (`captureVisibleTab`) and file uploads formatted as OpenAI/Venice image_url payloads
- **Reasoning Chains**: Multi-step workflows (`/chain`) chaining context and assertions sequentially
- **Chat Export**: Instant export to Markdown, TXT, JSON, or system clipboard
- **System Personas**: Built-in persona profiles (*Senior Architect*, *Fact Checker*, *Writer*, *Translator*) with custom system prompt overrides
- **Markdown & Math**: GFM tables with column alignment and LaTeX math rendering (`$$...$$`, `$..$`)
- **Voice Typing**: Web Speech API dictation with live visual animation
- **Context Menus**: Right-click integration on web selection (Summarize, Explain, Translate, Fact-check)
- **Multi-Tab Context**: Parallel tab extraction via `browser.tabs` / `chrome.tabs`

## Testing in Firefox

Run the extension:
1. Open `about:debugging#/runtime/this-firefox` in Firefox
2. Click "Load Temporary Add-on..."
3. Select `manifest.json` from this project folder
4. Toggle sidebar with `Ctrl+Shift+Y` (Windows) or `Cmd+Shift+Y` (Mac)
5. Add Venice AI API key in Settings

## External Dependencies

- Venice AI API (`api.venice.ai`) - chat, images, TTS
- YouTube InnerTube API - transcript fetching
- PDF.js - PDF parsing
- Mammoth.js - DOCX parsing

## Versioning Policy

- Always maintain the current version in `manifest.json`.
- When implementing new updates, features, or bug fixes, automatically increment the version number in `manifest.json` (e.g., `4.0` -> `4.0.1` for patches/fixes, `4.1` for new features, `5.0` for major releases).

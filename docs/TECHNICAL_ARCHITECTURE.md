# Venice AI Assistant Chrome Extension - Technical Architecture (v5.1.2)

This document provides a comprehensive technical overview of the Venice AI Assistant Chrome Extension (v5.1.2). It is intended for senior engineers and architects to understand the system design, module interactions, data flow, security model, and performance characteristics.

---

## 1. High-Level System Architecture

The extension is architected as a pure ECMAScript Module (ESM) system adhering to Chrome Manifest V3 specifications. It consists of three primary execution contexts:

1. **Native Side Panel UI (`app.js` & `src/ui/*`)**: Primary user interface hosted in Chrome's native Side Panel window.
2. **Background Service Worker (`background.js`)**: Event-driven background process managing alarms, context menus, notifications, and CORS bypass.
3. **Content Scripts (`content-script.js`)**: Isolated scripts injected into web pages to extract DOM articles, YouTube transcripts, and Twitter/X threads.

```mermaid
graph TD
    subgraph Browser Side Panel
        App[app.js<br/>App Orchestrator] --> Chat[src/ui/chat.js<br/>Chat Controller]
        App --> Balance[src/ui/balance-widget.js<br/>DIEM & Limits]
        App --> Modals[src/ui/* Modals<br/>Models, Workflows, Images, Prompts, Prices, Settings]
        Chat --> TTS[src/ui/tts-player.js<br/>Advanced Audio Player]
        Chat --> MD[src/ui/markdown.js<br/>Streaming Markdown & Math]
    end

    subgraph Chrome Storage & State
        DB[(IndexedDB / src/storage/db.js)]
        SettingsStore[(chrome.storage.local / src/storage/settings.js)]
    end

    subgraph Background Services
        SW[background.js<br/>MV3 Service Worker]
        Alarms[chrome.alarms<br/>Periodic Price Monitor]
        Menus[chrome.contextMenus<br/>Selection Actions]
    end

    subgraph Web Page Context
        CS[content-script.js<br/>DOM & Readability]
        YT_DOM[YouTube DOM & TimedText]
        Twitter_DOM[Twitter/X Thread DOM]
    end

    subgraph External APIs
        VeniceAPI[Venice AI API<br/>api.venice.ai]
        EdgeTTS[Microsoft Edge Neural TTS]
    end

    App <--> SettingsStore
    Chat <--> DB
    Chat <--> SW
    Chat -->|Extract Context| CS
    CS --> YT_DOM
    CS --> Twitter_DOM
    SW --> Alarms
    SW --> Menus
    Chat -->|Inference & Citations| VeniceAPI
    TTS -->|Zero-Token Voice| EdgeTTS
```

---

## 2. Core Subsystems

### 2.1 Multi-Tier Context Extraction Pipeline
The `PageReader` orchestrates context gathering across multiple web modalities:
- **Web Pages**: Content scripts clean DOM trees (removing ads, scripts, nav, footer) and extract readable article text.
- **YouTube Transcripts (4-Tier Fallback)**:
  1. *Tier 1 (Direct MAIN-World TimedText)*: Executes in the page context to directly fetch JSON3/XML caption tracks matching the target video ID without UI interaction (<200ms).
  2. *Tier 2 (Visible DOM Segments)*: Scrapes rendered transcript elements (`transcript-segment-view-model`).
  3. *Tier 3 (UI Interaction Simulation)*: Expands the description box, clicks the transcript button, and polls for segment elements (<1.5s).
  4. *Tier 4 (Metadata Fallback)*: Extracts video title, author, and description if captions are unavailable.
- **Browser PDF Tabs**: Detects `.pdf` URLs (both online and `file://`) and parses text using client-side PDF.js with 0ms in-memory caching.
- **Twitter / X.com**: Dedicated extractors for focused tweets, parent threads, and replies.
- **Multi-Tab Research**: Queries selected tabs via `chrome.tabs` and concatenates content into a single unified context payload.

### 2.2 Hermes-Style Fact-Checking & Multi-Step Workflows
Multi-step reasoning pipelines are managed by `ChainRunner` (`src/workflows/chain-runner.js`):
```mermaid
sequenceDiagram
    participant User
    participant Chat as chat.js
    participant Runner as chain-runner.js
    participant API as venice.js (SSE)
    participant Web as Venice Live Search

    User->>Chat: Run /factcheck or Personal Prompt
    Chat->>Runner: run(Deep Research Workflow, Context)
    
    rect rgb(30, 35, 45)
        Note over Runner,API: Step 1: Claim Extraction (webSearch: off)
        Runner->>API: streamChat(Extract claims + timestamps + queries)
        API-->>Runner: 5-8 Verifiable Claims with [MM:SS]
    end

    rect rgb(35, 45, 55)
        Note over Runner,Web: Step 2: Live Web Verification (webSearch: on)
        Runner->>API: streamChat(Verify claims against live web)
        API->>Web: Web Search Queries
        Web-->>API: Live Search Results + Citations
        API-->>Runner: Verified Evidence + Markdown Citations
    end

    rect rgb(30, 45, 35)
        Note over Runner,Chat: Step 3: Executive Verdict & Synthesis
        Runner->>API: streamChat(Synthesize verdicts, credibility score)
        API-->>Runner: Final Structured Verdict Report
    end

    Runner-->>Chat: Render Collapsible Log Accordion + Verdict Report
    Chat-->>User: Interactive Report with Clickable [MM:SS] YouTube Seek
```

### 2.3 Live Web Search Citations & Source Proof Box
When `webSearch: true` is enabled:
1. Venice AI streams text completions alongside structured `web_search_citations`.
2. The SSE parser extracts citation metadata (title, URL, domain badge).
3. `Markdown.js` renders a collapsible **Source Proof Box** above the response, providing direct source verification links.

### 2.4 DIEM & USD Dynamic Accounting
- Daily allowance is calculated from staked VVV and inference key limits.
- The assistant incorporates Venice's flat **$0.01 USD / 0.01 DIEM** web search fee into total turn and workflow calculations.
- Cost display dynamically alternates between **DIEM** (when balance > 0) and **USD** (when depleted), with tooltip breakdowns revealing exact token vs. search splits.

### 2.5 Dual TTS & Interactive Read-Along Studio
- **Free Neural TTS**: Calls Edge Neural AI voices for studio-quality Georgian (`ka-GE-EkaNeural`, `ka-GE-GiorgiNeural`) and international speech at zero token cost.
- **Sentence Read-Along**: `splitIntoSentences` protects abbreviations (Georgian and Latin), decimals, and URLs.
- **Audio Concatenation**: Decodes multiple audio chunks into a seamless 16-bit PCM WAV blob via `AudioBuffer`, ensuring sample-accurate playback and timeline seeking.

---

## 3. Data Storage & Schema Architecture

All user data remains strictly client-side:

### IndexedDB (`src/storage/db.js`)
- `conversations`: Stores conversation metadata, thread title, model ID, createdAt, updatedAt.
- `messages`: Stores individual turns:
  - `role`: `'user'` | `'assistant'` | `'system'`
  - `content`: Raw markdown string
  - `thinking`: Reasoning thought process (`<think>`)
  - `citations`: Array of web citation objects (`{ title, url, domain }`)
  - `metrics`: `{ tokens, cost, durationMs, speed, costCurrency }`
  - `timestamp`: Message epoch timestamp

### Chrome Local Storage (`src/storage/settings.js`)
- Key: `'venice_settings_v3'`
- Stores user preferences, API keys, AI personas, typography, favorites, and cached DIEM limits.
- **Migration Engine**: Automatic versioned migrations guarantee schema integrity across extension upgrades.

---

## 4. Security & Privacy Posture

1. **Content Script Isolation**: Content scripts execute in an isolated world and validate `sender.id === chrome.runtime.id` to prevent cross-origin message spoofing.
2. **Direct HTTPS Connections**: All inference requests communicate strictly with `https://api.venice.ai/*` without intermediary proxies.
3. **Zero Analytics / Telemetry**: No third-party analytics, tracking pixels, or remote scripts are bundled.
4. **Credential Sanitation**: Backups generated via the Prompt Manager or Settings dialog strictly scrub API keys and secrets prior to serialization.
5. **Zero-Trace Incognito**: Ephemeral sessions bypass IndexedDB and local storage entirely, holding conversation state in volatile memory.

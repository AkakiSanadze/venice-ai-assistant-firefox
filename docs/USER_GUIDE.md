# Venice AI Assistant - Complete User Guide (v5.1.2)

Welcome to the **Venice AI Assistant**! This guide is designed to help you get the most out of your AI companion. Whether you're a complete beginner or a power user, we'll walk you through every feature step-by-step.

---

## 1. What is Venice AI Assistant?

Venice AI Assistant is a privacy-first, open-source Chrome Extension (Manifest V3) that lives directly inside your browser's native **Side Panel**. It integrates Venice AI's uncensored, state-of-the-art models right alongside your everyday browsing.

Key capabilities include:
- **Autonomous Agentic Fact-Checking** with live web verification and interactive YouTube timestamp seek.
- **Active Web Context Extraction** for web articles, YouTube transcripts, browser PDF tabs, and Twitter/X threads.
- **Live Web Search & Verified Citations** with a collapsible source proof box.
- **DIEM & USD Balance Tracker** showing daily allowance resets and real-time inference costs.
- **Free Studio Neural Text-to-Speech (TTS)** with sample-accurate sentence highlighting and gapless audio.
- **Multilingual Voice Typing (Voice Dictation)** in Georgian (`ka-GE`) and 8 other languages.
- **Dedicated Image Studio** with customizable models, aspect ratios, and artistic styles.
- **Multi-Step Reasoning Workflows (`/chain`)** for research, code audits, and cultural localization.
- **Bilingual Interface** with instant 1-click switching between Georgian (🇬🇪) and English (🇺🇸).
- **Ephemeral Zero-Trace Incognito Mode** running 100% in-memory.

---

## 2. Quick Installation & Setup

1. **Load Extension in Developer Mode:**
   - Open Google Chrome (or Brave / Chromium browser) and navigate to `chrome://extensions/`.
   - Enable **Developer mode** in the top right.
   - Click **Load unpacked** in the top left and select the project folder.
2. **Pin to Chrome Toolbar:**
   - Click the puzzle icon (🧩) in Chrome's toolbar and pin **Venice AI Assistant**.
3. **Open the Side Panel:**
   - Press `Ctrl+Shift+K` (Windows/Linux) or `Cmd+Shift+K` (Mac), or click the toolbar icon.
4. **Enter Your Venice AI API Key:**
   - Click the **Settings** gear icon (⚙️) in the top right of the sidebar.
   - Paste your API key from [venice.ai/settings/api](https://venice.ai/settings/api) and click **Save**.
   - *(Optional)* Add an Admin API Key if you want to track your account's total prepaid USD deposit.

---

## 3. UI Overview & Key Controls

### Top Header Bar
- **Model Selector Pill (`🤖`)**: Displays the active model, privacy tier (Zero-Log `🔒` vs. Hardware TEE `🛡️`), and context limit. Click or press `Alt+M` to open the Model Palette.
- **DIEM Balance Pill (`💎`)**: Shows your current DIEM allowance or USD balance. Click to open the **Balance Details Popover** with daily reset countdowns and deposit limits.
- **Language Switcher (`🇬🇪 KA` / `🇺🇸 EN`)**: Toggles the entire extension UI between Georgian and English in real time.
- **Web Search Toggle (`🌐`)**: Enables or disables live internet search. Your preference persists automatically.
- **New Chat (`➕`)**:
  - *Click*: Starts a fresh normal chat session (`Alt+N`).
  - *Right-Click or Long-Press*: Reveals the New Chat dropdown menu with **New Incognito Chat** (`Alt+Shift+N`).
- **History (`🕒`)**: Opens your searchable conversation history.
- **Export & Share (`📥`)**: Dropdown to copy or download chat transcripts as Markdown (`.md`), Plain Text (`.txt`), or JSON (`.json`).
- **Settings (`⚙️`)**: Configures API keys, themes, fonts, personas, voices, and alert preferences.

### Main Viewport & Bottom Input Section
- **Context Length Meter**: Real-time bar showing active tokens vs. context window limit. Click to inspect the 5-category breakdown.
- **Prompt Toolbar**: 16 one-click curated prompt pills (`Summarize`, `Key Points`, `Critique`, `Action Items`, etc.) + Prompt Manager.
- **Attach Button (`📎`)**: Upload local files (`.pdf`, `.docx`, `.txt`, `.md`, `.json`, `.csv`, `.js`, `.py`, images).
- **Screenshot Button (`📷`)**: Captures the visible tab (`Alt+S`) for multimodal vision analysis.
- **Image Studio Button (`🎨`)**: Opens the AI artwork generator.
- **Voice Typing Button (`🎙️`)**: Speech-to-text dictation. Right-click to choose from 9 languages.
- **Auto-Read TTS Button (`🔊`)**: Automatically reads assistant responses out loud upon completion.
- **Send & Stop Buttons**: Submit your prompt (`Enter`) or interrupt generation at any time.

---

## 4. Feature Walkthroughs & Use Cases

### 1. Fact-Checking a YouTube Video or Article
1. Open any YouTube video or news article in your browser.
2. Open the Venice Side Panel (`Cmd+Shift+K` or `Ctrl+Shift+K`).
3. Type `/factcheck`, click the **Fact-Check Claims** suggestion, or simply type *"გადაამოწმე ეს ვიდეო"*.
4. The assistant executes a 3-step pipeline:
   - Extracts 5–8 verifiable claims with `[MM:SS]` timestamps.
   - Searches the live web for each claim and collects source citations.
   - Generates an executive verdict report with Credibility Score and status badges (`✅ Verified`, `⚠️ Misleading`, `❌ False`).
5. **Click any `[MM:SS]` timestamp button** in the report to automatically jump the video playback to that exact second!

### 2. Multi-Tab & PDF Tab Research
- **Browser PDF Tabs:** Open any online or local PDF in Chrome. The assistant parses the PDF text locally with 0ms in-memory caching.
- **Multi-Tab Comparative Analysis:** Click the Context bar to select multiple open browser tabs. The assistant consolidates content across all selected pages for cross-referencing.
- **Twitter / X.com Extraction:** Browse any tweet or thread on X.com. The assistant extracts the main post and entire conversational thread.

### 3. Audio Player & Sentence Read-Along
- Click the **Listen (`🔊`)** button under any assistant message.
- The audio player displays real-time **ElevenReader-style sentence highlighting**.
- **Click-to-Seek:** Click any sentence in the text to jump playback directly to that position.
- Adjust playback speed (`0.75x` to `2.0x`), skip `±10s`, or download the merged MP3 audio file.

### 4. Image Studio
1. Click the **Image Studio (`🎨`)** icon or type `/image`.
2. Select your desired image model (e.g. `flux-2-pro`, `z-image-turbo`).
3. Select an aspect ratio (`1:1`, `16:9`, `9:16`, `3:2`, `21:9`) and artistic style.
4. Enter your prompt and click **Generate**. High-resolution outputs appear directly in chat.

### 5. Multi-Step Workflows (`/chain`)
Type `/chain` to run advanced reasoning pipelines:
- **Code Review & Clean Refactor:** Security/performance audit $\rightarrow$ modern refactoring $\rightarrow$ edge-case unit tests.
- **Translation & Cultural Localization:** Tone analysis $\rightarrow$ culturally adapted translation $\rightarrow$ bilingual glossary.

---

## 5. Keyboard Shortcuts Reference

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+Shift+K` / `Cmd+Shift+K` | Toggle Side Panel globally |
| `Enter` / `Shift+Enter` | Send message / Insert newline |
| `Alt/Option + N` | Start fresh normal chat |
| `Alt/Option + Shift + N` | Start zero-trace Incognito chat |
| `Alt/Option + M` | Open Model Selector & Favorites Palette |
| `Alt/Option + S` | Capture Tab Screenshot for Vision |
| `Alt/Option + C` | Copy last assistant response |
| `Alt/Option + T` | Cycle theme (Dark, Light, Sepia, OLED, Nord, Forest) |
| `Esc` | Close any active modal, popover, or slash menu |

---

## 6. Frequently Asked Questions (FAQ)

**Q: Are my chats or API keys sent to any third-party analytics servers?**  
A: Absolutely not. Venice AI Assistant has zero tracking scripts or analytics. All inference calls go directly from your browser to `api.venice.ai`, and all settings and histories stay in Chrome's sandboxed local storage.

**Q: How does Incognito mode work?**  
A: Incognito mode executes purely in browser memory. Nothing is written to IndexedDB or local storage. Once you close the session, the conversation is wiped permanently unless you explicitly click *Save to History*.

**Q: Can I use Georgian voices with Free Neural TTS?**  
A: Yes! The Free Neural TTS engine includes studio-grade Georgian voices (🇬🇪 Eka and Giorgi) with zero token costs.
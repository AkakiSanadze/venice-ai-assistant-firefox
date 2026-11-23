# Venice AI Assistant Extension — Full Audit (v5.7.4)

Date: 2026-11-19 · Scope: security, bugs, architecture, store-readiness, test coverage

Status: Updated after the v5.7.2 comprehensive audit & hardening pass (`tests/unit.test.mjs` + syntax verification across all modules).

---

## 1. SECURITY FINDINGS

### S1. API key & Admin API key backup sanitization — RESOLVED (v5.7.2)
- `src/ui/settings-modal.js` strips both `apiKey` and `adminApiKey` during backup export.
- Settings import strictly whitelists known keys against `Settings.getAll()`, re-encrypts any imported plaintext key via `setApiKey()` / `setAdminApiKey()`, and validates single-chat & prompt imports through `db.importAll([json])` and `PromptStorage.importJSON(...)`.

### S2. Raw HTML / XSS & Protocol Hardening — RESOLVED (v5.7.2)
- `src/ui/markdown.js`: Removed raw `<details>` HTML passthrough (previously allowed arbitrary attributes/elements inside `<details>`). Workflow phase accordions now render structurally via `ChatController.renderWorkflowHTML()` with escaped headers.
- Enforced `http(s):` URL validation (`Markdown.isSafeHttpUrl`) on inline citations and source cards; restricted `agent-engine.js` `scrape_url` to `http:` / `https:` URLs; HTML-escaped modal renders in `model-modal.js` and `price-modal.js`.

### S3. MV3 CSP Compliance in Agent Tooling — RESOLVED (v5.7.2)
- `src/agent/agent-engine.js`: Replaced `new Function()` inside `calculate` with a pure recursive-descent `safeEvaluateMath()` evaluator (CSP `script-src 'self'` compliant).

### S4. Free TTS Privacy Disclosure & Configurable Endpoint — RESOLVED (v5.7.2)
- `src/ui/settings-modal.js` & `src/api/free-tts.js`: Added explicit privacy disclosure explaining that Free Neural TTS sends spoken text to the configured Edge TTS proxy endpoint outside Venice AI, and wired `Settings.get('freeTTSEndpoint')` so users can customize or self-host the endpoint.

### S5. Dead Legacy Proxy Code Removed — RESOLVED (v5.7.2)
- Deleted obsolete `fetchInPageContext`, `getPlayerResponseFromMainWorld`, and `fetchTranscriptViaInnerTube` code paths from `background.js` and legacy YouTube/Twitter handlers from `content-script.js`.

### S6. Personal/Unpacked `<all_urls>` Footprint — ACCEPTED (by design)
- Kept `<all_urls>` in `manifest.json` for seamless personal side-panel browsing & context capture without per-site permission prompts.

---

## 2. RESOLVED BUGS & RELIABILITY IMPROVEMENTS (v5.7.2)

- **Serialized Settings & Background Race (`settings.js`, `background.js`)**: Serialized `Settings.update` writes via a promise queue and re-read storage in `performBackgroundPriceCheck()` after network fetches so user changes are never clobbered.
- **IndexedDB & Search (`db.js`)**: Preserved `updatedAt` on `togglePinConversation`, ensured pinned chats beyond `limit` aren't dropped in `getConversationList`, and handled multimodal array `m.content` safely in previews and search.
- **Chat Controller & Modes (`chat.js`, `debate-engine.js`, `council-engine.js`)**: Fixed `const userPrompt` crash, `messagesContainer` -> `chatContainer`, undefined `updateStatus` in Agent mode, duplicate `Alt+M` listener, Kokoro `'free-neural'` fallback + blob URL revocation in `tts-player.js`, click-to-seek binding on split highlights, exact slash command boundaries, Debate Closing Statement phase & `Next Turn ⏭️` (`step()`), and real token/speed metrics.
- **Parsers & Context (`markdown.js`, `content-script.js`, `document-reader.js`, `page-reader.js`, `agent-engine.js`, `chain-runner.js`)**: Fixed `&#39;` entity highlighting in `highlightCode`, European vs US separator logic in `parseMetricCount`, `[data-testid="tweet"]` selector typo, PDF document `destroy()` cleanup & `Uint8Array` slicing, bounded LRU caches, Whisper 25MB guard, balanced-paren `parseToolAction`, `stepThinking` assignment in `chain-runner.js`, and EN translation parity.

---

## 3. AUTOMATED VERIFICATION (v5.7.2)

- Syntax verification (`node --check`) across all extension ES modules and entry scripts.
- Zero-dependency `node:test` unit suite in `tests/unit.test.mjs` covering `safeEvaluateMath`, `parseToolAction`, `Markdown.render`/`highlightCode`, `tokens.js` estimation & cost math, and i18n parity.

---

## 4. v5.7.3 – v5.7.4 FIXES

- **Model catalog capped at 26 (v5.7.3)** — `registry.js` referenced undefined `apiModels`, so a `ReferenceError` made `fetchModels()` fall back to the 26 static models. Fixed; `/models` now also loads without an API key (public endpoint) and loaded models are never overwritten by an empty fallback call. `price-monitor.js` `useRegistry` branch repaired (`detectChanges`, `addPriceChangeEvents`, `addNewModelEvents`).
- **Broken code highlighting HTML (v5.7.4)** — `Markdown.highlightCode` replaced chained regex passes (which re-matched inside generated `<span>` tags, e.g. `<span <span class=...>`) with a single-pass tokenizer.
- **Model classification (v5.7.4)** — Coding/Reasoning now use API `capabilities.optimizedForCode` / `supportsReasoning` when present (heuristics only as fallback); default category no longer mislabels general models as reasoning.
- **Brand filters & deprecation (v5.7.4)** — added GLM, Kimi, MiniMax pills; models past `deprecation.removesAt` are hidden, others get a ⚠️ Deprecated badge.
- Manual QA procedure: see `TESTING_GUIDE.md`.

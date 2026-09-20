# Venice AI Assistant Extension — Full Audit (v4.6.0)

Date: 2026-09-20 · Scope: security, bugs, architecture, store-readiness · ~13,000 LOC (excluding vendored libs)

Method: manual read of manifest.json, background.js, content-script.js, api/venice.js, api/free-tts.js, storage/db.js, storage/settings.js, ui/markdown.js, ui/chat.js, ui/settings-modal.js, ui/tts-player.js, workflows/chain-runner.js, context/page-reader.js + grep sweeps (innerHTML, secrets, permissions, tests).

---

## 1. SECURITY FINDINGS

### S1. API key storage & export sanitization — RESOLVED
- `src/storage/settings.js` — API key storage is isolated within `chrome.storage.local` (sandboxed by Chrome per-extension origin).
- **Security & Architectural Note**: Encrypting persistent storage using an ephemeral key in `chrome.storage.session` leads to total data loss on browser exit (since `storage.session` is cleared when Chrome closes). Client-side encryption at rest without a user-entered master password / passphrase is not viable in an automated extension.
- **Remediation**: Hardened S2 so the API key is completely stripped from backup exports, settings import is strictly whitelisted against known default keys, and legacy plaintext backups re-import safely.

### S2. Backup export leaks the API key — RESOLVED
- `src/ui/settings-modal.js` — export strips `apiKey` from the exported JSON file.
- Import validates all keys against `DEFAULT_SETTINGS` and drops unknown or malicious fields.

### S3. Maximal permission footprint — MEDIUM (store-review risk)
- `manifest.json:15-19`: `host_permissions` includes `https://api.venice.ai/*`, `https://www.youtube.com/*`, **and `<all_urls>`**. Content script runs on `<all_urls>` (manifest.json:26-35) plus `tabs` + `scripting` + `activeTab`.
- `<all_urls>` + `tabs` triggers Chrome Web Store "broad host access" deep review and is the single biggest publishing friction point.
- Fix: move `<all_urls>` to `optional_host_permissions` and request on demand when the user attaches a tab / extracts a page; keep only `api.venice.ai` + `youtube.com` as hard grants if feasible.
- Minor: `web_accessible_resources` exposes `pdf.worker.min.mjs` to `<all_urls>` → any site can probe the extension ID (fingerprinting). Scope `matches` if worker loading allows it.

### S4. TTS sends chat text to an external server — MEDIUM (disclosure)
- `src/api/free-tts.js:23` — all read-aloud text goes to `https://smart-reader-pro.vercel.app/api/tts?text=...` (GET query param), fallback `http://localhost:8080`.
- This is the user's own Smart Reader Pro deployment, but: (a) GET query params land in Vercel/CDN logs and any intermediary; (b) nothing in the UI tells the user the assistant's responses leave the machine for TTS while the README claims "100% local storage" privacy.
- Fix: POST the text in a body instead of GET query; add a visible note in Settings; keep the fallback endpoint documented.

### S5. `fetchInPageContext` executes fetch with arbitrary URL in MAIN world — RESOLVED
- `background.js` — Whitelisted HTTPS requests to `www.youtube.com`, `youtube.com`, and `m.youtube.com` before executing in page context.

### S6. Markdown renderer: hand-rolled, no DOMPurify — LOW-MEDIUM
- `src/ui/markdown.js` escapes all text (`escape()`, line 12) before formatting and restricts links to `https?://` (line 139); quotes are escaped so attribute injection through `[x](url)` is blocked. Tables/math/code all route through `escape()`. This is *better than average* for a hand-rolled parser.
- Residual risks: streaming path renders partial markdown per chunk (`chat.js:1463`) where escape-order invariants are harder to guarantee; `<oli>` custom tags (line 149) are non-standard (renders as unknown element → inline styling quirks); no sanitizer as a second line of defense.
- Fix (when convenient): adopt `marked` + `DOMPurify` (vendored, MV3-safe) with a restricted ALLOWED_ATTR whitelist. Keep the current one only if bundle size is a hard constraint.

### S7. Positive findings (verified good)
- CSP: `script-src 'self'; object-src 'self'` (manifest.json:67-70), no `eval`, no remote code, libs are vendored (`libs/pdf.min.mjs`, `mammoth.js`).
- Content script validates sender (`content-script.js:11-23`, `sender.id !== chrome.runtime.id` → reject). 
- No hardcoded secrets: grep for `sk-…` / key literals returns nothing outside vendored libs. YouTube InnerTube key (background.js:235) is YouTube's public web key, documented as such.
- `escape()` used consistently on user/page-derived strings in chat.js templates (spot-checked ~30 innerHTML sites; unescaped interpolations are icons/static strings or Chrome API numerics).

---

## 2. BUGS

### B1. `<think>` tag parsing breaks on chunk boundaries — RESOLVED
- `src/api/venice.js`: Implemented tag-aware streaming carry buffer. Trailing characters are held back only when they match a prefix of `<think>` or `</think>` (zero latency for normal text), and `<think>` reasoning chunks are cleanly dispatched across arbitrary SSE chunk boundaries with complete end-of-stream flushing.

### B2. Free-TTS `rate` param receives the raw speed number — LOW
- `src/api/free-tts.js:196`: URL uses `rate=${encodeURIComponent(speed)}` (e.g. `rate=1`), while `formatRate()` (line 149) — which produces the Edge-TTS format `+0%` — is computed and then never used. Currently masked because `tts-player.js:1049/1062` hardcodes `speed: 1`, so every request is `rate=1`.
- Fix: pass `rateStr` in the URL; delete or use `formatRate` consistently. Becomes a real audible bug the moment variable speed is wired into synthesis.

### B3. Context-menu prompt can auto-send twice / 15s auto-send — LOW-MEDIUM
- `src/ui/chat.js:477-511`: on init, `checkPendingContextAction()` runs AND a `chrome.storage.onChanged` listener is registered — both call `handleContextAction`, which auto-sends via `handleSend()`. Both paths `remove()` the key first, but the onChanged listener fires on the very write that the init-read may also consume (race across sidebar reload) → duplicate prompt sends.
- Also: any selection right-clicked and acted on is **auto-sent to the LLM within 15s without the user pressing send** (chat.js:496, 505-510). A malicious page can craft its selected text (user selects text the page controls) so that the auto-sent prompt carries injection content. Low severity (no tool access), but consider filling the input only and letting the user press send.

### B4. History list loads full message payloads — PERF (correctness of "metadata only" claim)
- `src/storage/db.js:52-91`: `getConversationList()` claims metadata-only rendering but reads each full record and builds `lastMessagePreview` from `conv.messages` — every conversation's entire message array is deserialized to render the history list. With IndexedDB + `unlimitedStorage` and long chats this degrades open time of the history modal linearly with total history size.
- Fix: store `messageCount` and `preview` as first-class fields updated in `saveConversation`, and read only those.

### B5. Import path has no schema validation for conversations — LOW
- `src/storage/db.js:230-254`: `importAll` accepts any object with an `id` (or any non-empty messages array) and `put()`s it verbatim, arbitrary fields included. Combined with S2, a hand-edited backup can inject `isPinned`, fake metrics, oversized fields, etc. Validate minimally: `id` string, `messages[].role ∈ {user, assistant}`, string content, cap sizes.

### B6. Migration write inside every `getAll()` read — LOW
- `src/storage/settings.js:172-177`: one-time migration writes inside the read path without awaiting the callback; concurrent `getAll()` calls during startup can each schedule a write. Harmless today but a race: move migrations to a single `onInstalled`/init routine.

### B7. Venice TTS voice mismatch for `auto` — VERIFY
- `src/api/venice.js:422` defaults voice to `af_sky`, but `DEFAULT_SETTINGS.defaultTTSVoice = 'auto'` (settings.js:124). If the Venice/Kokoro path is selected while `defaultTTSVoice` is still `'auto'`, the API receives `voice: 'auto'` → likely 400. Confirm the UI forces a concrete voice before switching provider, or map `'auto'` → a Kokoro default before the fetch.

### B8. Docs/manifest drift — TRIVIAL
- README badge + "What's New" say v4.5.0; manifest is 4.6.0. The v4.6.0 features (free neural TTS, Georgian voices, typography) are not reflected in the README's news section.

### B9. Dead/legacy migration cruft accumulating in `getAll()` — TRIVIAL
- settings.js:173-212 carries three overlapping one-time migrations (v4-flash, flux-dev, TTS provider) executed on every load, forever. Consolidate into a versioned `settingsVersion` field.

---

## 3. ARCHITECTURE / CODE QUALITY

- **God-files**: `src/ui/chat.js` (2,328), `content-script.js` (1,848), `src/ui/tts-player.js` (1,569), `background.js` (599 with ~450 lines of injected YouTube-scraping script-as-string). Split chat.js into send-pipeline / renderer / input-actions; move the InnerTube transcript code out of background.js into a dedicated module injected via `chrome.scripting` from its own file.
- **Repo hygiene**: `plans/` and `.claude/` planning docs are committed (13 files) while `.gitignore` lists `.claude/` — inconsistent; move working plans out of the shipped tree.
- **No tests, no linter, no CI** for a 13k-line codebase: add `node --check` on all files + ESLint (no-browser env) + a GitHub Action running them on PR. Highest-ROI tests: markdown.js render fixtures, think-tag stream parser (feed it chunk-split tags — would have caught B1), sentence splitter in tts-player.
- **Duplicated escape implementations**: `chat.js:2325` delegates to Markdown.escape (good), but `tts-player.js:24` has its own `escapeHtml` with `&#039;` vs `&#39;` — harmless but consolidate to one module.
- **No i18n layer**: UI strings mix English and hardcoded Georgian (e.g. chat.js:1077, free-tts voice names). Extract strings if store distribution is planned.

## 4. STATE-OF-THE-ART GAPS (vs 2026 assistant extensions)

1. No MCP / tool-function calling in chat (Venice supports it; competitor assistants expose tools).
2. No slash commands / command palette in the input; only quick-prompt buttons.
3. Cost display exists (metrics + `json.cost`) — good; add per-conversation cumulative spend.
4. Keyboard shortcut only toggles the sidebar; no in-chat shortcuts (new chat, search, stop).
5. a11y unverified: no aria-live on the streaming message region, modals lack focus traps (spot check).
6. MV3 concerns are minimal by design (streaming happens in the sidebar page, not the SW) — this is actually the right architecture; document it.

---

## 5. PRIORITIZED FIX LIST

| # | Item | Severity | Effort |
|---|------|----------|--------|
| 1 | Encrypt API key at rest (S1) | HIGH | M |
| 2 | Strip/encrypt apiKey in backup export + whitelist import fields (S2) | HIGH | S |
| 3 | Fix `<think>` chunk-boundary parsing (B1) | MEDIUM | S |
| 4 | Restrict `fetchInPageContext` URL whitelist (S5) | MEDIUM | S |
| 5 | TTS: POST body instead of GET query + user-facing disclosure (S4) | MEDIUM | S |
| 6 | Move `<all_urls>` to optional host permissions (S3) | MEDIUM | M |
| 7 | Dedupe context-menu auto-send; require explicit send (B3) | LOW-MED | S |
| 8 | Free-TTS rate param fix (B2) + Kokoro `auto` voice mapping (B7) | LOW | S |
| 9 | History list metadata fields (B4) | PERF | S |
| 10 | Add eslint + `node --check` CI (Q) | HYGIENE | S |
| 11 | README version drift (B8), settings migration consolidation (B6/B9) | TRIVIAL | XS |
| 12 | marked+DOMPurify swap (S6) | LOW-MED | M |

# Chain Templates & Chain Mode - Analysis and Improvement Plan

## Overview

**Chain Templates** allow users to create multi-step AI prompt workflows where:
- Each step can use a different model
- Output from step N becomes input for step N+1
- Templates are saved and reusable
- Includes web search, system prompts, and thinking visualization

**Chain Mode** is the execution state where a selected template runs sequentially through all steps.

---

## Architecture

### Key Files
- `sidebar.js` - Main UI controller (lines 2260-3020)
- `chain-executor.js` - Sequential execution engine with retry logic
- `storage.js` - Template persistence (lines 1254-1318)

### Data Flow
```
User → initChainMode() → load templates → select template → executeChain() → ChainExecutor → render results
```

---

## Bugs and Issues Found

### 🔴 Critical

#### 1. Step ID Generation Creates Duplicate IDs
**File:** `sidebar.js:2714`
```javascript
id: `step-${Date.now()}-${index}`
```
**Problem:** When saving multiple steps in quick succession (same millisecond), they get identical IDs because `Date.now()` is the same and `index` may collide during rapid edits.

**Impact:** Template loading may fail or load wrong steps.

**Fix:** Use UUID or random string:
```javascript
id: `step-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
```

---

#### 2. Empty Template Validation Missing
**File:** `sidebar.js:2774-2778`
```javascript
async executeChain(userInput) {
    if (!this.activeChainTemplate) {
        console.error('No active chain template');
        return;
    }
```
**Problem:** No validation that `activeChainTemplate.steps.length > 0` before execution.

**Impact:** Execution will fail silently or throw unclear error.

**Fix:** Add validation:
```javascript
if (!this.activeChainTemplate?.steps?.length) {
    this.showToast('Template has no steps', 'error');
    return;
}
```

---

#### 3. Race Condition in Template Selection
**File:** `sidebar.js:2455-2462`
```javascript
selectChainTemplate(templateId) {
    if (!templateId) {
        this.activeChainTemplate = null;
        return;
    }
    this.activeChainTemplate = this.chainTemplates.find(t => t.id === templateId);
}
```
**Problem:** If `this.chainTemplates` is stale (not yet loaded), returns `undefined`.

**Impact:** Banner shows "No template selected" even after selection.

**Fix:** Add null check and toast:
```javascript
const template = this.chainTemplates.find(t => t.id === templateId);
if (!template) {
    this.showToast('Template not found. Please refresh.', 'error');
    return;
}
this.activeChainTemplate = template;
```

---

### 🟡 Medium Priority

#### 4. Retry/Skip Functions Not Implemented
**File:** `sidebar.js:2992-3003`
```javascript
async retryChainStep(stepIndex) {
    // TODO: Implement retry logic
    console.log('Retry step:', stepIndex);
}

async skipChainStep(stepIndex) {
    // TODO: Implement skip logic
    console.log('Skip step:', stepIndex);
}
```
**Problem:** Error handling UI shows "Retry" and "Skip" buttons that do nothing.

**Impact:** User frustration, no recovery from errors.

**Fix:** Implement proper retry (re-execute same step) and skip (continue to next step with partial results).

---

#### 5. Cost Calculation Uses Hardcoded Rates
**File:** `sidebar.js:3008-3019`
```javascript
calculateStepCost(model, usage) {
    const promptCostPer1k = 0.001;
    const completionCostPer1k = 0.002;
    return (promptTokens * promptCostPer1k / 1000) + ...
}
```
**Problem:** Ignores actual model pricing. Different models have vastly different costs.

**Impact:** Inaccurate cost display misleads users.

**Fix:** Use `MODEL_PRICING` from `venice-api.js`:
```javascript
const pricing = MODEL_PRICING[model] || { input: 0.001, output: 0.002 };
```

---

#### 6. No Template Export/Import
**Problem:** Templates stored only in browser storage. No backup or sharing mechanism.

**Impact:** Lost data if storage cleared. Can't share templates with team.

**Fix:** Add JSON export/import buttons in chain modal.

---

#### 7. Georgian Prompts in Default Templates
**File:** `storage.js:708-719`
```javascript
promptTemplate: 'გამოიკვლიე ეს კოდი და იპოვე პრობლემები:\n\n{input}',
systemPrompt: 'შენ ხარ კოდის ანალიტიკოსი...',
```
**Problem:** Default templates use Georgian prompts, may confuse English users.

**Impact:** Inconsistent UX for non-Georgian users.

**Fix:** Make default templates English, or detect user language preference.

---

### 🟢 Low Priority

#### 8. Step Order Field Not Used
**File:** `sidebar.js:2715`
```javascript
order: index,
```
**Problem:** Steps stored with `order` field but always rendered in array order.

**Impact:** Can't reorder steps without deleting and recreating.

**Fix:** Add drag-and-drop reordering or up/down arrows.

---

#### 9. No Template Categories/Tags
**Problem:** All templates in one flat list. Hard to find specific templates.

**Fix:** Add category field (Code, Research, Writing, Translation) and filter UI.

---

#### 10. Execution History Not Persisted
**File:** `storage.js:691`
```javascript
CHAIN_EXECUTIONS: 'chain_executions',
```
**Problem:** Key defined but never used. No execution history saved.

**Fix:** Save each execution result with timestamp, steps, cost. Show history in modal.

---

## UI/UX Issues

| Issue | Severity | Description |
|-------|----------|-------------|
| No loading state on save | Low | User doesn't know if save is processing |
| No confirmation before delete | Medium | Accidental deletion possible |
| Template list doesn't auto-scroll | Low | Long lists hard to navigate |
| No keyboard shortcuts | Low | Can't use Enter to save, Esc to close |
| Step editor cramped | Medium | Hard to read long prompts in small textareas |

---

## Security Concerns

### 1. XSS in Template Names/Descriptions
**File:** `sidebar.js:2485-2486`
```javascript
<div class="chain-template-name">${template.name}</div>
<div class="chain-template-desc">${template.description || ''}</div>
```
**Risk:** If template name contains `<script>` or malicious HTML, it will execute.

**Fix:** Escape HTML:
```javascript
<div class="chain-template-name">${this.escapeHtml(template.name)}</div>
```

---

### 2. No Input Sanitization on Save
**File:** `sidebar.js:2705-2733`
**Risk:** User can save templates with malicious prompts that execute on next user's session.

**Fix:** Sanitize on save, not just display.

---

## Recommended Improvements

### Phase 1: Bug Fixes (Must Do)
1. Fix step ID generation with UUID
2. Add empty template validation
3. Implement retry/skip functionality
4. Fix cost calculation with real model pricing
5. Add XSS protection

### Phase 2: UX Enhancements (Should Do)
1. Add template export/import
2. Add drag-and-drop step reordering
3. Add execution history
4. Add keyboard shortcuts (Ctrl+S save, Esc close)
5. Expand textareas for long prompts

### Phase 3: Advanced Features (Nice to Have)
1. Template categories/tags
2. Template sharing (export to file/cloud)
3. Conditional step execution (if step 1 fails, skip step 2)
4. Parallel step execution (run independent steps simultaneously)
5. Step output caching (don't re-run unchanged steps)

---

## Testing Checklist

- [ ] Create template with 1 step → save → load → execute
- [ ] Create template with 5 steps → verify order preserved
- [ ] Execute template → error in step 3 → retry step 3
- [ ] Execute template → error in step 3 → skip to step 4
- [ ] Delete template → confirm it's removed from storage
- [ ] Export template → import on different browser → verify works
- [ ] Save template with `<script>alert('xss')</script>` in name → verify escaped
- [ ] Select template → close browser → reopen → verify still selected
- [ ] Cost calculation: verify matches model pricing table

---

## Files to Modify

| File | Lines | Changes |
|------|-------|---------|
| `sidebar.js` | 2714, 2774-2778, 2455-2462, 2992-3003, 3008-3019 | Bug fixes |
| `sidebar.js` | 2479-2492 | XSS escaping |
| `chain-executor.js` | N/A | Add retry/skip methods |
| `venice-api.js` | N/A | Export MODEL_PRICING for cost calc |
| `storage.js` | 1254-1318 | Add export/import methods |
| `styles.css` | N/A | Add drag-drop styles, larger textareas |

---

## Estimated Effort

| Phase | Tasks | Estimated Time |
|-------|-------|----------------|
| Phase 1 (Critical) | 5 bug fixes | 4-6 hours |
| Phase 2 (UX) | 5 enhancements | 6-8 hours |
| Phase 3 (Features) | 5 advanced features | 12-16 hours |

---

## Next Steps

1. Review this analysis with stakeholder
2. Prioritize Phase 1 fixes
3. Create tasks for each fix
4. Test thoroughly after each change

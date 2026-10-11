/**
 * src/ui/workflow-modal.js
 * Workflow selector and configuration modal for multi-step AI reasoning chains.
 */

import { DEFAULT_WORKFLOWS, getWorkflows } from '../workflows/chain-runner.js';
import { PageReader } from '../context/page-reader.js';
import { createIcon } from './icons.js';
import { t, getLanguage, subscribeLanguage, updateDOMTranslations } from '../i18n/translations.js';

export class WorkflowModal {
    constructor({ onRunWorkflow }) {
        this.onRunWorkflow = onRunWorkflow;
        this.modalEl = null;
        this.workflows = getWorkflows();
        this.selectedWorkflowId = this.workflows[0]?.id || 'deep-research';

        this.initDOM();
        this.bindEvents();
    }

    initDOM() {
        this.modalEl = document.createElement('div');
        this.modalEl.id = 'workflow-modal-overlay';
        this.modalEl.className = 'modal-overlay hidden';
        this.modalEl.setAttribute('role', 'dialog');
        this.modalEl.setAttribute('aria-modal', 'true');

        this.modalEl.innerHTML = `
            <div class="workflow-dialog">
                <div class="workflow-dialog-header">
                    <div class="workflow-header-title">
                        <span class="workflow-header-icon">⛓️</span>
                        <h2 data-i18n="workflowModal.title">${t('workflowModal.title')}</h2>
                        <span class="workflow-count-badge" id="workflow-count-badge">${t('workflowModal.chainsCount', { n: this.workflows.length })}</span>
                    </div>
                    <button class="icon-btn" id="close-workflow-modal-btn" title="${t('workflowModal.cancel')}">
                        ${createIcon('x', 18)}
                    </button>
                </div>

                <div class="workflow-dialog-body">
                    <p class="workflow-subtitle" data-i18n="workflowModal.subtitle">
                        ${t('workflowModal.subtitle')}
                    </p>

                    <div class="workflow-list" id="workflow-list-container">
                        <!-- Rendered dynamically -->
                    </div>

                    <div class="workflow-input-section">
                        <div class="workflow-input-header">
                            <label for="workflow-input-text" class="workflow-input-label" data-i18n="workflowModal.inputLabel">${t('workflowModal.inputLabel')}</label>
                            <div class="workflow-input-actions">
                                <button type="button" class="btn btn-secondary btn-xs" id="workflow-insert-page-btn" title="Grab content from active tab">
                                    ${createIcon('fileText', 12)}
                                    <span data-i18n="workflowModal.activePage">${t('workflowModal.activePage')}</span>
                                </button>
                                <button type="button" class="btn btn-secondary btn-xs" id="workflow-insert-clip-btn" title="Paste from clipboard">
                                    ${createIcon('copy', 12)}
                                    <span data-i18n="workflowModal.clipboard">${t('workflowModal.clipboard')}</span>
                                </button>
                            </div>
                        </div>
                        <textarea id="workflow-input-text" class="workflow-textarea" rows="4" placeholder="${t('workflowModal.inputPlaceholder')}" data-i18n-placeholder="workflowModal.inputPlaceholder"></textarea>
                    </div>
                </div>

                <div class="workflow-dialog-footer">
                    <button class="btn btn-secondary" id="workflow-cancel-btn" data-i18n="workflowModal.cancel">${t('workflowModal.cancel')}</button>
                    <button class="btn btn-primary" id="workflow-run-btn">
                        <span data-i18n="workflowModal.runWorkflow">${t('workflowModal.runWorkflow')}</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polygon points="5 3 19 12 5 21 5 3"/>
                        </svg>
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(this.modalEl);
        this.renderWorkflowList();
    }

    renderWorkflowList() {
        this.workflows = getWorkflows();
        const container = this.modalEl.querySelector('#workflow-list-container');
        if (!container) return;

        container.innerHTML = this.workflows.map(wf => {
            const isSelected = wf.id === this.selectedWorkflowId;
            return `
                <div class="workflow-card ${isSelected ? 'selected' : ''}" data-workflow-id="${wf.id}">
                    <div class="workflow-card-top">
                        <span class="workflow-card-icon">${wf.icon || '⚡'}</span>
                        <div class="workflow-card-meta">
                            <div class="workflow-card-title">${this.escape(wf.name)}</div>
                            <div class="workflow-card-desc">${this.escape(wf.description)}</div>
                        </div>
                    </div>
                    <div class="workflow-steps-preview">
                        ${wf.steps.map((step, idx) => `
                            <div class="workflow-step-pill">
                                <span class="step-num">${idx + 1}</span>
                                <span class="step-text">${this.escape(step.title.replace(/^(Phase|ეტაპი)\s*\d+:\s*/, ''))}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }).join('');

        container.querySelectorAll('.workflow-card').forEach(card => {
            card.onclick = () => {
                this.selectedWorkflowId = card.dataset.workflowId;
                this.renderWorkflowList();
            };
        });
    }

    bindEvents() {
        const closeBtn = this.modalEl.querySelector('#close-workflow-modal-btn');
        const cancelBtn = this.modalEl.querySelector('#workflow-cancel-btn');
        const runBtn = this.modalEl.querySelector('#workflow-run-btn');
        const insertPageBtn = this.modalEl.querySelector('#workflow-insert-page-btn');
        const insertClipBtn = this.modalEl.querySelector('#workflow-insert-clip-btn');
        const inputArea = this.modalEl.querySelector('#workflow-input-text');

        const handleClose = () => this.close();
        if (closeBtn) closeBtn.onclick = handleClose;
        if (cancelBtn) cancelBtn.onclick = handleClose;

        this.modalEl.onclick = (e) => {
            if (e.target === this.modalEl) this.close();
        };

        subscribeLanguage(() => {
            updateDOMTranslations(this.modalEl);
            this.workflows = getWorkflows();
            this.renderWorkflowList();
            const badge = this.modalEl.querySelector('#workflow-count-badge');
            if (badge) badge.textContent = t('workflowModal.chainsCount', { n: this.workflows.length });
        });

        if (insertPageBtn) {
            insertPageBtn.onclick = async () => {
                try {
                    insertPageBtn.disabled = true;
                    insertPageBtn.textContent = t('workflowModal.reading');
                    const pageContext = await PageReader.extractContext({ autoOpenTranscript: true });
                    if (pageContext && pageContext.content) {
                        inputArea.value = pageContext.content.slice(0, 40000);
                    }
                } catch (err) {
                    console.warn('[Workflow] Error grabbing page content:', err);
                } finally {
                    insertPageBtn.disabled = false;
                    insertPageBtn.innerHTML = `${createIcon('fileText', 12)} <span data-i18n="workflowModal.activePage">${t('workflowModal.activePage')}</span>`;
                }
            };
        }

        if (insertClipBtn) {
            insertClipBtn.onclick = async () => {
                try {
                    const text = await navigator.clipboard.readText();
                    if (text) {
                        inputArea.value = text;
                    }
                } catch (err) {
                    console.warn('[Workflow] Clipboard read failed:', err);
                }
            };
        }

        if (runBtn) {
            runBtn.onclick = () => {
                const currentWorkflows = getWorkflows();
                const selected = currentWorkflows.find(w => w.id === this.selectedWorkflowId) || this.workflows[0];
                const inputVal = inputArea.value.trim();
                this.close();
                if (this.onRunWorkflow && selected) {
                    this.onRunWorkflow(selected, inputVal);
                }
            };
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !this.modalEl.classList.contains('hidden')) {
                this.close();
            }
        });
    }

    open(prefillInput = '') {
        const inputArea = this.modalEl.querySelector('#workflow-input-text');
        // Clean slash command triggers like "/" or "/chain"
        if (typeof prefillInput === 'string') {
            prefillInput = prefillInput.replace(/^\/(chain|workflow)?\s*/i, '').trim();
        }
        if (inputArea) {
            inputArea.value = prefillInput || '';
        }
        this.renderWorkflowList();
        this.modalEl.classList.remove('hidden');
        if (inputArea) {
            setTimeout(() => inputArea.focus(), 50);
        }
    }

    close() {
        this.modalEl.classList.add('hidden');
    }

    escape(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
}

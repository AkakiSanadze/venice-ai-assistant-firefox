/**
 * src/ui/prompt-modal.js
 * Prompt Manager Modal for Venice AI Assistant.
 * Provides complete management of 1-click prompts: Add, Edit, Duplicate, Delete, Reorder, Import/Export, and Reset.
 */

import { PromptStorage } from '../storage/prompts.js';
import { createIcon } from './icons.js';
import { t, subscribeLanguage, updateDOMTranslations } from '../i18n/translations.js';

export class PromptModal {
    constructor({ onPromptsChange }) {
        this.onPromptsChange = onPromptsChange;
        this.modalEl = null;
        this.editingPromptId = null;
        this.searchQuery = '';
        this.prompts = [];

        this.initDOM();
        this.bindEvents();
    }

    initDOM() {
        this.modalEl = document.createElement('div');
        this.modalEl.id = 'prompt-modal-overlay';
        this.modalEl.className = 'modal-overlay hidden';
        this.modalEl.setAttribute('role', 'dialog');
        this.modalEl.setAttribute('aria-modal', 'true');

        this.modalEl.innerHTML = `
            <div class="prompt-dialog">
                <div class="prompt-dialog-header">
                    <div class="prompt-header-title">
                        <span class="prompt-header-icon">${createIcon('fileText', 18)}</span>
                        <h2 data-i18n="promptModal.title">${t('promptModal.title')}</h2>
                        <span id="prompt-count-badge" class="prompt-count-badge">0</span>
                    </div>
                    <button class="icon-btn" id="close-prompt-modal-btn" title="${t('promptModal.cancel')}" data-i18n-title="promptModal.cancel">
                        ${createIcon('x', 18)}
                    </button>
                </div>

                <div class="prompt-modal-toolbar">
                    <div class="prompt-search-box">
                        <span class="search-icon">${createIcon('search', 14)}</span>
                        <input type="text" id="prompt-search-input" placeholder="${t('promptModal.searchPlaceholder')}" data-i18n-placeholder="promptModal.searchPlaceholder">
                    </div>
                    <button id="btn-show-add-prompt" class="btn btn-primary btn-sm">
                        ${createIcon('plus', 14)}
                        <span data-i18n="promptModal.newPrompt">${t('promptModal.newPrompt')}</span>
                    </button>
                </div>

                <!-- Add / Edit Form (Hidden by default) -->
                <div id="prompt-form-container" class="prompt-form-container hidden">
                    <div class="prompt-form-header">
                        <span id="prompt-form-title" class="prompt-form-title" data-i18n="promptModal.createTitle">${t('promptModal.createTitle')}</span>
                        <button id="btn-cancel-prompt-form" class="icon-btn-subtle" title="${t('promptModal.cancel')}" data-i18n-title="promptModal.cancel">
                            ${createIcon('x', 14)}
                        </button>
                    </div>
                    <form id="prompt-edit-form" class="prompt-edit-form">
                        <input type="hidden" id="prompt-form-id">
                        <div class="form-row">
                            <label for="prompt-form-name" data-i18n="promptModal.labelName">${t('promptModal.labelName')}</label>
                            <input type="text" id="prompt-form-name" placeholder="${t('promptModal.labelNamePlaceholder')}" data-i18n-placeholder="promptModal.labelNamePlaceholder" required maxlength="25">
                            <span class="form-hint" data-i18n="promptModal.labelNameHint">${t('promptModal.labelNameHint')}</span>
                        </div>
                        <div class="form-row">
                            <label for="prompt-form-text" data-i18n="promptModal.labelText">${t('promptModal.labelText')}</label>
                            <textarea id="prompt-form-text" rows="4" placeholder="${t('promptModal.labelTextPlaceholder')}" data-i18n-placeholder="promptModal.labelTextPlaceholder" required></textarea>
                        </div>
                        <div class="form-actions">
                            <button type="button" id="btn-form-cancel" class="btn btn-secondary btn-sm" data-i18n="promptModal.cancel">${t('promptModal.cancel')}</button>
                            <button type="submit" id="btn-form-save" class="btn btn-primary btn-sm" data-i18n="promptModal.savePrompt">${t('promptModal.savePrompt')}</button>
                        </div>
                    </form>
                </div>

                <!-- Prompts List -->
                <div class="prompt-list-scrollable" id="prompt-items-list">
                    <!-- Rendered dynamically -->
                </div>

                <!-- Footer Actions -->
                <div class="prompt-dialog-footer">
                    <div class="footer-left-actions">
                        <button id="btn-export-prompts" class="btn btn-secondary btn-xs" title="Export all prompts to JSON file">
                            ${createIcon('download', 12)}
                            <span data-i18n="promptModal.exportJson">${t('promptModal.exportJson')}</span>
                        </button>
                        <button id="btn-import-prompts" class="btn btn-secondary btn-xs" title="Import prompts from JSON file">
                            ${createIcon('paperclip', 12)}
                            <span data-i18n="promptModal.importJson">${t('promptModal.importJson')}</span>
                        </button>
                        <input type="file" id="prompt-import-file" accept=".json" hidden>
                    </div>
                    <div class="footer-right-actions">
                        <button id="btn-reset-prompts" class="btn btn-ghost btn-xs" title="${t('promptModal.resetDefaults')}" data-i18n-title="promptModal.resetDefaults">
                            ${createIcon('refresh', 12)}
                            <span data-i18n="promptModal.resetDefaults">${t('promptModal.resetDefaults')}</span>
                        </button>
                        <button id="btn-delete-all-prompts" class="btn btn-danger-ghost btn-xs" title="${t('promptModal.deleteAll')}" data-i18n-title="promptModal.deleteAll">
                            ${createIcon('trash', 12)}
                            <span data-i18n="promptModal.deleteAll">${t('promptModal.deleteAll')}</span>
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.modalEl);
    }

    bindEvents() {
        // Close modal
        this.modalEl.querySelector('#close-prompt-modal-btn').onclick = () => this.close();
        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl) this.close();
        });

        // ESC key
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !this.modalEl.classList.contains('hidden')) {
                this.close();
            }
        });

        // Search input
        const searchInput = this.modalEl.querySelector('#prompt-search-input');
        searchInput.addEventListener('input', (e) => {
            this.searchQuery = e.target.value.toLowerCase().trim();
            this.renderList();
        });

        // Show Add Prompt form
        const showAddBtn = this.modalEl.querySelector('#btn-show-add-prompt');
        showAddBtn.onclick = () => this.openForm();

        // Cancel form buttons
        this.modalEl.querySelector('#btn-cancel-prompt-form').onclick = () => this.closeForm();
        this.modalEl.querySelector('#btn-form-cancel').onclick = () => this.closeForm();

        // Form Submit
        const form = this.modalEl.querySelector('#prompt-edit-form');
        form.onsubmit = async (e) => {
            e.preventDefault();
            await this.handleSavePrompt();
        };

        // Export JSON
        this.modalEl.querySelector('#btn-export-prompts').onclick = async () => {
            await this.handleExport();
        };

        // Import JSON
        const importBtn = this.modalEl.querySelector('#btn-import-prompts');
        const importInput = this.modalEl.querySelector('#prompt-import-file');
        importBtn.onclick = () => importInput.click();
        importInput.onchange = async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            await this.handleImport(file);
            importInput.value = '';
        };

        // Reset to Defaults
        this.modalEl.querySelector('#btn-reset-prompts').onclick = async () => {
            if (confirm(t('promptModal.resetConfirm'))) {
                await PromptStorage.resetDefaults();
                this.closeForm();
                await this.refresh();
            }
        };

        // Delete All Prompts
        const deleteAllBtn = this.modalEl.querySelector('#btn-delete-all-prompts');
        if (deleteAllBtn) {
            deleteAllBtn.onclick = async () => {
                if (this.prompts.length === 0) return;
                if (confirm(t('promptModal.deleteAllConfirm', { n: this.prompts.length }))) {
                    await PromptStorage.deleteAll();
                    this.closeForm();
                    await this.refresh();
                }
            };
        }

        subscribeLanguage(() => {
            updateDOMTranslations(this.modalEl);
            this.renderList();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modalEl && !this.modalEl.classList.contains('hidden')) {
                e.preventDefault();
                this.close();
            }
        });
    }

    async open(options = {}) {
        this.modalEl.classList.remove('hidden');
        this.closeForm();
        const searchInput = this.modalEl.querySelector('#prompt-search-input');
        if (searchInput) {
            searchInput.value = '';
            this.searchQuery = '';
        }
        await this.refresh();
        if (options?.openAddForm) {
            this.openForm();
        }
    }

    close() {
        this.modalEl.classList.add('hidden');
        this.closeForm();
    }

    async refresh() {
        this.prompts = await PromptStorage.getAll();
        this.renderList();
        if (this.onPromptsChange) {
            this.onPromptsChange(this.prompts);
        }
    }

    renderList() {
        const listEl = this.modalEl.querySelector('#prompt-items-list');
        const countBadge = this.modalEl.querySelector('#prompt-count-badge');
        const deleteAllBtn = this.modalEl.querySelector('#btn-delete-all-prompts');
        listEl.innerHTML = '';

        const filtered = this.prompts.filter(p => {
            if (!this.searchQuery) return true;
            return p.name.toLowerCase().includes(this.searchQuery) ||
                   p.text.toLowerCase().includes(this.searchQuery);
        });

        countBadge.textContent = this.prompts.length;
        if (deleteAllBtn) {
            deleteAllBtn.disabled = this.prompts.length === 0;
        }

        if (filtered.length === 0) {
            listEl.innerHTML = `
                <div class="prompt-empty-state">
                    <p>${this.searchQuery ? t('promptModal.noSearchMatch') : t('promptModal.empty')}</p>
                    ${!this.searchQuery ? `
                        <button type="button" id="btn-empty-add-prompt" class="btn btn-primary btn-xs">
                            ${createIcon('plus', 12)}
                            <span>${t('promptModal.newPrompt')}</span>
                        </button>
                    ` : ''}
                </div>
            `;
            const emptyAddBtn = listEl.querySelector('#btn-empty-add-prompt');
            if (emptyAddBtn) {
                emptyAddBtn.onclick = () => this.openForm();
            }
            return;
        }

        filtered.forEach((prompt, index) => {
            const itemEl = document.createElement('div');
            itemEl.className = 'prompt-list-item';
            itemEl.dataset.id = prompt.id;

            const isFirst = index === 0;
            const isLast = index === filtered.length - 1;

            itemEl.innerHTML = `
                <div class="prompt-item-reorder">
                    <button class="icon-btn-subtle btn-move-up" title="${t('promptModal.moveUp')}" ${isFirst ? 'disabled' : ''}>
                        ${createIcon('arrowUp', 12)}
                    </button>
                    <button class="icon-btn-subtle btn-move-down" title="${t('promptModal.moveDown')}" ${isLast ? 'disabled' : ''}>
                        ${createIcon('arrowDown', 12)}
                    </button>
                </div>

                <div class="prompt-item-main">
                    <div class="prompt-item-top">
                        <span class="prompt-pill-badge">${this.escapeHTML(prompt.name)}</span>
                        <span class="prompt-len-hint">${prompt.text.length} ${t('promptModal.chars')}</span>
                    </div>
                    <div class="prompt-item-snippet" title="${this.escapeHTML(prompt.text)}">
                        ${this.escapeHTML(prompt.text)}
                    </div>
                </div>

                <div class="prompt-item-actions">
                    <button class="icon-btn-subtle btn-edit" title="${t('promptModal.editTitle')}">
                        ${createIcon('edit', 14)}
                    </button>
                    <button class="icon-btn-subtle btn-copy" title="${t('promptModal.duplicate')}">
                        ${createIcon('copy', 14)}
                    </button>
                    <button class="icon-btn-subtle btn-delete text-danger" title="${t('promptModal.delete')}">
                        ${createIcon('trash', 14)}
                    </button>
                </div>
            `;

            // Bind item events
            itemEl.querySelector('.btn-move-up').onclick = async () => {
                await PromptStorage.move(prompt.id, 'up');
                await this.refresh();
            };

            itemEl.querySelector('.btn-move-down').onclick = async () => {
                await PromptStorage.move(prompt.id, 'down');
                await this.refresh();
            };

            itemEl.querySelector('.btn-edit').onclick = () => {
                this.openForm(prompt);
            };

            itemEl.querySelector('.btn-copy').onclick = async () => {
                await PromptStorage.duplicate(prompt.id);
                await this.refresh();
            };

            itemEl.querySelector('.btn-delete').onclick = async () => {
                if (confirm(t('promptModal.deleteConfirm', { name: prompt.name }))) {
                    await PromptStorage.delete(prompt.id);
                    await this.refresh();
                }
            };

            listEl.appendChild(itemEl);
        });
    }

    openForm(prompt = null) {
        const container = this.modalEl.querySelector('#prompt-form-container');
        const titleEl = this.modalEl.querySelector('#prompt-form-title');
        const idInput = this.modalEl.querySelector('#prompt-form-id');
        const nameInput = this.modalEl.querySelector('#prompt-form-name');
        const textInput = this.modalEl.querySelector('#prompt-form-text');

        if (prompt) {
            this.editingPromptId = prompt.id;
            titleEl.textContent = t('promptModal.editTitle');
            idInput.value = prompt.id;
            nameInput.value = prompt.name;
            textInput.value = prompt.text;
        } else {
            this.editingPromptId = null;
            titleEl.textContent = t('promptModal.createTitle');
            idInput.value = '';
            nameInput.value = '';
            textInput.value = '';
        }

        container.classList.remove('hidden');
        nameInput.focus();
        container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    closeForm() {
        const container = this.modalEl.querySelector('#prompt-form-container');
        container.classList.add('hidden');
        this.editingPromptId = null;
    }

    async handleSavePrompt() {
        const nameInput = this.modalEl.querySelector('#prompt-form-name');
        const textInput = this.modalEl.querySelector('#prompt-form-text');
        const name = nameInput.value.trim();
        const text = textInput.value.trim();

        if (!name || !text) {
            alert(t('promptModal.validationEmpty'));
            return;
        }

        if (this.editingPromptId) {
            await PromptStorage.update(this.editingPromptId, { name, text });
        } else {
            await PromptStorage.add({ name, text });
        }

        this.closeForm();
        await this.refresh();
    }

    async handleExport() {
        try {
            const jsonStr = await PromptStorage.exportJSON();
            const blob = new Blob([jsonStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `venice_prompts_${Date.now()}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (e) {
            alert('Export failed: ' + e.message);
        }
    }

    async handleImport(file) {
        try {
            const text = await file.text();
            let parsed = JSON.parse(text);
            let promptsArray = parsed;

            // Support full backup JSON with .prompts property
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Array.isArray(parsed.prompts)) {
                promptsArray = parsed.prompts;
            }

            if (!Array.isArray(promptsArray)) {
                throw new Error('Invalid format: File must contain a list of prompts.');
            }

            const currentPrompts = await PromptStorage.getAll();
            let shouldMerge = true;

            if (currentPrompts.length > 0) {
                const choice = confirm(
                    `Import Prompts (${promptsArray.length} found):\n\n` +
                    '• Click "OK" to MERGE with your existing prompts (keeps existing and adds new ones)\n' +
                    '• Click "Cancel" if you want to REPLACE all current prompts'
                );

                if (choice) {
                    shouldMerge = true;
                } else {
                    const confirmReplace = confirm(
                        '⚠️ WARNING: Are you sure you want to REPLACE and DELETE all your existing prompts with the imported list?'
                    );
                    if (!confirmReplace) {
                        return; // User aborted
                    }
                    shouldMerge = false;
                }
            }

            const updated = await PromptStorage.importJSON(JSON.stringify(promptsArray), shouldMerge);
            await this.refresh();
            alert(`Successfully imported prompts! Total active prompts: ${updated.length}`);
        } catch (e) {
            alert('Import failed: ' + e.message);
        }
    }

    escapeHTML(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

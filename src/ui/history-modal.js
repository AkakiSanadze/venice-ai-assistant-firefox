/**
 * src/ui/history-modal.js
 * Fast, minimalist Conversation History drawer with search, pin, export, and delete.
 */

import { db } from '../storage/db.js';
import { Settings } from '../storage/settings.js';
import { createIcon } from './icons.js';
import { t, subscribeLanguage, updateDOMTranslations, getLanguage } from '../i18n/translations.js';

export class HistoryModal {
    constructor({ onSelectConversation, onNewChat }) {
        this.onSelectConversation = onSelectConversation;
        this.onNewChat = onNewChat;
        this.modalEl = null;
        this.conversations = [];

        this.initDOM();

        subscribeLanguage(() => {
            updateDOMTranslations(this.modalEl);
            if (!this.modalEl.classList.contains('hidden')) {
                this.renderList();
            }
        });
    }

    initDOM() {
        this.modalEl = document.createElement('div');
        this.modalEl.id = 'history-drawer-overlay';
        this.modalEl.className = 'modal-overlay hidden';

        this.modalEl.innerHTML = `
            <div class="drawer-content">
                <div class="drawer-header">
                    <div class="drawer-title-row">
                        <span class="drawer-title" data-i18n="historyModal.title">${t('historyModal.title')}</span>
                        <button class="icon-btn" id="close-history-btn" title="Close" data-i18n-title="contextMeter.close">
                            ${createIcon('x', 18)}
                        </button>
                    </div>
                    <div class="history-search-row">
                        <span class="search-icon">${createIcon('search', 14)}</span>
                        <input type="text" id="history-search-input" placeholder="${t('historyModal.searchPlaceholder')}" data-i18n-placeholder="historyModal.searchPlaceholder">
                    </div>
                </div>
                <div class="history-list" id="history-list-items" role="list">
                    <!-- Loaded dynamically -->
                </div>
                <div class="drawer-footer">
                    <button class="btn btn-secondary w-full" id="new-chat-drawer-btn">
                        ${createIcon('plus', 16)}
                        <span data-i18n="historyModal.startNewChat">${t('historyModal.startNewChat')}</span>
                    </button>
                    <button class="btn btn-danger-ghost w-full" id="clear-all-history-btn">
                        ${createIcon('trash', 14)}
                        <span data-i18n="historyModal.clearAllHistory">${t('historyModal.clearAllHistory')}</span>
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(this.modalEl);

        this.searchInput = this.modalEl.querySelector('#history-search-input');
        this.listEl = this.modalEl.querySelector('#history-list-items');

        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl) this.close();
        });

        this.modalEl.querySelector('#close-history-btn').onclick = () => this.close();

        this.modalEl.querySelector('#new-chat-drawer-btn').onclick = () => {
            this.close();
            if (this.onNewChat) this.onNewChat();
        };

        this.modalEl.querySelector('#clear-all-history-btn').onclick = async () => {
            if (confirm(t('historyModal.clearConfirm'))) {
                await db.clearAllConversations();
                await Settings.setActiveConversationId('new');
                this.conversations = [];
                this.renderList();
                if (this.onNewChat) this.onNewChat();
            }
        };

        let searchTimer = null;
        let searchSeq = 0;
        this.searchInput.addEventListener('input', (e) => {
            const q = e.target.value;
            const mySeq = ++searchSeq;
            clearTimeout(searchTimer);
            searchTimer = setTimeout(async () => {
                const results = await db.searchConversations(q);
                if (mySeq !== searchSeq) return;
                this.conversations = results;
                this.renderList();
            }, 180);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modalEl && !this.modalEl.classList.contains('hidden')) {
                e.preventDefault();
                this.close();
            }
        });
    }

    async open() {
        this.modalEl.classList.remove('hidden');
        this.searchInput.value = '';
        this.conversations = await db.getConversationList();
        this.renderList();
    }

    close() {
        this.modalEl.classList.add('hidden');
    }

    renderList() {
        if (this.conversations.length === 0) {
            this.listEl.innerHTML = `
                <div class="history-empty">
                    <span>${this.searchInput.value.trim() ? t('historyModal.noResults') : t('historyModal.empty')}</span>
                </div>
            `;
            return;
        }

        const isKa = getLanguage() === 'ka';
        this.listEl.innerHTML = this.conversations.map(conv => {
            const dateStr = this.formatDate(conv.updatedAt);
            const isPinned = !!conv.isPinned;
            const msgsText = isKa ? 'შეტყობინება' : 'messages';

            return `
                <div class="history-item ${isPinned ? 'pinned' : ''}" data-id="${conv.id}">
                    <div class="history-item-main">
                        <div class="history-item-title-row">
                            <span class="history-item-title">${this.escape(conv.title)}</span>
                        </div>
                        <div class="history-item-meta">
                            <span>${dateStr}</span>
                            <span>•</span>
                            <span>${conv.messageCount} ${msgsText}</span>
                        </div>
                    </div>
                    <div class="history-item-actions">
                        <button class="icon-btn-sm pin-btn ${isPinned ? 'active' : ''}" title="${isPinned ? (isKa ? 'მოხსნა' : 'Unpin') : (isKa ? 'დამაგრება' : 'Pin to top')}" data-pin-id="${conv.id}">
                            ${createIcon('pin', 14)}
                        </button>
                        <button class="icon-btn-sm del-btn" title="${isKa ? 'საუბრის წაშლა' : 'Delete conversation'}" data-del-id="${conv.id}">
                            ${createIcon('trash', 14)}
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        this.listEl.querySelectorAll('.history-item').forEach(item => {
            item.onclick = async (e) => {
                const pinBtn = e.target.closest('.pin-btn');
                const delBtn = e.target.closest('.del-btn');
                const id = item.dataset.id;

                if (pinBtn) {
                    await db.togglePinConversation(id);
                    this.conversations = await db.getConversationList();
                    this.renderList();
                    return;
                }

                if (delBtn) {
                    if (confirm(t('historyModal.deleteConfirm'))) {
                        await db.deleteConversation(id);
                        const activeId = await Settings.getActiveConversationId();
                        if (activeId === id) {
                            await Settings.setActiveConversationId('new');
                            if (this.onNewChat) this.onNewChat();
                        }
                        this.conversations = await db.getConversationList();
                        this.renderList();
                    }
                    return;
                }

                this.close();
                if (this.onSelectConversation) {
                    const full = await db.getConversation(id);
                    this.onSelectConversation(full);
                }
            };
        });
    }

    formatDate(timestamp) {
        if (!timestamp) return '';
        const isKa = getLanguage() === 'ka';
        const now = Date.now();
        const diffDays = Math.floor((now - timestamp) / (1000 * 60 * 60 * 24));
        if (diffDays === 0) return isKa ? 'დღეს' : 'Today';
        if (diffDays === 1) return isKa ? 'გუშინ' : 'Yesterday';
        if (diffDays < 7) return isKa ? `${diffDays} დღის წინ` : `${diffDays}d ago`;
        return new Date(timestamp).toLocaleDateString(isKa ? 'ka-GE' : 'en-US', { month: 'short', day: 'numeric' });
    }

    escape(str = '') {
        return str.replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
    }
}

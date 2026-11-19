/**
 * src/ui/price-modal.js
 * Visual Price Changes & Alerts Modal.
 * Shows detailed old vs new price diffs, percentage changes,
 * highlights for favorite models, and change history.
 */

import { Settings } from '../storage/settings.js';
import { createIcon } from './icons.js';
import { t, getLanguage, subscribeLanguage, updateDOMTranslations } from '../i18n/translations.js';

export class PriceModal {
    constructor({ onPriceAlertDismissed, onSelectModel } = {}) {
        this.onPriceAlertDismissed = onPriceAlertDismissed;
        this.onSelectModel = onSelectModel;
        this.modalEl = null;
        this.events = [];
        this.newModelEvents = [];
        this.filter = 'all'; // 'all', 'new-models', 'favorites', 'decreased', 'increased'

        this.initDOM();
        this.attachEvents();
    }

    initDOM() {
        this.modalEl = document.createElement('div');
        this.modalEl.id = 'price-modal-overlay';
        this.modalEl.className = 'modal-overlay hidden';
        this.modalEl.setAttribute('role', 'dialog');
        this.modalEl.setAttribute('aria-modal', 'true');

        this.modalEl.innerHTML = `
            <div class="price-modal-content">
                <div class="price-modal-header">
                    <div class="price-modal-title-row">
                        <div class="price-modal-title">
                            <span class="price-modal-title-icon">🏷️</span>
                            <h3 data-i18n="priceAlert.modalTitle">${t('priceAlert.modalTitle')}</h3>
                        </div>
                        <button class="modal-close-btn" id="price-modal-close-btn" title="${t('priceAlert.doneBtn')}" data-i18n-title="priceAlert.doneBtn">
                            ${createIcon('x', 16)}
                        </button>
                    </div>
                    <p class="price-modal-desc" data-i18n="priceAlert.modalDesc">
                        ${t('priceAlert.modalDesc')}
                    </p>
                    <div class="price-filter-tabs" id="price-filter-tabs">
                        <button class="price-tab-btn active" data-filter="all" data-i18n="priceAlert.tabAll">${t('priceAlert.tabAll')}</button>
                        <button class="price-tab-btn" data-filter="new-models" data-i18n="priceAlert.tabNewModels">${t('priceAlert.tabNewModels')}</button>
                        <button class="price-tab-btn" data-filter="favorites" data-i18n="priceAlert.tabFavorites">${t('priceAlert.tabFavorites')}</button>
                        <button class="price-tab-btn" data-filter="decreased" data-i18n="priceAlert.tabDecreased">${t('priceAlert.tabDecreased')}</button>
                        <button class="price-tab-btn" data-filter="increased" data-i18n="priceAlert.tabIncreased">${t('priceAlert.tabIncreased')}</button>
                    </div>
                </div>

                <div class="price-modal-body" id="price-modal-body">
                    <!-- Changes rendered dynamically -->
                </div>

                <div class="price-modal-footer">
                    <div class="price-modal-footer-actions">
                        <button id="price-modal-mark-read-btn" class="btn btn-sm btn-secondary" data-i18n="priceAlert.markAllRead">
                            ${t('priceAlert.markAllRead')}
                        </button>
                        <button id="price-modal-clear-btn" class="btn btn-sm btn-ghost text-danger" data-i18n="priceAlert.clearHistory">
                            ${t('priceAlert.clearHistory')}
                        </button>
                    </div>
                    <button id="price-modal-done-btn" class="btn btn-sm btn-primary" data-i18n="priceAlert.doneBtn">
                        ${t('priceAlert.doneBtn')}
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(this.modalEl);
    }

    attachEvents() {
        const closeBtn = this.modalEl.querySelector('#price-modal-close-btn');
        const doneBtn = this.modalEl.querySelector('#price-modal-done-btn');
        const markReadBtn = this.modalEl.querySelector('#price-modal-mark-read-btn');
        const clearBtn = this.modalEl.querySelector('#price-modal-clear-btn');
        const tabsContainer = this.modalEl.querySelector('#price-filter-tabs');
        const body = this.modalEl.querySelector('#price-modal-body');

        const close = () => this.close();
        if (closeBtn) closeBtn.addEventListener('click', close);
        if (doneBtn) doneBtn.addEventListener('click', close);

        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl) close();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !this.modalEl.classList.contains('hidden')) {
                e.preventDefault();
                close();
            }
        });

        if (body) {
            body.addEventListener('click', (e) => {
                const btn = e.target.closest('.btn-select-model');
                if (btn && btn.dataset.modelId) {
                    const modelId = btn.dataset.modelId;
                    if (this.onSelectModel) {
                        this.onSelectModel(modelId);
                    }
                    this.close();
                }
            });
        }

        if (markReadBtn) {
            markReadBtn.addEventListener('click', async () => {
                await Settings.markAllAlertsAsRead();
                await this.refresh();
                if (this.onPriceAlertDismissed) this.onPriceAlertDismissed();
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', async () => {
                if (confirm(t('priceAlert.clearConfirm'))) {
                    await Settings.clearAllAlertEvents();
                    await this.refresh();
                    if (this.onPriceAlertDismissed) this.onPriceAlertDismissed();
                }
            });
        }

        if (tabsContainer) {
            tabsContainer.addEventListener('click', (e) => {
                const btn = e.target.closest('.price-tab-btn');
                if (!btn) return;
                tabsContainer.querySelectorAll('.price-tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filter = btn.getAttribute('data-filter') || 'all';
                this.renderList();
            });
        }

        subscribeLanguage(() => {
            updateDOMTranslations(this.modalEl);
            this.renderList();
        });
    }

    async open(initialFilter = null) {
        if (initialFilter) {
            this.filter = initialFilter;
            const tabs = this.modalEl.querySelectorAll('.price-tab-btn');
            tabs.forEach(t => {
                if (t.dataset.filter === initialFilter) t.classList.add('active');
                else t.classList.remove('active');
            });
        }
        await this.refresh();
        this.modalEl.classList.remove('hidden');
    }

    close() {
        if (this.modalEl.classList.contains('hidden')) return;
        this.modalEl.classList.add('hidden');
        Settings.markAllAlertsAsRead().then(() => {
            if (this.onPriceAlertDismissed) this.onPriceAlertDismissed();
        });
    }

    escape(str = '') {
        return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
    }

    async refresh() {
        const [priceEvents, newModelEvents] = await Promise.all([
            Settings.getPriceChangeEvents(),
            Settings.getNewModelEvents()
        ]);
        this.events = priceEvents || [];
        this.newModelEvents = newModelEvents || [];
        this.renderList();
    }

    renderList() {
        const body = this.modalEl.querySelector('#price-modal-body');
        if (!body) return;

        const lang = getLanguage();
        const dateLocale = lang === 'ka' ? 'ka-GE' : 'en-US';

        // Render New Models Tab
        if (this.filter === 'new-models') {
            if (this.newModelEvents.length === 0) {
                body.innerHTML = `
                    <div class="price-empty-state">
                        <span class="price-empty-icon">✨</span>
                        <div class="price-empty-title">${t('priceAlert.noNewModels')}</div>
                        <div class="price-empty-sub">
                            ${t('priceAlert.noNewModelsSub')}
                        </div>
                    </div>
                `;
                return;
            }

            body.innerHTML = this.newModelEvents.map(item => {
                const timeStr = item.timestamp ? new Date(item.timestamp).toLocaleString(dateLocale, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                }) : '';

                let pricingHtml = '';
                if (item.type === 'text') {
                    const inPrice = item.pricing?.input != null ? `$${Number(item.pricing.input).toFixed(3)}` : 'N/A';
                    const outPrice = item.pricing?.output != null ? `$${Number(item.pricing.output).toFixed(3)}` : 'N/A';
                    pricingHtml = `
                        <div class="price-field-row">
                            <span class="price-field-label">Pricing (/1M):</span>
                            <span class="price-val-new">Input: ${inPrice} | Output: ${outPrice}</span>
                        </div>
                    `;
                } else {
                    const genPrice = item.pricing?.generation != null ? `$${Number(item.pricing.generation).toFixed(3)}` : 'N/A';
                    pricingHtml = `
                        <div class="price-field-row">
                            <span class="price-field-label">Generation (/img):</span>
                            <span class="price-val-new">${genPrice}</span>
                        </div>
                    `;
                }

                return `
                    <div class="price-change-card ${item.unread ? 'unread' : ''}">
                        <div class="price-change-card-header">
                            <div class="price-change-model-info">
                                <span class="price-change-model-name">${this.escape(item.name || item.id)}</span>
                                <span class="price-tag-pill">${item.type === 'image' ? t('priceAlert.imageType') : t('priceAlert.textType')}</span>
                                ${item.unread ? '<span class="price-new-pill">NEW</span>' : ''}
                            </div>
                            <span class="price-change-time">${timeStr}</span>
                        </div>
                        <div class="price-change-fields">
                            ${pricingHtml}
                        </div>
                        <div class="price-card-actions" style="margin-top: 8px; display: flex; justify-content: flex-end;">
                            <button type="button" class="btn btn-xs btn-primary btn-select-model" data-model-id="${this.escape(item.id)}">
                                ${t('priceAlert.selectModel')}
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
            return;
        }

        // Render Price Changes Tabs
        let filtered = [...this.events];

        if (this.filter === 'favorites') {
            filtered = filtered.filter(e => e.isFavorite);
        } else if (this.filter === 'decreased') {
            filtered = filtered.filter(e => e.fieldChanges?.some(f => f.diff < 0));
        } else if (this.filter === 'increased') {
            filtered = filtered.filter(e => e.fieldChanges?.some(f => f.diff > 0));
        }

        if (filtered.length === 0) {
            body.innerHTML = `
                <div class="price-empty-state">
                    <span class="price-empty-icon">📊</span>
                    <div class="price-empty-title">${t('priceAlert.noChanges')}</div>
                    <div class="price-empty-sub">
                        ${this.events.length === 0 
                            ? t('priceAlert.noChangesSub') 
                            : t('priceAlert.noFilterResults')}
                    </div>
                </div>
            `;
            return;
        }

        body.innerHTML = filtered.map(item => {
            const timeStr = item.timestamp ? new Date(item.timestamp).toLocaleString(dateLocale, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            }) : '';

            const changesHtml = (item.fieldChanges || []).map(f => {
                const isDecrease = f.diff < 0;
                const badgeClass = isDecrease ? 'price-diff-down' : 'price-diff-up';
                const arrow = isDecrease ? '↓' : '↑';
                const sign = isDecrease ? '' : '+';
                const pctFormatted = `${arrow} ${sign}${f.pct}%`;

                return `
                    <div class="price-field-row">
                        <span class="price-field-label">${this.escape(f.label || f.field)}:</span>
                        <span class="price-val-old">$${f.oldVal.toFixed(3)}</span>
                        <span class="price-arrow">→</span>
                        <span class="price-val-new">$${f.newVal.toFixed(3)}</span>
                        <span class="price-diff-badge ${badgeClass}">${pctFormatted}</span>
                    </div>
                `;
            }).join('');

            return `
                <div class="price-change-card ${item.unread ? 'unread' : ''}">
                    <div class="price-change-card-header">
                        <div class="price-change-model-info">
                            <span class="price-change-model-name">${this.escape(item.name || item.id)}</span>
                            ${item.isFavorite ? `<span class="price-fav-badge" title="Favorite Model">${t('priceAlert.starredBadge')}</span>` : ''}
                            ${item.unread ? '<span class="price-new-pill">NEW</span>' : ''}
                        </div>
                        <span class="price-change-time">${timeStr}</span>
                    </div>
                    <div class="price-change-fields">
                        ${changesHtml}
                    </div>
                </div>
            `;
        }).join('');
    }
}

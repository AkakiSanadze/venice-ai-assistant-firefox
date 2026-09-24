/**
 * src/ui/price-modal.js
 * Visual Price Changes & Alerts Modal.
 * Shows detailed old vs new price diffs, percentage changes,
 * highlights for favorite models, and change history.
 */

import { Settings } from '../storage/settings.js';
import { createIcon } from './icons.js';

export class PriceModal {
    constructor({ onPriceAlertDismissed } = {}) {
        this.onPriceAlertDismissed = onPriceAlertDismissed;
        this.modalEl = null;
        this.events = [];
        this.filter = 'all'; // 'all', 'favorites', 'decreased', 'increased'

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
                            <h3>Model Price Changes (ფასების მონიტორინგი)</h3>
                        </div>
                        <button class="modal-close-btn" id="price-modal-close-btn" title="დახურვა (ESC)">
                            ${createIcon('x', 16)}
                        </button>
                    </div>
                    <p class="price-modal-desc">
                        Venice AI-ის მოდელების ფასების ცვლილებების ისტორია და შედარება.
                    </p>
                    <div class="price-filter-tabs" id="price-filter-tabs">
                        <button class="price-tab-btn active" data-filter="all">ყველა ცვლილება</button>
                        <button class="price-tab-btn" data-filter="favorites">⭐ რჩეულები</button>
                        <button class="price-tab-btn" data-filter="decreased">📉 გაიაფდა</button>
                        <button class="price-tab-btn" data-filter="increased">📈 გაძვირდა</button>
                    </div>
                </div>

                <div class="price-modal-body" id="price-modal-body">
                    <!-- Changes rendered dynamically -->
                </div>

                <div class="price-modal-footer">
                    <div class="price-modal-footer-actions">
                        <button id="price-modal-mark-read-btn" class="btn btn-sm btn-secondary">
                            ყველას მონიშვნა წაკითხულად
                        </button>
                        <button id="price-modal-clear-btn" class="btn btn-sm btn-ghost text-danger">
                            ისტორიის გასუფთავება
                        </button>
                    </div>
                    <button id="price-modal-done-btn" class="btn btn-sm btn-primary">
                        დახურვა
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

        const close = () => this.close();
        if (closeBtn) closeBtn.addEventListener('click', close);
        if (doneBtn) doneBtn.addEventListener('click', close);

        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl) close();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !this.modalEl.classList.contains('hidden')) {
                close();
            }
        });

        if (markReadBtn) {
            markReadBtn.addEventListener('click', async () => {
                await Settings.markPriceChangesAsRead();
                await this.refresh();
                if (this.onPriceAlertDismissed) this.onPriceAlertDismissed();
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', async () => {
                if (confirm('ნამდვილად გსურთ ფასების ცვლილებების ისტორიის წაშლა?')) {
                    await Settings.clearPriceChangeEvents();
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
    }

    async open() {
        await this.refresh();
        this.modalEl.classList.remove('hidden');
    }

    close() {
        this.modalEl.classList.add('hidden');
        Settings.markPriceChangesAsRead().then(() => {
            if (this.onPriceAlertDismissed) this.onPriceAlertDismissed();
        });
    }

    async refresh() {
        this.events = await Settings.getPriceChangeEvents();
        this.renderList();
    }

    renderList() {
        const body = this.modalEl.querySelector('#price-modal-body');
        if (!body) return;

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
                    <div class="price-empty-title">ფასების ცვლილება არ დაფიქსირებულა</div>
                    <div class="price-empty-sub">
                        ${this.events.length === 0 
                            ? 'ბოლო შემოწმებისას მოდელების ფასები უცვლელია. გაფართოება ყოველ 12 საათში ავტომატურად გადაამოწმებს განახლებებს.' 
                            : 'შერჩეული ფილტრით ცვლილებები ვერ მოიძებნა.'}
                    </div>
                </div>
            `;
            return;
        }

        body.innerHTML = filtered.map(item => {
            const timeStr = item.timestamp ? new Date(item.timestamp).toLocaleString('ka-GE', {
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
                        <span class="price-field-label">${f.label || f.field}:</span>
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
                            <span class="price-change-model-name">${item.name}</span>
                            ${item.isFavorite ? '<span class="price-fav-badge" title="Favorite Model">⭐ Starred</span>' : ''}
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

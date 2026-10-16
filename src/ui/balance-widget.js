/**
 * src/ui/balance-widget.js
 * Visual DIEM & Account Balance Widget for Venice AI Assistant.
 * Manages the header pill button, detailed popover, epoch reset timer,
 * low-balance indicators, separate Key Limit vs Account Deposit, and debounced auto-refreshes.
 */

import { veniceAPI } from '../api/venice.js';
import { Settings } from '../storage/settings.js';
import { createIcon } from './icons.js';
import { t, getLanguage, subscribeLanguage } from '../i18n/translations.js';

export class BalanceWidget {
    constructor({ onBalanceUpdated, onOpenSettings } = {}) {
        this.onBalanceUpdated = onBalanceUpdated;
        this.onOpenSettings = onOpenSettings;
        this.currentData = null;
        this.isLoading = false;
        this.refreshTimer = null;
        this.epochInterval = null;

        this.pillBtn = null;
        this.pillDiem = null;
        this.pillDot = null;
        this.popoverEl = null;

        this.depositValEl = null;
        this.depositBtnEl = null;
        this.keyLimitValEl = null;

        this.initDOM();
        this.attachEvents();
    }

    initDOM() {
        this.pillBtn = document.getElementById('balance-pill-btn');
        this.pillDiem = document.getElementById('balance-pill-diem');
        this.pillDot = document.getElementById('balance-pill-dot');
        this.popoverEl = document.getElementById('balance-popover');

        this.depositValEl = document.getElementById('balance-stat-deposit');
        this.depositBtnEl = document.getElementById('balance-btn-add-admin-key');
        this.keyLimitValEl = document.getElementById('balance-stat-key-limit');
    }

    attachEvents() {
        if (this.pillBtn) {
            this.pillBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.togglePopover();
            });
        }

        const closeBtn = document.getElementById('balance-popover-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.closePopover();
            });
        }

        if (this.depositBtnEl) {
            this.depositBtnEl.addEventListener('click', (e) => {
                e.stopPropagation();
                this.closePopover();
                if (this.onOpenSettings) {
                    this.onOpenSettings();
                }
            });
        }

        const refreshBtn = document.getElementById('balance-refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                await this.fetchAndRender(true);
            });
        }

        // Close on outside click
        document.addEventListener('click', (e) => {
            if (this.popoverEl && !this.popoverEl.classList.contains('hidden')) {
                if (!this.popoverEl.contains(e.target) && e.target !== this.pillBtn && !this.pillBtn?.contains(e.target)) {
                    this.closePopover();
                }
            }
        });

        // Close on Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.popoverEl && !this.popoverEl.classList.contains('hidden')) {
                this.closePopover();
            }
        });

        // Update translations on language switch
        subscribeLanguage(() => {
            this.render();
        });
    }

    async init() {
        // 1. Render cached balance immediately for zero latency
        const cached = await Settings.getCachedBalance().catch(() => null);
        if (cached && typeof cached === 'object') {
            this.currentData = cached;
            this.render();
        }

        // 2. Fetch fresh live data from Venice API
        await this.fetchAndRender();
    }

    /**
     * Fetch balance and update UI
     */
    async fetchAndRender(force = false) {
        if (this.isLoading && !force) return;
        this.setLoading(true);

        try {
            const res = await veniceAPI.fetchBalance();
            if (res.ok) {
                this.currentData = {
                    diem: res.diem,
                    usd: res.usd,
                    keyLimitUsd: res.keyLimitUsd,
                    accountDepositUsd: res.accountDepositUsd,
                    hasAdminAccess: res.hasAdminAccess,
                    needsAdminKey: res.needsAdminKey,
                    bundled: res.bundled,
                    nextEpochBegins: res.nextEpochBegins,
                    timestamp: res.timestamp || Date.now()
                };
                await Settings.setCachedBalance(this.currentData);
            } else {
                if (res.error === 'NO_API_KEY') {
                    this.currentData = { noKey: true };
                } else {
                    this.currentData = {
                        ...(this.currentData || {}),
                        error: res.message || res.error
                    };
                }
            }
        } catch (err) {
            console.warn('[BalanceWidget] fetch failed:', err.message);
        } finally {
            this.setLoading(false);
            this.render();
            if (this.onBalanceUpdated) {
                this.onBalanceUpdated(this.currentData);
            }
        }
    }

    /**
     * Schedule a debounced refresh after chat or image activity
     */
    scheduleRefresh(delayMs = 2500) {
        if (this.refreshTimer) {
            clearTimeout(this.refreshTimer);
        }
        this.refreshTimer = setTimeout(() => {
            this.fetchAndRender(true);
        }, delayMs);
    }

    setLoading(loading) {
        this.isLoading = loading;
        const refreshBtn = document.getElementById('balance-refresh-btn');
        if (refreshBtn) {
            if (loading) {
                refreshBtn.classList.add('loading');
                const textEl = document.getElementById('balance-refresh-text');
                if (textEl) textEl.textContent = t('balance.refreshing');
            } else {
                refreshBtn.classList.remove('loading');
                const textEl = document.getElementById('balance-refresh-text');
                if (textEl) textEl.textContent = t('balance.refreshBtn');
            }
        }
    }

    /**
     * Render the pill and popover based on current state
     */
    render() {
        if (!this.pillBtn || !this.pillDiem) return;

        const data = this.currentData;

        // Reset pill classes
        this.pillBtn.classList.remove('balance-pill-low', 'balance-pill-depleted', 'balance-pill-nokey');
        if (this.pillDot) this.pillDot.className = 'balance-pill-dot hidden';

        if (!data || data.noKey) {
            this.pillDiem.textContent = '-- DIEM';
            this.pillBtn.classList.add('balance-pill-nokey');
            this.pillBtn.title = t('balance.noApiKey');
            this.renderPopoverEmpty(t('balance.noApiKey'));
            return;
        }

        const diem = typeof data.diem === 'number' ? data.diem : 0;
        const keyLimitUsd = typeof data.keyLimitUsd === 'number' ? data.keyLimitUsd : (typeof data.usd === 'number' ? data.usd : 0);
        const accountDepositUsd = typeof data.accountDepositUsd === 'number' ? data.accountDepositUsd : null;
        const bundled = typeof data.bundled === 'number' ? data.bundled : 0;

        // Pill formatting
        const formattedDiem = this.formatDiem(diem);
        this.pillDiem.textContent = `${formattedDiem} DIEM`;

        // Enriched Tooltip
        const depositPart = accountDepositUsd !== null ? ` · 🏦 $${accountDepositUsd.toFixed(2)}` : '';
        const keyLimitPart = ` · 🔑 $${keyLimitUsd.toFixed(2)}`;
        this.pillBtn.title = `${t('balance.pillTitle')} (${formattedDiem} DIEM${keyLimitPart}${depositPart})`;

        // Warning state on pill
        if (diem === 0) {
            this.pillBtn.classList.add('balance-pill-depleted');
            if (this.pillDot) {
                this.pillDot.className = 'balance-pill-dot dot-danger';
            }
        } else if (diem < 1.0) {
            this.pillBtn.classList.add('balance-pill-low');
            if (this.pillDot) {
                this.pillDot.className = 'balance-pill-dot dot-warning';
            }
        }

        // Popover fields
        const diemStatEl = document.getElementById('balance-stat-diem');
        const bundledStatEl = document.getElementById('balance-stat-bundled');
        const warningBoxEl = document.getElementById('balance-warning-box');

        if (diemStatEl) diemStatEl.textContent = formattedDiem;
        if (bundledStatEl) bundledStatEl.textContent = bundled.toLocaleString();

        // Account Deposit Card
        if (this.depositValEl && this.depositBtnEl) {
            if (accountDepositUsd !== null) {
                this.depositValEl.classList.remove('hidden');
                this.depositValEl.textContent = `$${accountDepositUsd.toFixed(2)}`;
                this.depositBtnEl.classList.add('hidden');
            } else {
                this.depositValEl.classList.add('hidden');
                this.depositBtnEl.classList.remove('hidden');
                this.depositBtnEl.textContent = t('balance.addAdminKey');
                this.depositBtnEl.title = t('balance.addAdminKeyHint');
            }
        }

        // Key Limit Card
        if (this.keyLimitValEl) {
            this.keyLimitValEl.textContent = `$${keyLimitUsd.toFixed(2)}`;
        }

        // Warning alert inside popover
        if (warningBoxEl) {
            if (diem === 0) {
                warningBoxEl.className = 'balance-warning-box warning-danger';
                warningBoxEl.textContent = t('balance.depletedWarning');
            } else if (diem < 1.0) {
                warningBoxEl.className = 'balance-warning-box warning-low';
                warningBoxEl.textContent = t('balance.lowWarning');
            } else {
                warningBoxEl.className = 'balance-warning-box hidden';
                warningBoxEl.textContent = '';
            }
        }

        this.updateEpochCountdown();
    }

    renderPopoverEmpty(msg) {
        const diemStatEl = document.getElementById('balance-stat-diem');
        const bundledStatEl = document.getElementById('balance-stat-bundled');
        const warningBoxEl = document.getElementById('balance-warning-box');

        if (diemStatEl) diemStatEl.textContent = '--';
        if (bundledStatEl) bundledStatEl.textContent = '0';

        if (this.depositValEl) {
            this.depositValEl.classList.remove('hidden');
            this.depositValEl.textContent = '$0.00';
        }
        if (this.depositBtnEl) this.depositBtnEl.classList.add('hidden');
        if (this.keyLimitValEl) this.keyLimitValEl.textContent = '$0.00';

        if (warningBoxEl) {
            warningBoxEl.className = 'balance-warning-box warning-low';
            warningBoxEl.textContent = msg;
        }

        const countdownEl = document.getElementById('balance-epoch-countdown');
        if (countdownEl) countdownEl.textContent = '--';
    }

    /**
     * Compute remaining time until next epoch begins
     */
    updateEpochCountdown() {
        const countdownEl = document.getElementById('balance-epoch-countdown');
        if (!countdownEl) return;

        const nextEpoch = this.currentData?.nextEpochBegins;
        if (!nextEpoch) {
            countdownEl.textContent = '--';
            return;
        }

        const diffMs = new Date(nextEpoch).getTime() - Date.now();
        if (diffMs <= 0) {
            countdownEl.textContent = t('balance.resetsIn').replace('{time}', '0m');
            return;
        }

        const totalMinutes = Math.floor(diffMs / 60000);
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;

        const isKa = getLanguage() === 'ka';
        let timeStr = '';
        if (hours > 0) {
            timeStr = isKa ? `${hours}სთ ${minutes}წთ` : `${hours}h ${minutes}m`;
        } else {
            timeStr = isKa ? `${minutes}წთ` : `${minutes}m`;
        }

        countdownEl.textContent = t('balance.resetsIn').replace('{time}', timeStr);
    }

    formatDiem(val) {
        const n = Number(val);
        if (isNaN(n) || n === 0) return '0';
        if (n >= 1000) {
            return n.toLocaleString('en-US', { maximumFractionDigits: 1 });
        }
        if (n >= 10) {
            return n.toFixed(1);
        }
        return n.toFixed(2);
    }

    togglePopover() {
        if (!this.popoverEl) return;
        if (this.popoverEl.classList.contains('hidden')) {
            this.openPopover();
        } else {
            this.closePopover();
        }
    }

    openPopover() {
        if (!this.popoverEl) return;
        this.render();
        this.popoverEl.classList.remove('hidden');
        this.pillBtn?.classList.add('active');

        // Start countdown timer
        this.updateEpochCountdown();
        if (this.epochInterval) clearInterval(this.epochInterval);
        this.epochInterval = setInterval(() => {
            this.updateEpochCountdown();
        }, 30000);
    }

    closePopover() {
        if (!this.popoverEl) return;
        this.popoverEl.classList.add('hidden');
        this.pillBtn?.classList.remove('active');
        if (this.epochInterval) {
            clearInterval(this.epochInterval);
            this.epochInterval = null;
        }
    }
}

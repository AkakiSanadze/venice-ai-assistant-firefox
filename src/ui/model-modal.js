/**
 * src/ui/model-modal.js
 * State-of-the-Art Model Switcher & Command Palette.
 * Provides instant filtering, categories, favorites, context badges, and keyboard navigation.
 */

import { modelRegistry, MODEL_CATEGORIES } from '../models/registry.js';
import { Settings } from '../storage/settings.js';
import { createIcon, getBrandLogo } from './icons.js';
import { t, subscribeLanguage, updateDOMTranslations } from '../i18n/translations.js';

export class ModelModal {
    constructor({ onModelSelect, onFavoritesChange }) {
        this.onModelSelect = onModelSelect;
        this.onFavoritesChange = onFavoritesChange;
        this.currentCategory = 'all';
        this.searchQuery = '';
        this.selectedIndex = 0;
        this.activeModelId = 'deepseek-v4-flash';
        this.favorites = [];
        this.filteredModels = [];
        this.modalEl = null;

        this.initDOM();

        subscribeLanguage(() => {
            updateDOMTranslations(this.modalEl);
            if (this.isOpen()) {
                this.renderCategories();
                this.renderList();
            }
        });
    }

    initDOM() {
        // Modal overlay
        this.modalEl = document.createElement('div');
        this.modalEl.id = 'model-modal-overlay';
        this.modalEl.className = 'modal-overlay hidden';
        this.modalEl.setAttribute('role', 'dialog');
        this.modalEl.setAttribute('aria-modal', 'true');

        this.modalEl.innerHTML = `
            <div class="model-modal-content">
                <div class="model-modal-header">
                    <div class="model-search-bar">
                        <span class="search-icon">${createIcon('search', 16)}</span>
                        <input type="text" id="model-search-input" placeholder="${t('modelModal.searchPlaceholder')}" data-i18n-placeholder="modelModal.searchPlaceholder" autocomplete="off" spellcheck="false">
                        <kbd class="kbd-hint">ESC</kbd>
                    </div>
                    <div class="model-category-pills" id="model-category-pills">
                        <!-- Category pills rendered dynamically -->
                    </div>
                </div>
                <div class="model-list-container" id="model-list-container" role="listbox">
                    <!-- Models rendered dynamically -->
                </div>
                <div class="model-modal-footer">
                    <div class="modal-footer-tip">
                        <span data-i18n="modelModal.footerTip" data-i18n-html="true">${t('modelModal.footerTip')}</span>
                    </div>
                    <div class="modal-footer-stats" id="model-footer-stats">
                        0 models available
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.modalEl);

        // Bind events
        this.searchInput = this.modalEl.querySelector('#model-search-input');
        this.pillsContainer = this.modalEl.querySelector('#model-category-pills');
        this.listContainer = this.modalEl.querySelector('#model-list-container');
        this.footerStats = this.modalEl.querySelector('#model-footer-stats');

        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl) this.close();
        });

        this.searchInput.addEventListener('input', (e) => {
            this.searchQuery = e.target.value;
            this.selectedIndex = 0;
            this.renderList();
        });

        this.searchInput.addEventListener('keydown', (e) => {
            this.handleKeyDown(e);
        });

        // Shortcut Alt+M / Option+M (with Cmd/Ctrl+M fallback)
        window.addEventListener('keydown', (e) => {
            const isAltM = e.altKey && e.key.toLowerCase() === 'm';
            const isMetaCtrlM = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'm';
            if (isAltM || isMetaCtrlM) {
                e.preventDefault();
                this.toggle();
            } else if (e.key === 'Escape' && this.isOpen()) {
                this.close();
            }
        });
    }

    async open(currentModelId, initialCategory = null) {
        if (currentModelId) {
            this.activeModelId = currentModelId;
        }
        if (initialCategory) {
            this.currentCategory = initialCategory;
        }
        this.favorites = await Settings.get('favoriteModels', []);
        this.modalEl.classList.remove('hidden');
        this.searchQuery = '';
        this.searchInput.value = '';
        this.selectedIndex = 0;

        this.renderCategories();
        this.renderList();

        setTimeout(() => {
            this.searchInput.focus();
        }, 50);
    }

    close() {
        this.modalEl.classList.add('hidden');
    }

    toggle(currentModelId) {
        if (this.isOpen()) {
            this.close();
        } else {
            this.open(currentModelId);
        }
    }

    isOpen() {
        return !this.modalEl.classList.contains('hidden');
    }

    renderCategories() {
        const catMap = {
            favorites: t('modelModal.starred'),
            all: t('modelModal.all'),
            new: t('modelModal.new'),
            private: t('modelModal.private'),
            tee: t('modelModal.tee'),
            mistral: t('modelModal.mistral') || 'Mistral',
            reasoning: t('modelModal.reasoning'),
            coding: t('modelModal.coding'),
            fast: t('modelModal.fast'),
            vision: t('modelModal.vision'),
            image: t('modelModal.images'),
            uncensored: t('modelModal.uncensored')
        };

        this.pillsContainer.innerHTML = MODEL_CATEGORIES.map(cat => {
            const isActive = this.currentCategory === cat.id;
            const displayName = catMap[cat.id] || cat.name;
            const iconHtml = cat.isBrand
                ? (getBrandLogo(cat.id, 14, 'cat-brand-svg') || '')
                : cat.icon;
            return `
                <button class="category-pill ${isActive ? 'active' : ''} ${cat.isBrand ? 'brand-pill' : ''}" data-cat="${cat.id}">
                    <span class="cat-icon">${iconHtml}</span>
                    <span class="cat-name">${displayName}</span>
                </button>
            `;
        }).join('');

        this.pillsContainer.querySelectorAll('.category-pill').forEach(btn => {
            btn.onclick = () => {
                this.currentCategory = btn.dataset.cat;
                this.selectedIndex = 0;
                this.renderCategories();
                this.renderList();
            };
        });
    }

    renderList() {
        this.filteredModels = modelRegistry.filterModels({
            category: this.currentCategory,
            query: this.searchQuery,
            favorites: this.favorites
        });

        this.footerStats.textContent = t('modelModal.modelsAvailable', { n: this.filteredModels.length });

        if (this.filteredModels.length === 0) {
            let emptyMsg = '';
            if (this.currentCategory === 'favorites') {
                emptyMsg = t('modelModal.noStarredMsg');
            } else if (this.searchQuery && this.searchQuery.trim()) {
                emptyMsg = t('modelModal.noSearchMatch', { query: this.escape(this.searchQuery) });
            } else {
                emptyMsg = t('modelModal.noFilterResults');
            }
            this.listContainer.innerHTML = `
                <div class="model-empty-state">
                    <span>${emptyMsg}</span>
                </div>
            `;
            return;
        }

        let headerBanner = '';
        if (this.currentCategory === 'favorites') {
            headerBanner = `
                <div class="model-favorites-banner">
                    <span>⭐ <strong>Quick Favorites:</strong> Click the yellow star icon on any card to remove it, or star new models to pin them.</span>
                </div>
            `;
        } else if (this.currentCategory === 'new') {
            headerBanner = `
                <div class="model-favorites-banner model-new-banner">
                    <div class="model-new-banner-text">
                        <span>✨ <strong>New & Latest Releases:</strong> The newest models added to Venice AI Assistant.</span>
                    </div>
                    <button id="mark-all-new-seen-btn" class="btn btn-xs btn-secondary" title="Mark all as seen to dismiss NEW badges">
                        Mark all as seen ✓
                    </button>
                </div>
            `;
        } else if (this.currentCategory === 'private') {
            headerBanner = `
                <div class="model-favorites-banner model-privacy-banner">
                    <span>🔒 <strong>${t('modelModal.privateBannerTitle')}</strong> ${t('modelModal.privateBannerDesc')}</span>
                </div>
            `;
        } else if (this.currentCategory === 'tee') {
            headerBanner = `
                <div class="model-favorites-banner model-tee-banner">
                    <span>🛡️ <strong>${t('modelModal.teeBannerTitle')}</strong> ${t('modelModal.teeBannerDesc')}</span>
                </div>
            `;
        }

        this.listContainer.innerHTML = headerBanner + this.filteredModels.map((model, idx) => {
            const isSelected = idx === this.selectedIndex;
            const isActive = model.id === this.activeModelId;
            const isStarred = this.favorites.includes(model.id);
            const family = modelRegistry.getModelFamily(model.id);
            const brandLogoHtml = getBrandLogo(family, 14, 'card-brand-logo');

            let badges = '';

            // Privacy tier badge
            if (model.isTEE || model.privacyTier === 'tee') {
                badges += `<span class="model-badge badge-tee" title="${t('privacy.teeTooltip')}">${t('privacy.teeBadge')}</span>`;
            } else if (model.isPrivate || model.privacyTier === 'private') {
                badges += `<span class="model-badge badge-private" title="${t('privacy.privateTooltip')}">${t('privacy.privateBadge')}</span>`;
            } else {
                badges += `<span class="model-badge badge-anon" title="${t('privacy.anonTooltip')}">${t('privacy.anonBadge')}</span>`;
            }

            if (model.isDeprecated) {
                const dep = model.deprecation || {};
                const depDate = dep.removesAt ? String(dep.removesAt).slice(0, 10) : '';
                const depTitle = `Deprecated${depDate ? ' — removed on ' + depDate : ''}${dep.replacementModelId ? '. Replacement: ' + dep.replacementModelId : ''}`;
                badges += `<span class="model-badge" style="background:rgba(245,158,11,0.15);color:#f59e0b;" title="${this.escape(depTitle)}">⚠️ Deprecated</span>`;
            }
            if (model.isNew) {
                badges += `<span class="model-badge new" data-dismiss-new="${model.id}" title="Click to dismiss NEW badge">✨ NEW ✕</span>`;
            }
            if (model.isImageModel || model.category === 'image') {
                if (model.priceFormatted) {
                    badges += `<span class="model-badge price">${model.priceFormatted}</span>`;
                }
                if (model.aspectRatios) {
                    badges += `<span class="model-badge ctx">${model.aspectRatios.length} Ratios</span>`;
                } else {
                    badges += `<span class="model-badge ctx">Pixel Sized</span>`;
                }
                if (model.uncensored) {
                    badges += `<span class="model-badge uncensored">🔓 Uncensored</span>`;
                }
                if (model.traits && model.traits.includes('fastest')) {
                    badges += `<span class="model-badge reason">⚡ Fastest</span>`;
                }
            } else {
                if (model.contextFormatted) {
                    badges += `<span class="model-badge ctx" title="Context window: ${model.contextLimit ? model.contextLimit.toLocaleString() : ''} tokens">${model.contextFormatted} ctx</span>`;
                }
                if (model.pricing) {
                    const inStr = model.priceInputFormatted || (model.pricing.input !== undefined ? `$${Number(model.pricing.input).toFixed(2)}` : '');
                    const outStr = model.priceOutputFormatted || (model.pricing.output !== undefined ? `$${Number(model.pricing.output).toFixed(2)}` : '');
                    const cacheVal = model.pricing.cache_input ?? model.pricing.cache;
                    const cacheStr = model.priceCacheFormatted || (cacheVal !== undefined && cacheVal !== null ? `$${Number(cacheVal).toFixed(2)}` : '');

                    if (inStr) {
                        badges += `<span class="model-badge price price-in" title="Input tokens: ${inStr} per 1M tokens">In: ${inStr}</span>`;
                    }
                    if (outStr) {
                        badges += `<span class="model-badge price price-out" title="Output tokens: ${outStr} per 1M tokens">Out: ${outStr}</span>`;
                    }
                    if (cacheStr) {
                        badges += `<span class="model-badge price price-cache" title="Prompt cache read tokens: ${cacheStr} per 1M tokens (up to 90% discount)">⚡ Cache: ${cacheStr}</span>`;
                    }
                } else if (model.priceFormatted) {
                    badges += `<span class="model-badge price">${model.priceFormatted}</span>`;
                }
                if (model.isReasoning) {
                    badges += `<span class="model-badge reason">🧠 Think</span>`;
                }
                if (model.isCoding) {
                    badges += `<span class="model-badge coding">💻 Code</span>`;
                }
                if (model.isFast) {
                    badges += `<span class="model-badge fast">⚡ Fast</span>`;
                }
                if (model.supportsVision) {
                    badges += `<span class="model-badge vision">👁️ Vision</span>`;
                }
                if (model.isUncensored) {
                    badges += `<span class="model-badge uncensored">🔓 Uncensored</span>`;
                }
            }

            return `
                <div class="model-card ${isSelected ? 'selected' : ''} ${isActive ? 'active-model' : ''}" data-index="${idx}" data-id="${this.escape(model.id)}">
                    <div class="model-card-main">
                        <div class="model-card-title-row">
                            ${brandLogoHtml ? `<span class="model-brand-icon" title="${this.escape(model.provider || family)}">${brandLogoHtml}</span>` : ''}
                            <span class="model-name">${this.escape(model.name || model.id)}</span>
                            ${model.isNew ? `<span class="model-new-tag" data-dismiss-new="${this.escape(model.id)}" title="Click to dismiss NEW badge">NEW ✕</span>` : ''}
                            <span class="model-provider">${this.escape(model.provider || '')}</span>
                            ${isActive ? '<span class="active-indicator">Current</span>' : ''}
                        </div>
                        <p class="model-desc">${this.escape(model.description || '')}</p>
                        <div class="model-badges-row">
                            ${badges}
                        </div>
                    </div>
                    <div class="model-card-actions">
                        <button class="star-btn ${isStarred ? 'starred' : ''}" title="${isStarred ? 'Remove from Quick Favorites (⭐)' : 'Add to Quick Favorites (⭐)'}" data-star-id="${this.escape(model.id)}">
                            ${createIcon('star', 16)}
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        // Bind Mark all as seen button if present
        const markSeenBtn = this.listContainer.querySelector('#mark-all-new-seen-btn');
        if (markSeenBtn) {
            markSeenBtn.onclick = async (e) => {
                e.stopPropagation();
                const newModelIds = this.filteredModels.map(m => m.id);
                await Settings.markAllNewModelsAsSeen(newModelIds);
                this.filteredModels.forEach(m => m.isNew = false);
                this.renderList();
            };
        }

        // Bind clicks on cards
        this.listContainer.querySelectorAll('.model-card').forEach(card => {
            card.onclick = (e) => {
                if (e.target.closest('[data-dismiss-new]')) {
                    e.stopPropagation();
                    const modelId = e.target.closest('[data-dismiss-new]').dataset.dismissNew;
                    Settings.markModelAsSeen(modelId).then(() => {
                        const m = this.filteredModels.find(x => x.id === modelId);
                        if (m) m.isNew = false;
                        this.renderList();
                    });
                    return;
                }
                if (e.target.closest('.star-btn')) {
                    const modelId = e.target.closest('.star-btn').dataset.starId;
                    this.toggleStar(modelId);
                    return;
                }
                const modelId = card.dataset.id;
                this.selectModel(modelId);
            };
        });
    }

    async toggleStar(modelId) {
        this.favorites = await Settings.toggleFavoriteModel(modelId);
        this.renderList();
        if (this.onFavoritesChange) {
            this.onFavoritesChange(this.favorites);
        }
    }

    async selectModel(modelId) {
        const model = modelRegistry.getModel(modelId) || modelRegistry.getImageModel(modelId);
        if (model) {
            if (model.isNew) {
                Settings.markModelAsSeen(model.id);
                model.isNew = false;
            }
            if (model.isImageModel || model.category === 'image') {
                await Settings.update({ defaultImageModel: model.id });
            } else {
                this.activeModelId = model.id;
                await Settings.addRecentModel(model.id);
                await Settings.update({ defaultModel: model.id });
            }
            if (this.onModelSelect) {
                this.onModelSelect(model);
            }
            this.close();
        }
    }

    escape(str = '') {
        return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
    }

    handleKeyDown(e) {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (this.filteredModels.length > 0) {
                this.selectedIndex = (this.selectedIndex + 1) % this.filteredModels.length;
                this.renderList();
                this.scrollToSelected();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (this.filteredModels.length > 0) {
                this.selectedIndex = (this.selectedIndex - 1 + this.filteredModels.length) % this.filteredModels.length;
                this.renderList();
                this.scrollToSelected();
            }
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (this.filteredModels[this.selectedIndex]) {
                this.selectModel(this.filteredModels[this.selectedIndex].id);
            }
        }
    }

    scrollToSelected() {
        const selectedEl = this.listContainer.querySelector('.model-card.selected');
        if (selectedEl) {
            selectedEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    }
}

/**
 * src/ui/model-modal.js
 * State-of-the-Art Model Switcher & Command Palette.
 * Provides instant filtering, categories, favorites, recent models,
 * active-model anchoring, parameter summary bar, and keyboard navigation.
 */

import { modelRegistry, MODEL_CATEGORIES } from '../models/registry.js';
import { Settings } from '../storage/settings.js';
import { createIcon, getBrandLogo } from './icons.js';
import { t, subscribeLanguage, updateDOMTranslations } from '../i18n/translations.js';

export class ModelModal {
    constructor({ onModelSelect, onFavoritesChange, getActiveModelId } = {}) {
        this.onModelSelect = onModelSelect;
        this.onFavoritesChange = onFavoritesChange;
        this.getActiveModelId = getActiveModelId;
        this.currentCategory = 'all';
        this.searchQuery = '';
        this.selectedIndex = 0;
        this.activeModelId = 'deepseek-v4-flash';
        this.favorites = [];
        this.recentModels = [];
        this.filteredModels = [];
        this.modalEl = null;

        this.initDOM();

        subscribeLanguage(() => {
            updateDOMTranslations(this.modalEl);
            if (this.isOpen()) {
                this.renderActiveSummary();
                this.renderCategories();
                this.renderList({ anchorToActive: !this.searchQuery.trim() });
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
                        <input type="text" id="model-search-input"
                               role="combobox"
                               aria-autocomplete="list"
                               aria-expanded="true"
                               aria-controls="model-list-container"
                               placeholder="${t('modelModal.searchPlaceholder')}"
                               data-i18n-placeholder="modelModal.searchPlaceholder"
                               autocomplete="off"
                               spellcheck="false">
                        <button type="button" id="model-search-clear" class="model-search-clear hidden" title="${t('modelModal.clearSearch')}" aria-label="${t('modelModal.clearSearch')}">✕</button>
                        <kbd class="kbd-hint">ESC</kbd>
                    </div>
                    <div class="model-category-pills" id="model-category-pills">
                        <!-- Category pills rendered dynamically -->
                    </div>
                </div>
                <div class="model-active-summary-bar" id="model-active-summary" role="button" tabindex="0">
                    <!-- Current active model parameters summary rendered dynamically -->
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

        // Bind DOM references
        this.searchInput = this.modalEl.querySelector('#model-search-input');
        this.searchClearBtn = this.modalEl.querySelector('#model-search-clear');
        this.pillsContainer = this.modalEl.querySelector('#model-category-pills');
        this.activeSummaryEl = this.modalEl.querySelector('#model-active-summary');
        this.listContainer = this.modalEl.querySelector('#model-list-container');
        this.footerStats = this.modalEl.querySelector('#model-footer-stats');

        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl) this.close();
        });

        this.searchInput.addEventListener('input', (e) => {
            this.searchQuery = e.target.value;
            this.updateSearchClearUI();
            const isCleared = !this.searchQuery.trim();
            this.selectedIndex = 0;
            this.renderList({ anchorToActive: isCleared });
        });

        if (this.searchClearBtn) {
            this.searchClearBtn.addEventListener('click', () => {
                this.searchQuery = '';
                this.searchInput.value = '';
                this.updateSearchClearUI();
                this.renderList({ anchorToActive: true });
                this.searchInput.focus({ preventScroll: true });
            });
        }

        if (this.activeSummaryEl) {
            this.activeSummaryEl.addEventListener('click', () => this.locateActiveModel());
            this.activeSummaryEl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.locateActiveModel();
                }
            });
        }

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

    updateSearchClearUI() {
        if (!this.searchClearBtn) return;
        this.searchClearBtn.classList.toggle('hidden', !this.searchQuery || this.searchQuery.length === 0);
    }

    async open(currentModelId, initialCategory = null) {
        const resolvedId = (currentModelId && currentModelId !== 'undefined' && currentModelId !== 'null')
            ? currentModelId
            : (this.getActiveModelId?.() || await Settings.getDefaultModel());
        if (resolvedId) {
            this.activeModelId = resolvedId;
        }

        const [favorites, recentModels] = await Promise.all([
            Settings.get('favoriteModels', []),
            Settings.get('recentModels', [])
        ]);
        this.favorites = Array.isArray(favorites) ? favorites : [];
        this.recentModels = Array.isArray(recentModels) ? recentModels : [];

        // Always reset category to 'all' on default open so the active model is visible & centered
        if (initialCategory) {
            this.currentCategory = initialCategory;
        } else {
            const activeModelObj = modelRegistry.getModel(this.activeModelId);
            this.currentCategory = (activeModelObj?.isImageModel || activeModelObj?.category === 'image') ? 'image' : 'all';
        }

        this.searchQuery = '';
        this.searchInput.value = '';
        this.updateSearchClearUI();
        this.modalEl.classList.remove('hidden');

        this.renderActiveSummary();
        this.renderCategories();
        this.renderList({ anchorToActive: true });

        // Focus search bar without jumping scroll, then ensure active model card is centered
        requestAnimationFrame(() => {
            this.scrollToSelected('center', 'instant');
            this.searchInput.focus({ preventScroll: true });
        });
    }

    close() {
        this.modalEl.classList.add('hidden');
    }

    toggle(currentModelId) {
        if (this.isOpen()) {
            this.close();
        } else {
            this.open(currentModelId || this.getActiveModelId?.());
        }
    }

    isOpen() {
        return !this.modalEl.classList.contains('hidden');
    }

    /**
     * Locate and center the currently active model in the list from any category/search state
     */
    locateActiveModel() {
        const activeModelObj = modelRegistry.getModel(this.activeModelId);
        const targetCategory = (activeModelObj?.isImageModel || activeModelObj?.category === 'image') ? 'image' : 'all';

        const activeInCurrent = !this.searchQuery.trim() && this.filteredModels.some(m => m.id === this.activeModelId);
        if (!activeInCurrent) {
            this.currentCategory = targetCategory;
            this.searchQuery = '';
            this.searchInput.value = '';
            this.updateSearchClearUI();
            this.renderCategories();
        }

        this.renderList({ anchorToActive: true });
        requestAnimationFrame(() => {
            this.scrollToSelected('center', 'smooth');
            this.searchInput.focus({ preventScroll: true });
        });
    }

    /**
     * Render pinned summary bar showing the currently selected model's key parameters
     */
    renderActiveSummary() {
        if (!this.activeSummaryEl) return;
        const model = modelRegistry.getModel(this.activeModelId);
        if (!model) {
            this.activeSummaryEl.classList.add('hidden');
            return;
        }
        this.activeSummaryEl.classList.remove('hidden');

        const family = modelRegistry.getModelFamily(model.id);
        const brandLogoHtml = getBrandLogo(family, 14, 'active-summary-brand-svg');
        const privacyIcon = (model.isTEE || model.privacyTier === 'tee')
            ? '🛡️'
            : ((model.isPrivate || model.privacyTier === 'private') ? '🔒' : '🎭');

        const metaParts = [];
        if (model.contextFormatted) metaParts.push(`${model.contextFormatted} ctx`);
        if (model.pricing) {
            const inStr = model.priceInputFormatted || (model.pricing.input !== undefined ? modelRegistry.formatPriceNumber(model.pricing.input) : '');
            const outStr = model.priceOutputFormatted || (model.pricing.output !== undefined ? modelRegistry.formatPriceNumber(model.pricing.output) : '');
            if (inStr && outStr) metaParts.push(`${inStr} / ${outStr}`);
        } else if (model.priceFormatted) {
            metaParts.push(model.priceFormatted);
        }
        if (model.isReasoning) metaParts.push('🧠');
        if (model.isCoding) metaParts.push('💻');
        if (model.supportsVision) metaParts.push('👁️');
        if (model.isUncensored) metaParts.push('🔓');

        this.activeSummaryEl.title = `${model.name || model.id} — ${t('modelModal.locateInList')}`;
        this.activeSummaryEl.innerHTML = `
            <div class="active-summary-left">
                <span class="active-summary-label">${t('modelModal.activeBarLabel')}</span>
                ${brandLogoHtml ? `<span class="active-summary-icon">${brandLogoHtml}</span>` : ''}
                <span class="active-summary-name">${this.escape(model.name || model.id)}</span>
                <span class="active-summary-privacy">${privacyIcon}</span>
            </div>
            <div class="active-summary-right">
                <span class="active-summary-meta">${this.escape(metaParts.join(' · '))}</span>
                <span class="active-summary-locate">${t('modelModal.locateInList')} ↗</span>
            </div>
        `;
    }

    renderCategories() {
        const catMap = {
            favorites: t('modelModal.starred'),
            recent: t('modelModal.recent'),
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

        const activePill = this.pillsContainer.querySelector('.category-pill.active');
        if (activePill) {
            activePill.scrollIntoView({ inline: 'nearest', block: 'nearest' });
        }

        this.pillsContainer.querySelectorAll('.category-pill').forEach(btn => {
            btn.onclick = () => {
                this.currentCategory = btn.dataset.cat;
                this.selectedIndex = 0;
                this.renderCategories();
                this.renderList({ anchorToActive: !this.searchQuery.trim() });
            };
        });
    }

    renderList({ anchorToActive = false } = {}) {
        this.filteredModels = modelRegistry.filterModels({
            category: this.currentCategory,
            query: this.searchQuery,
            favorites: this.favorites,
            recentModels: this.recentModels
        });

        this.footerStats.textContent = t('modelModal.modelsAvailable', { n: this.filteredModels.length });

        const activeIdx = this.filteredModels.findIndex(m => m.id === this.activeModelId);
        if (anchorToActive && !this.searchQuery.trim() && activeIdx >= 0) {
            this.selectedIndex = activeIdx;
        } else if (this.selectedIndex >= this.filteredModels.length || this.selectedIndex < 0) {
            this.selectedIndex = 0;
        }

        if (this.filteredModels.length === 0) {
            this.searchInput.removeAttribute('aria-activedescendant');
            let emptyMsg = '';
            let fallbackBtnHtml = '';

            if (this.searchQuery && this.searchQuery.trim()) {
                emptyMsg = t('modelModal.noSearchMatch', { query: this.escape(this.searchQuery) });
                if (this.currentCategory !== 'all') {
                    const allMatches = modelRegistry.filterModels({
                        category: 'all',
                        query: this.searchQuery
                    });
                    if (allMatches.length > 0) {
                        fallbackBtnHtml = `
                            <button type="button" id="search-in-all-models-btn" class="btn btn-xs btn-secondary model-empty-fallback-btn">
                                ${t('modelModal.searchAllFallback', { n: allMatches.length })}
                            </button>
                        `;
                    }
                }
            } else if (this.currentCategory === 'favorites') {
                emptyMsg = t('modelModal.noStarredMsg');
            } else if (this.currentCategory === 'recent') {
                emptyMsg = t('modelModal.noRecentMsg');
            } else {
                emptyMsg = t('modelModal.noFilterResults');
            }

            this.listContainer.innerHTML = `
                <div class="model-empty-state">
                    <span>${emptyMsg}</span>
                    ${fallbackBtnHtml}
                </div>
            `;

            const fallbackBtn = this.listContainer.querySelector('#search-in-all-models-btn');
            if (fallbackBtn) {
                fallbackBtn.onclick = () => {
                    this.currentCategory = 'all';
                    this.selectedIndex = 0;
                    this.renderCategories();
                    this.renderList();
                    this.searchInput.focus({ preventScroll: true });
                };
            }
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
                <div id="model-opt-${idx}" role="option" aria-selected="${isActive ? 'true' : 'false'}" class="model-card ${isSelected ? 'selected' : ''} ${isActive ? 'active-model' : ''}" data-index="${idx}" data-id="${this.escape(model.id)}">
                    <div class="model-card-main">
                        <div class="model-card-title-row">
                            ${brandLogoHtml ? `<span class="model-brand-icon" title="${this.escape(model.provider || family)}">${brandLogoHtml}</span>` : ''}
                            <span class="model-name">${this.escape(model.name || model.id)}</span>
                            ${model.isNew ? `<span class="model-new-tag" data-dismiss-new="${this.escape(model.id)}" title="Click to dismiss NEW badge">NEW ✕</span>` : ''}
                            <span class="model-provider">${this.escape(model.provider || '')}</span>
                            ${isActive ? `<span class="active-indicator">✓ ${t('modelModal.currentBadge')}</span>` : ''}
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

        this.searchInput.setAttribute('aria-activedescendant', `model-opt-${this.selectedIndex}`);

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

        if (anchorToActive && activeIdx >= 0) {
            this.scrollToSelected('center', 'instant');
        } else if (!anchorToActive) {
            this.listContainer.scrollTop = 0;
        }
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
                this.recentModels = await Settings.addRecentModel(model.id);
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

    updateSelectionInDOM(nextIndex) {
        if (this.filteredModels.length === 0) return;
        const prevCard = this.listContainer.querySelector(`.model-card[data-index="${this.selectedIndex}"]`);
        if (prevCard) prevCard.classList.remove('selected');

        this.selectedIndex = nextIndex;
        const nextCard = this.listContainer.querySelector(`.model-card[data-index="${this.selectedIndex}"]`);
        if (nextCard) {
            nextCard.classList.add('selected');
            this.searchInput.setAttribute('aria-activedescendant', nextCard.id);
        }
    }

    handleKeyDown(e) {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (this.filteredModels.length > 0) {
                const nextIndex = (this.selectedIndex + 1) % this.filteredModels.length;
                this.updateSelectionInDOM(nextIndex);
                this.scrollToSelected('nearest', 'smooth');
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (this.filteredModels.length > 0) {
                const nextIndex = (this.selectedIndex - 1 + this.filteredModels.length) % this.filteredModels.length;
                this.updateSelectionInDOM(nextIndex);
                this.scrollToSelected('nearest', 'smooth');
            }
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (this.filteredModels[this.selectedIndex]) {
                this.selectModel(this.filteredModels[this.selectedIndex].id);
            }
        }
    }

    scrollToSelected(block = 'nearest', behavior = 'smooth') {
        const selectedEl = this.listContainer.querySelector('.model-card.selected');
        if (selectedEl) {
            selectedEl.scrollIntoView({ block, behavior });
        }
    }
}

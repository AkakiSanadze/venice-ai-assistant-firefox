/**
 * src/ui/image-modal.js
 * Comprehensive Venice AI Image Studio Modal.
 * Gives the user full control over image models, pricing transparency,
 * aspect ratios, resolutions, styles, negative prompts, and safe mode.
 */

import { modelRegistry } from '../models/registry.js';
import { Settings } from '../storage/settings.js';
import { veniceAPI } from '../api/venice.js';
import { createIcon } from './icons.js';
import { t, getLanguage, subscribeLanguage, updateDOMTranslations } from '../i18n/translations.js';

export const ASPECT_RATIOS = [
    { id: '1:1', label: '1:1', desc: 'Square', icon: '■' },
    { id: '16:9', label: '16:9', desc: 'Landscape', icon: '▬' },
    { id: '9:16', label: '9:16', desc: 'Portrait', icon: '▮' },
    { id: '3:2', label: '3:2', desc: 'Photo H', icon: '▭' },
    { id: '2:3', label: '2:3', desc: 'Photo V', icon: '▯' },
    { id: '4:5', label: '4:5', desc: 'Social', icon: '▯' },
    { id: '21:9', label: '21:9', desc: 'Cinema', icon: '═' }
];

export const POPULAR_STYLES = [
    { id: 'none', label: 'None (Raw Prompt)' },
    { id: 'Photographic', label: 'Photographic (Real)' },
    { id: 'Cinematic', label: 'Cinematic (Movie)' },
    { id: 'Anime', label: 'Anime / Manga' },
    { id: 'Digital Art', label: 'Digital Art' },
    { id: '3D Model', label: '3D Render / CGI' },
    { id: 'Fantasy Art', label: 'Fantasy Art' },
    { id: 'Neon Punk', label: 'Cyberpunk / Neon' },
    { id: 'Comic Book', label: 'Comic Book' },
    { id: 'Watercolor', label: 'Watercolor Painting' },
    { id: 'Hyperrealism', label: 'Hyperrealism' },
    { id: 'Minimalist', label: 'Minimalist' },
    { id: 'Surrealist', label: 'Surrealist' },
    { id: 'Pixel Art', label: 'Pixel Art' },
    { id: 'Origami', label: 'Origami Paper' },
    { id: 'Food Photography', label: 'Food Photography' },
    { id: 'Architectural', label: 'Architectural' }
];

export class ImageModal {
    constructor({ onImageGenerated }) {
        this.onImageGenerated = onImageGenerated;
        this.modalEl = null;
        this.isGenerating = false;
        this.currentImageUrl = null;

        // Current form state
        this.selectedModelId = 'flux-2-pro';
        this.selectedAspectRatio = '1:1';
        this.selectedResolution = '1K';
        this.selectedStyle = 'photographic';
        this.safeMode = false;

        this.initDOM();
        this.bindEvents();
    }

    initDOM() {
        this.modalEl = document.createElement('div');
        this.modalEl.id = 'image-studio-modal-overlay';
        this.modalEl.className = 'modal-overlay hidden';
        this.modalEl.setAttribute('role', 'dialog');
        this.modalEl.setAttribute('aria-modal', 'true');

        this.modalEl.innerHTML = `
            <div class="image-studio-dialog">
                <!-- Header -->
                <div class="image-studio-header">
                    <div class="image-studio-title">
                        <span class="studio-icon">${createIcon('image', 18)}</span>
                        <h2 data-i18n="imageModal.title">${t('imageModal.title')}</h2>
                    </div>
                    <button class="icon-btn" id="close-image-studio-btn" title="${t('imageModal.close')}" data-i18n-title="imageModal.close">
                        ${createIcon('x', 18)}
                    </button>
                </div>

                <!-- Body -->
                <div class="image-studio-body">
                    <!-- Left: Controls -->
                    <div class="studio-controls-col">
                        <!-- Prompt Input -->
                        <div class="studio-field">
                            <div class="studio-field-header">
                                <label for="studio-prompt-input" class="studio-label" data-i18n="imageModal.promptLabel">${t('imageModal.promptLabel')}</label>
                                <span id="studio-prompt-count" class="studio-char-count">0 chars</span>
                            </div>
                            <textarea id="studio-prompt-input" rows="3" placeholder="${t('imageModal.promptPlaceholder')}" data-i18n-placeholder="imageModal.promptPlaceholder" required></textarea>
                            <div class="studio-prompt-quick-tags">
                                <span class="quick-tag-label" data-i18n="imageModal.addStyle">${t('imageModal.addStyle')}</span>
                                <button type="button" class="quick-tag-btn" data-append=", 8k resolution, ultra detailed photorealistic, dramatic cinematic lighting">8K Photo</button>
                                <button type="button" class="quick-tag-btn" data-append=", makoto shinkai studio ghibli anime aesthetic, vibrant sky">Anime</button>
                                <button type="button" class="quick-tag-btn" data-append=", cyberpunk neon glow, volumetric smoke, octane render">Cyberpunk</button>
                                <button type="button" class="quick-tag-btn" data-append=", oil on canvas, expressive brush strokes, masterpiece">Oil Painting</button>
                            </div>
                        </div>

                        <!-- Model Selection with Prices -->
                        <div class="studio-field">
                            <div class="studio-field-header">
                                <label for="studio-model-select" class="studio-label" data-i18n="imageModal.modelLabel">${t('imageModal.modelLabel')}</label>
                                <span id="studio-model-price-badge" class="studio-price-pill">$0.03 / image</span>
                            </div>
                            <select id="studio-model-select" class="studio-select">
                                <!-- Populated dynamically -->
                            </select>
                            <span id="studio-model-desc" class="studio-hint">Next-gen flagship image generation with exceptional prompt fidelity.</span>
                        </div>

                        <!-- Aspect Ratio Selector -->
                        <div class="studio-field">
                            <div class="studio-field-header">
                                <label class="studio-label" data-i18n="imageModal.aspectLabel">${t('imageModal.aspectLabel')}</label>
                                <span id="studio-aspect-hint" class="studio-hint-badge">1024 × 1024</span>
                            </div>
                            <div class="studio-aspect-grid" id="studio-aspect-grid">
                                ${ASPECT_RATIOS.map(ar => `
                                    <button type="button" class="aspect-btn ${ar.id === '1:1' ? 'active' : ''}" data-ratio="${ar.id}">
                                        <span class="aspect-icon">${ar.icon}</span>
                                        <span class="aspect-name">${ar.label}</span>
                                        <span class="aspect-desc">${ar.desc}</span>
                                    </button>
                                `).join('')}
                            </div>
                        </div>

                        <!-- Resolution Tier (Shown for models that support 1K/2K) -->
                        <div class="studio-field hidden" id="studio-resolution-field">
                            <div class="studio-field-header">
                                <label class="studio-label" data-i18n="imageModal.resolutionLabel">${t('imageModal.resolutionLabel')}</label>
                            </div>
                            <div class="studio-res-pills">
                                <button type="button" class="res-pill active" data-res="1K">1K Standard</button>
                                <button type="button" class="res-pill" data-res="2K">2K High-Res</button>
                            </div>
                        </div>

                        <!-- Style Preset Selector -->
                        <div class="studio-field">
                            <label for="studio-style-select" class="studio-label" data-i18n="imageModal.styleLabel">${t('imageModal.styleLabel')}</label>
                            <select id="studio-style-select" class="studio-select">
                                ${POPULAR_STYLES.map(s => `
                                    <option value="${s.id}" ${s.id === 'Photographic' ? 'selected' : ''}>${s.label}</option>
                                `).join('')}
                            </select>
                        </div>

                        <!-- Advanced Options (Collapsible) -->
                        <div class="studio-collapsible-section">
                            <button type="button" class="studio-accordion-btn" id="studio-advanced-toggle">
                                <span class="accordion-arrow">${createIcon('chevronRight', 14)}</span>
                                <span data-i18n="imageModal.advanced">${t('imageModal.advanced')}</span>
                            </button>
                            <div class="studio-advanced-content hidden" id="studio-advanced-content">
                                <div class="studio-field" style="margin-top: 8px;">
                                    <label for="studio-negative-prompt" class="studio-label" data-i18n="imageModal.negativeLabel">${t('imageModal.negativeLabel')}</label>
                                    <input type="text" id="studio-negative-prompt" placeholder="e.g. blurry, bad anatomy, deformed limbs, watermark, text" class="studio-input">
                                </div>
                                <div class="studio-toggle-row">
                                    <div class="studio-toggle-info">
                                        <label class="studio-label" data-i18n="imageModal.safeMode">${t('imageModal.safeMode')}</label>
                                        <span class="studio-hint" data-i18n="imageModal.safeModeHint">${t('imageModal.safeModeHint')}</span>
                                    </div>
                                    <label class="toggle-switch">
                                        <input type="checkbox" id="studio-safemode-toggle">
                                        <span class="toggle-slider"></span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Right: Preview / Result Area -->
                    <div class="studio-preview-col">
                        <div class="studio-preview-card" id="studio-preview-container">
                            <!-- Empty / Placeholder State -->
                            <div class="studio-preview-empty" id="studio-preview-empty">
                                <span class="preview-empty-icon">${createIcon('image', 42)}</span>
                                <p class="preview-empty-title" data-i18n="imageModal.previewEmptyTitle">${t('imageModal.previewEmptyTitle')}</p>
                                <span class="preview-empty-subtitle" data-i18n="imageModal.previewEmptySub">${t('imageModal.previewEmptySub')}</span>
                            </div>

                            <!-- Loading State -->
                            <div class="studio-preview-loading hidden" id="studio-preview-loading">
                                <div class="studio-loading-spinner"></div>
                                <span class="loading-main-text" id="studio-loading-text">Generating with Flux 2 Pro...</span>
                                <span class="loading-sub-text" data-i18n="imageModal.previewPrivacySub">${t('imageModal.previewPrivacySub')}</span>
                            </div>

                            <!-- Generated Image -->
                            <div class="studio-preview-result hidden" id="studio-preview-result">
                                <img id="studio-result-img" src="" alt="Generated Venice Image" class="studio-result-image">
                                <div class="studio-result-actions">
                                    <a id="studio-download-btn" href="#" download="venice-artwork.png" class="btn btn-secondary btn-sm">
                                        ${createIcon('download', 14)}
                                        <span data-i18n="imageModal.download">${t('imageModal.download')}</span>
                                    </a>
                                    <button id="studio-insert-chat-btn" class="btn btn-primary btn-sm">
                                        ${createIcon('send', 14)}
                                        <span data-i18n="imageModal.sendToChat">${t('imageModal.sendToChat')}</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <!-- Error Box -->
                        <div id="studio-error-banner" class="studio-error-banner hidden"></div>
                    </div>
                </div>

                <!-- Footer Actions -->
                <div class="image-studio-footer">
                    <div class="studio-footer-summary">
                        <span class="footer-cost-label" data-i18n="imageModal.totalCost">${t('imageModal.totalCost')}</span>
                        <strong id="studio-total-cost" class="footer-cost-val">$0.03</strong>
                        <span class="footer-sep">•</span>
                        <span id="studio-footer-meta" class="footer-meta-val">Flux 2 Pro (1:1)</span>
                    </div>
                    <div class="studio-footer-buttons">
                        <button type="button" id="btn-cancel-studio" class="btn btn-secondary" data-i18n="imageModal.close">${t('imageModal.close')}</button>
                        <button type="button" id="btn-submit-studio" class="btn btn-primary">
                            ${createIcon('sparkles', 15)}
                            <span id="studio-btn-text">${t('imageModal.generate')}</span>
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.modalEl);

        // Elements
        this.closeBtn = this.modalEl.querySelector('#close-image-studio-btn');
        this.cancelBtn = this.modalEl.querySelector('#btn-cancel-studio');
        this.submitBtn = this.modalEl.querySelector('#btn-submit-studio');
        this.btnText = this.modalEl.querySelector('#studio-btn-text');

        this.promptInput = this.modalEl.querySelector('#studio-prompt-input');
        this.promptCount = this.modalEl.querySelector('#studio-prompt-count');
        this.modelSelect = this.modalEl.querySelector('#studio-model-select');
        this.modelPriceBadge = this.modalEl.querySelector('#studio-model-price-badge');
        this.modelDesc = this.modalEl.querySelector('#studio-model-desc');
        this.aspectGrid = this.modalEl.querySelector('#studio-aspect-grid');
        this.aspectHint = this.modalEl.querySelector('#studio-aspect-hint');
        this.styleSelect = this.modalEl.querySelector('#studio-style-select');
        this.resolutionField = this.modalEl.querySelector('#studio-resolution-field');
        this.negativeInput = this.modalEl.querySelector('#studio-negative-prompt');
        this.safeModeToggle = this.modalEl.querySelector('#studio-safemode-toggle');

        this.advancedToggle = this.modalEl.querySelector('#studio-advanced-toggle');
        this.advancedContent = this.modalEl.querySelector('#studio-advanced-content');

        this.previewEmpty = this.modalEl.querySelector('#studio-preview-empty');
        this.previewLoading = this.modalEl.querySelector('#studio-preview-loading');
        this.loadingText = this.modalEl.querySelector('#studio-loading-text');
        this.previewResult = this.modalEl.querySelector('#studio-preview-result');
        this.resultImg = this.modalEl.querySelector('#studio-result-img');
        this.downloadBtn = this.modalEl.querySelector('#studio-download-btn');
        this.insertChatBtn = this.modalEl.querySelector('#studio-insert-chat-btn');
        this.errorBanner = this.modalEl.querySelector('#studio-error-banner');

        this.totalCostEl = this.modalEl.querySelector('#studio-total-cost');
        this.footerMetaEl = this.modalEl.querySelector('#studio-footer-meta');
    }

    bindEvents() {
        // Close handlers
        this.closeBtn.onclick = () => this.close();
        this.cancelBtn.onclick = () => this.close();
        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl && !this.isGenerating) this.close();
        });

        // Prompt input character counter
        this.promptInput.addEventListener('input', () => {
            const len = this.promptInput.value.length;
            this.promptCount.textContent = `${len} chars`;
        });

        // Quick style append tags
        this.modalEl.querySelectorAll('.quick-tag-btn').forEach(btn => {
            btn.onclick = () => {
                const appendText = btn.dataset.append;
                if (!this.promptInput.value.includes(appendText)) {
                    this.promptInput.value = (this.promptInput.value.trim() + appendText).trim();
                    this.promptCount.textContent = `${this.promptInput.value.length} chars`;
                }
                this.promptInput.focus();
            };
        });

        // Model change handler
        this.modelSelect.addEventListener('change', () => {
            this.selectedModelId = this.modelSelect.value;
            const m = modelRegistry.getImageModel(this.selectedModelId);
            if (m && m.isNew) {
                Settings.markModelAsSeen(m.id).catch(() => {});
                m.isNew = false;
            }
            this.updateModelUI();
            Settings.update({ defaultImageModel: this.selectedModelId }).catch(() => {});
        });

        // Aspect ratio buttons
        this.aspectGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('.aspect-btn');
            if (!btn) return;
            this.selectedAspectRatio = btn.dataset.ratio;
            this.aspectGrid.querySelectorAll('.aspect-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            this.updateSizingUI();
            Settings.update({ defaultImageAspectRatio: this.selectedAspectRatio }).catch(() => {});
        });

        // Resolution pills
        this.modalEl.querySelectorAll('.res-pill').forEach(pill => {
            pill.onclick = () => {
                this.selectedResolution = pill.dataset.res;
                this.modalEl.querySelectorAll('.res-pill').forEach(p => p.classList.remove('active'));
                pill.classList.add('active');
                this.updateCostUI();
                Settings.update({ defaultImageResolution: this.selectedResolution }).catch(() => {});
            };
        });

        // Style select
        this.styleSelect.addEventListener('change', () => {
            this.selectedStyle = this.styleSelect.value;
            Settings.update({ defaultImageStyle: this.selectedStyle }).catch(() => {});
        });

        // Advanced accordion toggle
        this.advancedToggle.onclick = () => {
            const isHidden = this.advancedContent.classList.contains('hidden');
            if (isHidden) {
                this.advancedContent.classList.remove('hidden');
                this.advancedToggle.querySelector('.accordion-arrow').classList.add('open');
            } else {
                this.advancedContent.classList.add('hidden');
                this.advancedToggle.querySelector('.accordion-arrow').classList.remove('open');
            }
        };

        // Safe mode toggle
        this.safeModeToggle.addEventListener('change', () => {
            this.safeMode = this.safeModeToggle.checked;
            Settings.update({ imageSafeMode: this.safeMode }).catch(() => {});
        });

        // Generate submit button
        this.submitBtn.onclick = () => this.handleGenerate();

        // Insert in chat button
        this.insertChatBtn.onclick = () => {
            if (this.currentImageUrl && this.onImageGenerated) {
                const model = modelRegistry.getImageModel(this.selectedModelId);
                this.onImageGenerated({
                    imageUrl: this.currentImageUrl,
                    prompt: this.promptInput.value.trim(),
                    modelId: this.selectedModelId,
                    modelName: model?.name || this.selectedModelId,
                    cost: this.getEstimatedPrice(),
                    aspectRatio: this.selectedAspectRatio
                });
                this.close();
            }
        };

        // Global ESC
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen() && !this.isGenerating) {
                e.preventDefault();
                this.close();
            }
        });

        subscribeLanguage(() => {
            updateDOMTranslations(this.modalEl);
            this.populateModelsDropdown();
            this.updateCostUI();
        });
    }

    async open(initialPrompt = '') {
        const settings = await Settings.getAll();
        this.selectedModelId = settings.defaultImageModel || 'flux-2-pro';
        this.selectedAspectRatio = settings.defaultImageAspectRatio || '1:1';
        this.selectedResolution = settings.defaultImageResolution || '1K';
        const rawStyle = (settings.defaultImageStyle || 'photographic').trim().toLowerCase().replace(/-/g, ' ');
        const matchedStyleOpt = Array.from(this.styleSelect.options).find(
            o => o.value.toLowerCase().replace(/-/g, ' ') === rawStyle
        );
        this.selectedStyle = matchedStyleOpt ? matchedStyleOpt.value : 'photographic';
        this.safeMode = Boolean(settings.imageSafeMode);

        if (initialPrompt && initialPrompt.trim()) {
            this.promptInput.value = initialPrompt.trim();
        }
        this.promptCount.textContent = `${this.promptInput.value.length} chars`;
        this.safeModeToggle.checked = this.safeMode;
        this.styleSelect.value = this.selectedStyle;

        this.aspectGrid.querySelectorAll('.aspect-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.ratio === this.selectedAspectRatio);
        });
        this.modalEl.querySelectorAll('.res-pill').forEach(pill => {
            pill.classList.toggle('active', pill.dataset.res === this.selectedResolution);
        });

        this.populateModelsDropdown();
        this.updateModelUI();
        this.updateSizingUI();
        this.hideError();

        this.modalEl.classList.remove('hidden');
        setTimeout(() => this.promptInput.focus(), 80);
    }

    close() {
        this.modalEl.classList.add('hidden');
        this.hideError();
    }

    isOpen() {
        return !this.modalEl.classList.contains('hidden');
    }

    populateModelsDropdown() {
        const imageModels = modelRegistry.getImageModels();

        // Group into: Budget ($0.01), Popular ($0.03-$0.04), High-Fidelity ($0.05+)
        const budget = [];
        const popular = [];
        const highTier = [];

        for (const m of imageModels) {
            const price = m.priceUsd ?? 0.03;
            if (price <= 0.015) {
                budget.push(m);
            } else if (price <= 0.045) {
                popular.push(m);
            } else {
                highTier.push(m);
            }
        }

        const renderGroup = (label, list) => {
            if (list.length === 0) return '';
            return `
                <optgroup label="${label}">
                    ${list.map(m => {
                        const price = `$${(m.priceUsd ?? 0.03).toFixed(2)}`;
                        const uncensored = m.uncensored ? ' [Uncensored]' : '';
                        const newTag = m.isNew ? ' ✨ NEW' : '';
                        return `<option value="${m.id}" ${m.id === this.selectedModelId ? 'selected' : ''}>${m.name}${newTag} (${price}/img)${uncensored}</option>`;
                    }).join('')}
                </optgroup>
            `;
        };

        this.modelSelect.innerHTML =
            renderGroup(t('imageModal.groupPopular'), popular) +
            renderGroup(t('imageModal.groupBudget'), budget) +
            renderGroup(t('imageModal.groupHigh'), highTier);

        // If current selection is not in list, fallback
        if (!imageModels.some(m => m.id === this.selectedModelId)) {
            this.selectedModelId = imageModels[0]?.id || 'flux-2-pro';
            this.modelSelect.value = this.selectedModelId;
        }
    }

    updateModelUI() {
        const model = modelRegistry.getImageModel(this.selectedModelId);
        if (!model) return;

        const price = model.priceUsd ?? 0.03;
        const newBadge = model.isNew ? '<span class="model-new-tag" style="margin-right: 4px;">NEW</span>' : '';
        this.modelPriceBadge.innerHTML = `${newBadge}$${price.toFixed(2)} / image`;
        this.modelDesc.textContent = model.description || '';

        // Check resolutions support
        const hasResolutions = model.resolutions && model.resolutions.length > 0;
        if (hasResolutions) {
            this.resolutionField.classList.remove('hidden');
        } else {
            this.resolutionField.classList.add('hidden');
            this.selectedResolution = '1K';
        }

        this.updateCostUI();
    }

    updateSizingUI() {
        const RATIO_DIMS = {
            '1:1': '1024 × 1024',
            '16:9': '1280 × 720',
            '9:16': '720 × 1280',
            '3:2': '1152 × 768',
            '2:3': '768 × 1152',
            '4:5': '896 × 1152',
            '21:9': '1344 × 576'
        };

        this.aspectHint.textContent = RATIO_DIMS[this.selectedAspectRatio] || '1024 × 1024';
        this.updateCostUI();
    }

    getEstimatedPrice() {
        const model = modelRegistry.getImageModel(this.selectedModelId);
        if (!model) return 0.03;

        if (this.selectedResolution === '2K' && model.pricing?.resolutions?.['2K']) {
            return model.pricing.resolutions['2K'].usd ?? (model.priceUsd * 1.5);
        }
        return model.priceUsd ?? 0.03;
    }

    updateCostUI() {
        const cost = this.getEstimatedPrice();
        const model = modelRegistry.getImageModel(this.selectedModelId);
        const name = model?.name || 'Flux 2 Pro';

        this.totalCostEl.textContent = `$${cost.toFixed(2)}`;
        this.footerMetaEl.textContent = `${name} (${this.selectedAspectRatio})`;
        this.btnText.textContent = `${t('imageModal.generate')} • $${cost.toFixed(2)}`;
    }

    showError(msg) {
        this.errorBanner.textContent = msg;
        this.errorBanner.classList.remove('hidden');
    }

    hideError() {
        this.errorBanner.textContent = '';
        this.errorBanner.classList.add('hidden');
    }

    async handleGenerate() {
        const prompt = this.promptInput.value.trim();
        if (!prompt) {
            this.showError(getLanguage() === 'ka' ? 'გთხოვთ შეიყვანოთ სურათის აღწერა (პრომპტი).' : 'Please enter a description for the image.');
            this.promptInput.focus();
            return;
        }

        this.hideError();
        this.isGenerating = true;
        this.submitBtn.disabled = true;
        this.btnText.textContent = t('imageModal.generating');

        const model = modelRegistry.getImageModel(this.selectedModelId);
        const modelName = model?.name || this.selectedModelId;
        const estPrice = this.getEstimatedPrice();

        // Switch preview to loading state
        this.previewEmpty.classList.add('hidden');
        this.previewResult.classList.add('hidden');
        this.previewLoading.classList.remove('hidden');
        this.loadingText.textContent = `${t('imageModal.generating')} (${modelName} • $${estPrice.toFixed(2)})...`;

        try {
            const imageUrl = await veniceAPI.generateImage({
                prompt,
                model: this.selectedModelId,
                aspectRatio: this.selectedAspectRatio,
                resolution: this.selectedResolution,
                style: this.selectedStyle,
                negativePrompt: this.negativeInput.value.trim(),
                safeMode: this.safeMode
            });

            this.currentImageUrl = imageUrl;
            this.resultImg.src = imageUrl;
            this.downloadBtn.href = imageUrl;
            this.downloadBtn.download = `venice-${this.selectedModelId}-${Date.now()}.png`;

            // Switch preview to result state
            this.previewLoading.classList.add('hidden');
            this.previewResult.classList.remove('hidden');
        } catch (err) {
            console.error('[ImageStudio] Generation error:', err);
            this.showError(err.message || 'Image generation failed.');
            this.previewLoading.classList.add('hidden');
            if (this.currentImageUrl) {
                this.previewResult.classList.remove('hidden');
            } else {
                this.previewEmpty.classList.remove('hidden');
            }
        } finally {
            this.isGenerating = false;
            this.submitBtn.disabled = false;
            this.updateCostUI();
        }
    }
}

/**
 * src/ui/settings-modal.js
 * Clean Settings Modal for Venice AI Assistant.
 */

import { Settings, Theme, THEME_DEFINITIONS, FONT_PRESETS, applyTypography } from '../storage/settings.js';
import { db } from '../storage/db.js';
import { PromptStorage } from '../storage/prompts.js';
import { modelRegistry } from '../models/registry.js';
import { freeTTS, FREE_TTS_VOICES } from '../api/free-tts.js';
import { createIcon } from './icons.js';
import { veniceAPI } from '../api/venice.js';
import { t, getLanguage, setLanguage, updateDOMTranslations, subscribeLanguage } from '../i18n/translations.js';

export class SettingsModal {
    constructor({ onSettingsChange, onManagePrompts, onDataImported }) {
        this.onSettingsChange = onSettingsChange;
        this.onManagePrompts = onManagePrompts;
        this.onDataImported = onDataImported;
        this.modalEl = null;

        this.initDOM();
    }

    initDOM() {
        this.modalEl = document.createElement('div');
        this.modalEl.id = 'settings-modal-overlay';
        this.modalEl.className = 'modal-overlay hidden';

        this.modalEl.innerHTML = `
            <div class="settings-dialog">
                <div class="settings-dialog-header">
                    <span class="settings-dialog-title" data-i18n="settings.title">${t('settings.title')}</span>
                    <button class="icon-btn" id="close-settings-btn" title="Close" data-i18n-title="contextMeter.close">
                        ${createIcon('x', 18)}
                    </button>
                </div>
                <div class="settings-body">
                    <!-- API Key Section -->
                    <div class="setting-group">
                        <label for="setting-api-key" class="setting-label" data-i18n="settings.apiKeyLabel">${t('settings.apiKeyLabel')}</label>
                        <div class="setting-input-row">
                            <input type="password" id="setting-api-key" placeholder="${t('settings.apiKeyPlaceholder')}" data-i18n-placeholder="settings.apiKeyPlaceholder">
                            <button class="btn btn-primary btn-sm" id="save-api-key-btn" data-i18n="settings.apiKeySave">${t('settings.apiKeySave')}</button>
                        </div>
                        <div id="setting-api-key-status" class="settings-api-key-status hidden"></div>
                        <span class="setting-hint" data-i18n="settings.apiKeyHint" data-i18n-html="true">${t('settings.apiKeyHint')}</span>
                    </div>

                    <!-- Admin API Key Section (Optional) -->
                    <div class="setting-group" id="setting-group-admin-key">
                        <label for="setting-admin-api-key" class="setting-label" data-i18n="settings.adminApiKeyLabel">${t('settings.adminApiKeyLabel')}</label>
                        <div class="setting-input-row">
                            <input type="password" id="setting-admin-api-key" placeholder="${t('settings.adminApiKeyPlaceholder')}" data-i18n-placeholder="settings.adminApiKeyPlaceholder">
                            <button class="btn btn-secondary btn-sm" id="save-admin-api-key-btn" data-i18n="settings.adminApiKeySave">${t('settings.adminApiKeySave')}</button>
                        </div>
                        <span class="setting-hint" data-i18n="settings.adminApiKeyHint">${t('settings.adminApiKeyHint')}</span>
                    </div>

                    <!-- Interface Language Section -->
                    <div class="setting-group">
                        <label class="setting-label" data-i18n="settings.language">${t('settings.language')}</label>
                        <div class="theme-selector-pills lang-selector-pills">
                            <button type="button" class="theme-pill lang-pill" data-lang="ka" data-i18n="settings.langGeorgian">${t('settings.langGeorgian')}</button>
                            <button type="button" class="theme-pill lang-pill" data-lang="en" data-i18n="settings.langEnglish">${t('settings.langEnglish')}</button>
                        </div>
                    </div>

                    <!-- Cost Currency Display Section -->
                    <div class="setting-group">
                        <label for="setting-cost-currency" class="setting-label" data-i18n="settings.costCurrencyLabel">${t('settings.costCurrencyLabel')}</label>
                        <select id="setting-cost-currency" class="setting-select">
                            <option value="auto" data-i18n="settings.costCurrencyAuto">${t('settings.costCurrencyAuto')}</option>
                            <option value="diem" data-i18n="settings.costCurrencyDiem">${t('settings.costCurrencyDiem')}</option>
                            <option value="usd" data-i18n="settings.costCurrencyUsd">${t('settings.costCurrencyUsd')}</option>
                        </select>
                        <span class="setting-hint" data-i18n="settings.costCurrencyHint">${t('settings.costCurrencyHint')}</span>
                    </div>

                    <!-- Theme Section -->
                    <div class="setting-group">
                        <label class="setting-label" data-i18n="settings.appearanceTheme">${t('settings.appearanceTheme')}</label>
                        <div class="theme-selector-grid">
                            ${THEME_DEFINITIONS.map(th => `
                                <button type="button" class="theme-card" data-theme="${th.id}" title="${t(th.nameKey)}">
                                    <span class="theme-swatch" style="background: ${th.bg};">
                                        <span class="theme-swatch-dot" style="background: ${th.accent};"></span>
                                    </span>
                                    <span class="theme-card-name" data-i18n="${th.nameKey}">${t(th.nameKey)}</span>
                                </button>
                            `).join('')}
                        </div>
                        <div class="theme-shortcut-hint">
                            <span class="theme-shortcut-kbd">Alt/Option + T</span>
                            <span data-i18n="settings.themeHint">${t('settings.themeHint')}</span>
                        </div>
                    </div>

                    <!-- Typography & Font Size Section -->
                    <div class="setting-group typography-group">
                        <div class="setting-label-row">
                            <label for="setting-font-family" class="setting-label" data-i18n="settings.fontFamily">${t('settings.fontFamily')}</label>
                            <button type="button" id="btn-reset-typography" class="typography-reset-btn" title="Reset (საწყისი)">
                                ${createIcon('rotateCcw', 12)}
                                <span data-i18n="settings.resetTypography">${t('settings.resetTypography')}</span>
                            </button>
                        </div>
                        <select id="setting-font-family" class="setting-select">
                            ${FONT_PRESETS.map(f => `<option value="${f.id}">${f.name}</option>`).join('')}
                        </select>
                        <div id="setting-custom-font-row" class="setting-input-row hidden" style="margin-top: 4px;">
                            <input type="text" id="setting-custom-font" placeholder="${t('settings.customFontPlaceholder')}" data-i18n-placeholder="settings.customFontPlaceholder">
                        </div>

                        <!-- Font Size Slider & Controls -->
                        <div style="margin-top: 8px;">
                            <div class="setting-label-row" style="margin-bottom: 4px;">
                                <label for="setting-font-size" class="setting-label" data-i18n="settings.fontSize">${t('settings.fontSize')}</label>
                                <span id="font-size-val-badge" class="font-size-badge">14 px</span>
                            </div>
                            <div class="font-size-control-row">
                                <div class="font-size-slider-wrap">
                                    <input type="range" id="setting-font-size" class="font-size-slider" min="11" max="22" value="14" step="1" title="Adjust font size">
                                </div>
                            </div>
                            <div class="font-size-pills">
                                <button type="button" class="font-size-pill" data-size="12">12px (Compact)</button>
                                <button type="button" class="font-size-pill active" data-size="14">14px (Default)</button>
                                <button type="button" class="font-size-pill" data-size="16">16px (Large)</button>
                                <button type="button" class="font-size-pill" data-size="18">18px (XL)</button>
                            </div>
                        </div>

                        <!-- Live Typography Preview Box -->
                        <div class="typography-preview-box" id="typography-preview-box">
                            <div class="typography-preview-header">
                                <span class="typography-preview-label" data-i18n="settings.livePreview">${t('settings.livePreview')}</span>
                            </div>
                            <p class="typography-preview-text" id="preview-text-ka">${t('settings.previewKa')}</p>
                            <p class="typography-preview-text" id="preview-text-en">${t('settings.previewEn')}</p>
                            <div class="typography-preview-code"><code>const client = new VeniceAI({ model: "deepseek-v4-flash" });</code></div>
                        </div>
                    </div>

                    <!-- Keyboard Shortcuts Section -->
                    <div class="setting-group shortcuts-setting-group">
                        <div class="setting-label-row">
                            <label class="setting-label" data-i18n="settings.shortcutsTitle">${t('settings.shortcutsTitle')}</label>
                            <button type="button" id="btn-configure-shortcuts" class="setting-test-voice-btn" title="Open Chrome Shortcuts Settings">
                                ${createIcon('externalLink', 12)}
                                <span data-i18n="settings.changeShortcutBtn">${t('settings.changeShortcutBtn')}</span>
                            </button>
                        </div>
                        <div class="shortcut-banner-card">
                            <div class="shortcut-banner-info">
                                <span class="shortcut-banner-title" data-i18n="settings.sidebarShortcutLabel">${t('settings.sidebarShortcutLabel')}</span>
                                <span class="shortcut-banner-desc" data-i18n="settings.sidebarShortcutHint">${t('settings.sidebarShortcutHint')}</span>
                            </div>
                            <div class="shortcut-banner-action">
                                <kbd id="active-sidebar-shortcut" class="shortcut-kbd-badge">⌘+Shift+K</kbd>
                            </div>
                        </div>

                        <!-- In-App Shortcuts Reference -->
                        <div class="inapp-shortcuts-list">
                            <div class="inapp-shortcut-item">
                                <span class="inapp-shortcut-desc" data-i18n="settings.inAppNewChat">${t('settings.inAppNewChat')}</span>
                                <div class="inapp-shortcut-keys"><kbd class="shortcut-kbd">Alt/Option</kbd> + <kbd class="shortcut-kbd">N</kbd></div>
                            </div>
                            <div class="inapp-shortcut-item">
                                <span class="inapp-shortcut-desc" data-i18n="settings.inAppIncognitoChat">${t('settings.inAppIncognitoChat')}</span>
                                <div class="inapp-shortcut-keys"><kbd class="shortcut-kbd">Alt/Option</kbd> + <kbd class="shortcut-kbd">Shift</kbd> + <kbd class="shortcut-kbd">N</kbd></div>
                            </div>
                            <div class="inapp-shortcut-item">
                                <span class="inapp-shortcut-desc" data-i18n="settings.inAppModelSelect">${t('settings.inAppModelSelect')}</span>
                                <div class="inapp-shortcut-keys"><kbd class="shortcut-kbd">Alt/Option</kbd> + <kbd class="shortcut-kbd">M</kbd></div>
                            </div>
                            <div class="inapp-shortcut-item">
                                <span class="inapp-shortcut-desc" data-i18n="settings.inAppScreenshot">${t('settings.inAppScreenshot')}</span>
                                <div class="inapp-shortcut-keys"><kbd class="shortcut-kbd">Alt/Option</kbd> + <kbd class="shortcut-kbd">S</kbd></div>
                            </div>
                            <div class="inapp-shortcut-item">
                                <span class="inapp-shortcut-desc" data-i18n="settings.inAppCopy">${t('settings.inAppCopy')}</span>
                                <div class="inapp-shortcut-keys"><kbd class="shortcut-kbd">Alt/Option</kbd> + <kbd class="shortcut-kbd">C</kbd></div>
                            </div>
                            <div class="inapp-shortcut-item">
                                <span class="inapp-shortcut-desc" data-i18n="settings.inAppTheme">${t('settings.inAppTheme')}</span>
                                <div class="inapp-shortcut-keys"><kbd class="shortcut-kbd">Alt/Option</kbd> + <kbd class="shortcut-kbd">T</kbd></div>
                            </div>
                        </div>

                        <!-- Incognito Mode Shortcut Setting -->
                        <div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border-color);">
                            <div style="margin-bottom: 6px;">
                                <label for="setting-incognito-shortcut" class="setting-sublabel" data-i18n="settings.incognitoShortcutLabel" style="display:block; font-size: 12px; font-weight: 500; color: var(--text-primary); margin-bottom: 4px;">${t('settings.incognitoShortcutLabel')}</label>
                                <select id="setting-incognito-shortcut" class="setting-select" style="width: 100%;">
                                    <option value="alt-shift-n">Alt/Option + Shift + N (Default / Brave Safe)</option>
                                    <option value="cmd-shift-n">Cmd/Ctrl + Shift + N (Standard Browser Incognito)</option>
                                    <option value="alt-i">Alt/Option + I</option>
                                    <option value="cmd-alt-n">Cmd/Ctrl + Alt/Option + N</option>
                                    <option value="none">Disabled (გამორთული)</option>
                                </select>
                            </div>
                            <span class="setting-hint" data-i18n="settings.incognitoShortcutHint">${t('settings.incognitoShortcutHint')}</span>
                        </div>
                    </div>

                    <!-- Quick Favorites Section -->
                    <div class="setting-group">
                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label" data-i18n="settings.quickFavs">${t('settings.quickFavs')}</label>
                                <span class="setting-hint" data-i18n="settings.quickFavsHint">${t('settings.quickFavsHint')}</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-show-quick-favs">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                    </div>

                    <!-- Quick Prompts Toolbar Section -->
                    <div class="setting-group">
                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label" data-i18n="settings.quickPrompts">${t('settings.quickPrompts')}</label>
                                <span class="setting-hint" data-i18n="settings.quickPromptsHint">${t('settings.quickPromptsHint')}</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-show-quick-prompts">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        <div style="margin-top: 8px;">
                            <button class="btn btn-secondary btn-sm" id="btn-open-prompt-manager">
                                ${createIcon('fileText', 14)}
                                <span data-i18n="settings.managePromptsBtn">${t('settings.managePromptsBtn')}</span>
                            </button>
                        </div>
                    </div>

                    <!-- Suggested Questions Section -->
                    <div class="setting-group">
                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label" data-i18n="settings.suggestedQuestions">${t('settings.suggestedQuestions')}</label>
                                <span class="setting-hint" data-i18n="settings.suggestedQuestionsHint">${t('settings.suggestedQuestionsHint')}</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-show-suggested-questions">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                    </div>

                    <!-- Model Price Alerts Section -->
                    <div class="setting-group">
                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label" data-i18n="settings.priceAlerts">${t('settings.priceAlerts')}</label>
                                <span class="setting-hint" data-i18n="settings.priceAlertsHint">${t('settings.priceAlertsHint')}</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-price-alerts-enabled">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                    </div>

                    <!-- New Model Alerts Section -->
                    <div class="setting-group">
                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label" data-i18n="settings.newModelAlerts">${t('settings.newModelAlerts')}</label>
                                <span class="setting-hint" data-i18n="settings.newModelAlertsHint">${t('settings.newModelAlertsHint')}</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-new-model-alerts-enabled">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                    </div>

                    <!-- Background Check Interval Section -->
                    <div class="setting-group">
                        <label for="setting-model-check-interval" class="setting-label" data-i18n="settings.checkInterval">${t('settings.checkInterval')}</label>
                        <select id="setting-model-check-interval" class="setting-select">
                            <option value="60" data-i18n="settings.checkInterval1h">${t('settings.checkInterval1h')}</option>
                            <option value="180" data-i18n="settings.checkInterval3h">${t('settings.checkInterval3h')}</option>
                            <option value="360" data-i18n="settings.checkInterval6h">${t('settings.checkInterval6h')}</option>
                            <option value="720" data-i18n="settings.checkInterval12h">${t('settings.checkInterval12h')}</option>
                        </select>
                        <span class="setting-hint" data-i18n="settings.checkIntervalHint">${t('settings.checkIntervalHint')}</span>
                    </div>

                    <!-- TTS Engine / Provider Section -->
                    <div class="setting-group">
                        <label for="setting-tts-provider" class="setting-label" data-i18n="settings.ttsEngine">${t('settings.ttsEngine')}</label>
                        <select id="setting-tts-provider" class="setting-select">
                            <option value="free-neural">🆓 Free Neural AI (Edge TTS - 100% უფასო, 🇬🇪 ქართული)</option>
                            <option value="venice-cloud">Venice Cloud TTS (Kokoro - ფასიანი/Tokens)</option>
                        </select>
                        <span class="setting-hint" data-i18n="settings.ttsEngineHint">${t('settings.ttsEngineHint')}</span>
                        <span class="setting-hint" style="display:block; margin-top:4px; color: var(--text-muted);" data-i18n="settings.ttsPrivacyNote">${t('settings.ttsPrivacyNote')}</span>
                        <label for="setting-free-tts-endpoint" class="setting-sublabel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-top: 8px; margin-bottom: 4px;" data-i18n="settings.ttsEndpointLabel">${t('settings.ttsEndpointLabel')}</label>
                        <input type="url" id="setting-free-tts-endpoint" class="setting-input" placeholder="https://smart-reader-pro.vercel.app" style="width: 100%;">
                        <span class="setting-hint" data-i18n="settings.ttsEndpointHint">${t('settings.ttsEndpointHint')}</span>
                    </div>

                    <!-- TTS Voice Section -->
                    <div class="setting-group">
                        <div class="setting-label-row">
                            <label for="setting-tts-voice" class="setting-label" data-i18n="settings.ttsVoice">${t('settings.ttsVoice')}</label>
                            <button type="button" id="btn-test-tts" class="setting-test-voice-btn" title="ტესტირება / Test Voice">
                                ${createIcon('volume', 13)}
                                <span id="test-tts-text" data-i18n="settings.testVoice">${t('settings.testVoice')}</span>
                            </button>
                        </div>
                        <select id="setting-tts-voice" class="setting-select">
                            <optgroup label="── 🆓 Free Neural AI (სტუდიური ხმები) ──">
                                <option value="auto">🎯 ავტომატური ამოცნობა (Auto-detect Language)</option>
                                <option value="ka-GE-EkaNeural">🇬🇪 ეკა (ქართული, ნეირონული)</option>
                                <option value="ka-GE-GiorgiNeural">🇬🇪 გიორგი (ქართული, ნეირონული)</option>
                                <option value="en-US-JennyNeural">🇺🇸 Jenny (English US, Neural)</option>
                                <option value="en-US-GuyNeural">🇺🇸 Guy (English US, Neural)</option>
                                <option value="ru-RU-SvetlanaNeural">🇷🇺 Светлана (Русский, Neural)</option>
                                <option value="ru-RU-DmitryNeural">🇷🇺 Дмитрий (Русский, Neural)</option>
                                <option value="de-DE-KatjaNeural">🇩🇪 Katja (Deutsch, Neural)</option>
                                <option value="fr-FR-DeniseNeural">🇫🇷 Denise (Français, Neural)</option>
                                <option value="es-ES-ElviraNeural">🇪🇸 Elvira (Español, Neural)</option>
                            </optgroup>
                            <optgroup label="── Venice AI Cloud (Kokoro - ფასიანი) ──">
                                <option value="af_sky">Sky (Female, US)</option>
                                <option value="af_bella">Bella (Female, US)</option>
                                <option value="af_nicole">Nicole (Female, US)</option>
                                <option value="am_adam">Adam (Male, US)</option>
                                <option value="am_michael">Michael (Male, US)</option>
                                <option value="bf_emma">Emma (Female, UK)</option>
                                <option value="bm_george">George (Male, UK)</option>
                                <option value="Rachel">Rachel (ElevenLabs)</option>
                                <option value="Aria">Aria (ElevenLabs)</option>
                            </optgroup>
                        </select>
                    </div>

                    <!-- Auto-Read TTS Toggle -->
                    <div class="setting-group">
                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label" data-i18n="settings.autoReadTTS">${t('settings.autoReadTTS')}</label>
                                <span class="setting-hint" data-i18n="settings.autoReadTTSHint">${t('settings.autoReadTTSHint')}</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-auto-read-tts">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                    </div>

                    <!-- Voice Dictation Language Section -->
                    <div class="setting-group">
                        <label for="setting-voice-lang" class="setting-label" data-i18n="settings.voiceLang">${t('settings.voiceLang')}</label>
                        <select id="setting-voice-lang" class="setting-select">
                            <option value="ka-GE">🇬🇪 ქართული (Georgian - ka-GE)</option>
                            <option value="en-US">🇺🇸 English (US - en-US)</option>
                            <option value="es-ES">🇪🇸 Español (Spanish - es-ES)</option>
                            <option value="ru-RU">🇷🇺 Русский (Russian - ru-RU)</option>
                            <option value="pt-BR">🇧🇷 Português (Portuguese - pt-BR)</option>
                            <option value="zh-CN">🇨🇳 中文 (Chinese Mandarin - zh-CN)</option>
                            <option value="hi-IN">🇮🇳 हिन्दी (Hindi - hi-IN)</option>
                            <option value="fr-FR">🇫🇷 Français (French - fr-FR)</option>
                            <option value="ar-SA">🇸🇦 العربية (Arabic - ar-SA)</option>
                        </select>
                        <span class="setting-hint" data-i18n="settings.voiceLangHint">${t('settings.voiceLangHint')}</span>
                    </div>

                    <!-- AI Persona Section -->
                    <div class="setting-group">
                        <label for="setting-ai-persona" class="setting-label" data-i18n="settings.persona">${t('settings.persona')}</label>
                        <select id="setting-ai-persona" class="setting-select">
                            <option value="default">🤖 Default Assistant (Standard balanced response)</option>
                            <option value="coder">💻 Senior Architect & Coder (Production code & architecture)</option>
                            <option value="researcher">🔍 Fact Checker & Analyst (Evidence-based critique)</option>
                            <option value="writer">✍️ Executive Editor & Writer (Polished, punchy prose)</option>
                            <option value="translator">🌐 Polyglot Translator (Nuanced, cultural translations)</option>
                        </select>
                        <span class="setting-hint" data-i18n="settings.personaHint">${t('settings.personaHint')}</span>
                    </div>

                    <!-- System Prompt Section -->
                    <div class="setting-group">
                        <label for="setting-system-prompt" class="setting-label" data-i18n="settings.systemPrompt">${t('settings.systemPrompt')}</label>
                        <textarea id="setting-system-prompt" rows="3" placeholder="${t('settings.systemPromptPlaceholder')}" data-i18n-placeholder="settings.systemPromptPlaceholder"></textarea>
                    </div>

                    <!-- Image Generation Section -->
                    <div class="setting-group">
                        <label class="setting-label" data-i18n="settings.imageDefaults">${t('settings.imageDefaults')}</label>
                        <div style="margin-bottom: 8px;">
                            <label for="setting-image-model" class="setting-sublabel" data-i18n="settings.defaultImageModel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">${t('settings.defaultImageModel')}</label>
                            <select id="setting-image-model" class="setting-select">
                                <!-- Populated dynamically with prices -->
                            </select>
                        </div>
                        <div style="display: flex; gap: 8px; margin-bottom: 8px;">
                            <div style="flex: 1;">
                                <label for="setting-image-aspect" class="setting-sublabel" data-i18n="settings.aspectRatio" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">${t('settings.aspectRatio')}</label>
                                <select id="setting-image-aspect" class="setting-select">
                                    <option value="1:1">1:1 Square</option>
                                    <option value="16:9">16:9 Landscape</option>
                                    <option value="9:16">9:16 Portrait</option>
                                    <option value="3:2">3:2 Photo H</option>
                                    <option value="2:3">2:3 Photo V</option>
                                    <option value="4:5">4:5 Social</option>
                                    <option value="21:9">21:9 Cinema</option>
                                </select>
                            </div>
                            <div style="flex: 1;">
                                <label for="setting-image-style" class="setting-sublabel" data-i18n="settings.defaultStyle" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">${t('settings.defaultStyle')}</label>
                                <select id="setting-image-style" class="setting-select">
                                    <option value="none">None (Raw)</option>
                                    <option value="Photographic">Photographic</option>
                                    <option value="Cinematic">Cinematic</option>
                                    <option value="Anime">Anime</option>
                                    <option value="Digital Art">Digital Art</option>
                                    <option value="3D Model">3D Model</option>
                                    <option value="Fantasy Art">Fantasy Art</option>
                                    <option value="Neon Punk">Neon Punk</option>
                                </select>
                            </div>
                        </div>
                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label" style="font-size: 13px;" data-i18n="settings.safeMode">${t('settings.safeMode')}</label>
                                <span class="setting-hint" data-i18n="settings.safeModeHint">${t('settings.safeModeHint')}</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-image-safemode">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                    </div>

                    <!-- Vision Model Section (Image Analysis) -->
                    <div class="setting-group vision-settings-group">
                        <label class="setting-label" data-i18n="settings.visionSectionTitle">👁️ ${t('settings.visionSectionTitle') || 'Vision Model (Image Analysis)'}</label>
                        <div style="margin-bottom: 8px;">
                            <label for="setting-vision-model" class="setting-sublabel" data-i18n="settings.visionModelLabel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">${t('settings.visionModelLabel') || 'Dedicated Vision Model'}</label>
                            <select id="setting-vision-model" class="setting-select">
                                <!-- Populated dynamically with Vision models -->
                            </select>
                            <div id="setting-vision-model-card" class="agent-model-info-badge" style="margin-top: 6px; padding: 6px 10px; border-radius: 6px; background: rgba(56, 189, 248, 0.08); border: 1px solid rgba(56, 189, 248, 0.25); font-size: 11.5px; color: var(--text-secondary);">
                                <!-- Live model specs -->
                            </div>
                            <span class="setting-hint" data-i18n="settings.visionModelHint" style="margin-top: 6px; display: block;">${t('settings.visionModelHint') || 'Automatically used to analyze images in social media posts (X, Facebook) or when your active chat model does not support image input.'}</span>
                        </div>
                    </div>

                    <!-- Autonomous Agent Settings Section -->
                    <div class="setting-group agent-settings-group">
                        <label class="setting-label" data-i18n="settings.agentSectionTitle">🤖 ${t('settings.agentSectionTitle') || 'Autonomous Agent (ReAct)'}</label>
                        
                        <div style="margin-bottom: 10px;">
                            <label for="setting-agent-model" class="setting-sublabel" data-i18n="settings.agentModelLabel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">${t('settings.agentModelLabel') || 'Agent Primary Model'}</label>
                            <select id="setting-agent-model" class="setting-select">
                                <!-- Populated dynamically with all available Venice models -->
                            </select>
                            <div id="setting-agent-model-card" class="agent-model-info-badge" style="margin-top: 6px; padding: 6px 10px; border-radius: 6px; background: rgba(139, 92, 246, 0.1); border: 1px solid rgba(139, 92, 246, 0.25); font-size: 11.5px; color: var(--text-secondary);">
                                <!-- Live model pricing and specs -->
                            </div>
                        </div>

                        <div style="display: flex; gap: 10px; margin-bottom: 10px;">
                            <div style="flex: 1;">
                                <label for="setting-agent-max-steps" class="setting-sublabel" data-i18n="settings.agentMaxStepsLabel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">${t('settings.agentMaxStepsLabel') || 'Max Steps'}</label>
                                <input type="number" id="setting-agent-max-steps" class="setting-input" min="1" max="25" step="1" value="5" style="width: 100%; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary); font-size: 13px;">
                            </div>
                            <div style="flex: 1;">
                                <label for="setting-agent-budget-cap" class="setting-sublabel" data-i18n="settings.agentBudgetCapLabel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">${t('settings.agentBudgetCapLabel') || 'Budget Cap ($ USD)'}</label>
                                <input type="number" id="setting-agent-budget-cap" class="setting-input" min="0.005" max="2.000" step="0.005" value="0.05" style="width: 100%; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary); font-size: 13px;">
                            </div>
                        </div>

                        <div id="setting-agent-estimate-card" style="margin-bottom: 10px; padding: 7px 10px; border-radius: 6px; background: rgba(16, 185, 129, 0.08); border: 1px dashed rgba(16, 185, 129, 0.3); font-size: 11.5px; color: #34d399; line-height: 1.4;">
                            <!-- Live calculated estimate -->
                        </div>

                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label" style="font-size: 13px;" data-i18n="settings.agentConfirmBudget">${t('settings.agentConfirmBudget') || 'Confirm Model & Budget Before Execution'}</label>
                                <span class="setting-hint" data-i18n="settings.agentConfirmBudgetHint">${t('settings.agentConfirmBudgetHint') || 'Show interactive verification dialog before running agent task.'}</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-agent-confirm-budget" checked>
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                    </div>

                    <!-- AI Council Custom Configuration Section -->
                    <div class="setting-group" id="setting-group-council" style="padding-top: 10px; border-top: 1px solid var(--border-color);">
                        <label class="setting-label" data-i18n="settings.councilSectionTitle">${t('settings.councilSectionTitle') || '🏛️ AI კონსილიუმის მოდელები (Council Setup)'}</label>
                        <span class="setting-hint" data-i18n="settings.councilSectionDesc" style="margin-bottom: 8px;">${t('settings.councilSectionDesc') || 'აირჩიეთ კონსილიუმის თავმჯდომარე (Chairman), მონაწილე ექსპერტი მოდელები და მათი პროფესიული როლები.'}</span>

                        <!-- Chairman -->
                        <div class="mode-settings-card" style="margin-bottom: 8px; padding: 10px; border-radius: 8px; background: rgba(139, 92, 246, 0.06); border: 1px solid rgba(139, 92, 246, 0.25);">
                            <label for="setting-council-chairman" class="setting-sublabel" style="display:block; font-size: 12px; font-weight: 600; color: #a78bfa; margin-bottom: 6px;" data-i18n="settings.councilChairmanLabel">
                                🏛️ ${t('settings.councilChairmanLabel') || 'კონსილიუმის თავმჯდომარე (Chairman & Synthesis)'}
                            </label>
                            <select id="setting-council-chairman" class="setting-select" style="margin-bottom: 6px; width: 100%;">
                                <!-- Dynamic Venice Models -->
                            </select>
                            <input type="text" id="setting-council-chairman-role" class="setting-input" style="width: 100%; padding: 5px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary);" placeholder="${t('settings.councilRolePlaceholder') || 'როლის აღწერა'}" data-i18n-placeholder="settings.councilRolePlaceholder">
                        </div>

                        <!-- Member 1 -->
                        <div class="mode-settings-card" style="margin-bottom: 8px; padding: 10px; border-radius: 8px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--border-color);">
                            <label for="setting-council-member1" class="setting-sublabel" style="display:block; font-size: 12px; font-weight: 500; color: var(--text-secondary); margin-bottom: 6px;">
                                👤 ექსპერტი 1 (Member 1)
                            </label>
                            <select id="setting-council-member1" class="setting-select" style="margin-bottom: 6px; width: 100%;">
                                <!-- Dynamic Venice Models -->
                            </select>
                            <input type="text" id="setting-council-member1-role" class="setting-input" style="width: 100%; padding: 5px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary);" placeholder="როლი (მაგ. მთავარი ანალიტიკოსი & ლოგიკოსი)">
                        </div>

                        <!-- Member 2 -->
                        <div class="mode-settings-card" style="margin-bottom: 8px; padding: 10px; border-radius: 8px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--border-color);">
                            <label for="setting-council-member2" class="setting-sublabel" style="display:block; font-size: 12px; font-weight: 500; color: var(--text-secondary); margin-bottom: 6px;">
                                👤 ექსპერტი 2 (Member 2)
                            </label>
                            <select id="setting-council-member2" class="setting-select" style="margin-bottom: 6px; width: 100%;">
                                <!-- Dynamic Venice Models -->
                            </select>
                            <input type="text" id="setting-council-member2-role" class="setting-input" style="width: 100%; padding: 5px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary);" placeholder="როლი (მაგ. სტრატეგი & ორგანიზაციული ლიდერი)">
                        </div>

                        <!-- Member 3 -->
                        <div class="mode-settings-card" style="margin-bottom: 8px; padding: 10px; border-radius: 8px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--border-color);">
                            <label for="setting-council-member3" class="setting-sublabel" style="display:block; font-size: 12px; font-weight: 500; color: var(--text-secondary); margin-bottom: 6px;">
                                👤 ექსპერტი 3 (Member 3)
                            </label>
                            <select id="setting-council-member3" class="setting-select" style="margin-bottom: 6px; width: 100%;">
                                <!-- Dynamic Venice Models -->
                            </select>
                            <input type="text" id="setting-council-member3-role" class="setting-input" style="width: 100%; padding: 5px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary);" placeholder="როლი (მაგ. კრიტიკოსი & რისკების შემფასებელი)">
                        </div>
                    </div>

                    <!-- AI Debate Custom Configuration Section -->
                    <div class="setting-group" id="setting-group-debate" style="padding-top: 10px; border-top: 1px solid var(--border-color);">
                        <label class="setting-label" data-i18n="settings.debateSectionTitle">${t('settings.debateSectionTitle') || '⚔️ AI დებატების მოდელები (Debate Setup)'}</label>
                        <span class="setting-hint" data-i18n="settings.debateSectionDesc" style="margin-bottom: 8px;">${t('settings.debateSectionDesc') || 'აირჩიეთ მიუკერძოებელი მოდერატორი (Host), მომხრე (PRO) და ოპონენტი (CON) მოდელები.'}</span>

                        <!-- Host -->
                        <div class="mode-settings-card" style="margin-bottom: 8px; padding: 10px; border-radius: 8px; background: rgba(245, 158, 11, 0.06); border: 1px solid rgba(245, 158, 11, 0.25);">
                            <label for="setting-debate-host" class="setting-sublabel" style="display:block; font-size: 12px; font-weight: 600; color: #fbbf24; margin-bottom: 6px;" data-i18n="settings.debateHostLabel">
                                🎤 ${t('settings.debateHostLabel') || 'დებატების მოდერატორი & მასპინძელი (Host)'}
                            </label>
                            <select id="setting-debate-host" class="setting-select" style="margin-bottom: 6px; width: 100%;">
                                <!-- Dynamic Venice Models -->
                            </select>
                            <input type="text" id="setting-debate-host-role" class="setting-input" style="width: 100%; padding: 5px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary);" placeholder="მოდერატორის როლი">
                        </div>

                        <!-- PRO Debater -->
                        <div class="mode-settings-card" style="margin-bottom: 8px; padding: 10px; border-radius: 8px; background: rgba(16, 185, 129, 0.06); border: 1px solid rgba(16, 185, 129, 0.25);">
                            <label for="setting-debate-pro" class="setting-sublabel" style="display:block; font-size: 12px; font-weight: 600; color: #34d399; margin-bottom: 6px;" data-i18n="settings.debateProLabel">
                                🟢 ${t('settings.debateProLabel') || 'მომხრე / დამცველი (PRO Debater)'}
                            </label>
                            <select id="setting-debate-pro" class="setting-select" style="margin-bottom: 6px; width: 100%;">
                                <!-- Dynamic Venice Models -->
                            </select>
                            <input type="text" id="setting-debate-pro-role" class="setting-input" style="width: 100%; padding: 5px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary);" placeholder="მომხრის როლი და პოზიცია">
                        </div>

                        <!-- CON Debater -->
                        <div class="mode-settings-card" style="margin-bottom: 8px; padding: 10px; border-radius: 8px; background: rgba(239, 68, 68, 0.06); border: 1px solid rgba(239, 68, 68, 0.25);">
                            <label for="setting-debate-con" class="setting-sublabel" style="display:block; font-size: 12px; font-weight: 600; color: #f87171; margin-bottom: 6px;" data-i18n="settings.debateConLabel">
                                🔴 ${t('settings.debateConLabel') || 'ოპონენტი / კრიტიკოსი (CON Debater)'}
                            </label>
                            <select id="setting-debate-con" class="setting-select" style="margin-bottom: 6px; width: 100%;">
                                <!-- Dynamic Venice Models -->
                            </select>
                            <input type="text" id="setting-debate-con-role" class="setting-input" style="width: 100%; padding: 5px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary);" placeholder="ოპონენტის როლი და პოზიცია">
                        </div>

                        <!-- Debate Default Rounds -->
                        <div style="margin-bottom: 8px;">
                            <label for="setting-debate-rounds" class="setting-sublabel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;" data-i18n="settings.debateRoundsLabel">
                                🔄 ${t('settings.debateRoundsLabel') || 'ნაგულისხმევი რაუნდების რაოდენობა'}
                            </label>
                            <select id="setting-debate-rounds" class="setting-select" style="width: 100%;">
                                <option value="1">1 რაუნდი (სწრაფი გაცვლა)</option>
                                <option value="2">2 რაუნდი (სტანდარტული დებატი)</option>
                                <option value="3">3 რაუნდი (ღრმა დაპირისპირება)</option>
                                <option value="4">4 რაუნდი (გაფართოებული)</option>
                                <option value="5">5 რაუნდი (მარათონი)</option>
                            </select>
                        </div>
                    </div>

                    <!-- Data Backup Section -->
                    <div class="setting-group">
                        <label class="setting-label" data-i18n="settings.dataManagement">${t('settings.dataManagement')}</label>
                        <div class="setting-buttons-row">
                            <button class="btn btn-secondary btn-sm" id="export-backup-btn">
                                ${createIcon('download', 14)}
                                <span data-i18n="settings.exportData">${t('settings.exportData')}</span>
                            </button>
                            <button class="btn btn-secondary btn-sm" id="import-backup-btn">
                                ${createIcon('paperclip', 14)}
                                <span data-i18n="settings.importData">${t('settings.importData')}</span>
                            </button>
                            <input type="file" id="import-backup-input" accept=".json" hidden>
                        </div>
                    </div>

                    <div class="settings-version-info">
                        <span>Venice AI Assistant v${chrome?.runtime?.getManifest?.()?.version || '4.0'}</span>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.modalEl);

        // Bind events
        this.apiKeyInput = this.modalEl.querySelector('#setting-api-key');
        this.adminApiKeyInput = this.modalEl.querySelector('#setting-admin-api-key');
        this.apiKeyStatusEl = this.modalEl.querySelector('#setting-api-key-status');
        this.personaSelect = this.modalEl.querySelector('#setting-ai-persona');
        this.ttsProviderSelect = this.modalEl.querySelector('#setting-tts-provider');
        this.freeTTSEndpointInput = this.modalEl.querySelector('#setting-free-tts-endpoint');
        this.voiceSelect = this.modalEl.querySelector('#setting-tts-voice');
        this.testTTSBtn = this.modalEl.querySelector('#btn-test-tts');
        this.testTTSText = this.modalEl.querySelector('#test-tts-text');
        this.testTTSAudio = null;
        this.autoReadTTSToggle = this.modalEl.querySelector('#setting-auto-read-tts');
        this.voiceLangSelect = this.modalEl.querySelector('#setting-voice-lang');
        this.systemPromptInput = this.modalEl.querySelector('#setting-system-prompt');
        this.langPills = this.modalEl.querySelectorAll('.lang-pill');
        this.themeCards = this.modalEl.querySelectorAll('.theme-card');
        this.themePills = this.themeCards;
        this.fontFamilySelect = this.modalEl.querySelector('#setting-font-family');
        this.customFontRow = this.modalEl.querySelector('#setting-custom-font-row');
        this.customFontInput = this.modalEl.querySelector('#setting-custom-font');
        this.fontSizeSlider = this.modalEl.querySelector('#setting-font-size');
        this.fontSizeBadge = this.modalEl.querySelector('#font-size-val-badge');
        this.fontSizePills = this.modalEl.querySelectorAll('.font-size-pill');
        this.resetTypographyBtn = this.modalEl.querySelector('#btn-reset-typography');
        this.previewBox = this.modalEl.querySelector('#typography-preview-box');
        this.quickFavsToggle = this.modalEl.querySelector('#setting-show-quick-favs');
        this.quickPromptsToggle = this.modalEl.querySelector('#setting-show-quick-prompts');
        this.suggestedQuestionsToggle = this.modalEl.querySelector('#setting-show-suggested-questions');
        this.priceAlertsToggle = this.modalEl.querySelector('#setting-price-alerts-enabled');
        this.newModelAlertsToggle = this.modalEl.querySelector('#setting-new-model-alerts-enabled');
        this.modelCheckIntervalSelect = this.modalEl.querySelector('#setting-model-check-interval');
        this.openPromptManagerBtn = this.modalEl.querySelector('#btn-open-prompt-manager');
        this.imageModelSelect = this.modalEl.querySelector('#setting-image-model');
        this.imageAspectSelect = this.modalEl.querySelector('#setting-image-aspect');
        this.imageStyleSelect = this.modalEl.querySelector('#setting-image-style');
        this.imageSafeModeToggle = this.modalEl.querySelector('#setting-image-safemode');
        this.incognitoShortcutSelect = this.modalEl.querySelector('#setting-incognito-shortcut');
        this.costCurrencySelect = this.modalEl.querySelector('#setting-cost-currency');
        this.visionModelSelect = this.modalEl.querySelector('#setting-vision-model');
        this.visionModelCard = this.modalEl.querySelector('#setting-vision-model-card');
        this.agentModelSelect = this.modalEl.querySelector('#setting-agent-model');
        this.agentModelCard = this.modalEl.querySelector('#setting-agent-model-card');
        this.agentMaxStepsInput = this.modalEl.querySelector('#setting-agent-max-steps');
        this.agentBudgetCapInput = this.modalEl.querySelector('#setting-agent-budget-cap');
        this.agentEstimateCard = this.modalEl.querySelector('#setting-agent-estimate-card');
        this.agentConfirmBudgetToggle = this.modalEl.querySelector('#setting-agent-confirm-budget');

        // AI Council Elements
        this.councilChairmanSelect = this.modalEl.querySelector('#setting-council-chairman');
        this.councilChairmanRoleInput = this.modalEl.querySelector('#setting-council-chairman-role');
        this.councilMember1Select = this.modalEl.querySelector('#setting-council-member1');
        this.councilMember1RoleInput = this.modalEl.querySelector('#setting-council-member1-role');
        this.councilMember2Select = this.modalEl.querySelector('#setting-council-member2');
        this.councilMember2RoleInput = this.modalEl.querySelector('#setting-council-member2-role');
        this.councilMember3Select = this.modalEl.querySelector('#setting-council-member3');
        this.councilMember3RoleInput = this.modalEl.querySelector('#setting-council-member3-role');

        // AI Debate Elements
        this.debateHostSelect = this.modalEl.querySelector('#setting-debate-host');
        this.debateHostRoleInput = this.modalEl.querySelector('#setting-debate-host-role');
        this.debateProSelect = this.modalEl.querySelector('#setting-debate-pro');
        this.debateProRoleInput = this.modalEl.querySelector('#setting-debate-pro-role');
        this.debateConSelect = this.modalEl.querySelector('#setting-debate-con');
        this.debateConRoleInput = this.modalEl.querySelector('#setting-debate-con-role');
        this.debateRoundsSelect = this.modalEl.querySelector('#setting-debate-rounds');
        this.activeSidebarShortcutEl = this.modalEl.querySelector('#active-sidebar-shortcut');
        this.configureShortcutsBtn = this.modalEl.querySelector('#btn-configure-shortcuts');
        this.importInput = this.modalEl.querySelector('#import-backup-input');

        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl) this.close();
        });

        this.modalEl.querySelector('#close-settings-btn').onclick = () => this.close();

        if (this.configureShortcutsBtn) {
            this.configureShortcutsBtn.onclick = () => {
                const isFirefox = typeof browser !== 'undefined' || (navigator.userAgent && navigator.userAgent.includes('Firefox'));
                const targetUrl = isFirefox ? 'about:addons' : 'chrome://extensions/shortcuts';
                if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
                    chrome.tabs.create({ url: targetUrl }).catch(() => {
                        window.open(targetUrl, '_blank');
                    });
                } else {
                    window.open(targetUrl, '_blank');
                }
            };
        }

        window.addEventListener('focus', () => {
            if (this.modalEl && !this.modalEl.classList.contains('hidden')) {
                this.updateShortcutsUI();
            }
        });

        this.modalEl.querySelector('#save-api-key-btn').onclick = async () => {
            const val = this.apiKeyInput.value.trim();
            await Settings.setApiKey(val);
            this.showToast(t('settings.apiKeySaved'));
            await this.updateApiKeyStatus();
            if (this.onSettingsChange) this.onSettingsChange();
        };

        const saveAdminBtn = this.modalEl.querySelector('#save-admin-api-key-btn');
        if (saveAdminBtn) {
            saveAdminBtn.onclick = async () => {
                const val = (this.adminApiKeyInput?.value || '').trim();
                await Settings.setAdminApiKey(val);
                this.showToast(t('settings.adminApiKeySaved'));
                await this.updateApiKeyStatus();
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        this.langPills.forEach(pill => {
            pill.onclick = async () => {
                const lang = pill.dataset.lang;
                await setLanguage(lang);
                this.updateLangPills(lang);
                updateDOMTranslations(this.modalEl);
                if (this.onSettingsChange) this.onSettingsChange();
            };
        });

        subscribeLanguage((lang) => {
            this.updateLangPills(lang);
            updateDOMTranslations(this.modalEl);
        });

        Theme.subscribe((resolved, preference) => {
            this.updateThemeCards(preference);
        });

        this.themeCards.forEach(card => {
            card.onclick = async () => {
                const theme = card.dataset.theme;
                await Settings.update({ theme, themeExplicitlySet: true });
                Theme.apply(theme);
                this.updateThemeCards(theme);
                if (this.onSettingsChange) this.onSettingsChange();
            };
        });

        // Typography: Font Family Select
        if (this.fontFamilySelect) {
            this.fontFamilySelect.onchange = async () => {
                const familyId = this.fontFamilySelect.value;
                if (familyId === 'custom') {
                    this.customFontRow.classList.remove('hidden');
                    this.customFontInput.focus();
                } else {
                    this.customFontRow.classList.add('hidden');
                }

                await Settings.update({ fontFamily: familyId });
                applyTypography({
                    fontFamily: familyId,
                    customFontFamily: this.customFontInput.value.trim(),
                    fontSize: Number(this.fontSizeSlider.value)
                });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        // Typography: Custom Font Input
        if (this.customFontInput) {
            const handleCustomFont = async () => {
                const customVal = this.customFontInput.value.trim();
                await Settings.update({ customFontFamily: customVal });
                applyTypography({
                    fontFamily: 'custom',
                    customFontFamily: customVal,
                    fontSize: Number(this.fontSizeSlider.value)
                });
                if (this.onSettingsChange) this.onSettingsChange();
            };
            this.customFontInput.oninput = handleCustomFont;
            this.customFontInput.onchange = handleCustomFont;
        }

        // Typography: Font Size Slider
        if (this.fontSizeSlider) {
            this.fontSizeSlider.oninput = () => {
                const size = Number(this.fontSizeSlider.value);
                this.fontSizeBadge.textContent = `${size} px`;
                this.updateFontSizePills(size);
                applyTypography({
                    fontFamily: this.fontFamilySelect.value,
                    customFontFamily: this.customFontInput.value.trim(),
                    fontSize: size
                });
            };

            this.fontSizeSlider.onchange = async () => {
                const size = Number(this.fontSizeSlider.value);
                await Settings.update({ fontSize: size });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        // Typography: Quick Font Size Pills
        if (this.fontSizePills) {
            this.fontSizePills.forEach(pill => {
                pill.onclick = async () => {
                    const size = Number(pill.dataset.size);
                    this.fontSizeSlider.value = size;
                    this.fontSizeBadge.textContent = `${size} px`;
                    this.updateFontSizePills(size);
                    await Settings.update({ fontSize: size });
                    applyTypography({
                        fontFamily: this.fontFamilySelect.value,
                        customFontFamily: this.customFontInput.value.trim(),
                        fontSize: size
                    });
                    if (this.onSettingsChange) this.onSettingsChange();
                };
            });
        }

        // Typography: Reset Button
        if (this.resetTypographyBtn) {
            this.resetTypographyBtn.onclick = async () => {
                this.fontFamilySelect.value = 'system';
                this.customFontRow.classList.add('hidden');
                this.customFontInput.value = '';
                this.fontSizeSlider.value = 14;
                this.fontSizeBadge.textContent = '14 px';
                this.updateFontSizePills(14);
                await Settings.update({ fontFamily: 'system', customFontFamily: '', fontSize: 14 });
                applyTypography({ fontFamily: 'system', customFontFamily: '', fontSize: 14 });
                this.showToast('Typography reset to default (14px, System)');
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.personaSelect) {
            this.personaSelect.onchange = async () => {
                await Settings.update({ activePersonaId: this.personaSelect.value });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.ttsProviderSelect) {
            this.ttsProviderSelect.onchange = async () => {
                const provider = this.ttsProviderSelect.value;
                const nextModel = provider === 'venice-cloud' ? 'tts-kokoro' : 'free-neural';
                const curVoice = this.voiceSelect.value || '';
                const updatePayload = { ttsProvider: provider, defaultTTSModel: nextModel };

                if (provider === 'free-neural' && (!curVoice || /^(af_|am_|bf_|bm_|Rachel|Aria)/.test(curVoice))) {
                    this.voiceSelect.value = 'auto';
                    updatePayload.defaultTTSVoice = 'auto';
                } else if (provider === 'venice-cloud' && (!curVoice || curVoice === 'auto' || curVoice.includes('Neural'))) {
                    this.voiceSelect.value = 'af_sky';
                    updatePayload.defaultTTSVoice = 'af_sky';
                }
                await Settings.update(updatePayload);
            };
        }

        if (this.freeTTSEndpointInput) {
            this.freeTTSEndpointInput.onchange = async () => {
                const raw = (this.freeTTSEndpointInput.value || '').trim().replace(/\/+$/, '');
                if (!raw) {
                    const fallback = 'https://smart-reader-pro.vercel.app';
                    this.freeTTSEndpointInput.value = fallback;
                    await Settings.update({ freeTTSEndpoint: fallback });
                    return;
                }
                if (!/^https?:\/\/[^/\s]+/i.test(raw)) {
                    this.showToast('Invalid TTS endpoint URL (must start with http:// or https://)');
                    this.freeTTSEndpointInput.value = await Settings.get('freeTTSEndpoint', 'https://smart-reader-pro.vercel.app');
                    return;
                }
                this.freeTTSEndpointInput.value = raw;
                await Settings.update({ freeTTSEndpoint: raw });
            };
        }

        this.voiceSelect.onchange = async () => {
            await Settings.update({ defaultTTSVoice: this.voiceSelect.value });
        };

        if (this.testTTSBtn) {
            this.testTTSBtn.onclick = async () => {
                if (this.testTTSAudio && !this.testTTSAudio.paused) {
                    this.testTTSAudio.pause();
                    this.testTTSAudio = null;
                    if (this.testTTSText) this.testTTSText.textContent = t('settings.testVoice');
                    return;
                }
                const provider = this.ttsProviderSelect?.value || 'free-neural';
                const selectedVoice = this.voiceSelect.value || (provider === 'venice-cloud' ? 'af_sky' : 'auto');
                const useFree = provider === 'free-neural' || selectedVoice === 'auto' || selectedVoice.includes('Neural');
                const isGeorgian = selectedVoice.startsWith('ka-GE') || (useFree && selectedVoice === 'auto');
                const testPhrase = isGeorgian
                    ? 'გამარჯობა! მე ვარ თქვენი AI ასისტენტი ქართული ნეირონული ხმით.'
                    : 'Hello! I am your AI assistant with high quality neural speech.';

                if (this.testTTSText) this.testTTSText.textContent = t('settings.testingVoice') || '...';
                let audioUrl = null;
                try {
                    const result = useFree
                        ? await freeTTS.generateSpeech({
                            text: testPhrase,
                            voice: selectedVoice === 'auto' ? 'ka-GE-EkaNeural' : selectedVoice,
                            speed: 1
                        })
                        : await veniceAPI.generateSpeech({
                            text: testPhrase,
                            voice: selectedVoice === 'auto' ? 'af_sky' : selectedVoice,
                            model: 'tts-kokoro',
                            speed: 1
                        });
                    audioUrl = result.url || URL.createObjectURL(result.blob);
                    this.testTTSAudio = new Audio(audioUrl);
                    const playingLabel = getLanguage() === 'ka' ? 'უკრავს...' : 'Playing...';
                    if (this.testTTSText) this.testTTSText.textContent = playingLabel;
                    const cleanup = () => {
                        if (this.testTTSText) this.testTTSText.textContent = t('settings.testVoice');
                        if (audioUrl) {
                            URL.revokeObjectURL(audioUrl);
                            audioUrl = null;
                        }
                        this.testTTSAudio = null;
                    };
                    this.testTTSAudio.onended = cleanup;
                    this.testTTSAudio.onerror = cleanup;
                    await this.testTTSAudio.play();
                } catch (e) {
                    console.error('Test TTS failed:', e);
                    if (audioUrl) URL.revokeObjectURL(audioUrl);
                    if (this.testTTSText) this.testTTSText.textContent = getLanguage() === 'ka' ? 'შეცდომა' : 'Error';
                    setTimeout(() => {
                        if (this.testTTSText) this.testTTSText.textContent = t('settings.testVoice');
                    }, 2000);
                }
            };
        }

        if (this.autoReadTTSToggle) {
            this.autoReadTTSToggle.onchange = async () => {
                await Settings.update({ autoReadTTS: this.autoReadTTSToggle.checked });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.voiceLangSelect) {
            this.voiceLangSelect.onchange = async () => {
                await Settings.update({ voiceLang: this.voiceLangSelect.value });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        this.systemPromptInput.onchange = async () => {
            await Settings.update({ systemPrompt: this.systemPromptInput.value.trim() });
        };

        if (this.quickFavsToggle) {
            this.quickFavsToggle.onchange = async () => {
                await Settings.update({ showQuickFavorites: this.quickFavsToggle.checked });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.quickPromptsToggle) {
            this.quickPromptsToggle.onchange = async () => {
                await Settings.update({ showQuickPrompts: this.quickPromptsToggle.checked });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.suggestedQuestionsToggle) {
            this.suggestedQuestionsToggle.onchange = async () => {
                await Settings.update({ showSuggestedQuestions: this.suggestedQuestionsToggle.checked });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.priceAlertsToggle) {
            this.priceAlertsToggle.onchange = async () => {
                await Settings.update({ priceAlertsEnabled: this.priceAlertsToggle.checked });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.newModelAlertsToggle) {
            this.newModelAlertsToggle.onchange = async () => {
                await Settings.update({ newModelAlertsEnabled: this.newModelAlertsToggle.checked });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.modelCheckIntervalSelect) {
            this.modelCheckIntervalSelect.onchange = async () => {
                const interval = parseInt(this.modelCheckIntervalSelect.value, 10) || 60;
                await Settings.update({ backgroundCheckIntervalMinutes: interval });
                if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                    chrome.runtime.sendMessage({
                        action: 'updateAlarmInterval',
                        intervalMinutes: interval
                    }).catch(() => {});
                }
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.openPromptManagerBtn) {
            this.openPromptManagerBtn.onclick = () => {
                this.close();
                if (this.onManagePrompts) this.onManagePrompts();
            };
        }

        if (this.imageModelSelect) {
            this.imageModelSelect.onchange = async () => {
                await Settings.update({ defaultImageModel: this.imageModelSelect.value });
            };
        }

        if (this.imageAspectSelect) {
            this.imageAspectSelect.onchange = async () => {
                await Settings.update({ defaultImageAspectRatio: this.imageAspectSelect.value });
            };
        }

        if (this.imageStyleSelect) {
            this.imageStyleSelect.onchange = async () => {
                await Settings.update({ defaultImageStyle: this.imageStyleSelect.value });
            };
        }

        if (this.imageSafeModeToggle) {
            this.imageSafeModeToggle.onchange = async () => {
                await Settings.update({ imageSafeMode: this.imageSafeModeToggle.checked });
            };
        }

        if (this.incognitoShortcutSelect) {
            this.incognitoShortcutSelect.onchange = async () => {
                await Settings.update({ incognitoShortcut: this.incognitoShortcutSelect.value });
                this.showToast(t('settings.shortcutSaved') || 'Shortcut saved');
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.costCurrencySelect) {
            this.costCurrencySelect.onchange = async () => {
                await Settings.update({ costCurrency: this.costCurrencySelect.value });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.visionModelSelect) {
            this.visionModelSelect.onchange = async () => {
                await Settings.update({ defaultVisionModel: this.visionModelSelect.value });
                this.updateVisionModelCard();
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.agentModelSelect) {
            this.agentModelSelect.onchange = async () => {
                await Settings.update({ agentModel: this.agentModelSelect.value });
                this.updateAgentLiveEstimate();
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.agentMaxStepsInput) {
            this.agentMaxStepsInput.onchange = async () => {
                const val = Math.max(1, Math.min(25, parseInt(this.agentMaxStepsInput.value, 10) || 5));
                this.agentMaxStepsInput.value = val;
                await Settings.update({ agentMaxSteps: val });
                this.updateAgentLiveEstimate();
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.agentBudgetCapInput) {
            this.agentBudgetCapInput.onchange = async () => {
                const val = Math.max(0.005, Math.min(2.0, parseFloat(this.agentBudgetCapInput.value) || 0.05));
                this.agentBudgetCapInput.value = val.toFixed(3);
                await Settings.update({ agentBudgetCap: val });
                this.updateAgentLiveEstimate();
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        if (this.agentConfirmBudgetToggle) {
            this.agentConfirmBudgetToggle.onchange = async () => {
                await Settings.update({ agentConfirmBudget: this.agentConfirmBudgetToggle.checked });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        // Council & Debate Model Bindings
        const bindSettingInput = (el, settingKey, isDebate = false) => {
            if (!el) return;
            el.onchange = async () => {
                const patch = { [settingKey]: el.value.trim() };
                if (isDebate) {
                    patch.debateActivePreset = 'custom';
                } else {
                    patch.councilActivePreset = 'custom';
                }
                await Settings.update(patch);
                if (this.onSettingsChange) this.onSettingsChange();
            };
        };

        const bindSettingSelect = (el, settingKey, isNumber = false, isDebate = false) => {
            if (!el) return;
            el.onchange = async () => {
                const val = isNumber ? (parseInt(el.value, 10) || 2) : el.value;
                const patch = { [settingKey]: val };
                if (isDebate) {
                    patch.debateActivePreset = 'custom';
                } else {
                    patch.councilActivePreset = 'custom';
                }
                await Settings.update(patch);
                if (this.onSettingsChange) this.onSettingsChange();
            };
        };

        bindSettingSelect(this.councilChairmanSelect, 'councilChairman', false, false);
        bindSettingInput(this.councilChairmanRoleInput, 'councilChairmanRole', false);
        bindSettingSelect(this.councilMember1Select, 'councilMember1', false, false);
        bindSettingInput(this.councilMember1RoleInput, 'councilMember1Role', false);
        bindSettingSelect(this.councilMember2Select, 'councilMember2', false, false);
        bindSettingInput(this.councilMember2RoleInput, 'councilMember2Role', false);
        bindSettingSelect(this.councilMember3Select, 'councilMember3', false, false);
        bindSettingInput(this.councilMember3RoleInput, 'councilMember3Role', false);

        bindSettingSelect(this.debateHostSelect, 'debateHost', false, true);
        bindSettingInput(this.debateHostRoleInput, 'debateHostRole', true);
        bindSettingSelect(this.debateProSelect, 'debatePro', false, true);
        bindSettingInput(this.debateProRoleInput, 'debateProRole', true);
        bindSettingSelect(this.debateConSelect, 'debateCon', false, true);
        bindSettingInput(this.debateConRoleInput, 'debateConRole', true);
        bindSettingSelect(this.debateRoundsSelect, 'debateDefaultRounds', true, true);

        // Export data
        this.modalEl.querySelector('#export-backup-btn').onclick = async () => {
            try {
                const conversations = await db.exportAll();
                const settings = await Settings.getAll();
                const prompts = await PromptStorage.getAll();

                // Never write API keys (or encrypted envelopes) into an
                // export file - envelopes are bound to this browser session
                // and plaintext keys must not leave storage.
                const { apiKey: _strippedApiKey, adminApiKey: _strippedAdminApiKey, ...safeSettings } = settings;

                const payload = {
                    version: 4,
                    exportedAt: new Date().toISOString(),
                    settings: safeSettings,
                    conversations,
                    prompts
                };

                const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `venice-assistant-backup-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                this.showToast('Backup exported successfully!');
            } catch (err) {
                alert('Export failed: ' + err.message);
            }
        };

        // Import data
        this.modalEl.querySelector('#import-backup-btn').onclick = () => {
            this.importInput.click();
        };

        this.importInput.onchange = async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;

            try {
                const text = await file.text();
                const json = JSON.parse(text);
                const importedSummary = [];

                // 1. Conversations:
                // Case A: Standard backup format with json.conversations array
                if (json.conversations && Array.isArray(json.conversations) && json.conversations.length > 0) {
                    const count = await db.importAll(json.conversations);
                    if (count > 0) importedSummary.push(`${count} conversation(s)`);
                }
                // Case B: Single chat export file (e.g. download-json from chat header)
                else if (json.id && Array.isArray(json.messages)) {
                    const count = await db.importAll([json]);
                    if (count > 0) importedSummary.push(`1 conversation ("${json.title || 'Chat'}")`);
                }
                // Case C: Array of conversations
                else if (Array.isArray(json) && json.length > 0 && json[0] && Array.isArray(json[0].messages)) {
                    const count = await db.importAll(json);
                    if (count > 0) importedSummary.push(`${count} conversation(s)`);
                }

                // 2. Settings:
                if (json.settings && typeof json.settings === 'object' && Object.keys(json.settings).length > 0) {
                    // Whitelist: only known setting keys are imported; unknown
                    // fields from hand-edited or foreign files are dropped.
                    const importedSettings = await Settings.getAll();
                    const validKeys = new Set(Object.keys(importedSettings));
                    const filtered = {};
                    for (const [k, v] of Object.entries(json.settings)) {
                        if (validKeys.has(k)) filtered[k] = v;
                    }

                    // API keys from a legacy (plaintext) backup are re-encrypted
                    // via setApiKey/setAdminApiKey; encrypted envelopes from
                    // other installs are useless here and are dropped.
                    const importedApiKey = filtered.apiKey;
                    const importedAdminApiKey = filtered.adminApiKey;
                    delete filtered.apiKey;
                    delete filtered.adminApiKey;

                    if (Object.keys(filtered).length > 0) {
                        await Settings.update(filtered);
                        importedSummary.push('settings');
                    }
                    if (typeof importedApiKey === 'string' && importedApiKey.trim()) {
                        await Settings.setApiKey(importedApiKey);
                        if (!importedSummary.includes('settings')) {
                            importedSummary.push('settings');
                        }
                    }
                    if (typeof importedAdminApiKey === 'string' && importedAdminApiKey.trim()) {
                        await Settings.setAdminApiKey(importedAdminApiKey);
                        if (!importedSummary.includes('settings')) {
                            importedSummary.push('settings');
                        }
                    }
                }

                // 3. Prompts:
                // Case A: Backup format with json.prompts array
                if (json.prompts && Array.isArray(json.prompts) && json.prompts.length > 0) {
                    const imported = await PromptStorage.importJSON(JSON.stringify(json.prompts), false);
                    if (imported.length > 0) importedSummary.push(`${imported.length} prompt(s)`);
                }
                // Case B: Dedicated prompt export file (array of { name, text })
                else if (Array.isArray(json) && json.length > 0 && json[0] && json[0].name && json[0].text) {
                    const imported = await PromptStorage.importJSON(text, true);
                    importedSummary.push(`${imported.length} prompt(s)`);
                }

                if (importedSummary.length === 0) {
                    alert('Invalid or unrecognized file format. No conversations, settings, or prompts could be imported.');
                    return;
                }

                this.showToast(`Imported: ${importedSummary.join(', ')}`);
                if (this.onSettingsChange) await this.onSettingsChange();
                if (this.onDataImported) await this.onDataImported(json);
                await this.open(); // re-populate settings fields with newly imported settings
            } catch (err) {
                alert('Failed to import backup: ' + err.message);
            } finally {
                this.importInput.value = '';
            }
        };
    }

    async open() {
        this.modalEl.classList.remove('hidden');
        const settings = await Settings.getAll();

        // Decrypt via the dedicated getter (stored value is an encrypted envelope)
        this.apiKeyInput.value = await Settings.getApiKey();
        if (this.adminApiKeyInput) {
            this.adminApiKeyInput.value = await Settings.getAdminApiKey();
        }
        await this.updateApiKeyStatus();
        if (this.personaSelect) {
            this.personaSelect.value = settings.activePersonaId || 'default';
        }
        if (this.ttsProviderSelect) {
            this.ttsProviderSelect.value = settings.ttsProvider || 'free-neural';
        }
        if (this.freeTTSEndpointInput) {
            this.freeTTSEndpointInput.value = settings.freeTTSEndpoint || 'https://smart-reader-pro.vercel.app';
        }
        this.voiceSelect.value = settings.defaultTTSVoice || 'auto';
        if (this.autoReadTTSToggle) {
            this.autoReadTTSToggle.checked = Boolean(settings.autoReadTTS);
        }
        if (this.voiceLangSelect) {
            this.voiceLangSelect.value = settings.voiceLang || 'ka-GE';
        }
        this.systemPromptInput.value = settings.systemPrompt || '';
        if (this.quickFavsToggle) {
            this.quickFavsToggle.checked = settings.showQuickFavorites !== false;
        }
        if (this.quickPromptsToggle) {
            this.quickPromptsToggle.checked = settings.showQuickPrompts !== false;
        }
        if (this.suggestedQuestionsToggle) {
            this.suggestedQuestionsToggle.checked = settings.showSuggestedQuestions !== false;
        }
        if (this.priceAlertsToggle) {
            this.priceAlertsToggle.checked = settings.priceAlertsEnabled !== false;
        }
        if (this.newModelAlertsToggle) {
            this.newModelAlertsToggle.checked = settings.newModelAlertsEnabled !== false;
        }
        if (this.modelCheckIntervalSelect) {
            this.modelCheckIntervalSelect.value = String(settings.backgroundCheckIntervalMinutes || 60);
        }

        // Populate Image Settings
        if (this.imageModelSelect) {
            const imageModels = modelRegistry.getImageModels();
            const currentModelId = settings.defaultImageModel || 'flux-2-pro';
            this.imageModelSelect.innerHTML = imageModels.map(m => {
                const price = `$${(m.priceUsd ?? 0.03).toFixed(2)}`;
                const uncensored = m.uncensored ? ' [Uncensored]' : '';
                const newTag = m.isNew ? ' ✨ NEW' : '';
                return `<option value="${m.id}" ${m.id === currentModelId ? 'selected' : ''}>${m.name}${newTag} (${price}/img)${uncensored}</option>`;
            }).join('');
            this.imageModelSelect.value = currentModelId;
        }

        if (this.imageAspectSelect) {
            this.imageAspectSelect.value = settings.defaultImageAspectRatio || '1:1';
        }

        if (this.imageStyleSelect) {
            const rawStyle = (settings.defaultImageStyle || 'Photographic').trim().toLowerCase().replace(/-/g, ' ');
            const matchedOpt = Array.from(this.imageStyleSelect.options).find(
                o => o.value.toLowerCase().replace(/-/g, ' ') === rawStyle
            );
            this.imageStyleSelect.value = matchedOpt ? matchedOpt.value : 'Photographic';
        }

        if (this.imageSafeModeToggle) {
            this.imageSafeModeToggle.checked = Boolean(settings.imageSafeMode);
        }

        if (this.incognitoShortcutSelect) {
            this.incognitoShortcutSelect.value = settings.incognitoShortcut || 'alt-shift-n';
        }

        if (this.costCurrencySelect) {
            this.costCurrencySelect.value = settings.costCurrency || 'auto';
        }

        // Populate Vision Model Settings
        if (this.visionModelSelect) {
            const currentVisionModel = settings.defaultVisionModel || 'e2ee-glm-5-3-flash';
            const allModels = modelRegistry.getModels ? modelRegistry.getModels() : [];
            const visionModels = modelRegistry.filterModels ? modelRegistry.filterModels({ category: 'vision' }) : [];
            const isKa = getLanguage() === 'ka';

            let html = '';
            const candidates = visionModels.length > 0 ? visionModels : allModels.filter(m => m.supportsVision || m.category === 'vision');

            html += `<optgroup label="── 👁️ ${isKa ? 'Vision / მულტიმოდალური მოდელები' : 'Vision / Multimodal Models'} (${candidates.length}) ──">`;
            candidates.forEach(m => {
                const inRate = m.pricing?.input !== undefined ? `$${m.pricing.input.toFixed(2)}` : '$0.16';
                const outRate = m.pricing?.output !== undefined ? `$${m.pricing.output.toFixed(2)}` : '$0.54';
                const provider = m.provider ? ` · ${m.provider}` : '';
                html += `<option value="${m.id}" ${m.id === currentVisionModel ? 'selected' : ''}>${m.name} 👁️ [In: ${inRate} / Out: ${outRate}]${provider}</option>`;
            });
            html += `</optgroup>`;

            const otherModels = allModels.filter(m => !candidates.some(c => c.id === m.id) && !m.isImageModel);
            if (otherModels.length > 0) {
                html += `<optgroup label="── 🌐 ${isKa ? 'სხვა მოდელები' : 'Other Models'} ──">`;
                otherModels.forEach(m => {
                    html += `<option value="${m.id}" ${m.id === currentVisionModel ? 'selected' : ''}>${m.name}${m.provider ? ` · ${m.provider}` : ''}</option>`;
                });
                html += `</optgroup>`;
            }

            this.visionModelSelect.innerHTML = html;
            this.visionModelSelect.value = currentVisionModel;
            this.updateVisionModelCard();
        }

        // Populate Autonomous Agent Settings
        if (this.agentModelSelect) {
            const currentAgentModel = settings.agentModel || 'llama-3.3-70b';
            const allModels = modelRegistry.getModels ? modelRegistry.getModels() : [];
            const isKa = getLanguage() === 'ka';

            let html = '';
            // Dynamic Active Chat Model option
            html += `<optgroup label="── 🔄 ${isKa ? 'დინამიური სინქრონიზაცია' : 'Dynamic Sync'} ──">`;
            html += `<option value="current" ${currentAgentModel === 'current' ? 'selected' : ''}>${isKa ? '🔄 მიმდინარე ჩათის მოდელი (Active Chat Model)' : '🔄 Active Chat Model'}</option>`;
            html += `</optgroup>`;

            // All active text models dynamically from registry
            const textModels = allModels.filter(m => !m.isImageModel);
            html += `<optgroup label="── 🌐 ${isKa ? 'ყველა ხელმისაწვდომი Venice მოდელი' : 'All Available Venice Models'} (${textModels.length}) ──">`;
            textModels.forEach(m => {
                const inRate = m.pricing?.input !== undefined ? `$${m.pricing.input.toFixed(2)}` : '$0.50';
                const outRate = m.pricing?.output !== undefined ? `$${m.pricing.output.toFixed(2)}` : '$2.00';
                const provider = m.provider ? ` · ${m.provider}` : '';
                const reasoningTag = m.isReasoning ? ' 🧠' : '';
                const uncensoredTag = m.isUncensored ? ' 🔓' : '';
                html += `<option value="${m.id}" ${m.id === currentAgentModel ? 'selected' : ''}>${m.name}${reasoningTag}${uncensoredTag} [In: ${inRate} / Out: ${outRate}]${provider}</option>`;
            });
            html += `</optgroup>`;

            this.agentModelSelect.innerHTML = html;
            this.agentModelSelect.value = currentAgentModel;
        }

        if (this.agentMaxStepsInput) {
            this.agentMaxStepsInput.value = String(settings.agentMaxSteps || 5);
        }

        if (this.agentBudgetCapInput) {
            this.agentBudgetCapInput.value = Number(settings.agentBudgetCap || 0.05).toFixed(3);
        }

        if (this.agentConfirmBudgetToggle) {
            this.agentConfirmBudgetToggle.checked = settings.agentConfirmBudget !== false;
        }

        // Populate AI Council Custom Configuration
        this._populateModelSelect(this.councilChairmanSelect, settings.councilChairman || 'deepseek-v3.2');
        this._populateModelSelect(this.councilMember1Select, settings.councilMember1 || 'deepseek-v4-flash');
        this._populateModelSelect(this.councilMember2Select, settings.councilMember2 || 'llama-3.3-70b');
        this._populateModelSelect(this.councilMember3Select, settings.councilMember3 || 'kimi-k2-thinking');

        if (this.councilChairmanRoleInput) this.councilChairmanRoleInput.value = settings.councilChairmanRole || '';
        if (this.councilMember1RoleInput) this.councilMember1RoleInput.value = settings.councilMember1Role || '';
        if (this.councilMember2RoleInput) this.councilMember2RoleInput.value = settings.councilMember2Role || '';
        if (this.councilMember3RoleInput) this.councilMember3RoleInput.value = settings.councilMember3Role || '';

        // Populate AI Debate Custom Configuration
        this._populateModelSelect(this.debateHostSelect, settings.debateHost || 'deepseek-v4-flash');
        this._populateModelSelect(this.debateProSelect, settings.debatePro || 'deepseek-v3.2');
        this._populateModelSelect(this.debateConSelect, settings.debateCon || 'llama-3.3-70b');

        if (this.debateHostRoleInput) this.debateHostRoleInput.value = settings.debateHostRole || '';
        if (this.debateProRoleInput) this.debateProRoleInput.value = settings.debateProRole || '';
        if (this.debateConRoleInput) this.debateConRoleInput.value = settings.debateConRole || '';
        if (this.debateRoundsSelect) this.debateRoundsSelect.value = String(settings.debateDefaultRounds || 2);

        this.updateAgentLiveEstimate();

        // Populate Typography Settings
        const currentFont = settings.fontFamily || 'system';
        const currentCustomFont = settings.customFontFamily || '';
        const currentFontSize = Math.min(22, Math.max(11, Number(settings.fontSize) || 14));

        if (this.fontFamilySelect) {
            this.fontFamilySelect.value = currentFont;
            if (currentFont === 'custom') {
                this.customFontRow.classList.remove('hidden');
                this.customFontInput.value = currentCustomFont;
            } else {
                this.customFontRow.classList.add('hidden');
                this.customFontInput.value = currentCustomFont;
            }
        }

        if (this.fontSizeSlider) {
            this.fontSizeSlider.value = currentFontSize;
            this.fontSizeBadge.textContent = `${currentFontSize} px`;
            this.updateFontSizePills(currentFontSize);
        }

        this.updateThemePills(settings.theme || 'system');
        this.updateLangPills(getLanguage());
        await this.updateShortcutsUI();
    }

    async openToSection(sectionId) {
        await this.open();
        if (sectionId) {
            setTimeout(() => {
                const el = this.modalEl.querySelector(sectionId);
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    el.classList.add('highlight-pulse');
                    setTimeout(() => el.classList.remove('highlight-pulse'), 2000);
                }
            }, 80);
        }
    }

    _populateModelSelect(selectEl, selectedId) {
        if (!selectEl) return;
        const allModels = modelRegistry.getModels ? modelRegistry.getModels() : [];
        const textModels = allModels.filter(m => !m.isImageModel);

        let html = '';
        textModels.forEach(m => {
            const inRate = m.pricing?.input !== undefined ? `$${m.pricing.input.toFixed(2)}` : '';
            const outRate = m.pricing?.output !== undefined ? `$${m.pricing.output.toFixed(2)}` : '';
            const priceStr = inRate && outRate ? ` [${inRate}/${outRate}]` : '';
            const reasoningTag = m.isReasoning ? ' 🧠' : '';
            const uncensoredTag = m.isUncensored ? ' 🔓' : '';
            const teeTag = m.isE2EE || m.isTEE ? ' 🛡️' : '';
            html += `<option value="${m.id}" ${m.id === selectedId ? 'selected' : ''}>${m.name}${reasoningTag}${uncensoredTag}${teeTag}${priceStr}</option>`;
        });

        selectEl.innerHTML = html;
        if (selectedId) {
            selectEl.value = selectedId;
        }
    }

    updateAgentLiveEstimate() {
        if (!this.agentModelSelect || !this.agentEstimateCard) return;
        const isKa = getLanguage() === 'ka';
        const modelId = this.agentModelSelect.value;
        const maxSteps = Math.max(1, Math.min(25, parseInt(this.agentMaxStepsInput?.value, 10) || 5));
        const budgetCap = Math.max(0.005, Math.min(2.0, parseFloat(this.agentBudgetCapInput?.value) || 0.05));

        const effectiveModelId = modelId === 'current' ? (Settings.getCached()?.defaultModel || 'deepseek-v4-flash') : modelId;
        const model = modelRegistry.getModel(effectiveModelId);
        const pricing = model?.pricing || { input: 0.50, output: 2.00 };
        const inRate = pricing.input !== undefined ? pricing.input : 0.50;
        const outRate = pricing.output !== undefined ? pricing.output : 2.00;

        // Model Card specs
        if (this.agentModelCard) {
            const contextStr = model?.contextLimit ? `${Math.round(model.contextLimit / 1000)}k Context` : '128k Context';
            const reasoningBadge = model?.isReasoning ? (isKa ? '🧠 მსჯელობა' : '🧠 Reasoning') : (isKa ? '⚡ სტანდარტული' : '⚡ General');
            const providerStr = model?.provider ? ` · ${model.provider}` : '';
            this.agentModelCard.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
                    <strong style="color: var(--text-primary);">${model?.name || modelId}</strong>
                    <span style="font-family: var(--font-mono, monospace); color: #38bdf8;">In: $${inRate.toFixed(2)} · Out: $${outRate.toFixed(2)} / 1M</span>
                </div>
                <div style="color: var(--text-secondary);">${reasoningBadge} · ${contextStr}${providerStr}</div>
            `;
        }

        // Real-time calculation: ~1,200 prompt tokens + ~400 completion tokens per step
        const estPrompt = maxSteps * 1200;
        const estComp = maxSteps * 400;
        const estTokenCost = (estPrompt * inRate + estComp * outRate) / 1_000_000;
        const estMin = estTokenCost * 0.75;
        const estMax = (estTokenCost * 1.4) + 0.01; // includes potential web search

        const alertStyle = estMax > budgetCap ? 'color: #f59e0b;' : 'color: #34d399;';
        const warningNote = estMax > budgetCap
            ? (isKa ? `⚠️ გაფრთხილება: ${maxSteps} ნაბიჯის მაქსიმალურმა ხარჯმა (~$${estMax.toFixed(3)}) შეიძლება მიაღწიოს ბიუჯეტის ჭერს ($${budgetCap.toFixed(3)}). აგენტი შეჩერდება ლიმიტის მიღწევისთანავე.` : `⚠️ Note: Max expected cost (~$${estMax.toFixed(3)}) may reach budget cap ($${budgetCap.toFixed(3)}). Agent halts gracefully at ceiling.`)
            : (isKa ? `✓ ბიუჯეტის ფარგლებშია. მიღწევისას აგენტი ავტომატურად შეაჯამებს პასუხს.` : `✓ Within budget. Execution will synthesize answer if ceiling is reached.`);

        this.agentEstimateCard.innerHTML = `
            <div style="display: flex; justify-content: space-between; font-weight: 600; margin-bottom: 2px;">
                <span>${isKa ? 'სავარაუდო ხარჯი:' : 'Estimated Cost:'} ~$${estMin.toFixed(4)} - $${estMax.toFixed(4)} USD</span>
                <span style="${alertStyle}">${isKa ? 'ჭერი:' : 'Cap:'} $${budgetCap.toFixed(3)}</span>
            </div>
            <div style="font-size: 10.5px; opacity: 0.9;">${warningNote}</div>
        `;
    }

    updateVisionModelCard() {
        if (!this.visionModelSelect || !this.visionModelCard) return;
        const modelId = this.visionModelSelect.value;
        const model = modelRegistry.getModel(modelId);
        const pricing = model?.pricing || { input: 0.16, output: 0.54 };
        const inRate = pricing.input !== undefined ? pricing.input : 0.16;
        const outRate = pricing.output !== undefined ? pricing.output : 0.54;
        const isKa = getLanguage() === 'ka';
        const contextStr = model?.contextLimit ? `${Math.round(model.contextLimit / 1000)}k Context` : '128k Context';
        const providerStr = model?.provider ? ` · ${model.provider}` : '';

        this.visionModelCard.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
                <strong style="color: var(--text-primary);">${model?.name || modelId}</strong>
                <span style="font-family: var(--font-mono, monospace); color: #38bdf8;">In: $${inRate.toFixed(2)} · Out: $${outRate.toFixed(2)} / 1M</span>
            </div>
            <div style="color: var(--text-secondary);">👁️ ${isKa ? 'ვიზუალური ანალიზი & OCR' : 'Vision & OCR'} · ${contextStr}${providerStr}</div>
        `;
    }

    close() {
        this.modalEl.classList.add('hidden');
    }

    async updateShortcutsUI() {
        if (!this.activeSidebarShortcutEl) return;
        const isMac = (navigator.platform && navigator.platform.toUpperCase().indexOf('MAC') >= 0) ||
                      (navigator.userAgent && navigator.userAgent.toUpperCase().indexOf('MAC') >= 0);
        const defaultLabel = isMac ? '⌘+Shift+K' : 'Ctrl+Shift+K';

        if (typeof chrome !== 'undefined' && chrome.commands && chrome.commands.getAll) {
            try {
                const commands = await new Promise((resolve) => {
                    chrome.commands.getAll((cmds) => resolve(cmds || []));
                });
                const actionCmd = commands.find(c => c.name === '_execute_sidebar_action' || c.name === '_execute_action');
                if (actionCmd && actionCmd.shortcut) {
                    let shortcutText = actionCmd.shortcut;
                    if (isMac) {
                        shortcutText = shortcutText.replace(/Command/gi, '⌘');
                    }
                    this.activeSidebarShortcutEl.textContent = shortcutText;
                    return;
                }
            } catch (e) {
                console.debug('Failed to query chrome.commands:', e);
            }
        }
        this.activeSidebarShortcutEl.textContent = defaultLabel;
    }

    updateLangPills(activeLang) {
        if (!this.langPills) return;
        const langToMatch = activeLang || getLanguage();
        this.langPills.forEach(pill => {
            if (pill.dataset.lang === langToMatch) {
                pill.classList.add('active');
            } else {
                pill.classList.remove('active');
            }
        });
    }

    updateFontSizePills(activeSize) {
        if (!this.fontSizePills) return;
        this.fontSizePills.forEach(pill => {
            if (Number(pill.dataset.size) === Number(activeSize)) {
                pill.classList.add('active');
            } else {
                pill.classList.remove('active');
            }
        });
    }

    updateThemeCards(activeTheme) {
        const themeToMatch = activeTheme || Theme.getPreference();
        if (this.themeCards) {
            this.themeCards.forEach(card => {
                if (card.dataset.theme === themeToMatch) {
                    card.classList.add('active');
                } else {
                    card.classList.remove('active');
                }
            });
        }
    }

    updateThemePills(activeTheme) {
        return this.updateThemeCards(activeTheme);
    }

    async updateApiKeyStatus(data = null) {
        if (!this.apiKeyStatusEl) return;
        const key = await Settings.getApiKey();
        if (!key) {
            this.apiKeyStatusEl.className = 'settings-api-key-status empty';
            this.apiKeyStatusEl.innerHTML = `
                <span class="status-indicator-dot offline"></span>
                <span class="status-indicator-text">${t('balance.noApiKey')}</span>
            `;
            return;
        }

        let balanceInfo = data;
        if (!balanceInfo || typeof balanceInfo.diem !== 'number') {
            balanceInfo = await Settings.getCachedBalance().catch(() => null);
        }

        if (balanceInfo && typeof balanceInfo.diem === 'number') {
            const diemFormatted = Number(balanceInfo.diem).toFixed(1);
            const keyLimitFormatted = Number(balanceInfo.keyLimitUsd ?? balanceInfo.usd ?? 0).toFixed(2);
            const depositFormatted = typeof balanceInfo.accountDepositUsd === 'number'
                ? ` · <strong>🏦 $${balanceInfo.accountDepositUsd.toFixed(2)}</strong>`
                : '';

            this.apiKeyStatusEl.className = 'settings-api-key-status connected';
            this.apiKeyStatusEl.innerHTML = `
                <span class="status-indicator-dot online"></span>
                <span class="status-indicator-text">${t('balance.statusConnected')}: <strong>💎 ${diemFormatted} DIEM</strong> · <strong>🔑 $${keyLimitFormatted}</strong>${depositFormatted}</span>
            `;
        } else {
            this.apiKeyStatusEl.className = 'settings-api-key-status connected';
            this.apiKeyStatusEl.innerHTML = `
                <span class="status-indicator-dot online"></span>
                <span class="status-indicator-text">${t('balance.statusConnected')}</span>
            `;
        }
    }

    showToast(msg) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = msg;
        document.body.appendChild(toast);
        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 2500);
    }
}

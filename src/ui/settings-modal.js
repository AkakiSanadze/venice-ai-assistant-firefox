/**
 * src/ui/settings-modal.js
 * Clean Settings Modal for Venice AI Assistant.
 */

import { Settings } from '../storage/settings.js';
import { db } from '../storage/db.js';
import { PromptStorage } from '../storage/prompts.js';
import { modelRegistry } from '../models/registry.js';
import { createIcon } from './icons.js';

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
                    <span class="settings-dialog-title">Settings</span>
                    <button class="icon-btn" id="close-settings-btn" title="Close">
                        ${createIcon('x', 18)}
                    </button>
                </div>
                <div class="settings-body">
                    <!-- API Key Section -->
                    <div class="setting-group">
                        <label for="setting-api-key" class="setting-label">Venice AI API Key</label>
                        <div class="setting-input-row">
                            <input type="password" id="setting-api-key" placeholder="Enter your Venice API Key (sk-...)">
                            <button class="btn btn-primary btn-sm" id="save-api-key-btn">Save</button>
                        </div>
                        <span class="setting-hint">Get an API key from <a href="https://venice.ai/settings/api" target="_blank" rel="noopener">venice.ai</a>. Stored securely on your device.</span>
                    </div>

                    <!-- Theme Section -->
                    <div class="setting-group">
                        <label class="setting-label">Appearance Theme</label>
                        <div class="theme-selector-pills">
                            <button class="theme-pill active" data-theme="dark">Dark</button>
                            <button class="theme-pill" data-theme="light">Light</button>
                            <button class="theme-pill" data-theme="system">System</button>
                        </div>
                    </div>

                    <!-- Quick Favorites Section -->
                    <div class="setting-group">
                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label">Quick Favorites Bar</label>
                                <span class="setting-hint">Show 1-click model switch bar below header</span>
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
                                <label class="setting-label">Quick Prompt Buttons</label>
                                <span class="setting-hint">Show 1-click prompt buttons toolbar above input box</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-show-quick-prompts">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        <div style="margin-top: 8px;">
                            <button class="btn btn-secondary btn-sm" id="btn-open-prompt-manager">
                                ${createIcon('fileText', 14)}
                                <span>Manage Custom Prompts</span>
                            </button>
                        </div>
                    </div>

                    <!-- TTS Voice Section -->
                    <div class="setting-group">
                        <label for="setting-tts-voice" class="setting-label">Default Voice (TTS)</label>
                        <select id="setting-tts-voice" class="setting-select">
                            <option value="af_sky">Sky (Female, US)</option>
                            <option value="af_bella">Bella (Female, US)</option>
                            <option value="af_nicole">Nicole (Female, US)</option>
                            <option value="am_adam">Adam (Male, US)</option>
                            <option value="am_michael">Michael (Male, US)</option>
                            <option value="bf_emma">Emma (Female, UK)</option>
                            <option value="bm_george">George (Male, UK)</option>
                            <option value="Rachel">Rachel (ElevenLabs)</option>
                            <option value="Aria">Aria (ElevenLabs)</option>
                        </select>
                    </div>

                    <!-- Voice Dictation Language Section -->
                    <div class="setting-group">
                        <label for="setting-voice-lang" class="setting-label">Voice Dictation Language (მიკროფონის ენა)</label>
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
                        <span class="setting-hint">Speech recognition language used when dictating via microphone.</span>
                    </div>

                    <!-- AI Persona Section -->
                    <div class="setting-group">
                        <label for="setting-ai-persona" class="setting-label">AI Persona / System Role</label>
                        <select id="setting-ai-persona" class="setting-select">
                            <option value="default">🤖 Default Assistant (Standard balanced response)</option>
                            <option value="coder">💻 Senior Architect & Coder (Production code & architecture)</option>
                            <option value="researcher">🔍 Fact Checker & Analyst (Evidence-based critique)</option>
                            <option value="writer">✍️ Executive Editor & Writer (Polished, punchy prose)</option>
                            <option value="translator">🌐 Polyglot Translator (Nuanced, cultural translations)</option>
                        </select>
                        <span class="setting-hint">Shapes the assistant's core personality and expertise.</span>
                    </div>

                    <!-- System Prompt Section -->
                    <div class="setting-group">
                        <label for="setting-system-prompt" class="setting-label">Custom System Prompt (Optional)</label>
                        <textarea id="setting-system-prompt" rows="3" placeholder="Optional instructions for how the assistant should respond..."></textarea>
                    </div>

                    <!-- Image Generation Section -->
                    <div class="setting-group">
                        <label class="setting-label">Image Generation Defaults</label>
                        <div style="margin-bottom: 8px;">
                            <label for="setting-image-model" class="setting-sublabel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">Default Image Model</label>
                            <select id="setting-image-model" class="setting-select">
                                <!-- Populated dynamically with prices -->
                            </select>
                        </div>
                        <div style="display: flex; gap: 8px; margin-bottom: 8px;">
                            <div style="flex: 1;">
                                <label for="setting-image-aspect" class="setting-sublabel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">Aspect Ratio</label>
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
                                <label for="setting-image-style" class="setting-sublabel" style="display:block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">Default Style</label>
                                <select id="setting-image-style" class="setting-select">
                                    <option value="none">None (Raw)</option>
                                    <option value="photographic">Photographic</option>
                                    <option value="cinematic">Cinematic</option>
                                    <option value="anime">Anime</option>
                                    <option value="digital-art">Digital Art</option>
                                    <option value="3d-model">3D Model</option>
                                    <option value="fantasy-art">Fantasy Art</option>
                                    <option value="neon-punk">Neon Punk</option>
                                </select>
                            </div>
                        </div>
                        <div class="setting-toggle-row">
                            <div class="setting-toggle-info">
                                <label class="setting-label" style="font-size: 13px;">Safe Venice Mode</label>
                                <span class="setting-hint">Blur sensitive or adult generated imagery</span>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="setting-image-safemode">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                    </div>

                    <!-- Data Backup Section -->
                    <div class="setting-group">
                        <label class="setting-label">Data Management</label>
                        <div class="setting-buttons-row">
                            <button class="btn btn-secondary btn-sm" id="export-backup-btn">
                                ${createIcon('download', 14)}
                                <span>Export Data (JSON)</span>
                            </button>
                            <button class="btn btn-secondary btn-sm" id="import-backup-btn">
                                ${createIcon('paperclip', 14)}
                                <span>Import Data</span>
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
        this.personaSelect = this.modalEl.querySelector('#setting-ai-persona');
        this.voiceSelect = this.modalEl.querySelector('#setting-tts-voice');
        this.voiceLangSelect = this.modalEl.querySelector('#setting-voice-lang');
        this.systemPromptInput = this.modalEl.querySelector('#setting-system-prompt');
        this.themePills = this.modalEl.querySelectorAll('.theme-pill');
        this.quickFavsToggle = this.modalEl.querySelector('#setting-show-quick-favs');
        this.quickPromptsToggle = this.modalEl.querySelector('#setting-show-quick-prompts');
        this.openPromptManagerBtn = this.modalEl.querySelector('#btn-open-prompt-manager');
        this.imageModelSelect = this.modalEl.querySelector('#setting-image-model');
        this.imageAspectSelect = this.modalEl.querySelector('#setting-image-aspect');
        this.imageStyleSelect = this.modalEl.querySelector('#setting-image-style');
        this.imageSafeModeToggle = this.modalEl.querySelector('#setting-image-safemode');
        this.importInput = this.modalEl.querySelector('#import-backup-input');

        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl) this.close();
        });

        this.modalEl.querySelector('#close-settings-btn').onclick = () => this.close();

        this.modalEl.querySelector('#save-api-key-btn').onclick = async () => {
            const val = this.apiKeyInput.value.trim();
            await Settings.setApiKey(val);
            this.showToast('API Key saved successfully!');
            if (this.onSettingsChange) this.onSettingsChange();
        };

        this.themePills.forEach(pill => {
            pill.onclick = async () => {
                const theme = pill.dataset.theme;
                await Settings.update({ theme });
                this.applyTheme(theme);
                this.updateThemePills(theme);
                if (this.onSettingsChange) this.onSettingsChange();
            };
        });

        if (this.personaSelect) {
            this.personaSelect.onchange = async () => {
                await Settings.update({ activePersonaId: this.personaSelect.value });
                if (this.onSettingsChange) this.onSettingsChange();
            };
        }

        this.voiceSelect.onchange = async () => {
            await Settings.update({ defaultTTSVoice: this.voiceSelect.value });
        };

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

        // Export data
        this.modalEl.querySelector('#export-backup-btn').onclick = async () => {
            try {
                const conversations = await db.exportAll();
                const settings = await Settings.getAll();
                const prompts = await PromptStorage.getAll();
                const payload = {
                    version: 4,
                    exportedAt: new Date().toISOString(),
                    settings,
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
                    await db.saveConversation(json);
                    importedSummary.push(`1 conversation ("${json.title || 'Chat'}")`);
                }
                // Case C: Array of conversations
                else if (Array.isArray(json) && json.length > 0 && json[0] && Array.isArray(json[0].messages)) {
                    const count = await db.importAll(json);
                    if (count > 0) importedSummary.push(`${count} conversation(s)`);
                }

                // 2. Settings:
                if (json.settings && typeof json.settings === 'object' && Object.keys(json.settings).length > 0) {
                    await Settings.update(json.settings);
                    importedSummary.push('settings');
                }

                // 3. Prompts:
                // Case A: Backup format with json.prompts array
                if (json.prompts && Array.isArray(json.prompts) && json.prompts.length > 0) {
                    await PromptStorage.saveAll(json.prompts);
                    importedSummary.push(`${json.prompts.length} prompt(s)`);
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

        this.apiKeyInput.value = settings.apiKey || '';
        if (this.personaSelect) {
            this.personaSelect.value = settings.activePersonaId || 'default';
        }
        this.voiceSelect.value = settings.defaultTTSVoice || 'af_sky';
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
            this.imageStyleSelect.value = settings.defaultImageStyle || 'photographic';
        }

        if (this.imageSafeModeToggle) {
            this.imageSafeModeToggle.checked = Boolean(settings.imageSafeMode);
        }

        this.updateThemePills(settings.theme || 'dark');
    }

    close() {
        this.modalEl.classList.add('hidden');
    }

    updateThemePills(activeTheme) {
        this.themePills.forEach(pill => {
            if (pill.dataset.theme === activeTheme) {
                pill.classList.add('active');
            } else {
                pill.classList.remove('active');
            }
        });
    }

    applyTheme(theme) {
        if (theme === 'system') {
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
        } else {
            document.documentElement.setAttribute('data-theme', theme);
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

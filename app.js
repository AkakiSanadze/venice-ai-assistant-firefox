/**
 * app.js
 * Main entry point for Venice AI Assistant Extension.
 * Connects UI modules, handles theme, initializes models and chat.
 */

import { ChatController } from './src/ui/chat.js';
import { ModelModal } from './src/ui/model-modal.js';
import { HistoryModal } from './src/ui/history-modal.js';
import { SettingsModal } from './src/ui/settings-modal.js';
import { PromptModal } from './src/ui/prompt-modal.js';
import { ImageModal } from './src/ui/image-modal.js';
import { WorkflowModal } from './src/ui/workflow-modal.js';
import { PriceModal } from './src/ui/price-modal.js';
import { runPriceCheck } from './src/models/price-monitor.js';
import { veniceAPI } from './src/api/venice.js';
import { Settings, Theme } from './src/storage/settings.js';

class VeniceAssistantApp {
    constructor() {
        this.chat = null;
        this.modelModal = null;
        this.historyModal = null;
        this.settingsModal = null;
        this.promptModal = null;
        this.imageModal = null;
        this.workflowModal = null;
        this.priceModal = null;
    }

    async init() {
        // 1. Initialize Theme & Typography with dynamic macOS appearance listener
        Theme.init((resolvedTheme, preference) => {
            console.log(`[Theme] System appearance updated: ${preference} -> ${resolvedTheme}`);
            if (this.settingsModal) {
                this.settingsModal.updateThemePills(Theme.getPreference());
            }
        });
        const theme = await Settings.get('theme', 'system');
        Theme.apply(theme);
        await Settings.loadAndApplyTypography();

        // 2. Initialize Modals
        this.imageModal = new ImageModal({
            onImageGenerated: ({ imageUrl, prompt, modelId, modelName, cost, aspectRatio }) => {
                this.chat.handleImageGeneration(prompt, {
                    imageUrl,
                    modelId,
                    modelName,
                    cost,
                    aspectRatio
                });
            }
        });

        this.modelModal = new ModelModal({
            onModelSelect: (model) => {
                if (model.isImageModel || model.category === 'image') {
                    this.imageModal.open();
                } else {
                    this.chat.setModel(model.id);
                }
            },
            onFavoritesChange: () => {
                this.chat.renderQuickFavorites();
            }
        });

        this.historyModal = new HistoryModal({
            onSelectConversation: (conv) => {
                this.chat.loadConversation(conv);
            },
            onNewChat: () => {
                this.chat.startNewChat();
            }
        });

        this.promptModal = new PromptModal({
            onPromptsChange: () => {
                this.chat.renderPromptButtons();
            }
        });

        this.settingsModal = new SettingsModal({
            onSettingsChange: async () => {
                const updatedTheme = await Settings.get('theme', 'system');
                Theme.apply(updatedTheme);
                await Settings.loadAndApplyTypography();
                this.chat.renderQuickFavorites();
                await this.chat.renderPromptButtons();
                await this.chat.loadVoiceLanguage();
                await this.chat.syncAutoTTSFromSettings();
                await this.chat.syncSuggestedQuestionsFromSettings();
                veniceAPI.fetchModels(true);
            },
            onManagePrompts: () => {
                this.promptModal.open();
            },
            onDataImported: async () => {
                if (this.promptModal) {
                    await this.promptModal.refresh();
                }
                if (this.chat) {
                    await this.chat.renderPromptButtons();
                }
            }
        });

        this.workflowModal = new WorkflowModal({
            onRunWorkflow: (workflow, input) => {
                this.chat.executeWorkflow(workflow, input);
            }
        });

        this.priceModal = new PriceModal({
            onPriceAlertDismissed: () => {
                this.updatePriceAlertBanner();
            }
        });

        // 3. Initialize Chat
        this.chat = new ChatController({
            onModelClick: (currentModelId) => {
                this.modelModal.open(currentModelId);
            },
            onManageFavorites: () => {
                this.modelModal.open(this.chat.currentModelId, 'favorites');
            },
            onHistoryClick: () => {
                this.historyModal.open();
            },
            onSettingsClick: () => {
                this.settingsModal.open();
            },
            onManagePrompts: () => {
                this.promptModal.open();
            },
            onOpenImageStudio: (prompt) => {
                this.imageModal.open(prompt || '');
            },
            onOpenWorkflows: (prefillInput) => {
                this.workflowModal.open(prefillInput || '');
            }
        });

        await this.chat.init();

        // Initialize Price Monitoring UI & Listeners
        await this.initPriceMonitoring();

        // 4. Background fetch fresh models from Venice API & check prices
        veniceAPI.fetchModels().then(async () => {
            this.chat.updateModelUI();
            this.chat.renderQuickFavorites();
            // Perform passive price check against stored baseline on sidebar open
            await runPriceCheck({ source: 'sidebar_open' });
            await this.updatePriceAlertBanner();
        }).catch(err => {
            console.log('[App] Background model fetch:', err.message);
        });

        // 5. Cross-tab/window theme & settings sync
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
            chrome.storage.onChanged.addListener((changes, areaName) => {
                if (areaName === 'local' && changes['venice_settings_v3']) {
                    const newSettings = changes['venice_settings_v3'].newValue;
                    const oldSettings = changes['venice_settings_v3'].oldValue;
                    if (newSettings && (!oldSettings || newSettings.theme !== oldSettings.theme)) {
                        const targetTheme = newSettings.theme || 'system';
                        Theme.apply(targetTheme);
                        if (this.settingsModal) {
                            this.settingsModal.updateThemePills(targetTheme);
                        }
                    }
                }
            });
        }

        // 6. Check if API Key exists, if not show welcome banner
        const apiKey = await Settings.getApiKey();
        if (!apiKey) {
            this.showSetupNotice();
        }
    }

    async initPriceMonitoring() {
        const banner = document.getElementById('price-alert-banner');
        if (!banner) return;

        const viewBtn = banner.querySelector('#price-alert-view-btn');
        const closeBtn = banner.querySelector('#price-alert-close-btn');

        if (viewBtn) {
            viewBtn.onclick = () => {
                this.priceModal.open();
            };
        }

        if (closeBtn) {
            closeBtn.onclick = async () => {
                banner.classList.add('hidden');
                await Settings.markPriceChangesAsRead();
            };
        }

        // Listen for price changes broadcast from background worker
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
            chrome.runtime.onMessage.addListener((msg) => {
                if (msg.action === 'priceChangesDetected') {
                    this.updatePriceAlertBanner();
                }
            });
        }

        await this.updatePriceAlertBanner();
    }

    async updatePriceAlertBanner() {
        const banner = document.getElementById('price-alert-banner');
        if (!banner) return;

        const events = await Settings.getPriceChangeEvents();
        const unread = events.filter(e => e.unread);

        if (unread.length > 0) {
            const textEl = banner.querySelector('#price-alert-text');
            const favCount = unread.filter(e => e.isFavorite).length;

            if (textEl) {
                if (favCount > 0) {
                    textEl.textContent = `⭐ ${favCount} რჩეული (Favorite) მოდელის ფასი შეიცვალა!`;
                } else {
                    textEl.textContent = `🔔 ${unread.length} მოდელის ფასი შეიცვალა`;
                }
            }
            banner.classList.remove('hidden');
        } else {
            banner.classList.add('hidden');
        }
    }

    showSetupNotice() {
        const notice = document.getElementById('setup-notice-banner');
        if (notice) {
            notice.classList.remove('hidden');
            const btn = notice.querySelector('#setup-notice-btn');
            if (btn) {
                btn.onclick = () => {
                    notice.classList.add('hidden');
                    this.settingsModal.open();
                };
            }
        }
    }
}

// Bootstrap on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    const app = new VeniceAssistantApp();
    app.init();
});

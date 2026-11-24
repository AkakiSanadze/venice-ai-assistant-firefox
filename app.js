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
import { BalanceWidget } from './src/ui/balance-widget.js';
import { CommandPalette } from './src/ui/command-palette.js';
import { runPriceCheck } from './src/models/price-monitor.js';
import { veniceAPI } from './src/api/venice.js';
import { Settings, Theme } from './src/storage/settings.js';
import { initI18n, getLanguage, setLanguage, subscribeLanguage, t } from './src/i18n/translations.js';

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
        this.balanceWidget = null;
        this.commandPalette = null;
    }

    async init() {
        // 0. Initialize Bilingual Internationalization Subsystem
        await initI18n();

        const langBtn = document.getElementById('lang-toggle-btn');
        const langText = document.getElementById('lang-btn-text');
        const updateLangBtn = (lang) => {
            if (langText) {
                langText.textContent = lang === 'ka' ? '🇬🇪 KA' : '🇺🇸 EN';
            }
            if (langBtn) {
                langBtn.title = lang === 'ka' ? 'ენის შეცვლა (Switch to English)' : 'Switch Language (ქართულზე გადართვა)';
            }
        };
        updateLangBtn(getLanguage());

        if (langBtn) {
            langBtn.onclick = async () => {
                const nextLang = getLanguage() === 'ka' ? 'en' : 'ka';
                await setLanguage(nextLang);
            };
        }

        subscribeLanguage((lang) => {
            updateLangBtn(lang);
            this.updatePriceAlertBanner();
        });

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
                this.balanceWidget?.scheduleRefresh();
            }
        });

        this.modelModal = new ModelModal({
            getActiveModelId: () => this.chat?.currentModelId,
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
                await this.chat.syncIncognitoSettings();
                await this.chat.updateCostCurrency();
                await this.chat.syncModePresetsFromSettings();
                veniceAPI.fetchModels(true);
                this.balanceWidget?.fetchAndRender(true);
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
            },
            onSelectModel: (modelId) => {
                if (this.modelModal) {
                    this.modelModal.selectModel(modelId);
                }
            }
        });

        // 3. Initialize Balance Widget
        this.balanceWidget = new BalanceWidget({
            onBalanceUpdated: (balanceData) => {
                if (this.settingsModal && !this.settingsModal.modalEl.classList.contains('hidden')) {
                    this.settingsModal.updateApiKeyStatus(balanceData);
                }
                this.chat?.updateCostCurrency();
            },
            onOpenSettings: () => {
                this.settingsModal?.open();
            }
        });
        await this.balanceWidget.init();

        // 4. Initialize Chat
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
            onSettingsClick: (section) => {
                if (section && this.settingsModal?.openToSection) {
                    this.settingsModal.openToSection(section);
                } else {
                    this.settingsModal?.open();
                }
            },
            onManagePrompts: (options) => {
                this.promptModal.open(options);
            },
            onOpenImageStudio: (prompt) => {
                this.imageModal.open(prompt || '');
            },
            onOpenWorkflows: (prefillInput) => {
                this.workflowModal.open(prefillInput || '');
            },
            onActivityComplete: () => {
                this.balanceWidget?.scheduleRefresh();
            }
        });

        await this.chat.init();

        // 5. Initialize Command Palette (Cmd+K / Ctrl+K)
        this.commandPalette = new CommandPalette({
            onToggleAgent: () => this.chat.toggleAgentMode(),
            onToggleWebSearch: () => {
                this.chat.webSearchEnabled = !this.chat.webSearchEnabled;
                this.chat.updateWebSearchUI();
                Settings.update({ webSearchEnabled: this.chat.webSearchEnabled });
            },
            onToggleIncognito: () => this.chat.startIncognitoChat(),
            onNewChat: () => this.chat.startNewChat(),
            onOpenModels: () => this.modelModal.open(this.chat.currentModelId),
            onOpenWorkflows: () => this.workflowModal.open(''),
            onOpenImageStudio: () => this.imageModal.open(''),
            onOpenHistory: () => this.historyModal.open(),
            onOpenPrompts: () => this.promptModal.open(),
            onOpenSettings: (section) => {
                if (section && this.settingsModal?.openToSection) {
                    this.settingsModal.openToSection(section);
                } else {
                    this.settingsModal?.open();
                }
            },
            onExportChat: (format) => this.chat.exportCurrentChat(format),
            onSummarizePage: () => {
                this.chat.messageInput.value = t('prompts.slashSummary');
                this.chat.handleSend();
            },
            onFactCheckPage: () => {
                this.chat.runWorkflow('deep-research');
            },
            onSwitchMode: (mode) => {
                this.chat.setMode(mode);
            }
        });

        // Check if a model was selected via notification click
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get(['pendingModelSelect']).then(({ pendingModelSelect }) => {
                if (pendingModelSelect) {
                    chrome.storage.local.remove(['pendingModelSelect']);
                    if (this.modelModal) {
                        this.modelModal.selectModel(pendingModelSelect);
                    }
                }
            }).catch(() => {});
        }

        // Initialize Price Monitoring UI & Listeners
        await this.initPriceMonitoring();

        // 4. Background fetch fresh models from Venice API & check prices
        veniceAPI.fetchModels().then(async () => {
            this.chat.updateModelUI();
            this.chat.renderQuickFavorites();
            if (this.chat.renderCouncilPreview) await this.chat.renderCouncilPreview();
            if (this.chat.renderDebatePreview) await this.chat.renderDebatePreview();
            if (this.modelModal && this.modelModal.isOpen()) {
                this.modelModal.renderActiveSummary();
                this.modelModal.renderList({ anchorToActive: !this.modelModal.searchQuery?.trim() });
            }
            if (this.imageModal && this.imageModal.isOpen()) {
                this.imageModal.populateModelsDropdown();
            }
            if (this.settingsModal && !this.settingsModal.modalEl.classList.contains('hidden')) {
                await this.settingsModal.open();
            }
            // Perform passive price check using already-fetched modelRegistry (avoids duplicate HTTP fetch)
            await runPriceCheck({ source: 'sidebar_open', useRegistry: true });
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
            viewBtn.onclick = async () => {
                const newModelEvents = await Settings.getNewModelEvents();
                const unreadNew = (newModelEvents || []).filter(e => e.unread);
                if (unreadNew.length > 0) {
                    this.priceModal.open('new-models');
                } else {
                    this.priceModal.open('all');
                }
            };
        }

        if (closeBtn) {
            closeBtn.onclick = async () => {
                banner.classList.add('hidden');
                await Settings.markAllAlertsAsRead();
            };
        }

        // Listen for price changes, new models, and direct selection broadcast from background worker
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
            chrome.runtime.onMessage.addListener((msg) => {
                if (msg.action === 'priceChangesDetected' || msg.action === 'newModelsDetected') {
                    this.updatePriceAlertBanner();
                } else if (msg.action === 'selectModelDirectly' && msg.modelId) {
                    if (this.modelModal) {
                        this.modelModal.selectModel(msg.modelId);
                    }
                }
            });
        }

        await this.updatePriceAlertBanner();
    }

    async updatePriceAlertBanner() {
        const banner = document.getElementById('price-alert-banner');
        if (!banner) return;

        const [events, newModelEvents] = await Promise.all([
            Settings.getPriceChangeEvents(),
            Settings.getNewModelEvents()
        ]);
        const unreadPrices = (events || []).filter(e => e.unread);
        const unreadNew = (newModelEvents || []).filter(e => e.unread);

        if (unreadPrices.length > 0 || unreadNew.length > 0) {
            const textEl = banner.querySelector('#price-alert-text');
            const iconEl = banner.querySelector('.price-alert-icon');
            const isKa = getLanguage() === 'ka';

            if (unreadNew.length > 0 && unreadPrices.length > 0) {
                if (iconEl) iconEl.textContent = '✨';
                if (textEl) {
                    textEl.textContent = isKa
                        ? `დაემატა ${unreadNew.length} ახალი მოდელი და ${unreadPrices.length} ფასის ცვლილება`
                        : `Added ${unreadNew.length} new model(s) & ${unreadPrices.length} price change(s)`;
                }
            } else if (unreadNew.length > 0) {
                if (iconEl) iconEl.textContent = '✨';
                if (textEl) {
                    if (unreadNew.length === 1) {
                        textEl.textContent = isKa
                            ? `დაემატა ახალი მოდელი: ${unreadNew[0].name}`
                            : `New model added: ${unreadNew[0].name}`;
                    } else {
                        textEl.textContent = isKa
                            ? `დაემატა ${unreadNew.length} ახალი მოდელი`
                            : `${unreadNew.length} new models added`;
                    }
                }
            } else {
                const favCount = unreadPrices.filter(e => e.isFavorite).length;
                if (iconEl) iconEl.textContent = favCount > 0 ? '⭐' : '🔔';
                if (textEl) {
                    if (favCount > 0) {
                        textEl.textContent = isKa
                            ? `${favCount} რჩეული (Favorite) მოდელის ფასი შეიცვალა!`
                            : `${favCount} starred model price(s) changed!`;
                    } else {
                        textEl.textContent = isKa
                            ? `${unreadPrices.length} მოდელის ფასი შეიცვალა`
                            : `${unreadPrices.length} model price(s) changed`;
                    }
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

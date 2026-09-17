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
import { veniceAPI } from './src/api/venice.js';
import { Settings } from './src/storage/settings.js';

class VeniceAssistantApp {
    constructor() {
        this.chat = null;
        this.modelModal = null;
        this.historyModal = null;
        this.settingsModal = null;
        this.promptModal = null;
        this.imageModal = null;
        this.workflowModal = null;
    }

    async init() {
        // 1. Initialize Theme & Typography
        const theme = await Settings.get('theme', 'dark');
        this.applyTheme(theme);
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
                const updatedTheme = await Settings.get('theme', 'dark');
                this.applyTheme(updatedTheme);
                await Settings.loadAndApplyTypography();
                this.chat.renderQuickFavorites();
                await this.chat.renderPromptButtons();
                await this.chat.loadVoiceLanguage();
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

        // 4. Background fetch fresh models from Venice API
        veniceAPI.fetchModels().then(() => {
            this.chat.updateModelUI();
            this.chat.renderQuickFavorites();
        }).catch(err => {
            console.log('[App] Background model fetch:', err.message);
        });

        // 5. Check if API Key exists, if not show welcome banner
        const apiKey = await Settings.getApiKey();
        if (!apiKey) {
            this.showSetupNotice();
        }
    }

    applyTheme(theme) {
        if (theme === 'system') {
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
        } else {
            document.documentElement.setAttribute('data-theme', theme);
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

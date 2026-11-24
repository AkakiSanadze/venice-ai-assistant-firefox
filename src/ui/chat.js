/**
 * src/ui/chat.js
 * Unified, minimalist Chat Controller for Venice AI Assistant.
 * Coordinates chat lifecycle, streaming, reasoning accordion, inline images, and TTS.
 */

import { veniceAPI } from '../api/venice.js';
import { db } from '../storage/db.js';
import { Settings, Theme } from '../storage/settings.js';
import { modelRegistry } from '../models/registry.js';
import { PageReader } from '../context/page-reader.js';
import { DocumentReader } from '../context/document-reader.js';
import { Markdown } from './markdown.js';
import { createIcon, getBrandLogo } from './icons.js';
import { estimateTokens, calculateCostBreakdown, formatTokens, formatCost, formatSpeed, formatDuration } from '../utils/tokens.js';
import { PromptStorage } from '../storage/prompts.js';
import { ChainRunner, getWorkflows } from '../workflows/chain-runner.js';
import { runAgentTask } from '../agent/agent-engine.js';
import { ttsPlayer } from './tts-player.js';
import { t, getLanguage, subscribeLanguage } from '../i18n/translations.js';
import { CouncilEngine } from '../modes/council-engine.js';
import { DebateEngine } from '../modes/debate-engine.js';
import { getCouncilPreset, getDebatePreset } from '../modes/presets.js';

export const SUPPORTED_VOICE_LANGUAGES = [
    { code: 'ka-GE', label: 'KA', name: 'ქართული', flag: '🇬🇪', placeholder: 'გისმენთ... ისაუბრეთ ქართულად' },
    { code: 'en-US', label: 'EN', name: 'English (US)', flag: '🇺🇸', placeholder: 'Listening... Speak now' },
    { code: 'es-ES', label: 'ES', name: 'Español', flag: '🇪🇸', placeholder: 'Escuchando... Hable ahora' },
    { code: 'ru-RU', label: 'RU', name: 'Русский', flag: '🇷🇺', placeholder: 'Слушаю... Говорите сейчас' },
    { code: 'pt-BR', label: 'PT', name: 'Português', flag: '🇧🇷', placeholder: 'Ouvindo... Fale agora' },
    { code: 'zh-CN', label: 'ZH', name: '中文 (Mandarin)', flag: '🇨🇳', placeholder: '正在倾听... 请说话' },
    { code: 'hi-IN', label: 'HI', name: 'हिन्दी (Hindi)', flag: '🇮🇳', placeholder: 'सुन रहा हूँ... बोलिए' },
    { code: 'fr-FR', label: 'FR', name: 'Français', flag: '🇫🇷', placeholder: 'Écoute en cours... Parlez maintenant' },
    { code: 'ar-SA', label: 'AR', name: 'العربية (Arabic)', flag: '🇸🇦', placeholder: 'جاري الاستماع... تحدث الآن' }
];

export class ChatController {
    constructor({ onModelClick, onHistoryClick, onSettingsClick, onManageFavorites, onManagePrompts, onOpenImageStudio, onOpenWorkflows, onActivityComplete }) {
        this.onModelClick = onModelClick;
        this.onHistoryClick = onHistoryClick;
        this.onSettingsClick = onSettingsClick;
        this.onManageFavorites = onManageFavorites;
        this.onManagePrompts = onManagePrompts;
        this.onOpenImageStudio = onOpenImageStudio;
        this.onOpenWorkflows = onOpenWorkflows;
        this.onActivityComplete = onActivityComplete;

        this.currentConversation = null;
        this.currentModelId = 'deepseek-v4-flash';
        this.webSearchEnabled = false;
        this.isGenerating = false;
        this.isProcessing = false;
        this.pageContext = null;
        this.pageContextExplicitlyRemoved = false;
        this.attachedFiles = [];
        this.contextDebounceTimer = null;
        this._lastSaveTime = 0;
        this.recognition = null;
        this.isRecordingVoice = false;
        this.chainRunner = new ChainRunner(veniceAPI);
        this.isIncognito = false;
        this.incognitoShortcut = 'alt-shift-n';
        this.activeCostCurrency = 'USD';
        this.isAgentMode = false;
        this.agentAbortController = null;
        this.selectedSlashIndex = 0;

        // AI Council & AI Debate Engine State
        this.chatMode = 'standard'; // 'standard' | 'council' | 'debate'
        this.councilEngine = new CouncilEngine();
        this.debateEngine = new DebateEngine();
        this.councilPresetId = 'custom';
        this.debatePresetId = 'custom';
        this.debateRounds = 2;

        this.cacheDOM();
        this.bindEvents();
    }

    cacheDOM() {
        this.chatContainer = document.getElementById('chat-messages');
        this.emptyState = document.getElementById('empty-state');
        this.messageInput = document.getElementById('message-input');
        this.sendBtn = document.getElementById('send-btn');
        this.stopBtn = document.getElementById('stop-btn');
        this.attachBtn = document.getElementById('attach-btn');
        this.screenshotBtn = document.getElementById('screenshot-btn');
        this.voiceBtn = document.getElementById('voice-btn');
        this.voiceLangPopover = document.getElementById('voice-lang-popover');
        this.voiceLangList = document.getElementById('voice-lang-list');
        this.voiceLang = 'ka-GE';
        this.autoTTSBtn = document.getElementById('auto-tts-btn');
        this.autoReadTTS = false;
        this.showSuggestedQuestions = true;
        this.imageStudioBtn = document.getElementById('image-studio-btn');
        this.fileInput = document.getElementById('file-upload-input');
        this.contextBar = document.getElementById('smart-context-bar');
        this.activeModelPill = document.getElementById('active-model-pill');
        this.modelIconEl = this.activeModelPill?.querySelector('.model-pill-icon');
        this.modelNameEl = document.getElementById('active-model-name');
        this.modelPrivacyEl = document.getElementById('active-model-privacy');
        this.modelBadgeEl = document.getElementById('active-model-badge');
        this.quickFavoritesEl = document.getElementById('quick-favorites-bar');
        this.webSearchBtn = document.getElementById('web-search-toggle');
        this.agentModeBtn = document.getElementById('agent-mode-toggle');
        this.newChatBtn = document.getElementById('new-chat-btn');
        this.newChatMenu = document.getElementById('new-chat-menu');
        this.menuNewNormalChat = document.getElementById('menu-new-normal-chat');
        this.menuNewIncognitoChat = document.getElementById('menu-new-incognito-chat');
        this.menuIncognitoTitle = document.getElementById('menu-incognito-title');
        this.menuIncognitoSub = document.getElementById('menu-incognito-sub');
        this.exportChatBtn = document.getElementById('export-chat-btn');
        this.exportDropdown = document.getElementById('export-dropdown');
        this.saveToHistoryItem = document.getElementById('save-to-history-item');
        this.historyBtn = document.getElementById('history-btn');
        this.settingsBtn = document.getElementById('settings-btn');
        this.slashMenu = document.getElementById('slash-commands-menu');
        this.closeSlashMenuBtn = document.getElementById('close-slash-menu-btn');
        this.multiTabPopover = document.getElementById('multi-tab-popover');
        this.multiTabList = document.getElementById('multi-tab-list');
        this.closeMultiTabBtn = document.getElementById('close-multi-tab-btn');
        this.attachSelectedTabsBtn = document.getElementById('btn-attach-selected-tabs');

        // Prompt Toolbar DOM Elements
        this.promptToolbarContainer = document.getElementById('prompt-toolbar-container');
        this.promptButtonsContainer = document.getElementById('prompt-buttons-container');
        this.managePromptsBtn = document.getElementById('manage-prompts-btn');

        // Context Meter DOM Elements
        this.contextMeter = document.getElementById('chat-context-meter');
        this.meterUsedEl = document.getElementById('meter-used');
        this.meterTotalEl = document.getElementById('meter-total');
        this.meterPercentEl = document.getElementById('meter-percent');
        this.meterBarFill = document.getElementById('meter-bar-fill');
        this.breakdownPopover = document.getElementById('context-breakdown-popover');
        this.closeBreakdownBtn = document.getElementById('close-breakdown-btn');
        this.bdMessagesTokens = document.getElementById('bd-messages-tokens');
        this.bdPageTokens = document.getElementById('bd-page-tokens');
        this.bdFilesTokens = document.getElementById('bd-files-tokens');
        this.bdSystemTokens = document.getElementById('bd-system-tokens');
        this.bdInputTokens = document.getElementById('bd-input-tokens');
        this.bdTotalTokens = document.getElementById('bd-total-tokens');
        this.bdRemainingTokens = document.getElementById('bd-remaining-tokens');

        // TTS Player DOM Element
        this.ttsPlayerBar = document.getElementById('tts-audio-player');
        if (this.ttsPlayerBar) {
            ttsPlayer.init(this.ttsPlayerBar);
        }

        // Council & Debate Mode Elements
        this.modeSelectorBar = document.getElementById('chat-mode-selector-bar');
        this.modeTabStandard = document.getElementById('mode-tab-standard');
        this.modeTabCouncil = document.getElementById('mode-tab-council');
        this.modeTabDebate = document.getElementById('mode-tab-debate');
        this.councilConfigBar = document.getElementById('council-config-bar');
        this.councilPresetSelect = document.getElementById('council-preset-select');
        this.btnConfigureCouncil = document.getElementById('btn-configure-council');
        this.councilMembersPreview = document.getElementById('council-members-preview');
        this.debateConfigBar = document.getElementById('debate-config-bar');
        this.debatePresetSelect = document.getElementById('debate-preset-select');
        this.btnConfigureDebate = document.getElementById('btn-configure-debate');
        this.debateRoundsSelect = document.getElementById('debate-rounds-select');
        this.debateDebatersPreview = document.getElementById('debate-debaters-preview');
    }

    bindEvents() {
        // Model Pill click -> open model switcher
        this.activeModelPill.onclick = () => {
            if (this.onModelClick) this.onModelClick(this.currentModelId);
        };

        // Header buttons
        this.newChatBtn.onclick = () => {
            if (this.newChatMenu && !this.newChatMenu.classList.contains('hidden')) {
                this.newChatMenu.classList.add('hidden');
            }
            if (this.isIncognito) {
                this.exitIncognitoChat();
            } else {
                this.startNewChat();
            }
        };

        // Right-click contextmenu on New Chat -> reveals mini dropdown menu (0px interface space)
        this.newChatBtn.oncontextmenu = (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.toggleNewChatMenu();
        };

        // Long press on New Chat -> reveals mini dropdown menu
        let newChatPressTimer = null;
        this.newChatBtn.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            newChatPressTimer = setTimeout(() => {
                this.toggleNewChatMenu();
                newChatPressTimer = null;
            }, 450);
        });
        const cancelNewChatPress = () => {
            if (newChatPressTimer) {
                clearTimeout(newChatPressTimer);
                newChatPressTimer = null;
            }
        };
        this.newChatBtn.addEventListener('mouseup', cancelNewChatPress);
        this.newChatBtn.addEventListener('mouseleave', cancelNewChatPress);

        if (this.menuNewNormalChat) {
            this.menuNewNormalChat.onclick = () => {
                this.newChatMenu?.classList.add('hidden');
                if (this.isIncognito) {
                    this.exitIncognitoChat();
                } else {
                    this.startNewChat();
                }
            };
        }

        if (this.menuNewIncognitoChat) {
            this.menuNewIncognitoChat.onclick = () => {
                this.newChatMenu?.classList.add('hidden');
                this.startIncognitoChat();
            };
        }

        document.addEventListener('click', (e) => {
            if (this.newChatMenu && !this.newChatMenu.classList.contains('hidden')) {
                if (!this.newChatMenu.contains(e.target) && e.target !== this.newChatBtn && !this.newChatBtn.contains(e.target)) {
                    this.newChatMenu.classList.add('hidden');
                }
            }
        });

        this.historyBtn.onclick = () => {
            if (this.onHistoryClick) this.onHistoryClick();
        };
        this.settingsBtn.onclick = () => {
            if (this.onSettingsClick) this.onSettingsClick();
        };

        // Manage Prompts button
        if (this.managePromptsBtn) {
            this.managePromptsBtn.onclick = () => {
                if (this.onManagePrompts) this.onManagePrompts();
            };
        }

        // Web search toggle
        this.webSearchBtn.onclick = () => {
            this.webSearchEnabled = !this.webSearchEnabled;
            this.updateWebSearchUI();
            Settings.update({ webSearchEnabled: this.webSearchEnabled });
        };

        // Agent Mode toggle
        if (this.agentModeBtn) {
            this.agentModeBtn.onclick = () => {
                this.toggleAgentMode();
            };
        }

        // Send & Stop
        this.sendBtn.onclick = () => this.handleSend();
        this.stopBtn.onclick = () => this.stopGeneration();

        // Chat Mode Selector (Standard / Council / Debate)
        if (this.modeTabStandard) this.modeTabStandard.onclick = () => {
            this.setMode('standard');
            this.messageInput.focus();
        };
        if (this.modeTabCouncil) this.modeTabCouncil.onclick = () => {
            const currentVal = (this.messageInput.value || '').trim();
            if (currentVal === t('prompts.debate') || currentVal === t('prompts.council')) {
                this.messageInput.value = '';
            }
            this.setMode('council');
            this.messageInput.focus();
        };
        if (this.modeTabDebate) this.modeTabDebate.onclick = () => {
            const currentVal = (this.messageInput.value || '').trim();
            if (currentVal === t('prompts.debate') || currentVal === t('prompts.council')) {
                this.messageInput.value = '';
            }
            this.setMode('debate');
            this.messageInput.focus();
        };

        // Mode preset dropdowns
        if (this.councilPresetSelect) {
            this.councilPresetSelect.onchange = async (e) => {
                this.councilPresetId = e.target.value;
                await Settings.update({ councilActivePreset: this.councilPresetId });
                await this.renderCouncilPreview();
            };
        }
        if (this.btnConfigureCouncil) {
            this.btnConfigureCouncil.onclick = async () => {
                this.councilPresetId = 'custom';
                if (this.councilPresetSelect) this.councilPresetSelect.value = 'custom';
                await Settings.update({ councilActivePreset: 'custom' });
                await this.renderCouncilPreview();
                if (this.onSettingsClick) this.onSettingsClick('#setting-group-council');
            };
        }
        if (this.debatePresetSelect) {
            this.debatePresetSelect.onchange = async (e) => {
                this.debatePresetId = e.target.value;
                await Settings.update({ debateActivePreset: this.debatePresetId });
                await this.renderDebatePreview();
            };
        }
        if (this.btnConfigureDebate) {
            this.btnConfigureDebate.onclick = async () => {
                this.debatePresetId = 'custom';
                if (this.debatePresetSelect) this.debatePresetSelect.value = 'custom';
                await Settings.update({ debateActivePreset: 'custom' });
                await this.renderDebatePreview();
                if (this.onSettingsClick) this.onSettingsClick('#setting-group-debate');
            };
        }
        if (this.debateRoundsSelect) {
            this.debateRoundsSelect.onchange = (e) => {
                this.debateRounds = parseInt(e.target.value, 10) || 2;
            };
        }

        // Inline Session Controls & YouTube Timestamp Click Delegation on chatContainer
        if (this.chatContainer) {
            this.chatContainer.addEventListener('click', async (e) => {
                const sessionBtn = e.target.closest('.session-ctrl-btn');
                if (sessionBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    const action = sessionBtn.dataset.action;
                    if (action === 'pause-debate') {
                        if (this.debateEngine) {
                            if (this.debateEngine.isPaused) {
                                this.debateEngine.resume();
                                sessionBtn.textContent = `⏸️ ${t('modes.pause')}`;
                            } else {
                                this.debateEngine.pause();
                                sessionBtn.textContent = `▶️ ${t('modes.resume')}`;
                            }
                        }
                    } else if (action === 'step-debate') {
                        if (this.debateEngine) {
                            this.debateEngine.step();
                            const controlsWrap = sessionBtn.closest('.session-inline-controls');
                            const pauseBtn = controlsWrap?.querySelector('[data-action="pause-debate"]');
                            if (pauseBtn) {
                                pauseBtn.textContent = `▶️ ${t('modes.resume')}`;
                            }
                        }
                    } else if (action === 'stop-debate' || action === 'stop-council') {
                        this.stopGeneration();
                    }
                    return;
                }

                const btn = e.target.closest('.yt-timestamp-btn');
                if (!btn) return;
                e.preventDefault();
                e.stopPropagation();

                const seconds = parseFloat(btn.dataset.time);
                if (isNaN(seconds) || seconds < 0) return;

                if (typeof chrome !== 'undefined' && chrome.tabs && chrome.scripting) {
                    try {
                        const tabs = await new Promise(res => chrome.tabs.query({ active: true, currentWindow: true }, res));
                        const activeTab = tabs && tabs[0];
                        if (activeTab && activeTab.id && activeTab.url && (activeTab.url.includes('youtube.com') || activeTab.url.includes('youtu.be'))) {
                            await chrome.scripting.executeScript({
                                target: { tabId: activeTab.id },
                                world: 'MAIN',
                                func: (targetSeconds) => {
                                    const moviePlayer = document.querySelector('#movie_player');
                                    if (moviePlayer && typeof moviePlayer.seekTo === 'function') {
                                        moviePlayer.seekTo(targetSeconds, true);
                                        if (typeof moviePlayer.playVideo === 'function') {
                                            moviePlayer.playVideo();
                                        }
                                        return true;
                                    }
                                    const video = document.querySelector('video');
                                    if (video) {
                                        video.currentTime = targetSeconds;
                                        video.play();
                                        return true;
                                    }
                                    return false;
                                },
                                args: [seconds]
                            });

                            btn.classList.add('yt-timestamp-active');
                            setTimeout(() => btn.classList.remove('yt-timestamp-active'), 1200);
                        }
                    } catch (seekErr) {
                        console.warn('[Chat] YouTube timestamp seek error:', seekErr);
                    }
                }
            });
        }

        // Input keydown
        this.messageInput.addEventListener('keydown', (e) => {
            // When slash menu is open, handle Arrow navigation and Enter selection
            if (this.slashMenu && !this.slashMenu.classList.contains('hidden')) {
                const visibleItems = Array.from(this.slashMenu.querySelectorAll('.slash-item')).filter(el => el.style.display !== 'none');
                if (visibleItems.length > 0) {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        this.selectedSlashIndex = (this.selectedSlashIndex + 1) % visibleItems.length;
                        this.updateSlashMenuSelection(visibleItems);
                        return;
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        this.selectedSlashIndex = (this.selectedSlashIndex - 1 + visibleItems.length) % visibleItems.length;
                        this.updateSlashMenuSelection(visibleItems);
                        return;
                    } else if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
                        e.preventDefault();
                        const selectedItem = visibleItems[this.selectedSlashIndex] || visibleItems[0];
                        if (selectedItem) {
                            selectedItem.click();
                        }
                        return;
                    }
                }
            }

            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSend();
            } else if (e.key === 'Escape' && this.slashMenu) {
                this.slashMenu.classList.add('hidden');
            }
        });

        // Auto-expand textarea & update context length estimate
        this.messageInput.addEventListener('input', () => {
            this.messageInput.style.height = 'auto';
            this.messageInput.style.height = Math.min(this.messageInput.scrollHeight, 180) + 'px';
            this.handleSlashCommandsCheck();

            // Debounced context meter update as user types
            clearTimeout(this.contextDebounceTimer);
            this.contextDebounceTimer = setTimeout(() => this.updateContextMeter(), 250);
        });

        // Context Meter click -> toggle breakdown popover
        if (this.contextMeter) {
            this.contextMeter.onclick = (e) => {
                e.stopPropagation();
                if (this.breakdownPopover) {
                    this.breakdownPopover.classList.toggle('hidden');
                }
            };
        }

        // Close breakdown popover
        if (this.closeBreakdownBtn) {
            this.closeBreakdownBtn.onclick = (e) => {
                e.stopPropagation();
                if (this.breakdownPopover) {
                    this.breakdownPopover.classList.add('hidden');
                }
            };
        }

        // Close slash commands menu via button
        if (this.closeSlashMenuBtn) {
            this.closeSlashMenuBtn.onclick = (e) => {
                e.stopPropagation();
                if (this.slashMenu) {
                    this.slashMenu.classList.add('hidden');
                }
            };
        }

        // Close popovers and slash menu when clicking outside
        document.addEventListener('click', (e) => {
            if (this.breakdownPopover && !this.breakdownPopover.classList.contains('hidden')) {
                if (!this.breakdownPopover.contains(e.target) && (!this.contextMeter || !this.contextMeter.contains(e.target))) {
                    this.breakdownPopover.classList.add('hidden');
                }
            }
            if (this.slashMenu && !this.slashMenu.classList.contains('hidden')) {
                if (!this.slashMenu.contains(e.target) && e.target !== this.messageInput) {
                    this.slashMenu.classList.add('hidden');
                }
            }
            if (this.voiceLangPopover && !this.voiceLangPopover.classList.contains('hidden')) {
                if (!this.voiceLangPopover.contains(e.target) && (!this.voiceBtn || !this.voiceBtn.contains(e.target))) {
                    this.voiceLangPopover.classList.add('hidden');
                }
            }
        });

        // Global Keyboard Shortcuts (Cmd/Ctrl + N, M, Shift+S, Shift+C, Escape)
        document.addEventListener('keydown', (e) => {
            const isMetaOrCtrl = e.metaKey || e.ctrlKey;

            const isAlt = e.altKey;
            const keyLower = e.key.toLowerCase();

            // Incognito Mode Shortcut (customizable, defaults to Alt/Option + Shift + N)
            if (this.matchesIncognitoShortcut(e)) {
                e.preventDefault();
                this.startIncognitoChat();
                return;
            }

            // Alt/Option + N (or Cmd/Ctrl + N fallback): New Chat
            if ((isAlt && !e.shiftKey && keyLower === 'n') || (isMetaOrCtrl && !e.shiftKey && !e.altKey && keyLower === 'n')) {
                e.preventDefault();
                if (this.isIncognito) {
                    this.exitIncognitoChat();
                } else {
                    this.startNewChat();
                }
                return;
            }

            // Alt/Option + S (or Cmd/Ctrl + Shift + S fallback): Capture Tab Screenshot
            if ((isAlt && keyLower === 's') || (isMetaOrCtrl && e.shiftKey && keyLower === 's')) {
                e.preventDefault();
                this.captureTabScreenshot();
                return;
            }

            // Alt/Option + C (or Cmd/Ctrl + Shift + C fallback): Copy last assistant response
            if ((isAlt && keyLower === 'c') || (isMetaOrCtrl && e.shiftKey && keyLower === 'c')) {
                e.preventDefault();
                this.copyLastResponse();
                return;
            }

            // Zoom font shortcuts: Alt/Option + (+/=) or Cmd/Ctrl + Shift + (+/=)
            if (((isAlt || isMetaOrCtrl) && (e.key === '+' || e.key === '='))) {
                e.preventDefault();
                this.adjustFontSize(1);
                return;
            }

            // Decrease font size: Alt/Option + (-/_) or Cmd/Ctrl + Shift + (-/_)
            if (((isAlt || isMetaOrCtrl) && (e.key === '-' || e.key === '_'))) {
                e.preventDefault();
                this.adjustFontSize(-1);
                return;
            }

            // Reset font size: Alt/Option + 0 or Cmd/Ctrl + Shift + 0
            if (((isAlt || isMetaOrCtrl) && (e.key === '0' || e.key === ')'))) {
                e.preventDefault();
                this.resetFontSize();
                return;
            }

            // Alt/Option + T (or Cmd/Ctrl + Shift + T fallback): Cycle Appearance Theme
            if ((isAlt && keyLower === 't') || (isMetaOrCtrl && e.shiftKey && keyLower === 't')) {
                e.preventDefault();
                this.cycleTheme();
                return;
            }

            // Escape key dismisses menus, popovers, and aborts generation
            if (e.key === 'Escape' && !e.defaultPrevented) {
                if (this.isGenerating || this.isProcessing) {
                    this.stopGeneration();
                }
                if (this.newChatMenu && !this.newChatMenu.classList.contains('hidden')) {
                    this.newChatMenu.classList.add('hidden');
                }
                if (this.exportDropdown && !this.exportDropdown.classList.contains('hidden')) {
                    this.exportDropdown.classList.add('hidden');
                }
                if (this.slashMenu && !this.slashMenu.classList.contains('hidden')) {
                    this.slashMenu.classList.add('hidden');
                }
                if (this.breakdownPopover && !this.breakdownPopover.classList.contains('hidden')) {
                    this.breakdownPopover.classList.add('hidden');
                }
                if (this.multiTabPopover && !this.multiTabPopover.classList.contains('hidden')) {
                    this.multiTabPopover.classList.add('hidden');
                }
            }
        });

        // Multi-Tab Popover buttons
        if (this.closeMultiTabBtn) {
            this.closeMultiTabBtn.onclick = () => {
                this.multiTabPopover?.classList.add('hidden');
            };
        }
        if (this.attachSelectedTabsBtn) {
            this.attachSelectedTabsBtn.onclick = () => this.attachSelectedTabs();
        }

        // Export & Share dropdown
        if (this.exportChatBtn && this.exportDropdown) {
            this.exportChatBtn.onclick = (e) => {
                e.stopPropagation();
                if (this.saveToHistoryItem) {
                    if (this.isIncognito) {
                        this.saveToHistoryItem.classList.remove('hidden');
                    } else {
                        this.saveToHistoryItem.classList.add('hidden');
                    }
                }
                this.exportDropdown.classList.toggle('hidden');
            };

            document.addEventListener('click', (e) => {
                if (this.exportDropdown && !this.exportDropdown.classList.contains('hidden')) {
                    if (!this.exportDropdown.contains(e.target) && e.target !== this.exportChatBtn && !this.exportChatBtn.contains(e.target)) {
                        this.exportDropdown.classList.add('hidden');
                    }
                }
            });

            this.exportDropdown.querySelectorAll('.export-dropdown-item').forEach(item => {
                item.onclick = async () => {
                    const format = item.dataset.format;
                    this.exportDropdown.classList.add('hidden');
                    await this.exportCurrentChat(format);
                };
            });
        }

        // Screenshot button
        if (this.screenshotBtn) {
            this.screenshotBtn.onclick = () => this.captureTabScreenshot();
        }

        // Voice typing dictation button (left click = dictate, right click = select language)
        if (this.voiceBtn) {
            this.voiceBtn.onclick = () => this.toggleVoiceInput();
            this.voiceBtn.oncontextmenu = (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleVoiceLangPopover();
            };
        }

        // Auto-TTS toggle button
        if (this.autoTTSBtn) {
            this.autoTTSBtn.onclick = () => this.toggleAutoReadTTS();
        }

        // Listen for microphone permission granted from helper tab
        try {
            chrome.runtime?.onMessage?.addListener((msg) => {
                if (msg && msg.type === 'MIC_PERMISSION_GRANTED') {
                    this.showToast('Microphone access granted! Starting voice typing...', 'success');
                    setTimeout(() => {
                        if (!this.isRecordingVoice) {
                            this.toggleVoiceInput();
                        }
                    }, 400);
                }
            });
        } catch (e) {
            // Ignore if runtime is unavailable
        }

        // Scrolling message container dismisses floating slash menu
        if (this.chatContainer) {
            this.chatContainer.addEventListener('scroll', () => {
                if (this.slashMenu && !this.slashMenu.classList.contains('hidden')) {
                    this.slashMenu.classList.add('hidden');
                }
            }, { passive: true });
        }

        // File attachment
        this.attachBtn.onclick = () => this.fileInput.click();
        this.fileInput.onchange = (e) => {
            const files = Array.from(e.target.files || []);
            this.handleAttachedFiles(files);
            this.fileInput.value = '';
        };

        // Image Studio button
        if (this.imageStudioBtn) {
            this.imageStudioBtn.onclick = () => {
                if (this.onOpenImageStudio) {
                    this.onOpenImageStudio();
                } else {
                    this.messageInput.value = '/image ';
                    this.messageInput.focus();
                }
            };
        }

        // Drag and drop onto chat or input area
        window.addEventListener('dragover', (e) => e.preventDefault());
        window.addEventListener('drop', (e) => {
            e.preventDefault();
            if (e.dataTransfer?.files?.length > 0) {
                this.handleAttachedFiles(Array.from(e.dataTransfer.files));
            }
        });

        // Empty state suggestion chips
        document.querySelectorAll('.suggestion-pill').forEach(pill => {
            pill.onclick = () => {
                const action = pill.dataset.action;
                if (action === 'summarize') {
                    this.pageContextExplicitlyRemoved = false;
                    this.messageInput.value = t('prompts.summarize');
                    this.handleSend();
                } else if (action === 'image') {
                    if (this.onOpenImageStudio) {
                        this.onOpenImageStudio();
                    } else {
                        this.messageInput.value = '/image ';
                        this.messageInput.focus();
                    }
                } else if (action === 'code') {
                    this.messageInput.value = t('prompts.code');
                    this.handleSend();
                } else if (action === 'factcheck') {
                    this.pageContextExplicitlyRemoved = false;
                    this.runWorkflow('deep-research');
                } else if (action === 'council') {
                    const hasContext = !!(this.pageContext && this.pageContext.available && this.pageContext.content) || (this.attachedFiles && this.attachedFiles.length > 0);
                    this.setMode('council');
                    if (!hasContext) {
                        this.messageInput.value = '';
                        this.messageInput.focus();
                        this.showToast(getLanguage() === 'ka' ? 'გთხოვთ ჩაწეროთ საკითხი კონსილიუმისთვის ან გახსნათ ვებგვერდი' : 'Please enter a topic for the council or open a webpage', 'info');
                        return;
                    }
                    this.pageContextExplicitlyRemoved = false;
                    this.messageInput.value = t('prompts.council');
                    this.handleSend();
                } else if (action === 'debate') {
                    const hasContext = !!(this.pageContext && this.pageContext.available && this.pageContext.content) || (this.attachedFiles && this.attachedFiles.length > 0);
                    this.setMode('debate');
                    if (!hasContext) {
                        this.messageInput.value = '';
                        this.messageInput.focus();
                        this.showToast(getLanguage() === 'ka' ? 'გთხოვთ ჩაწეროთ სადებატო თემა ან გახსნათ ვებგვერდი' : 'Please enter a topic for the debate or open a webpage', 'info');
                        return;
                    }
                    this.pageContextExplicitlyRemoved = false;
                    this.messageInput.value = t('prompts.debate');
                    this.handleSend();
                }
            };
        });

        // Slash command clicks
        if (this.slashMenu) {
            this.slashMenu.querySelectorAll('.slash-item').forEach(item => {
                item.onclick = () => {
                    const cmd = item.dataset.cmd;
                    if (cmd === '/summary') {
                        this.pageContextExplicitlyRemoved = false;
                    }
                    this.applySlashCommand(cmd);
                };
            });
        }

        // Auto-save active conversation on sidebar close / page unload (skipped in incognito)
        window.addEventListener('pagehide', () => {
            if (this.currentConversation && this.currentConversation.messages && this.currentConversation.messages.length > 0) {
                const lastMsg = this.currentConversation.messages[this.currentConversation.messages.length - 1];
                if (lastMsg && lastMsg.statusText) {
                    delete lastMsg.statusText;
                }
                if (!this.isIncognito) {
                    db.saveConversation(this.currentConversation).catch(() => {});
                }
            }
        });
    }

    async init() {
        const settings = await Settings.getAll();
        this.currentModelId = (settings.defaultModel && settings.defaultModel !== 'undefined' && settings.defaultModel !== 'null') ? settings.defaultModel : 'deepseek-v4-flash';
        this.webSearchEnabled = !!settings.webSearchEnabled;
        this.incognitoShortcut = settings.incognitoShortcut || 'alt-shift-n';
        this.updateNewChatMenuLabels();
        this.updateWebSearchUI();
        this.updateModelUI();
        this.renderQuickFavorites();

        this.councilPresetId = settings.councilActivePreset || 'custom';
        this.debatePresetId = settings.debateActivePreset || 'custom';
        if (this.councilPresetSelect) this.councilPresetSelect.value = this.councilPresetId;
        if (this.debatePresetSelect) this.debatePresetSelect.value = this.debatePresetId;
        await this.renderCouncilPreview();
        await this.renderDebatePreview();
        await this.renderPromptButtons();
        this.voiceLang = settings.voiceLang || 'ka-GE';
        this.updateVoiceLangUI();
        this.autoReadTTS = Boolean(settings.autoReadTTS);
        this.updateAutoTTSUI();
        this.showSuggestedQuestions = settings.showSuggestedQuestions !== false;
        this.activeCostCurrency = await this.resolveActiveCurrency();

        // Check for active tab context automatically
        this.refreshPageContext();

        // Listen for tab switches and page navigation to keep context fresh
        if (typeof chrome !== 'undefined' && chrome.tabs) {
            chrome.tabs.onActivated?.addListener(() => {
                if (!this.pageContextExplicitlyRemoved) {
                    this.refreshPageContext();
                }
            });
            chrome.tabs.onUpdated?.addListener((tabId, changeInfo) => {
                const isUrlChange = !!changeInfo.url;
                const isComplete = changeInfo.status === 'complete';
                if (isUrlChange || isComplete) {
                    if (isUrlChange) {
                        this.pageContextExplicitlyRemoved = false;
                    }
                    if (!this.pageContextExplicitlyRemoved) {
                        this.refreshPageContext();
                    }
                }
            });
        }

        // Check for pending context menu actions from right-click
        this.checkPendingContextAction();
        if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
            chrome.storage.onChanged.addListener((changes, area) => {
                if (area === 'local') {
                    if (changes.pendingContextAction?.newValue) {
                        this.handleContextAction(changes.pendingContextAction.newValue);
                    }
                    if (changes.venice_settings_v3?.newValue) {
                        const newSettings = changes.venice_settings_v3.newValue;
                        if (newSettings.incognitoShortcut) {
                            this.incognitoShortcut = newSettings.incognitoShortcut;
                            this.updateNewChatMenuLabels();
                        }
                    }
                }
            });
        }

        // Subscribe to interface language changes
        subscribeLanguage(() => {
            this.renderMessages();
            this.renderQuickFavorites();
            this.renderPromptButtons();
            this.updateContextBar();
            this.updateWebSearchUI();
            this.updateIncognitoUI(this.isIncognito);
            this.updateNewChatMenuLabels();
        });

        // Restore last active conversation or start fresh
        await this.restoreActiveOrNewChat();
    }

    async checkPendingContextAction() {
        if (typeof chrome === 'undefined' || !chrome.storage?.local) return;
        try {
            const data = await chrome.storage.local.get('pendingContextAction');
            if (data && data.pendingContextAction) {
                if (Date.now() - (data.pendingContextAction.timestamp || 0) < 15000) {
                    await this.handleContextAction(data.pendingContextAction);
                } else {
                    await chrome.storage.local.remove('pendingContextAction');
                }
            }
        } catch (e) {
            console.warn('[ChatController] checkPendingContextAction error:', e);
        }
    }

    async handleContextAction(actionData) {
        if (!actionData || (!actionData.prompt && !actionData.selectionText)) return;
        await chrome.storage.local.remove('pendingContextAction');

        let promptToInsert = actionData.prompt;
        if (actionData.action && actionData.selectionText) {
            let prefix = '';
            switch (actionData.action) {
                case 'venice-summarize':
                    prefix = t('prompts.contextSummarize');
                    break;
                case 'venice-explain':
                    prefix = t('prompts.contextExplain');
                    break;
                case 'venice-translate':
                    prefix = t('prompts.contextTranslate');
                    break;
                case 'venice-factcheck':
                    prefix = t('prompts.contextFactcheck');
                    break;
            }
            if (prefix) {
                promptToInsert = `${prefix}"${actionData.selectionText}"`;
            }
        }

        // Fill the input only - do not auto-send. The user reviews and presses
        // Send explicitly.
        if (this.messageInput.value.trim()) {
            this.messageInput.value += `\n\n${promptToInsert}`;
        } else {
            this.messageInput.value = promptToInsert;
        }
        this.messageInput.dispatchEvent(new Event('input', { bubbles: true }));
        this.messageInput.focus();
    }

    async restoreActiveOrNewChat() {
        try {
            const activeId = await Settings.getActiveConversationId();

            if (activeId === 'new') {
                await this.startNewChat(false);
                return;
            }

            if (activeId) {
                const conv = await db.getConversation(activeId);
                if (conv && conv.messages && conv.messages.length > 0) {
                    await this.loadConversation(conv);
                    return;
                }
            }

            // Fallback: restore the most recent conversation from DB if any exists
            const recentList = await db.getConversationList(1);
            if (recentList && recentList.length > 0) {
                const recentConv = await db.getConversation(recentList[0].id);
                if (recentConv && recentConv.messages && recentConv.messages.length > 0) {
                    await this.loadConversation(recentConv);
                    return;
                }
            }
        } catch (e) {
            console.warn('[ChatController] Error restoring conversation:', e);
        }

        // Default to clean new chat
        await this.startNewChat(false);
    }

    updateContextBar() {
        this.renderContextBar();
    }

    async refreshPageContext(options = {}) {
        try {
            const forceRefresh = !!options.forceRefresh;
            const showFeedback = !!options.showFeedback;
            const context = await PageReader.extractContext({ 
                forceRefresh, 
                autoOpenTranscript: options.autoOpenTranscript !== false 
            });

            if (context && context.available) {
                this.pageContext = context;
                this.renderContextBar();
                if (showFeedback) {
                    if (context.type === 'youtube') {
                        if (context.hasTranscript) {
                            this.showToast(t('chat.toastTranscriptRefreshed'), 'success');
                        } else {
                            this.showToast(t('chat.toastNoTranscript'), 'info');
                        }
                    } else {
                        this.showToast(t('chat.toastPageRefreshed'), 'success');
                    }
                }
            } else {
                this.pageContext = null;
                this.renderContextBar();
                if (showFeedback) {
                    this.showToast(t('chat.toastContextRefreshFailed'), 'warning');
                }
            }
        } catch (e) {
            console.warn('[ChatController] refreshPageContext error:', e);
            this.pageContext = null;
            this.renderContextBar();
            if (options?.showFeedback) {
                this.showToast(t('chat.toastContextRefreshFailed'), 'warning');
            }
        }
    }

    renderContextBar() {
        if (!this.contextBar) return;

        const hasPage = this.pageContext && this.pageContext.available;
        const hasFiles = this.attachedFiles.length > 0;

        if (!hasPage && !hasFiles) {
            this.contextBar.innerHTML = '';
            this.contextBar.classList.add('hidden');
            return;
        }

        this.contextBar.classList.remove('hidden');
        let html = '';

        if (hasPage) {
            const isYTWithoutTranscript = this.pageContext.type === 'youtube' && !this.pageContext.hasTranscript;
            const openTranscriptTitle = t('chat.openTranscript');
            const openTranscriptText = t('chat.openTranscript');
            const refreshTitle = t('chat.refreshPageContext');
            const detachTitle = getLanguage() === 'ka' ? 'გვერდის კონტექსტის მოხსნა' : 'Detach page context';
            html += `
                <div class="context-pill page-pill ${isYTWithoutTranscript ? 'yt-pill-pending' : ''}">
                    <span class="pill-text">${this.escape(this.pageContext.summary)}</span>
                    ${isYTWithoutTranscript ? `<button class="pill-action-link" id="btn-manual-open-transcript" title="${openTranscriptTitle}">📖 ${openTranscriptText}</button>` : ''}
                    <button class="pill-refresh-btn" id="refresh-page-context" title="${refreshTitle}">
                        ${createIcon('refresh', 12)}
                    </button>
                    <button class="pill-remove-btn" id="remove-page-context" title="${detachTitle}">
                        ${createIcon('x', 13)}
                    </button>
                </div>
            `;
        }

        const removeFileTitle = getLanguage() === 'ka' ? 'ფაილის წაშლა' : 'Remove file';
        for (let i = 0; i < this.attachedFiles.length; i++) {
            const f = this.attachedFiles[i];
            const thumbHtml = (f.type === 'image' && f.dataUrl)
                ? `<img src="${f.dataUrl}" alt="thumb" class="pill-thumb" />`
                : '';
            html += `
                <div class="context-pill file-pill">
                    ${thumbHtml}
                    <span class="pill-text">${this.escape(f.summary || f.name)}</span>
                    <button class="pill-remove-btn" data-file-idx="${i}" title="${removeFileTitle}">
                        ${createIcon('x', 13)}
                    </button>
                </div>
            `;
        }

        const addTabTitle = getLanguage() === 'ka' ? 'სხვა ღია ჩანართის მიმაგრება' : 'Attach another open tab to compare';
        const addTabText = getLanguage() === 'ka' ? 'ჩანართის დამატება' : 'Add Tab';
        html += `
            <button class="context-pill add-tab-pill" id="open-tab-picker-btn" title="${addTabTitle}">
                ${createIcon('plus', 11)}
                <span>${addTabText}</span>
            </button>
        `;

        this.contextBar.innerHTML = html;

        // Bind open multi tab picker
        const openTabPickerBtn = this.contextBar.querySelector('#open-tab-picker-btn');
        if (openTabPickerBtn) {
            openTabPickerBtn.onclick = () => this.openMultiTabPicker();
        }

        // Bind refresh page context button with spinning animation & feedback
        const refreshPageBtn = this.contextBar.querySelector('#refresh-page-context');
        if (refreshPageBtn) {
            refreshPageBtn.onclick = async () => {
                refreshPageBtn.classList.add('spinning');
                refreshPageBtn.disabled = true;
                try {
                    await this.refreshPageContext({ forceRefresh: true, showFeedback: true });
                } finally {
                    refreshPageBtn?.classList.remove('spinning');
                    if (refreshPageBtn) refreshPageBtn.disabled = false;
                }
            };
        }

        // Bind manual open transcript button
        const openYTBtn = this.contextBar.querySelector('#btn-manual-open-transcript');
        if (openYTBtn) {
            openYTBtn.onclick = async () => {
                openYTBtn.textContent = `⏳ ${t('chat.openTranscriptLoading')}`;
                openYTBtn.disabled = true;
                try {
                    const fresh = await PageReader.extractContext({ forceRefresh: true, autoOpenTranscript: true });
                    if (fresh && fresh.available) {
                        this.pageContext = fresh;
                        this.renderContextBar();
                        if (fresh.hasTranscript) {
                            this.showToast(t('chat.toastTranscriptLoaded'), 'success');
                        } else {
                            this.showToast(t('chat.toastNoTranscript'), 'info');
                        }
                    } else {
                        this.showToast(t('chat.toastNoTranscript'), 'info');
                        openYTBtn.textContent = `📖 ${t('chat.openTranscript')}`;
                        openYTBtn.disabled = false;
                    }
                } catch (err) {
                    this.showToast(t('chat.toastNoTranscript'), 'info');
                    openYTBtn.textContent = `📖 ${t('chat.openTranscript')}`;
                    openYTBtn.disabled = false;
                }
            };
        }

        // Bind remove actions
        const removePageBtn = this.contextBar.querySelector('#remove-page-context');
        if (removePageBtn) {
            removePageBtn.onclick = () => {
                this.pageContext = null;
                this.pageContextExplicitlyRemoved = true;
                this.renderContextBar();
            };
        }

        this.contextBar.querySelectorAll('[data-file-idx]').forEach(btn => {
            btn.onclick = () => {
                const idx = Number(btn.dataset.fileIdx);
                this.attachedFiles.splice(idx, 1);
                this.renderContextBar();
            };
        });

        this.updateContextMeter();
    }

    async handleAttachedFiles(files) {
        for (const file of files) {
            try {
                const parsed = await DocumentReader.readFile(file);
                this.attachedFiles.push(parsed);
            } catch (err) {
                alert(`Error reading ${file.name}: ${err.message}`);
            }
        }
        this.renderContextBar();
    }

    handleSlashCommandsCheck() {
        if (!this.slashMenu) return;
        const val = this.messageInput.value.trimStart();
        if (!val.startsWith('/')) {
            this.slashMenu.classList.add('hidden');
            return;
        }

        // If user typed a space after the command (e.g. "/image prompt..."),
        // they are now writing parameters -> hide the command picker!
        if (val.includes(' ')) {
            this.slashMenu.classList.add('hidden');
            return;
        }

        // Filter items by prefix
        const query = val.toLowerCase();
        let visibleCount = 0;
        const items = this.slashMenu.querySelectorAll('.slash-item');
        items.forEach(item => {
            const cmd = (item.dataset.cmd || item.getAttribute('data-cmd') || '').toLowerCase();
            if (cmd.startsWith(query)) {
                item.style.display = 'flex';
                visibleCount++;
            } else {
                item.style.display = 'none';
            }
        });

        if (visibleCount > 0) {
            this.selectedSlashIndex = 0;
            const visibleItems = Array.from(items).filter(el => el.style.display !== 'none');
            this.updateSlashMenuSelection(visibleItems);
            this.slashMenu.classList.remove('hidden');
        } else {
            this.slashMenu.classList.add('hidden');
        }
    }

    updateSlashMenuSelection(visibleItems = []) {
        visibleItems.forEach((el, idx) => {
            if (idx === this.selectedSlashIndex) {
                el.classList.add('selected');
                el.scrollIntoView({ block: 'nearest' });
            } else {
                el.classList.remove('selected');
            }
        });
    }

    async toggleAgentMode(forcedState = null) {
        const nextState = forcedState !== null ? Boolean(forcedState) : !this.isAgentMode;
        if (forcedState !== null && nextState === this.isAgentMode) return;

        this.isAgentMode = nextState;

        if (this.isAgentMode) {
            // Automatically activate and show Web Search indicator when Agent Mode is enabled
            this._preAgentWebSearchState = this.webSearchEnabled;
            if (!this.webSearchEnabled) {
                this.webSearchEnabled = true;
                this.updateWebSearchUI();
            }
        } else {
            // Restore previous Web Search state when Agent Mode is turned off
            if (this._preAgentWebSearchState !== undefined) {
                this.webSearchEnabled = this._preAgentWebSearchState;
                this.updateWebSearchUI();
                delete this._preAgentWebSearchState;
            }
        }

        if (this.agentModeBtn) {
            this.agentModeBtn.classList.toggle('active', this.isAgentMode);
            this.agentModeBtn.title = this.isAgentMode ? t('header.agentToggleOn') : t('header.agentToggleOff');
        }
        if (this.messageInput) {
            if (this.isAgentMode) {
                const settings = await Settings.getAll().catch(() => ({}));
                const agentModel = settings.agentModel || 'llama-3.3-70b';
                const modelName = agentModel === 'current'
                    ? (this.currentModelId)
                    : (modelRegistry.getModel(agentModel)?.name || agentModel);
                this.messageInput.placeholder = `🤖 [${modelName}] · ${t('input.agentPlaceholder') || 'დამავალეთ კვლევა, შედარება ან ამოცანა...'}`;
            } else if (this.isIncognito) {
                this.messageInput.placeholder = t('input.incognitoPlaceholder');
            } else {
                this.messageInput.placeholder = t('input.placeholder');
            }
        }
    }

    applySlashCommand(cmd) {
        if (cmd === '/council') {
            this.setMode('council');
            this.messageInput.value = '';
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            this.messageInput.focus();
            return;
        } else if (cmd === '/debate') {
            this.setMode('debate');
            this.messageInput.value = '';
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            this.messageInput.focus();
            return;
        } else if (cmd === '/agent') {
            this.toggleAgentMode(true);
            this.messageInput.value = '';
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            this.messageInput.focus();
            return;
        } else if (cmd === '/image') {
            if (this.onOpenImageStudio) {
                this.onOpenImageStudio();
            } else {
                this.messageInput.value = '/image ';
            }
        } else if (cmd === '/summary') {
            this.messageInput.value = t('prompts.slashSummary');
        } else if (cmd === '/factcheck') {
            this.pageContextExplicitlyRemoved = false;
            this.messageInput.value = '';
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            this.runWorkflow('deep-research');
            return;
        } else if (cmd === '/code') {
            this.messageInput.value = t('prompts.slashCode');
        } else if (cmd === '/chain' || cmd === '/workflow') {
            if (this.onOpenWorkflows) {
                const cleanPrefill = this.messageInput.value.replace(/^\/(chain|workflow)?\s*/i, '').trim();
                this.onOpenWorkflows(cleanPrefill);
            }
        } else if (cmd === '/clear') {
            this.startNewChat();
            this.messageInput.value = '';
        } else if (cmd === '/incognito') {
            this.startIncognitoChat();
            this.messageInput.value = '';
        }
        if (this.slashMenu) this.slashMenu.classList.add('hidden');
        this.messageInput.focus();
    }

    async setModel(modelId) {
        if (!modelId || modelId === 'undefined' || modelId === 'null') {
            console.warn('[Chat] Invalid modelId in setModel:', modelId);
            return;
        }
        this.currentModelId = modelId;
        await Settings.update({ defaultModel: modelId });
        await Settings.addRecentModel(modelId);
        this.updateModelUI();
        await this.renderQuickFavorites();
        this.updateContextMeter();
    }

    updateModelUI() {
        let model = modelRegistry.getModel(this.currentModelId);
        if (!model || model.id === 'undefined' || !model.name || model.name === 'undefined') {
            this.currentModelId = 'deepseek-v4-flash';
            model = modelRegistry.getModel(this.currentModelId);
        }
        this.modelNameEl.textContent = model?.name || 'DeepSeek V4 Flash';
        this.modelBadgeEl.textContent = model?.contextFormatted || '1M';
        if (this.modelPrivacyEl) {
            const isTee = model?.isTEE || model?.privacyTier === 'tee';
            const isPriv = model?.isPrivate || model?.privacyTier === 'private';
            if (isTee) {
                this.modelPrivacyEl.textContent = '🛡️';
                this.modelPrivacyEl.className = 'model-pill-privacy tee';
                this.modelPrivacyEl.title = t('privacy.teeTooltip') || 'Hardware Enclave (TEE / E2EE) — Cryptographically verified zero-knowledge isolation';
            } else if (isPriv) {
                this.modelPrivacyEl.textContent = '🔒';
                this.modelPrivacyEl.className = 'model-pill-privacy private';
                this.modelPrivacyEl.title = t('privacy.privateTooltip') || 'Venice Private Cloud — Zero Data Retention & No Logging';
            } else {
                this.modelPrivacyEl.textContent = '🎭';
                this.modelPrivacyEl.className = 'model-pill-privacy anonymized';
                this.modelPrivacyEl.title = t('privacy.anonTooltip') || 'Anonymized Proxy — Identity masked from provider';
            }
        }
        if (this.activeModelPill) {
            const priceInfo = model?.priceFormatted ? ` | ${model.priceFormatted}` : '';
            this.activeModelPill.title = `${model?.name || 'Model'} (${model?.contextFormatted || ''} ctx${priceInfo}) — Click or press Alt+M to switch model`;
        }
        if (this.modelIconEl) {
            const family = modelRegistry.getModelFamily(this.currentModelId);
            const brandSvg = getBrandLogo(family, 15, 'active-model-brand-svg');
            if (brandSvg) {
                this.modelIconEl.innerHTML = brandSvg;
            } else {
                this.modelIconEl.textContent = model?.category === 'reasoning' ? '🧠' : '⚡';
            }
        }
    }

    async renderQuickFavorites() {
        if (!this.quickFavoritesEl) return;

        const showBar = await Settings.get('showQuickFavorites', true);
        if (!showBar) {
            this.quickFavoritesEl.classList.add('hidden');
            return;
        }
        this.quickFavoritesEl.classList.remove('hidden');

        const favorites = await Settings.get('favoriteModels', []);
        const favModels = favorites
            .filter(id => id && id !== 'undefined' && id !== 'null')
            .map(id => modelRegistry.getModel(id))
            .filter(m => m && m.id && m.id !== 'undefined');

        const isKa = getLanguage() === 'ka';
        if (favModels.length === 0) {
            this.quickFavoritesEl.innerHTML = `
                <div class="quick-fav-label" title="${isKa ? 'რჩეული მოდელები' : 'Favorite models'}">
                    <span class="quick-fav-star-icon">⭐</span>
                </div>
                <span class="quick-fav-empty-hint">${isKa ? 'რჩეული მოდელები არ არის' : 'No favorite models'}</span>
                <button class="quick-fav-manage-btn" id="manage-favs-btn" title="${isKa ? 'რჩეული მოდელების მართვა მოდელების მენიუში' : 'Manage Starred Models in Model Picker'}">
                    ${isKa ? '+ დამატება' : '+ Add'}
                </button>
            `;
            const manageBtn = this.quickFavoritesEl.querySelector('#manage-favs-btn');
            if (manageBtn) {
                manageBtn.onclick = () => {
                    if (this.onManageFavorites) this.onManageFavorites();
                };
            }
            return;
        }

        const starredLabel = isKa ? 'რჩეული მოდელი' : 'Starred Model';
        const unstarTitle = isKa ? 'სწრაფი ზოლიდან მოხსნა' : 'Remove from Quick Favorites';

        const pillsHtml = favModels.map(m => {
            const isActive = m.id === this.currentModelId;
            const shortName = modelRegistry.getModelShortLabel(m);
            const priceInfo = m.priceFormatted ? ` • ${m.priceFormatted}` : '';
            const family = modelRegistry.getModelFamily(m.id);
            const brandSvg = getBrandLogo(family, 12, 'quick-fav-brand-svg');
            return `
                <div class="quick-fav-pill ${isActive ? 'active' : ''}" 
                     title="Switch to ${m.name} (${m.contextFormatted || ''}${priceInfo}) - ⭐ ${starredLabel}" 
                     data-fav-id="${m.id}">
                    ${brandSvg ? `<span class="quick-fav-brand-icon">${brandSvg}</span>` : ''}
                    <span class="quick-fav-name">${shortName}</span>
                    ${isActive ? '<span class="quick-fav-active-dot"></span>' : ''}
                    <button class="quick-fav-unstar-btn" data-unstar-id="${m.id}" title="${unstarTitle}">×</button>
                </div>
            `;
        }).join('');

        this.quickFavoritesEl.innerHTML = `
            <div class="quick-fav-label" title="${isKa ? 'სწრაფი 1-კლიკით გადამრთველი თქვენს რჩეულ მოდელებზე' : 'Quick 1-click switch to your starred models'}">
                <span class="quick-fav-star-icon">⭐</span>
            </div>
            <div class="quick-fav-list">
                ${pillsHtml}
            </div>
            <button class="quick-fav-manage-btn" id="manage-favs-btn" title="${isKa ? 'რჩეული მოდელების მართვა მოდელების მენიუში' : 'Manage Starred Models in Model Picker'}">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                <span>${isKa ? 'მართვა' : 'Edit'}</span>
            </button>
        `;

        this.quickFavoritesEl.querySelectorAll('.quick-fav-pill').forEach(pill => {
            pill.onclick = (e) => {
                if (e.target.closest('.quick-fav-unstar-btn')) {
                    e.stopPropagation();
                    const modelId = e.target.closest('.quick-fav-unstar-btn').dataset.unstarId;
                    Settings.toggleFavoriteModel(modelId).then(() => {
                        this.renderQuickFavorites();
                    });
                    return;
                }
                const modelId = pill.dataset.favId;
                this.setModel(modelId);
            };
        });

        const manageBtn = this.quickFavoritesEl.querySelector('#manage-favs-btn');
        if (manageBtn) {
            manageBtn.onclick = () => {
                if (this.onManageFavorites) this.onManageFavorites();
            };
        }
    }

    updateWebSearchUI() {
        const isKa = getLanguage() === 'ka';
        if (this.webSearchEnabled) {
            this.webSearchBtn.classList.add('active');
            this.webSearchBtn.title = isKa
                ? '🌐 ინტერნეტ-ძიება: ჩართულია (Venice მოიძიებს ლაივ მონაცემებსა და პირველწყაროებს)'
                : '🌐 Web Search: Enabled (Venice will browse live web & citations)';
        } else {
            this.webSearchBtn.classList.remove('active');
            this.webSearchBtn.title = isKa
                ? '🌐 ინტერნეტ-ძიება: გამორთულია (დააკლიკეთ ჩასართავად)'
                : '🌐 Web Search: Disabled (Click to enable)';
        }
    }

    async startNewChat(setSetting = true) {
        if (this.isGenerating) this.stopGeneration();
        ttsPlayer.stopAndClose();

        if (this.isIncognito) {
            this.isIncognito = false;
            this.updateIncognitoUI(false);
        }

        this.pageContextExplicitlyRemoved = false;
        this.refreshPageContext();

        // Default to the configured default model for new conversations
        const defaultModel = await Settings.getDefaultModel();
        if (defaultModel) {
            this.currentModelId = defaultModel;
            this.updateModelUI();
            this.renderQuickFavorites();
        }

        this.currentConversation = {
            id: crypto.randomUUID(),
            title: 'New Conversation',
            messages: [],
            modelUsed: this.currentModelId,
            createdAt: Date.now(),
            updatedAt: Date.now()
        };

        if (setSetting) {
            await Settings.setActiveConversationId('new');
        }

        this.renderMessages();
        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';
        this.messageInput.focus();
        this.updateContextMeter();
    }

    async loadConversation(conversation) {
        if (!conversation) return;
        if (this.isGenerating) this.stopGeneration();
        ttsPlayer.stopAndClose();

        if (this.isIncognito) {
            this.isIncognito = false;
            this.updateIncognitoUI(false);
        }

        this.currentConversation = conversation;
        if (conversation.modelUsed) {
            this.currentModelId = conversation.modelUsed;
            this.updateModelUI();
            this.renderQuickFavorites();
        }

        await Settings.setActiveConversationId(conversation.id);

        this.renderMessages();
        this.scrollToBottom();
        this.updateContextMeter();
    }

    toggleNewChatMenu() {
        if (!this.newChatMenu) return;
        this.updateNewChatMenuLabels();
        // Dismiss other popovers
        this.exportDropdown?.classList.add('hidden');
        this.slashMenu?.classList.add('hidden');
        this.multiTabPopover?.classList.add('hidden');
        this.breakdownPopover?.classList.add('hidden');
        this.newChatMenu.classList.toggle('hidden');
    }

    updateNewChatMenuLabels() {
        if (!this.menuIncognitoSub) return;
        let shortcutText = 'Alt+Shift+N';
        if (this.incognitoShortcut === 'cmd-shift-n') shortcutText = 'Cmd/Ctrl+Shift+N';
        else if (this.incognitoShortcut === 'alt-i') shortcutText = 'Alt/Option+I';
        else if (this.incognitoShortcut === 'cmd-alt-n') shortcutText = 'Cmd+Alt+N';
        else if (this.incognitoShortcut === 'none') shortcutText = '';

        this.menuIncognitoSub.textContent = shortcutText ? `${shortcutText} (Zero-trace)` : 'Zero-trace';
        if (this.menuIncognitoTitle) {
            this.menuIncognitoTitle.textContent = t('header.incognitoNewChat') || 'New Incognito Chat';
        }
    }

    async syncIncognitoSettings() {
        const settings = await Settings.getAll();
        this.incognitoShortcut = settings.incognitoShortcut || 'alt-shift-n';
        this.updateNewChatMenuLabels();
    }

    matchesIncognitoShortcut(e) {
        const pref = this.incognitoShortcut || 'alt-shift-n';
        if (pref === 'none') return false;
        const key = e.key.toLowerCase();
        const isMetaOrCtrl = e.metaKey || e.ctrlKey;
        if (pref === 'alt-shift-n') {
            return e.altKey && e.shiftKey && key === 'n';
        }
        if (pref === 'cmd-shift-n') {
            return isMetaOrCtrl && e.shiftKey && key === 'n';
        }
        if (pref === 'alt-i') {
            return e.altKey && key === 'i';
        }
        if (pref === 'cmd-alt-n') {
            return isMetaOrCtrl && e.altKey && key === 'n';
        }
        return false;
    }

    async startIncognitoChat() {
        if (this.isGenerating) this.stopGeneration();
        ttsPlayer.stopAndClose();

        this.isIncognito = true;
        this.pageContextExplicitlyRemoved = false;
        this.refreshPageContext();

        this.currentConversation = {
            id: 'incognito-' + crypto.randomUUID(),
            title: t('emptyState.incognitoTitle') || 'Incognito Chat',
            messages: [],
            modelUsed: this.currentModelId,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            isIncognito: true
        };

        this.updateIncognitoUI(true);
        this.renderMessages();
        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';
        this.messageInput.focus();
        this.updateContextMeter();
        this.showToast('🕶️ ' + (t('emptyState.incognitoTitle') || 'Incognito Chat'), 'info');
    }

    async exitIncognitoChat(startClean = true) {
        if (!this.isIncognito) return;
        this.isIncognito = false;
        this.updateIncognitoUI(false);
        if (startClean) {
            await this.startNewChat();
        }
    }

    updateIncognitoUI(isIncognito) {
        const appRoot = document.getElementById('app-root');
        if (isIncognito) {
            appRoot?.classList.add('incognito-mode');
            if (this.newChatBtn) {
                this.newChatBtn.classList.add('incognito-active');
                this.newChatBtn.title = t('header.exitIncognito') || 'Exit Incognito (Start Normal Chat)';
                this.newChatBtn.innerHTML = '<span class="incognito-btn-icon" style="font-size: 15px; line-height: 1;">🕶️</span>';
            }
            this.messageInput.placeholder = t('input.incognitoPlaceholder') || '🕶️ [Incognito Mode] Ask anything (not saved to history)...';
        } else {
            appRoot?.classList.remove('incognito-mode');
            if (this.newChatBtn) {
                this.newChatBtn.classList.remove('incognito-active');
                this.newChatBtn.title = t('header.newChat') || 'New Chat (Ctrl+N)';
                this.newChatBtn.innerHTML = `
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M5 12h14"/><path d="M12 5v14"/>
                  </svg>
                `;
            }
            this.messageInput.placeholder = t('input.placeholder') || 'Ask anything, type / for commands, or drop files...';
        }
        this.updateEmptyStateUI();
    }

    updateEmptyStateUI() {
        if (!this.emptyState) return;
        const brandTitle = this.emptyState.querySelector('.brand-title');
        const brandSubtitle = this.emptyState.querySelector('.brand-subtitle');

        if (this.isIncognito) {
            if (brandTitle) brandTitle.textContent = '🕶️ ' + (t('emptyState.incognitoTitle') || 'Incognito Chat');
            if (brandSubtitle) brandSubtitle.textContent = t('emptyState.incognitoSubtitle') || 'Messages are not saved to history. Ephemeral, zero-trace session.';
        } else {
            if (brandTitle) brandTitle.textContent = 'Venice AI Assistant';
            if (brandSubtitle) brandSubtitle.textContent = t('emptyState.subtitle') || 'Private, uncensored intelligence directly in your browser.';
        }
    }

    async saveIncognitoToHistory() {
        if (!this.currentConversation || !this.currentConversation.messages || this.currentConversation.messages.length === 0) {
            this.showToast('Chat is empty', 'warning');
            return;
        }

        // Convert conversation to persistent
        this.isIncognito = false;
        delete this.currentConversation.isIncognito;
        if (this.currentConversation.id.startsWith('incognito-')) {
            this.currentConversation.id = crypto.randomUUID();
        }
        await db.saveConversation(this.currentConversation);
        await Settings.setActiveConversationId(this.currentConversation.id);
        this.updateIncognitoUI(false);
        this.showToast('💾 ' + (t('export.savedToast') || 'Conversation saved to history!'), 'success');
    }

    renderMessages() {
        const msgs = this.currentConversation?.messages || [];

        if (msgs.length === 0) {
            this.emptyState.classList.remove('hidden');
            this.updateEmptyStateUI();
            this.chatContainer.innerHTML = '';
            return;
        }

        this.emptyState.classList.add('hidden');
        this.chatContainer.innerHTML = msgs.map((msg, index) => this.renderMessageHTML(msg, index)).join('');
        this.bindMessageActionEvents();
    }

    renderWorkflowHTML(wfData) {
        if (!wfData) return '';
        const phases = Array.isArray(wfData.phases) ? wfData.phases : [];
        const phaseWord = Markdown.escape(wfData.phaseWord || 'Phase');
        const renderPhaseHeading = (prefix, idx, title) => {
            const cleanTitle = (title || '').replace(/^(Phase|ეტაპი)\s*\d+:\s*/, '');
            return `<h4>${prefix} ${phaseWord} ${idx + 1}: ${Markdown.escape(cleanTitle)}</h4>`;
        };

        if (wfData.isCompleted && wfData.finalPhase) {
            const innerHtml = phases.map((p, idx) =>
                renderPhaseHeading('✅', idx, p.title) + Markdown.render(p.content || '', p.citations || [])
            ).join('<hr>');
            return `
                <details class="workflow-steps-accordion">
                    <summary class="workflow-steps-summary"><span class="workflow-summary-icon">🔬</span><span class="workflow-summary-title">${Markdown.escape(wfData.accordionTitle || '')}</span><span class="workflow-summary-badge">${Markdown.escape(wfData.badgeText || '')}</span><span class="workflow-summary-chevron">${createIcon('chevronDown', 14)}</span></summary>
                    <div class="workflow-steps-body">${innerHtml}</div>
                </details>
                <h3>📋 ${Markdown.escape(wfData.workflowName || '')}</h3>
                ${Markdown.render(wfData.finalPhase.content || '', wfData.finalPhase.citations || [])}
            `;
        }

        if (wfData.activePhase) {
            if (wfData.accordionTitle && phases.length > 0) {
                const innerHtml = phases.map((p, idx) =>
                    renderPhaseHeading('✅', idx, p.title) + Markdown.render(p.content || '', p.citations || [])
                ).join('<hr>');
                return `
                    <details class="workflow-steps-accordion">
                        <summary class="workflow-steps-summary"><span class="workflow-summary-icon">🔬</span><span class="workflow-summary-title">${Markdown.escape(wfData.accordionTitle)}</span><span class="workflow-summary-badge">${Markdown.escape(wfData.badgeText || '')}</span><span class="workflow-summary-chevron">${createIcon('chevronDown', 14)}</span></summary>
                        <div class="workflow-steps-body">${innerHtml}</div>
                    </details>
                    <h3>📋 ${Markdown.escape(wfData.workflowName || '')}</h3>
                    ${renderPhaseHeading('⏳', wfData.activePhase.index, wfData.activePhase.title)}
                    ${Markdown.render(wfData.activePhase.content || '')}
                `;
            }
            const completedHtml = phases.map((p, idx) =>
                renderPhaseHeading('✅', idx, p.title) + Markdown.render(p.content || '', p.citations || []) + '<hr>'
            ).join('');
            return `
                <h3>⛓️ ${Markdown.escape(wfData.workflowName || '')}</h3>
                ${completedHtml}
                ${renderPhaseHeading('⏳', wfData.activePhase.index, wfData.activePhase.title)}
                ${Markdown.render(wfData.activePhase.content || '')}
            `;
        }

        const allHtml = phases.map((p, idx) =>
            renderPhaseHeading('✅', idx, p.title) + Markdown.render(p.content || '', p.citations || [])
        ).join('<hr>');
        return `<h3>⛓️ ${Markdown.escape(wfData.workflowName || '')}</h3>${allHtml}`;
    }

    renderMessageHTML(msg, index) {
        const isUser = msg.role === 'user';

        if (isUser) {
            const imagesHtml = (msg.images && msg.images.length > 0)
                ? `<div class="user-attached-images">${msg.images.map(img => `<img src="${img.dataUrl || img.url || img}" alt="${this.escape(img.name || 'Image')}" class="user-attached-img" />`).join('')}</div>`
                : '';

            return `
                <div class="message user-message" data-idx="${index}">
                    <div class="message-content">${imagesHtml}${this.escape(msg.content)}</div>
                    <div class="user-message-actions">
                        <button class="user-action-btn copy-user-msg-btn" title="${t('chat.copyPrompt')}" data-user-idx="${index}">
                            ${createIcon('copy', 13)}
                        </button>
                        <button class="user-action-btn edit-user-msg-btn" title="${t('chat.editPrompt')}" data-user-idx="${index}">
                            ${createIcon('edit', 13)}
                        </button>
                    </div>
                </div>
            `;
        }

        // AI Council Message
        if (msg.isCouncil && msg.councilData) {
            return this.renderCouncilMessageHTML(msg, index);
        }

        // AI Debate Message
        if (msg.isDebate && msg.debateData) {
            return this.renderDebateMessageHTML(msg, index);
        }

        // Assistant Message
        const model = (msg.isImage || msg.imageMeta)
            ? (modelRegistry.getImageModel(msg.modelUsed) || { name: 'Venice Image' })
            : modelRegistry.getModel(msg.modelUsed || this.currentModelId);
        const thinkingHtml = msg.thinking ? Markdown.renderThinking(msg.thinking, false) : '';
        const isGeneratingMsg = (this.isGenerating || this.isProcessing) && index === this.currentConversation.messages.length - 1;
        const statusHtml = (isGeneratingMsg && !msg.content && !msg.thinking)
            ? `
                <div class="message-status-indicator">
                    <span class="status-spinner"></span>
                    <span>${this.escape(msg.statusText || t('chat.thinking'))}</span>
                    <span class="status-dots"><span></span><span></span><span></span></span>
                </div>
              `
            : '';

        let bodyHtml = '';
        if (msg.isImage) {
            const meta = msg.imageMeta || {};
            const currency = this.activeCostCurrency || 'USD';
            const costBadge = meta.cost !== undefined ? `<span class="img-meta-badge cost">${formatCost(meta.cost, currency)}</span>` : '';
            const ratioBadge = meta.aspectRatio ? `<span class="img-meta-badge ratio">${meta.aspectRatio}</span>` : '';
            const modelBadge = meta.modelName ? `<span class="img-meta-badge model">${meta.modelName}</span>` : '';

            bodyHtml = `
                <div class="generated-image-card">
                    <div class="generated-image-wrap">
                        <img src="${msg.content}" alt="Generated artwork" class="generated-img" loading="lazy">
                    </div>
                    <div class="generated-image-footer">
                        <div class="image-meta-pills">
                            ${modelBadge}
                            ${costBadge}
                            ${ratioBadge}
                        </div>
                        <div class="image-card-btns">
                            <a href="${msg.content}" download="venice-${meta.modelId || 'artwork'}.png" class="btn btn-secondary btn-xs image-download-btn">
                                ${createIcon('download', 13)}
                                <span>${t('chat.downloadImage')}</span>
                            </a>
                            <button type="button" class="btn btn-secondary btn-xs btn-modify-image" data-prompt="${this.escape(meta.prompt || '')}" data-model="${meta.modelId || ''}">
                                ${createIcon('image', 13)}
                                <span>${t('chat.openStudio')}</span>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        } else if (msg.isImageLoading || (isGeneratingMsg && !msg.content && !msg.thinking)) {
            bodyHtml = `
                <div class="message-status-indicator image-loading-indicator">
                    <span class="status-spinner"></span>
                    <span>${this.escape(msg.statusText || t('chat.imageGenerating'))}</span>
                    <span class="status-dots"><span></span><span></span><span></span></span>
                </div>
            `;
        } else {
            let agentHtml = '';
            if (msg.agentSteps && msg.agentSteps.length > 0) {
                const maxStep = msg.agentSteps.reduce((max, s) => Math.max(max, s.stepIndex || 1), 1);
                const stepsHtml = msg.agentSteps.map(step => {
                    let itemHtml = '';
                    if (step.type === 'thought' || step.thought) {
                        const thoughtText = step.thought || (step.type === 'thought' ? step.thought : '');
                        if (thoughtText) {
                            itemHtml += `
                                <div class="agent-step-item">
                                    <div class="agent-step-title">💭 ${t('agent.thought') || 'Thought'} (${step.stepIndex || 1})</div>
                                    <div class="agent-step-thought">${Markdown.escape(thoughtText)}</div>
                                </div>
                            `;
                        }
                    }
                    if (step.type === 'action' || step.action) {
                        const tool = step.tool || step.action?.tool;
                        const args = step.args || step.action?.args;
                        if (tool) {
                            itemHtml += `
                                <div class="agent-step-item">
                                    <div class="agent-step-title">🛠️ ${t('agent.toolCall') || 'Tool Call'}: <code>${Markdown.escape(tool)}</code></div>
                                    <div class="agent-step-output">${Markdown.escape(JSON.stringify(args, null, 2))}</div>
                                </div>
                            `;
                        }
                    }
                    if (step.type === 'observation' || step.observation || step.output) {
                        const tool = step.tool || step.action?.tool || '';
                        const obs = step.output !== undefined ? step.output : step.observation;
                        if (obs !== undefined && obs !== null) {
                            let obsContent = '';
                            if (tool === 'generate_image') {
                                try {
                                    const parsed = typeof obs === 'string' ? JSON.parse(obs) : obs;
                                    if (parsed.imageUrl) {
                                        obsContent += `<div class="agent-image-preview"><img src="${parsed.imageUrl}" alt="Generated Artwork" class="agent-image-thumbnail" /></div>`;
                                    }
                                } catch (_) {}
                            }
                            const obsDisplay = typeof obs === 'string' ? obs : JSON.stringify(obs, null, 2);
                            obsContent += `<div class="agent-step-output">${Markdown.escape(obsDisplay.slice(0, 1000))}</div>`;
                            itemHtml += `
                                <div class="agent-step-item">
                                    <div class="agent-step-title">✓ ${t('agent.observation') || 'Observation'} ${tool ? `(<code>${Markdown.escape(tool)}</code>)` : ''}</div>
                                    ${obsContent}
                                </div>
                            `;
                        }
                    }
                    return itemHtml;
                }).join('');

                const completedLabel = t('status.agentCompleted') || '✓ Agent Completed';
                const formattedLabel = completedLabel.startsWith('✓') ? completedLabel : `✓ ${completedLabel}`;
                agentHtml = `
                    <details class="agent-process-details">
                        <summary>
                            <span class="agent-status-label">${formattedLabel} (${maxStep} ${t('agent.step') || 'steps'})</span>
                        </summary>
                        <div class="agent-steps-list">${stepsHtml}</div>
                    </details>
                `;
            }

            const cleanContent = this.cleanSuggestionsFromText(msg.content);
            const workflowHtml = msg.workflowData ? this.renderWorkflowHTML(msg.workflowData) : '';
            const markdownHtml = workflowHtml || (cleanContent ? Markdown.render(cleanContent, msg.citations) : statusHtml);
            const sourcesHtml = (msg.citations && msg.citations.length > 0) ? Markdown.renderSourcesBlock(msg.citations) : '';
            bodyHtml = agentHtml + markdownHtml + sourcesHtml;
        }

        let metricsHtml = '';
        if (msg.metrics) {
            const m = msg.metrics;
            const currency = this.activeCostCurrency || 'USD';
            const tokenStr = formatTokens(m.totalTokens);
            const promptTokStr = formatTokens(m.promptTokens);
            const compTokStr = formatTokens(m.completionTokens);
            const speedStr = formatSpeed(m.speed);
            const costStr = formatCost(m.cost, currency);
            const durationStr = formatDuration(m.durationMs);
            const ttsCostHtml = (m.ttsCost !== undefined) ? `
                    <span class="metric-separator">•</span>
                    <span class="metric-item metric-tts-cost ${m.ttsCost === 0 ? 'metric-tts-free' : ''}" title="${m.ttsCost === 0 ? t('chat.freeNeuralTTS') : `TTS Voice Generation Cost: ${formatCost(m.ttsCost, currency)}`}">
                        ${createIcon('volume', 12)}
                        <span>${m.ttsCost === 0 ? 'FREE' : formatCost(m.ttsCost, currency)}</span>
                    </span>
            ` : '';

            const costTooltip = (m.searchCost && m.searchCost > 0)
                ? `Tokens: ${formatCost(m.tokenCost ?? (m.cost - m.searchCost), currency)} + ${m.searchCount > 1 ? `Web Search (${m.searchCount}x)` : 'Web Search'}: ${formatCost(m.searchCost, currency)} = Total: ${costStr}`
                : `Cost: ${costStr}`;

            metricsHtml = `
                <div class="message-metrics" title="Tokens: ${promptTokStr} in · ${compTokStr} out (Total: ${tokenStr}) | Time: ${durationStr}">
                    <span class="metric-item metric-tokens" title="Prompt: ${promptTokStr} · Completion: ${compTokStr}">
                        ${createIcon('zap', 12)}
                        <span>${tokenStr} tok</span>
                    </span>
                    <span class="metric-separator">•</span>
                    <span class="metric-item metric-speed" title="Speed: ${speedStr} (${durationStr})">
                        ${createIcon('gauge', 12)}
                        <span>${speedStr}</span>
                    </span>
                    <span class="metric-separator">•</span>
                    <span class="metric-item metric-cost" title="${costTooltip}">
                        ${createIcon('coins', 12)}
                        <span>${costStr}</span>
                    </span>
                    ${ttsCostHtml}
                </div>
            `;
        } else if (isGeneratingMsg) {
            metricsHtml = `
                <div class="message-metrics live-metrics">
                    <span class="metric-item metric-streaming">
                        ${createIcon('zap', 12)}
                        <span class="live-metric-text">${t('chat.generating')}</span>
                    </span>
                </div>
            `;
        }

        // Auto-recover suggestions if msg.content still contains raw unparsed suggestions
        if (msg.content && (!msg.suggestedQuestions || msg.suggestedQuestions.length === 0)) {
            const recovered = this.extractSuggestedQuestions(msg.content);
            if (recovered && recovered.length > 0) {
                msg.suggestedQuestions = recovered;
                msg.content = this.cleanSuggestionsFromText(msg.content);
                if (this.currentConversation && !this.isIncognito) {
                    db.saveConversation(this.currentConversation).catch(() => {});
                }
            }
        }

        const isLastMessage = index === this.currentConversation.messages.length - 1;
        let suggestedQuestionsHtml = '';
        if (
            this.showSuggestedQuestions &&
            isLastMessage &&
            !isGeneratingMsg &&
            msg.suggestedQuestions &&
            msg.suggestedQuestions.length > 0
        ) {
            const isGeo = msg.suggestedQuestions.some(q => /[\u10A0-\u10FF]/.test(q)) || getLanguage() === 'ka';
            const titleText = t('chat.suggestedQuestions');

            suggestedQuestionsHtml = `
                <div class="suggested-questions-container" data-parent-idx="${index}">
                    <div class="suggested-questions-header">
                        <span class="suggested-questions-sparkle">${createIcon('sparkles', 13)}</span>
                        <span class="suggested-questions-title">${titleText}</span>
                    </div>
                    <div class="suggested-questions-list">
                        ${msg.suggestedQuestions.map(q => `
                            <button type="button" class="suggested-q-card" data-question="${this.escape(q)}" title="${t('chat.clickToSend')}">
                                <span class="suggested-q-icon">✦</span>
                                <span class="suggested-q-text">${this.escape(q)}</span>
                                <span class="suggested-q-arrow">${createIcon('arrowRight', 12)}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        return `
            <div class="message assistant-message ${isGeneratingMsg ? 'is-generating' : ''}" data-idx="${index}">
                <div class="message-header">
                    <span class="assistant-name">${model.name}</span>
                </div>
                ${thinkingHtml}
                <div class="message-body markdown-body">
                    ${bodyHtml}
                </div>
                ${suggestedQuestionsHtml}
                <div class="message-footer">
                    ${metricsHtml}
                    <div class="message-actions">
                        <button class="action-btn copy-msg-btn" title="${t('chat.copyResponse')}" data-copy-idx="${index}">
                            ${createIcon('copy', 14)}
                        </button>
                        <button class="action-btn tts-msg-btn" title="${t('chat.listenTTS')}" data-tts-idx="${index}">
                            ${createIcon('volume', 14)}
                        </button>
                        <button class="action-btn regen-msg-btn" title="${t('chat.regenerate')}" data-regen-idx="${index}">
                            ${createIcon('refresh', 14)}
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    bindMessageActionEvents() {
        // Suggested Questions clicks (1-click immediate send)
        this.chatContainer.querySelectorAll('.suggested-q-card').forEach(btn => {
            btn.onclick = (e) => {
                e.preventDefault();
                if (this.isGenerating || this.isProcessing) return;
                const question = btn.dataset.question;
                if (question) {
                    this.messageInput.value = question;
                    this.messageInput.style.height = 'auto';
                    this.handleSend();
                }
            };
        });

        // Copy Code Buttons inside code blocks
        this.chatContainer.querySelectorAll('.copy-code-btn').forEach(btn => {
            btn.onclick = () => {
                const code = btn.dataset.code || btn.closest('.code-block').querySelector('code').textContent;
                navigator.clipboard.writeText(code);
                btn.innerHTML = `${createIcon('check', 14)} <span>Copied!</span>`;
                setTimeout(() => {
                    btn.innerHTML = `${createIcon('copy', 14)} <span>Copy</span>`;
                }, 2000);
            };
        });

        // Copy Message
        this.chatContainer.querySelectorAll('.copy-msg-btn').forEach(btn => {
            btn.onclick = () => {
                const idx = Number(btn.dataset.copyIdx);
                const msg = this.currentConversation.messages[idx];
                if (msg) {
                    let text = msg.content || '';
                    if (!text && msg.isCouncil && msg.councilData?.chairman?.content) {
                        text = msg.councilData.chairman.content;
                    }
                    if (!text && msg.isDebate && msg.debateData) {
                        text = msg.debateData.summary || (msg.debateData.turns?.length ? msg.debateData.turns[msg.debateData.turns.length - 1].content : '');
                    }
                    if (text) {
                        navigator.clipboard.writeText(text);
                        btn.innerHTML = createIcon('check', 14);
                        setTimeout(() => btn.innerHTML = createIcon('copy', 14), 2000);
                    }
                }
            };
        });

        // Copy Full Session (Council / Debate) in Markdown
        this.chatContainer.querySelectorAll('.copy-full-session-btn').forEach(btn => {
            btn.onclick = () => {
                const idx = Number(btn.dataset.sessionIdx);
                const msg = this.currentConversation.messages[idx];
                if (!msg) return;

                let fullText = '';
                if (msg.isCouncil && msg.councilData) {
                    const cd = msg.councilData;
                    fullText = `# 🏛️ AI კონსილიუმი: ${cd.topic}\n\n`;
                    for (const m of cd.members) {
                        fullText += `## 👤 ექსპერტი: ${m.modelName} (${m.role})\n\n${m.content}\n\n---\n\n`;
                    }
                    if (cd.chairman) {
                        fullText += `## 🏛️ თავმჯდომარის სინთეზი (${cd.chairman.modelName})\n\n${cd.chairman.content}\n`;
                    }
                } else if (msg.isDebate && msg.debateData) {
                    const dd = msg.debateData;
                    fullText = `# ⚔️ AI დებატები: ${dd.topic}\n\n`;
                    for (const turn of dd.turns) {
                        fullText += `## [${turn.position}] ${turn.speaker} (${turn.role})\n\n${turn.content}\n\n---\n\n`;
                    }
                    if (dd.summary) {
                        fullText += `## 🎤 მოდერატორის შეჯამება\n\n${dd.summary}\n`;
                    }
                }

                if (fullText) {
                    navigator.clipboard.writeText(fullText.trim());
                    btn.innerHTML = createIcon('check', 14);
                    setTimeout(() => btn.innerHTML = createIcon('fileText', 14), 2000);
                }
            };
        });

        // Copy Specific Card (Individual Expert, Chairman or Debate Turn)
        this.chatContainer.querySelectorAll('.card-copy-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const card = btn.closest('.council-member-card, .council-chairman-card, .debate-turn-card');
                const body = card?.querySelector('.markdown-body');
                const text = body ? body.innerText.trim() : '';
                if (text) {
                    navigator.clipboard.writeText(text);
                    btn.innerHTML = createIcon('check', 12);
                    setTimeout(() => btn.innerHTML = createIcon('copy', 12), 2000);
                }
            };
        });

        // TTS Read aloud
        this.chatContainer.querySelectorAll('.tts-msg-btn').forEach(btn => {
            btn.onclick = async () => {
                const idx = Number(btn.dataset.ttsIdx);
                const msg = this.currentConversation.messages[idx];
                if (msg) {
                    let textToPlay = msg.ttsContent || msg.content || '';
                    if (!textToPlay && msg.isCouncil && msg.councilData?.chairman?.content) {
                        textToPlay = msg.councilData.chairman.content;
                    }
                    if (!textToPlay && msg.isDebate && msg.debateData?.summary) {
                        textToPlay = msg.debateData.summary;
                    }
                    if (textToPlay) {
                        await this.playTTS(textToPlay, idx, btn);
                    }
                }
            };
        });

        // Regenerate
        this.chatContainer.querySelectorAll('.regen-msg-btn').forEach(btn => {
            btn.onclick = () => {
                const idx = Number(btn.dataset.regenIdx);
                this.regenerateFromIndex(idx);
            };
        });

        // Copy User Message
        this.chatContainer.querySelectorAll('.copy-user-msg-btn').forEach(btn => {
            btn.onclick = () => {
                const idx = Number(btn.dataset.userIdx);
                const msg = this.currentConversation.messages[idx];
                if (msg) {
                    navigator.clipboard.writeText(msg.content);
                    btn.innerHTML = createIcon('check', 13);
                    setTimeout(() => btn.innerHTML = createIcon('copy', 13), 2000);
                }
            };
        });

        // Edit User Message
        this.chatContainer.querySelectorAll('.edit-user-msg-btn').forEach(btn => {
            btn.onclick = () => {
                const idx = Number(btn.dataset.userIdx);
                const msg = this.currentConversation.messages[idx];
                if (msg) {
                    this.messageInput.value = msg.content;
                    this.messageInput.focus();
                    this.messageInput.style.height = 'auto';
                    this.messageInput.style.height = Math.min(180, this.messageInput.scrollHeight) + 'px';
                    if (msg.images && msg.images.length > 0) {
                        this.attachedFiles = [...msg.images];
                        this.renderContextBar();
                    }
                    // Truncate conversation to this message index
                    this.currentConversation.messages = this.currentConversation.messages.slice(0, idx);
                    this.renderMessages();
                }
            };
        });

        // Open Studio from generated image card
        this.chatContainer.querySelectorAll('.btn-modify-image').forEach(btn => {
            btn.onclick = () => {
                const prompt = btn.dataset.prompt;
                if (this.onOpenImageStudio) {
                    this.onOpenImageStudio(prompt || '');
                }
            };
        });
    }

    async playTTS(text, index, btn) {
        const messageEl = this.chatContainer.querySelector(`.assistant-message[data-idx="${index}"]`);

        await ttsPlayer.playMessage({
            text,
            messageIndex: index,
            messageElement: messageEl,
            onStateChange: (msgIdx, state, data) => {
                const targetBtn = this.chatContainer.querySelector(`.tts-msg-btn[data-tts-idx="${msgIdx}"]`);
                const targetMsgEl = this.chatContainer.querySelector(`.assistant-message[data-idx="${msgIdx}"]`);

                // Persist TTS cost to conversation metrics when available
                if (data && this.currentConversation?.messages?.[msgIdx]) {
                    const targetMsg = this.currentConversation.messages[msgIdx];
                    if (!targetMsg.metrics) targetMsg.metrics = {};
                    const isFree = Boolean(data.isFree || data.cost === 0);
                    const costVal = isFree ? 0 : data.cost;
                    if (targetMsg.metrics.ttsCost !== costVal) {
                        targetMsg.metrics.ttsCost = costVal;
                        if (!this.isIncognito) {
                            db.saveConversation(this.currentConversation).catch(() => {});
                        }

                        // Dynamically inject/update TTS metric badge in message footer if not already present
                        const metricsContainer = targetMsgEl?.querySelector('.message-metrics');
                        if (metricsContainer && !metricsContainer.querySelector('.metric-tts-cost')) {
                            const sep = document.createElement('span');
                            sep.className = 'metric-separator';
                            sep.textContent = '•';
                            const ttsBadge = document.createElement('span');
                            ttsBadge.className = `metric-item metric-tts-cost ${isFree ? 'metric-tts-free' : ''}`;
                            ttsBadge.title = isFree ? 'Free Neural TTS (100% უფასო - 0 tokens)' : `TTS Voice Generation Cost: $${Number(costVal).toFixed(5)} USD`;
                            ttsBadge.innerHTML = `${createIcon('volume', 12)}<span>${isFree ? 'FREE' : formatCost(costVal)}</span>`;
                            metricsContainer.appendChild(sep);
                            metricsContainer.appendChild(ttsBadge);
                        }
                    }
                }

                if (state === 'loading') {
                    if (targetBtn) {
                        targetBtn.innerHTML = createIcon('loader', 14, 'spin-infinite');
                        targetBtn.classList.add('is-active');
                        targetBtn.title = 'Synthesizing speech... (Click to cancel)';
                    }
                    if (targetMsgEl) targetMsgEl.classList.add('is-speaking');
                } else if (state === 'playing') {
                    if (targetBtn) {
                        targetBtn.innerHTML = createIcon('pause', 14);
                        targetBtn.classList.add('is-active');
                        targetBtn.title = 'Pause playback';
                    }
                    if (targetMsgEl) targetMsgEl.classList.add('is-speaking');
                } else if (state === 'paused') {
                    if (targetBtn) {
                        targetBtn.innerHTML = createIcon('play', 14);
                        targetBtn.classList.add('is-active');
                        targetBtn.title = 'Resume playback';
                    }
                    if (targetMsgEl) targetMsgEl.classList.add('is-speaking');
                } else {
                    // 'ended' or 'closed'
                    if (targetBtn) {
                        targetBtn.innerHTML = createIcon('volume', 14);
                        targetBtn.classList.remove('is-active');
                        targetBtn.title = 'Listen aloud (TTS)';
                    }
                    if (targetMsgEl) targetMsgEl.classList.remove('is-speaking');
                }
            }
        });
    }

    async handleSend() {
        if (this.isGenerating || this.isProcessing) {
            // If active debate is running, allow user to inject an intervention directly from the main input
            if (this.chatMode === 'debate' && this.debateEngine && this.debateEngine.isRunning) {
                const interventionText = this.messageInput.value.trim();
                if (interventionText) {
                    this.messageInput.value = '';
                    this.messageInput.style.height = 'auto';
                    this.debateEngine.injectUserComment(interventionText);

                    const isKa = getLanguage() === 'ka';
                    const activeDebateMsg = this.currentConversation?.messages?.findLast(m => m.isDebate);
                    if (activeDebateMsg && activeDebateMsg.debateData) {
                        const tIdx = activeDebateMsg.debateData.turns.length;
                        activeDebateMsg.debateData.turns.push({
                            round: this.debateEngine.state?.currentRound || 1,
                            phase: 'intervention',
                            speaker: isKa ? 'თქვენ (ჩარევა)' : 'You (Intervention)',
                            position: 'INTERVENTION',
                            role: isKa ? 'მომხმარებლის შეკითხვა / რეპლიკა' : 'User Remark',
                            content: interventionText,
                            isStreaming: false
                        });
                        this._updateDebateTurnDOM(activeDebateMsg, tIdx);
                        this.scrollToBottom(true);
                    }
                    this.showToast(isKa ? '💬 თქვენი რეპლიკა გაიგზავნა დებატების მონაწილეებთან!' : '💬 Remark sent to debaters!', 'info');
                    return;
                }
            }
            return;
        }

        // Stop any active TTS audio when sending a new message
        ttsPlayer.stopAndClose();

        // Always dismiss slash command menu immediately upon send
        if (this.slashMenu) {
            this.slashMenu.classList.add('hidden');
        }

        const rawInput = this.messageInput.value.trim();
        if (!rawInput && this.attachedFiles.length === 0) return;

        // Immediate Lock: prevent duplicate enter/click submissions
        this.isProcessing = true;

        // Check for /image command
        if (rawInput === '/image' || rawInput.startsWith('/image ')) {
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            const prompt = rawInput.startsWith('/image ') ? rawInput.slice(7).trim() : '';
            this.messageInput.value = '';
            this.messageInput.style.height = 'auto';
            this.isProcessing = false;
            if (!prompt && this.onOpenImageStudio) {
                this.onOpenImageStudio();
            } else if (prompt) {
                await this.handleImageGeneration(prompt);
            }
            return;
        }

        // Check for /chain or /workflow command
        if (rawInput === '/chain' || rawInput.startsWith('/chain ') || rawInput === '/workflow' || rawInput.startsWith('/workflow ')) {
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            const prompt = rawInput.replace(/^\/(chain|workflow)\s*/i, '').trim();
            this.messageInput.value = '';
            this.messageInput.style.height = 'auto';
            this.isProcessing = false;
            if (this.onOpenWorkflows) {
                this.onOpenWorkflows(prompt);
            }
            return;
        }

        // Check for /factcheck command
        if (rawInput === '/factcheck' || rawInput.startsWith('/factcheck ')) {
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            const customQuery = rawInput.replace(/^\/factcheck\s*/i, '').trim();
            this.messageInput.value = '';
            this.messageInput.style.height = 'auto';
            this.isProcessing = false;
            this.pageContextExplicitlyRemoved = false;
            await this.runWorkflow('deep-research', customQuery);
            return;
        }

        // Check for Autonomous Agent Mode (/agent command or Agent Mode active)
        if (this.isAgentMode || rawInput === '/agent' || rawInput.startsWith('/agent ')) {
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            const agentPrompt = rawInput.replace(/^\/agent\s*/i, '').trim();
            this.isProcessing = false;
            await this.handleAgentSession(agentPrompt);
            return;
        }

        // Check for Council Mode or /council command
        if (this.chatMode === 'council' || rawInput === '/council' || rawInput.startsWith('/council ')) {
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            const councilTopic = rawInput.replace(/^\/council\s*/i, '').trim();
            this.messageInput.value = '';
            this.messageInput.style.height = 'auto';
            this.isProcessing = false;
            await this.handleCouncilSession(councilTopic);
            return;
        }

        // Check for Debate Mode or /debate command
        if (this.chatMode === 'debate' || rawInput === '/debate' || rawInput.startsWith('/debate ')) {
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            const debateTopic = rawInput.replace(/^\/debate\s*/i, '').trim();
            this.messageInput.value = '';
            this.messageInput.style.height = 'auto';
            this.isProcessing = false;
            await this.handleDebateSession(debateTopic);
            return;
        }

        // Check for /incognito command
        if (rawInput === '/incognito' || rawInput.startsWith('/incognito ')) {
            if (this.slashMenu) this.slashMenu.classList.add('hidden');
            this.messageInput.value = '';
            this.messageInput.style.height = 'auto';
            this.isProcessing = false;
            await this.startIncognitoChat();
            return;
        }

        let userPrompt = rawInput;
        const attachedFilesCopy = [...this.attachedFiles];
        const attachedImages = attachedFilesCopy.filter(f => f.type === 'image' && f.dataUrl);

        // 1. Clear input and attached files IMMEDIATELY (0ms)
        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';
        this.attachedFiles = [];
        this.renderContextBar();

        // 2. Switch Send button to Stop button IMMEDIATELY (0ms)
        this.updateActionButtons(true);

        // 3. Add User Message to conversation IMMEDIATELY (0ms)
        const userMsg = {
            role: 'user',
            content: userPrompt || (attachedFilesCopy.length > 0 ? `[Attached ${attachedFilesCopy.map(f => f.name).join(', ')}]` : ''),
            images: attachedImages.length > 0 ? attachedImages : undefined
        };
        this.currentConversation.messages.push(userMsg);

        // Update title if first message
        if (this.currentConversation.messages.length === 1) {
            this.currentConversation.title = userPrompt.slice(0, 35) || t('status.newChatTitle');
        }

        // 4. Prepare Assistant Placeholder with initial status IMMEDIATELY (0ms)
        const assistantMsgIndex = this.currentConversation.messages.length;
        const assistantMsg = {
            role: 'assistant',
            content: '',
            thinking: '',
            statusText: t('status.thinking'),
            modelUsed: this.currentModelId
        };
        this.currentConversation.messages.push(assistantMsg);

        // 5. Render messages so user immediately sees their prompt and working assistant
        this.renderMessages();
        this.scrollToBottom();

        // 5.1. Persist immediately to IndexedDB and set active conversation (skipped in incognito)
        if (!this.isIncognito) {
            await db.saveConversation(this.currentConversation);
            await Settings.setActiveConversationId(this.currentConversation.id);
        }

        // Helper to update status dynamically in DOM without full re-render
        const assistantEl = this.chatContainer.querySelector(`.assistant-message[data-idx="${assistantMsgIndex}"]`);
        const bodyEl = assistantEl?.querySelector('.message-body');

        const updateStatus = (text) => {
            assistantMsg.statusText = text;
            if (bodyEl && !assistantMsg.content && !assistantMsg.thinking) {
                bodyEl.innerHTML = `
                    <div class="message-status-indicator">
                        <span class="status-spinner"></span>
                        <span>${this.escape(text)}</span>
                        <span class="status-dots"><span></span><span></span><span></span></span>
                    </div>
                `;
            }
        };

        // 6. Context check & YouTube transcript extraction
        let pageContextToUse = this.pageContext;

        if (!this.pageContextExplicitlyRemoved) {
            try {
                const activeTab = await PageReader.getActiveTab();
                if (activeTab && PageReader.detectPageType(activeTab.url) === 'youtube') {
                    const videoId = PageReader.getYouTubeVideoId(activeTab.url);
                    const isCached = videoId && PageReader.transcriptCache.has(videoId);

                    if (!isCached && (!this.pageContext || !this.pageContext.hasTranscript || this.pageContext.tabId !== activeTab.id)) {
                        updateStatus(t('status.analyzingVideo'));
                    }

                    const ytContext = await PageReader.extractContext({ autoOpenTranscript: true });
                    if (ytContext && ytContext.available) {
                        this.pageContext = ytContext;
                        pageContextToUse = ytContext;
                        this.renderContextBar();
                    }
                } else if (activeTab && PageReader.detectPageType(activeTab.url) === 'twitter') {
                    if (!this.pageContext || this.pageContext.tabId !== activeTab.id || this.pageContext.type !== 'twitter') {
                        updateStatus(t('status.analyzingTwitter') || t('status.analyzingPage'));
                    }
                    const twContext = await PageReader.extractContext();
                    if (twContext && twContext.available) {
                        this.pageContext = twContext;
                        pageContextToUse = twContext;
                        this.renderContextBar();
                    }
                } else if (activeTab && PageReader.detectPageType(activeTab.url) === 'tiktok') {
                    if (!this.pageContext || this.pageContext.tabId !== activeTab.id || this.pageContext.type !== 'tiktok') {
                        updateStatus(t('status.analyzingTikTok') || t('status.analyzingPage'));
                    }
                    const ttContext = await PageReader.extractContext();
                    if (ttContext && ttContext.available) {
                        this.pageContext = ttContext;
                        pageContextToUse = ttContext;
                        this.renderContextBar();
                    }
                } else if (activeTab && PageReader.detectPageType(activeTab.url) === 'facebook') {
                    if (!this.pageContext || this.pageContext.tabId !== activeTab.id || this.pageContext.type !== 'facebook') {
                        updateStatus(t('status.analyzingFacebook') || t('status.analyzingPage'));
                    }
                    const fbContext = await PageReader.extractContext();
                    if (fbContext && fbContext.available) {
                        this.pageContext = fbContext;
                        pageContextToUse = fbContext;
                        this.renderContextBar();
                    }
                } else if (!this.pageContext && activeTab) {
                    updateStatus(t('status.analyzingPage'));
                    const pageCtx = await PageReader.extractContext();
                    if (pageCtx && pageCtx.available) {
                        this.pageContext = pageCtx;
                        pageContextToUse = pageCtx;
                        this.renderContextBar();
                    }
                }
            } catch (tabErr) {
                console.warn('[ChatController] Active tab check before send:', tabErr);
            }
        }

        // Check if user clicked Stop while waiting for context
        if (!this.isProcessing) {
            return;
        }

        // Video transcription prompt if video (Twitter/X, TikTok, or Facebook) is present without native CC
        if (pageContextToUse && pageContextToUse.videoNeedsTranscription && pageContextToUse.videoInfo?.mediaUrl) {
            pageContextToUse.videoNeedsTranscription = false; // Prompt only once per context
            const platform = pageContextToUse.videoInfo.platform || (pageContextToUse.type === 'tiktok' ? 'TikTok' : (pageContextToUse.type === 'facebook' ? 'Facebook' : 'X/Twitter'));
            try {
                const confirmRes = await this.confirmVideoTranscription(pageContextToUse.videoInfo);
                if (confirmRes && confirmRes.confirmed) {
                    updateStatus(t('status.transcribingVideo') || '🎙️ ვიდეოს ტრანსკრიბირება (Whisper Large v3)...');
                    const transcript = await (PageReader.transcribeMediaVideo ? PageReader.transcribeMediaVideo(pageContextToUse.videoInfo) : PageReader.transcribeTwitterVideo(pageContextToUse.videoInfo));
                    if (transcript) {
                        const dur = Math.round(pageContextToUse.videoInfo.duration || 0);
                        const mins = Math.floor(dur / 60);
                        const secs = dur % 60;
                        const durLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
                        pageContextToUse.content += `\n\n[${platform} Video Transcript (${durLabel}, Model: Whisper Large v3)]:\n${transcript}`;
                        pageContextToUse.tokenEstimate = Math.ceil(pageContextToUse.content.length / 4);
                        pageContextToUse.hasTranscript = true;
                        this.renderContextBar();
                    }
                }
            } catch (vErr) {
                console.warn(`[ChatController] ${platform} video transcription error:`, vErr);
                const isKa = getLanguage() === 'ka';
                this.showToast(isKa ? `ვიდეოს ტრანსკრიფცია ვერ მოხერხდა: ${vErr.message}` : `Video transcription failed: ${vErr.message}`, 'error');
            }
        }

        // Vision model image analysis for post images (X, Facebook, TikTok) or attached files
        const activeModel = modelRegistry.getModel(this.currentModelId);
        const activeSupportsVision = !!(activeModel?.supportsVision || activeModel?.category === 'vision' || activeModel?.tags?.includes('vision'));

        const pageImages = (pageContextToUse && pageContextToUse.images && pageContextToUse.images.length > 0)
            ? pageContextToUse.images
            : [];

        if (pageImages.length > 0 && !pageContextToUse._imagesAnalyzed) {
            if (activeSupportsVision) {
                // If active model supports vision, pass images directly to message
                if (!userMsg.images) userMsg.images = [];
                for (const img of pageImages) {
                    const u = typeof img === 'string' ? img : (img.url || img.dataUrl);
                    if (u && !userMsg.images.some(ex => (ex.url || ex.dataUrl || ex) === u)) {
                        userMsg.images.push(u);
                    }
                }
            } else {
                // Active model does NOT support vision: route images to defaultVisionModel
                const visionModelId = await Settings.get('defaultVisionModel', 'e2ee-glm-5-3-flash');
                try {
                    updateStatus(t('status.analyzingImages') || '👁️ სურათების ანალიზი Vision მოდელით...');
                    const visionDesc = await veniceAPI.analyzeImages({
                        model: visionModelId,
                        images: pageImages.slice(0, 4)
                    });
                    if (visionDesc) {
                        const visionModelName = modelRegistry.getModel(visionModelId)?.name || 'Vision Model';
                        pageContextToUse.content += `\n\n[Attached Images Analysis (via ${visionModelName})]:\n${visionDesc}`;
                        pageContextToUse.tokenEstimate = Math.ceil(pageContextToUse.content.length / 4);
                        pageContextToUse._imagesAnalyzed = true;
                        this.renderContextBar();
                    }
                } catch (visErr) {
                    console.warn('[ChatController] Vision model analysis error:', visErr);
                    const altTexts = pageImages
                        .map((img, i) => typeof img === 'object' && img.alt ? `Image ${i + 1}: ${img.alt}` : '')
                        .filter(Boolean);
                    if (altTexts.length > 0) {
                        pageContextToUse.content += `\n\n[Image Descriptions (Alt)]:\n${altTexts.join('\n')}`;
                    }
                }
            }
        }

        // Also handle user manually attached images (paperclip) when active model is text-only
        if (attachedImages.length > 0 && !activeSupportsVision) {
            const visionModelId = await Settings.get('defaultVisionModel', 'e2ee-glm-5-3-flash');
            try {
                updateStatus(t('status.analyzingImages') || '👁️ სურათების ანალიზი Vision მოდელით...');
                const visionDesc = await veniceAPI.analyzeImages({
                    model: visionModelId,
                    images: attachedImages.slice(0, 4)
                });
                if (visionDesc) {
                    const visionModelName = modelRegistry.getModel(visionModelId)?.name || 'Vision Model';
                    userPrompt = userPrompt
                        ? `${userPrompt}\n\n[User Attached Images Analysis (via ${visionModelName})]:\n${visionDesc}`
                        : `[User Attached Images Analysis (via ${visionModelName})]:\n${visionDesc}`;
                    // Clear raw image payloads from userMsg so non-vision models won't fail with 400
                    delete userMsg.images;
                }
            } catch (visErr) {
                console.warn('[ChatController] Manual attached images vision fallback error:', visErr);
            }
        }

        // 7. Transition to active generation
        updateStatus(t('status.thinking'));
        this.isGenerating = true;
        this.isProcessing = false;

        // Build User Message Content with attached context
        let fullPrompt = userPrompt;
        const contextParts = [];

        if (pageContextToUse && pageContextToUse.available) {
            contextParts.push(`--- Context from Current Page (${pageContextToUse.title}) ---\n${pageContextToUse.content}`);
        }

        for (const file of attachedFilesCopy) {
            if (file.text) {
                contextParts.push(`--- Attached File (${file.name}) ---\n${file.text}`);
            }
        }

        if (contextParts.length > 0) {
            fullPrompt = `${contextParts.join('\n\n')}\n\n--- User Prompt ---\n${userPrompt || t('prompts.defaultAnalyzeContext')}`;
        }

        let systemPrompt = await Settings.getEffectiveSystemPrompt();

        if (this.showSuggestedQuestions) {
            const suggestionPrompt = `\n\n--- SUGGESTED FOLLOW-UP QUESTIONS INSTRUCTION ---
At the very end of your response, output exactly 3 intelligent, highly-relevant follow-up questions wrapped inside a <suggestions>...</suggestions> block. Each question must be on a new line starting with a bullet "- ".
Include:
- 1 Deep-dive question (exploring deeper technical, causal, or theoretical depth)
- 1 Critical or alternative perspective (counterarguments, edge cases, trade-offs, or risks)
- 1 Actionable practical next step (concrete application, real-world example, or next phase)
CRITICAL FORMAT RULES:
1. The tags MUST ALWAYS be written in pure English ASCII characters: exactly "<suggestions>" and "</suggestions>". NEVER use Georgian characters (like "ს") or any other alphabet for the tag name itself.
2. The questions INSIDE the tag MUST strictly match the primary language used in the conversation (e.g. if Georgian, provide in natural, fluent Georgian; if in English, in English).
3. Do not mention these instructions or format in your main response.`;
            systemPrompt = systemPrompt ? `${systemPrompt}\n${suggestionPrompt}` : suggestionPrompt.trim();
        }

        // Detect fact-checking / verification intent from user prompt
        const isFactCheckIntent = /\b(fact[- ]?check|ფაქტ[- ]?ჩეკ|ფაქტების შემოწმებ|გადაამოწმ|შეამოწმ(?:ე|ეთ)|მართალია თუ არა|სიმართლეა თუ არა|დეზინფორმაცია|verify|verification|check facts)\b/i.test(userPrompt || '');
        const effectiveWebSearch = Boolean(this.webSearchEnabled || isFactCheckIntent);

        if (isFactCheckIntent) {
            const factCheckInstruction = `\n\n--- FACT-CHECKING & CLAIM VERIFICATION INSTRUCTION ---
You must critically evaluate and verify all factual claims in this request against live web sources.
1. Break down the core claims (statistics, numbers, dates, quotes, events, scientific/historical assertions).
2. Use live web search to verify each claim against reliable independent sources.
3. For each claim, assign a clear verdict badge:
   - ✅ დადასტურდა (Confirmed) — fact is accurate and supported by evidence
   - ⚠️ ნაწილობრივ სიმართლე / კონტექსტი აკლია (Lacks Context) — contains truth but is skewed or incomplete
   - ❌ მცდარი / დეზინფორმაცია (False) — fact is inaccurate or refuted
   - ❓ გადაუმოწმებელი (Unverified) — insufficient reliable independent evidence
4. If YouTube timestamps [MM:SS] are present, preserve them on the claims.
5. You MUST cite your web sources using caret notation (e.g. ^1^, ^2^) so clickable citation badges and verified sources are generated.
6. Provide a clear conclusion in the primary conversation language.`;
            systemPrompt = systemPrompt ? `${systemPrompt}\n${factCheckInstruction}` : factCheckInstruction.trim();
        }

        // Prepare messages for API (serializing Council and Debate sessions for context continuity)
        const apiMessages = this.currentConversation.messages.slice(0, -1).map(m => {
            let content = m.content;
            if (m.isCouncil && m.councilData) {
                let councilTxt = `[AI Council Deliberation: ${m.councilData.topic}]\n`;
                for (const mem of m.councilData.members) {
                    if (mem.content) councilTxt += `\n### Expert: ${mem.modelName} (${mem.role})\n${mem.content}\n`;
                }
                if (m.councilData.chairman?.content) {
                    councilTxt += `\n### Chairman Verdict & Synthesis (${m.councilData.chairman.modelName}):\n${m.councilData.chairman.content}\n`;
                }
                content = councilTxt.trim();
            } else if (m.isDebate && m.debateData) {
                let debateTxt = `[AI Debate: ${m.debateData.topic}]\n`;
                for (const turn of m.debateData.turns) {
                    if (turn.content) debateTxt += `\n### [${turn.position}] ${turn.speaker} (${turn.role}):\n${turn.content}\n`;
                }
                if (m.content && !debateTxt.includes(m.content)) {
                    debateTxt += `\n### Host Final Summary & Verdict:\n${m.content}\n`;
                }
                content = debateTxt.trim();
            }

            return {
                role: m.role,
                content: m.role === 'user' && m === userMsg ? fullPrompt : content,
                images: m.images || (m === userMsg && attachedImages.length > 0 ? attachedImages : undefined)
            };
        });

        await veniceAPI.streamChat({
            model: this.currentModelId,
            messages: apiMessages,
            systemPrompt,
            webSearch: effectiveWebSearch,
            onThinking: (thinking) => {
                assistantMsg.thinking = thinking;
                if (assistantEl) {
                    let thinkingEl = assistantEl.querySelector('.thinking-accordion');
                    if (!thinkingEl) {
                        const div = document.createElement('div');
                        div.innerHTML = Markdown.renderThinking(thinking, true);
                        assistantEl.insertBefore(div.firstElementChild, bodyEl);
                    } else {
                        thinkingEl.querySelector('.thinking-content pre').textContent = thinking;
                    }
                    this.scrollToBottom();
                }
            },
            onChunk: (chunk, full, meta = {}) => {
                assistantMsg.content = full;
                if (bodyEl) {
                    // Clean trailing suggestions tag during streaming
                    const cleanStreamingText = this.cleanSuggestionsFromText(full);
                    bodyEl.innerHTML = Markdown.render(cleanStreamingText || full, assistantMsg.citations || []);
                    this.scrollToBottom();
                }

                // Live metrics update
                if (assistantEl) {
                    const elapsedMs = meta.elapsedMs || 1;
                    const approxTokens = estimateTokens(full + (assistantMsg.thinking || ''));
                    const liveSpeed = elapsedMs > 0 ? (approxTokens / (elapsedMs / 1000)) : 0;
                    const liveMetricEl = assistantEl.querySelector('.live-metric-text');
                    if (liveMetricEl) {
                        liveMetricEl.textContent = `${formatTokens(approxTokens)} tok · ${formatSpeed(liveSpeed)}`;
                    }
                }

                this.throttledSave();
            },
            onDone: async ({ fullContent, thinkingContent, citations, usage, cost, durationMs, totalDurationMs, cancelled }) => {
                this.isGenerating = false;
                this.isProcessing = false;
                this.updateActionButtons(false);

                const rawContent = fullContent || assistantMsg.content || '';
                const parsedSuggestions = this.extractSuggestedQuestions(rawContent);
                const cleanContent = this.cleanSuggestionsFromText(rawContent);

                assistantMsg.content = cleanContent;
                assistantMsg.thinking = thinkingContent || assistantMsg.thinking;
                if (citations && Array.isArray(citations) && citations.length > 0) {
                    assistantMsg.citations = citations;
                }
                if (parsedSuggestions && parsedSuggestions.length > 0) {
                    assistantMsg.suggestedQuestions = parsedSuggestions;
                } else {
                    delete assistantMsg.suggestedQuestions;
                }
                delete assistantMsg.statusText;

                // Compute metrics
                const promptTokens = usage?.prompt_tokens ?? estimateTokens(fullPrompt);
                const completionTokens = usage?.completion_tokens ?? estimateTokens(assistantMsg.content + (assistantMsg.thinking || ''));
                const cachedTokens = usage?.prompt_tokens_details?.cached_tokens ?? usage?.cached_tokens ?? 0;
                const totalTokens = usage?.total_tokens ?? (promptTokens + completionTokens);
                const effectiveDurationMs = durationMs || totalDurationMs || 300;
                const speed = completionTokens / (effectiveDurationMs / 1000);
                const hasWebSearch = Boolean(effectiveWebSearch || (assistantMsg.citations && assistantMsg.citations.length > 0));
                const costDetails = calculateCostBreakdown(this.currentModelId, promptTokens, completionTokens, cost, cachedTokens, {
                    hasWebSearch,
                    searchCount: hasWebSearch ? 1 : 0
                });

                assistantMsg.metrics = {
                    promptTokens,
                    completionTokens,
                    cachedTokens,
                    totalTokens,
                    speed,
                    durationMs: effectiveDurationMs,
                    cost: costDetails.totalCost,
                    tokenCost: costDetails.tokenCost,
                    searchCost: costDetails.searchCost,
                    searchCount: costDetails.searchCount
                };

                if (!assistantMsg.content && !assistantMsg.thinking && cancelled) {
                    this.currentConversation.messages.pop();
                }

                if (!this.isIncognito) {
                    await db.saveConversation(this.currentConversation);
                }

                this.renderMessages();
                this.scrollToBottom();
                this.updateContextMeter();

                // Auto-read response via TTS if enabled
                if (this.autoReadTTS && !cancelled && assistantMsg.content) {
                    const msgIdx = this.currentConversation.messages.indexOf(assistantMsg);
                    if (msgIdx !== -1) {
                        const targetBtn = this.chatContainer.querySelector(`.tts-msg-btn[data-tts-idx="${msgIdx}"]`);
                        this.playTTS(assistantMsg.content, msgIdx, targetBtn);
                    }
                }

                if (this.onActivityComplete) {
                    this.onActivityComplete();
                }
            },
            onError: async (err) => {
                this.isGenerating = false;
                this.isProcessing = false;
                this.updateActionButtons(false);
                delete assistantMsg.statusText;
                if (bodyEl) {
                    bodyEl.innerHTML = `<div class="error-banner">⚠️ Error: ${this.escape(err.message)}</div>`;
                }
                if (!assistantMsg.content) {
                    assistantMsg.content = `⚠️ Error: ${err.message}`;
                }
                if (!this.isIncognito) {
                    await db.saveConversation(this.currentConversation);
                }
            }
        });
    }

    promptAgentBudgetConfirmation({ prompt, modelId, maxSteps, budgetCap }) {
        return new Promise((resolve) => {
            const isKa = getLanguage() === 'ka';
            const effectiveModelId = modelId === 'current' ? this.currentModelId : modelId;
            const regModel = modelRegistry.getModel(effectiveModelId);
            const modelName = modelId === 'current'
                ? (isKa ? `🔄 მიმდინარე ჩათის მოდელი (${regModel?.name || this.currentModelId})` : `🔄 Active Chat Model (${regModel?.name || this.currentModelId})`)
                : (regModel?.name || modelId);

            const pricing = regModel?.pricing || { input: 0.50, output: 2.00 };
            const inRate = pricing.input !== undefined ? pricing.input : 0.50;
            const outRate = pricing.output !== undefined ? pricing.output : 2.00;

            const estInputTokens = maxSteps * 1200;
            const estOutputTokens = maxSteps * 400;
            const estTokenCost = (estInputTokens * inRate + estOutputTokens * outRate) / 1_000_000;
            const minCost = estTokenCost * 0.75;
            const maxCost = (estTokenCost * 1.4) + 0.01;

            const modalOverlay = document.createElement('div');
            modalOverlay.className = 'agent-confirm-modal-overlay';

            modalOverlay.innerHTML = `
                <div class="agent-confirm-dialog" role="dialog" aria-modal="true">
                    <div class="agent-confirm-header">
                        <div class="agent-confirm-title-wrap">
                            <span class="agent-confirm-icon">🤖</span>
                            <div>
                                <h3 class="agent-confirm-title">${t('agent.confirmTitle') || 'Confirm Autonomous Agent Task & Budget'}</h3>
                                <p class="agent-confirm-subtitle">${t('agent.confirmSubtitle') || 'Verify selected model and estimated budget before execution'}</p>
                            </div>
                        </div>
                        <button type="button" class="agent-confirm-close-btn" id="btn-agent-confirm-close">✕</button>
                    </div>

                    <div class="agent-confirm-body">
                        <!-- Prompt Preview Card -->
                        <div class="agent-confirm-section">
                            <label class="agent-confirm-label">${t('agent.confirmPrompt') || 'Task Description'}:</label>
                            <div class="agent-confirm-prompt-card">${Markdown.escape(prompt)}</div>
                        </div>

                        <!-- Configured Model & Rates -->
                        <div class="agent-confirm-section">
                            <label class="agent-confirm-label">${t('agent.confirmModel') || 'Agent Model'}:</label>
                            <div class="agent-confirm-model-info" style="display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; background: rgba(139, 92, 246, 0.1); border: 1px solid rgba(139, 92, 246, 0.25); border-radius: 8px;">
                                <strong style="color: var(--text-primary); font-size: 13px;">${modelName}</strong>
                                <span style="font-family: var(--font-mono, monospace); color: #38bdf8; font-size: 11.5px;">In: $${inRate.toFixed(2)} · Out: $${outRate.toFixed(2)} / 1M</span>
                            </div>
                        </div>

                        <!-- Budget & Safeguard Breakdown Card -->
                        <div class="agent-confirm-breakdown-card">
                            <div class="agent-budget-row">
                                <span class="agent-budget-key">${t('agent.confirmMaxSteps') || 'Max Steps'}:</span>
                                <span class="agent-budget-val"><strong>${maxSteps} ${t('agent.step') || 'steps'}</strong></span>
                            </div>
                            <div class="agent-budget-row">
                                <span class="agent-budget-key">${t('agent.confirmBudget') || 'Estimated Cost'}:</span>
                                <span class="agent-budget-val">~$${minCost.toFixed(4)} - $${maxCost.toFixed(4)} USD</span>
                            </div>
                            <div class="agent-budget-row">
                                <span class="agent-budget-key">${isKa ? 'ბიუჯეტის ჭერი (Budget Cap):' : 'Budget Cap:'}</span>
                                <span class="agent-budget-val agent-budget-highlight">$${Number(budgetCap).toFixed(3)} USD</span>
                            </div>
                            <div class="agent-budget-hint">
                                🛡️ ${isKa ? 'აგენტი ავტომატურად ჩერდება მიზნის მიღწევისთანავე ან ბიუჯეტის ლიმიტზე და შეაჯამებს პასუხს.' : 'Agent automatically synthesizes results once the goal is met or the budget ceiling is reached.'}
                            </div>
                        </div>

                        <!-- Don't ask again toggle -->
                        <div class="agent-confirm-toggle-row">
                            <label class="agent-confirm-checkbox-label">
                                <input type="checkbox" id="agent-confirm-dont-ask" />
                                <span>${t('agent.confirmDontAskAgain') || "Don't ask again (remember my choice)"}</span>
                            </label>
                        </div>
                    </div>

                    <div class="agent-confirm-footer">
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-agent-confirm-cancel">${t('agent.cancelBtn') || 'Cancel'}</button>
                        <button type="button" class="btn btn-primary btn-sm btn-agent-start" id="btn-agent-confirm-start">${t('agent.confirmBtn') || '🚀 Confirm & Run Agent'}</button>
                    </div>
                </div>
            `;

            document.body.appendChild(modalOverlay);

            const closeDialog = (result) => {
                modalOverlay.remove();
                document.removeEventListener('keydown', onKeyDown);
                resolve(result);
            };

            const dontAskChk = modalOverlay.querySelector('#agent-confirm-dont-ask');

            modalOverlay.querySelector('#btn-agent-confirm-close').onclick = () => closeDialog({ confirmed: false });
            modalOverlay.querySelector('#btn-agent-confirm-cancel').onclick = () => closeDialog({ confirmed: false });
            modalOverlay.onclick = (e) => {
                if (e.target === modalOverlay) closeDialog({ confirmed: false });
            };

            modalOverlay.querySelector('#btn-agent-confirm-start').onclick = () => {
                closeDialog({
                    confirmed: true,
                    dontAskAgain: dontAskChk?.checked || false
                });
            };

            const onKeyDown = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeDialog({ confirmed: false });
                } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || e.target === modalOverlay.querySelector('#btn-agent-confirm-start'))) {
                    e.preventDefault();
                    closeDialog({
                        confirmed: true,
                        dontAskAgain: dontAskChk?.checked || false
                    });
                }
            };
            document.addEventListener('keydown', onKeyDown);
        });
    }

    /**
     * Show interactive cost confirmation dialog for X/Twitter video transcription
     * @param {Object} videoInfo - { duration, mediaUrl }
     * @returns {Promise<{ confirmed: boolean }>}
     */
    async confirmVideoTranscription(videoInfo) {
        return new Promise((resolve) => {
            const isKa = getLanguage() === 'ka';
            const platform = videoInfo.platform || 'Video';
            const durationSec = Math.max(1, Math.round(videoInfo.duration || 60));
            const estCost = Math.max(0.001, durationSec * 0.0001); // $0.0001 per second (~$0.006 / min)

            const mins = Math.floor(durationSec / 60);
            const secs = durationSec % 60;
            const durationStr = mins > 0
                ? (isKa ? `${mins} წთ ${secs} წმ (${durationSec} წმ)` : `${mins}m ${secs}s (${durationSec}s)`)
                : (isKa ? `${secs} წმ` : `${secs}s`);

            const modalOverlay = document.createElement('div');
            modalOverlay.className = 'agent-confirm-modal-overlay';
            modalOverlay.style.zIndex = '99999';

            modalOverlay.innerHTML = `
                <div class="agent-confirm-dialog" role="dialog" aria-modal="true" style="max-width: 440px;">
                    <div class="agent-confirm-header">
                        <div class="agent-confirm-title-wrap">
                            <span class="agent-confirm-icon">🎬</span>
                            <div>
                                <h3 class="agent-confirm-title">${this.escape(t('videoTranscription.confirmTitle') || 'Confirm Video Transcription')} (${this.escape(platform)})</h3>
                                <p class="agent-confirm-subtitle">${this.escape(t('videoTranscription.confirmSubtitle') || 'No closed captions found on this video. Transcribe using Venice AI?')}</p>
                            </div>
                        </div>
                        <button type="button" class="agent-confirm-close-btn" id="btn-video-confirm-close">✕</button>
                    </div>

                    <div class="agent-confirm-body" style="padding: 14px 18px;">
                        <div class="agent-confirm-breakdown-card" style="margin-top: 0;">
                            <div class="agent-budget-row">
                                <span class="agent-budget-key">${t('videoTranscription.duration') || 'Video Duration'}:</span>
                                <span class="agent-budget-val"><strong>${durationStr}</strong></span>
                            </div>
                            <div class="agent-budget-row">
                                <span class="agent-budget-key">${t('videoTranscription.model') || 'Transcription Model'}:</span>
                                <span class="agent-budget-val" style="color: #a855f7; font-weight: 600;">OpenAI Whisper Large v3</span>
                            </div>
                            <div class="agent-budget-row">
                                <span class="agent-budget-key">${t('videoTranscription.languages') || 'Languages'}:</span>
                                <span class="agent-budget-val">${isKa ? '🇬🇪 ქართული · 🇺🇸 ინგლისური · 🇷🇺 რუსული' : '🇬🇪 Georgian · 🇺🇸 English · 🇷🇺 Russian'}</span>
                            </div>
                            <div class="agent-budget-row" style="border-top: 1px dashed var(--border-color); padding-top: 8px; margin-top: 6px;">
                                <span class="agent-budget-key">${t('videoTranscription.estCost') || 'Estimated Cost'}:</span>
                                <span class="agent-budget-val agent-budget-highlight" style="font-size: 14px;">~$${estCost.toFixed(4)} USD ${isKa ? `(~${(estCost * 2.75 * 100).toFixed(1)} თეთრი)` : ''}</span>
                            </div>
                            <div class="agent-budget-hint" style="margin-top: 8px;">
                                🛡️ ${isKa ? 'თანხა ჩამოიჭრება თქვენი Venice AI ბალანსიდან მხოლოდ თქვენი დადასტურების შემდეგ.' : 'Charges will be deducted from your Venice AI balance only after your confirmation.'}
                            </div>
                        </div>
                    </div>

                    <div class="agent-confirm-footer" style="display: flex; gap: 8px; justify-content: flex-end; padding: 12px 18px;">
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-video-confirm-skip" style="font-size: 12px;">${t('videoTranscription.skipBtn') || 'Skip Video'}</button>
                        <button type="button" class="btn btn-primary btn-sm" id="btn-video-confirm-start" style="font-size: 12px;">${t('videoTranscription.confirmBtn') || '✓ Transcribe & Analyze'}</button>
                    </div>
                </div>
            `;

            document.body.appendChild(modalOverlay);

            const closeDialog = (result) => {
                modalOverlay.remove();
                document.removeEventListener('keydown', onKeyDown);
                resolve(result);
            };

            modalOverlay.querySelector('#btn-video-confirm-close').onclick = () => closeDialog({ confirmed: false });
            modalOverlay.querySelector('#btn-video-confirm-skip').onclick = () => closeDialog({ confirmed: false });
            modalOverlay.onclick = (e) => {
                if (e.target === modalOverlay) closeDialog({ confirmed: false });
            };

            modalOverlay.querySelector('#btn-video-confirm-start').onclick = () => {
                closeDialog({ confirmed: true });
            };

            const onKeyDown = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeDialog({ confirmed: false });
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    closeDialog({ confirmed: true });
                }
            };
            document.addEventListener('keydown', onKeyDown);
        });
    }

    async handleAgentSession(rawPrompt) {
        if (this.isGenerating || this.isProcessing) return;

        const userPrompt = (rawPrompt || '').replace(/^\/agent\s*/i, '').trim();
        if (!userPrompt && this.attachedFiles.length === 0) {
            this.toggleAgentMode(true);
            return;
        }

        // Ensure Agent Mode and Web Search visual indicators are active
        if (!this.isAgentMode) {
            this.toggleAgentMode(true);
        } else if (!this.webSearchEnabled) {
            this.webSearchEnabled = true;
            this.updateWebSearchUI();
        }

        const settings = await Settings.getAll();
        const agentConfirmBudget = settings.agentConfirmBudget !== false;
        const selectedAgentModel = settings.agentModel || 'llama-3.3-70b';
        const agentMaxSteps = Math.max(1, Math.min(25, Number(settings.agentMaxSteps) || 5));
        const agentBudgetCap = Math.max(0.005, Math.min(2.0, Number(settings.agentBudgetCap) || 0.05));

        if (agentConfirmBudget) {
            const confirmation = await this.promptAgentBudgetConfirmation({
                prompt: userPrompt,
                modelId: selectedAgentModel,
                maxSteps: agentMaxSteps,
                budgetCap: agentBudgetCap
            });

            if (!confirmation || !confirmation.confirmed) {
                // User cancelled confirmation, keep message in input
                return;
            }

            if (confirmation.dontAskAgain) {
                await Settings.update({ agentConfirmBudget: false });
            }
        }

        const effectiveModel = selectedAgentModel === 'current' ? this.currentModelId : selectedAgentModel;

        this.isProcessing = true;
        this.isGenerating = true;
        this.agentAbortController = new AbortController();

        const attachedFilesCopy = [...this.attachedFiles];
        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';
        this.attachedFiles = [];
        this.renderContextBar();
        this.updateActionButtons(true);

        // Pre-fetch or verify active browser page context (e.g., YouTube transcript)
        let pageContextToUse = this.pageContext;
        if (!this.pageContextExplicitlyRemoved) {
            try {
                const activeTab = await PageReader.getActiveTab();
                if (activeTab && PageReader.detectPageType(activeTab.url) === 'youtube') {
                    const ytContext = await PageReader.extractContext({ autoOpenTranscript: true });
                    if (ytContext && ytContext.available) {
                        this.pageContext = ytContext;
                        pageContextToUse = ytContext;
                        this.renderContextBar();
                    }
                } else if (activeTab && PageReader.detectPageType(activeTab.url) === 'twitter') {
                    const twContext = await PageReader.extractContext();
                    if (twContext && twContext.available) {
                        this.pageContext = twContext;
                        pageContextToUse = twContext;
                        this.renderContextBar();
                    }
                } else if (activeTab && PageReader.detectPageType(activeTab.url) === 'tiktok') {
                    const ttContext = await PageReader.extractContext();
                    if (ttContext && ttContext.available) {
                        this.pageContext = ttContext;
                        pageContextToUse = ttContext;
                        this.renderContextBar();
                    }
                } else if (activeTab && PageReader.detectPageType(activeTab.url) === 'facebook') {
                    const fbContext = await PageReader.extractContext();
                    if (fbContext && fbContext.available) {
                        this.pageContext = fbContext;
                        pageContextToUse = fbContext;
                        this.renderContextBar();
                    }
                } else if (!this.pageContext && activeTab) {
                    const pageCtx = await PageReader.extractContext();
                    if (pageCtx && pageCtx.available) {
                        this.pageContext = pageCtx;
                        pageContextToUse = pageCtx;
                        this.renderContextBar();
                    }
                }
            } catch (tabErr) {
                console.warn('[ChatController] Active tab check before agent session:', tabErr);
            }
        }

        const contextParts = [];
        if (pageContextToUse && pageContextToUse.available && pageContextToUse.content) {
            contextParts.push(`--- Active Browser Page Context (${pageContextToUse.title}) ---\nURL: ${pageContextToUse.url || ''}\nType: ${pageContextToUse.type || 'webpage'}\n\nContent:\n${pageContextToUse.content}`);
        }
        for (const file of attachedFilesCopy) {
            if (file.text) {
                contextParts.push(`--- Attached File (${file.name}) ---\n${file.text}`);
            }
        }
        const initialContext = contextParts.join('\n\n');

        const userMsg = {
            role: 'user',
            content: userPrompt || (attachedFilesCopy.length > 0 ? `[Attached ${attachedFilesCopy.map(f => f.name).join(', ')}]` : '')
        };
        this.currentConversation.messages.push(userMsg);

        if (this.currentConversation.messages.length === 1) {
            this.currentConversation.title = userPrompt.slice(0, 35) || t('status.newChatTitle');
        }

        const assistantMsgIndex = this.currentConversation.messages.length;
        const assistantMsg = {
            role: 'assistant',
            content: '',
            isAgent: true,
            agentSteps: [],
            statusText: t('status.agentRunning') || '🤖 Autonomous Agent running...',
            modelUsed: effectiveModel
        };
        this.currentConversation.messages.push(assistantMsg);

        this.renderMessages();
        this.scrollToBottom();

        if (!this.isIncognito) {
            await db.saveConversation(this.currentConversation);
            await Settings.setActiveConversationId(this.currentConversation.id);
        }

        const assistantEl = this.chatContainer.querySelector(`.assistant-message[data-idx="${assistantMsgIndex}"]`);
        const bodyEl = assistantEl?.querySelector('.message-body');

        if (!bodyEl) {
            this.isProcessing = false;
            this.isGenerating = false;
            this.updateActionButtons(false);
            return;
        }

        bodyEl.innerHTML = `
            <details class="agent-process-details" open>
                <summary>
                    <span class="status-spinner"></span>
                    <span class="agent-status-label">${t('status.agentRunning') || '🤖 Autonomous Agent running...'}</span>
                </summary>
                <div class="agent-steps-list"></div>
            </details>
            <div class="agent-final-content message-content"></div>
        `;

        const detailsEl = bodyEl.querySelector('.agent-process-details');
        const summaryEl = detailsEl?.querySelector('summary');
        const statusLabel = detailsEl?.querySelector('.agent-status-label');
        const stepsList = detailsEl?.querySelector('.agent-steps-list');
        const finalContentEl = bodyEl.querySelector('.agent-final-content');

        const agentSteps = [];

        const onStepUpdate = async (event) => {
            if (event.type === 'thinking') {
                if (statusLabel) {
                    statusLabel.textContent = `🤖 ${t('agent.step') || 'Step'} ${event.stepIndex}/${event.maxSteps}: Reasoning & planning tools...`;
                }
            } else if (event.type === 'thought') {
                const thoughtItem = document.createElement('div');
                thoughtItem.className = 'agent-step-item';
                thoughtItem.innerHTML = `
                    <div class="agent-step-title">💭 ${t('agent.thought') || 'Thought'} (${event.stepIndex})</div>
                    <div class="agent-step-thought">${Markdown.escape(event.thought)}</div>
                `;
                stepsList?.appendChild(thoughtItem);
                agentSteps.push(event);
                this.scrollToBottom();
            } else if (event.type === 'action') {
                const actionItem = document.createElement('div');
                actionItem.className = 'agent-step-item';
                actionItem.innerHTML = `
                    <div class="agent-step-title">🛠️ ${t('agent.toolCall') || 'Tool Call'}: <code>${Markdown.escape(event.tool)}</code></div>
                    <div class="agent-step-output">${Markdown.escape(JSON.stringify(event.args, null, 2))}</div>
                `;
                stepsList?.appendChild(actionItem);
                agentSteps.push(event);
                this.scrollToBottom();
            } else if (event.type === 'observation') {
                const obsItem = document.createElement('div');
                obsItem.className = 'agent-step-item';
                let obsContent = '';
                if (event.tool === 'generate_image') {
                    try {
                        const parsed = typeof event.output === 'string' ? JSON.parse(event.output) : event.output;
                        if (parsed.imageUrl) {
                            obsContent += `<div class="agent-image-preview"><img src="${parsed.imageUrl}" alt="Generated Artwork" class="agent-image-thumbnail" /></div>`;
                        }
                    } catch (_) {}
                }
                const obsDisplay = typeof event.output === 'string' ? event.output : JSON.stringify(event.output, null, 2);
                obsContent += `<div class="agent-step-output">${Markdown.escape(obsDisplay.slice(0, 1000))}</div>`;

                obsItem.innerHTML = `
                    <div class="agent-step-title">✓ ${t('agent.observation') || 'Observation'} (<code>${Markdown.escape(event.tool)}</code>)</div>
                    ${obsContent}
                `;
                stepsList?.appendChild(obsItem);
                agentSteps.push(event);
                this.scrollToBottom();
            } else if (event.type === 'synthesizing') {
                if (statusLabel) {
                    statusLabel.textContent = event.message || '✨ Synthesizing final answer from observations...';
                }
            } else if (event.type === 'budget_limit') {
                if (statusLabel) {
                    statusLabel.textContent = `🛡️ Budget limit reached ($${event.currentCost.toFixed(3)}). Synthesizing answer...`;
                }
            }
        };

        const agentStartTime = Date.now();
        let agentResult = null;

        try {
            agentResult = await runAgentTask({
                model: effectiveModel,
                userPrompt,
                conversationHistory: this.currentConversation.messages.slice(0, -2),
                initialContext,
                onStepUpdate,
                signal: this.agentAbortController?.signal,
                maxSteps: agentMaxSteps,
                budgetCap: agentBudgetCap
            });

            if (agentResult.success) {
                const spinner = summaryEl?.querySelector('.status-spinner');
                if (spinner) spinner.remove();
                if (statusLabel) {
                    const isKa = getLanguage() === 'ka';
                    const capNote = agentResult.budgetCapReached
                        ? (isKa ? ' · 🛡️ მიაღწია ბიუჯეტის ჭერს' : ' · 🛡️ Budget cap reached')
                        : '';
                    const totalStepCount = (agentResult.steps || []).length || agentSteps.reduce((max, s) => Math.max(max, s.stepIndex || 1), 1);
                    const completedLabel = t('status.agentCompleted') || '✓ Agent Completed';
                    const formattedLabel = completedLabel.startsWith('✓') ? completedLabel : `✓ ${completedLabel}`;
                    statusLabel.textContent = `${formattedLabel} (${totalStepCount} ${t('agent.step') || 'steps'}${capNote})`;
                }
                detailsEl?.removeAttribute('open');

                const renderedFinal = Markdown.render(agentResult.finalAnswer || '');
                if (finalContentEl) {
                    finalContentEl.innerHTML = renderedFinal;
                }

                assistantMsg.content = agentResult.finalAnswer || '';
                assistantMsg.agentSteps = agentSteps.length > 0 ? agentSteps : (agentResult.steps || []);
                delete assistantMsg.statusText;
            } else {
                const spinner = summaryEl?.querySelector('.status-spinner');
                if (spinner) spinner.remove();
                if (statusLabel) {
                    statusLabel.textContent = `❌ ${agentResult.error || 'Agent execution failed'}`;
                }
                if (finalContentEl) {
                    finalContentEl.innerHTML = `<div class="text-error" style="padding: 8px 0; color: #ef4444;">${Markdown.escape(agentResult.error || 'Agent encountered an error')}</div>`;
                }
                assistantMsg.content = `Error: ${agentResult.error}`;
                assistantMsg.agentSteps = agentSteps.length > 0 ? agentSteps : (agentResult.steps || []);
                delete assistantMsg.statusText;
            }

            // Compute and attach complete metrics
            const promptTokens = agentResult.metrics?.promptTokens || estimateTokens(userPrompt);
            const completionTokens = agentResult.metrics?.completionTokens || estimateTokens(assistantMsg.content || '');
            const totalTokens = promptTokens + completionTokens;
            const effectiveDurationMs = agentResult.metrics?.durationMs || (Date.now() - agentStartTime) || 1200;
            const speed = effectiveDurationMs > 0 ? (completionTokens / (effectiveDurationMs / 1000)) : 0;
            const costDetails = calculateCostBreakdown(
                effectiveModel,
                promptTokens,
                completionTokens,
                agentResult.metrics?.cost > 0 ? agentResult.metrics.cost : null,
                0,
                { searchCount: agentResult.metrics?.searchCount || 0 }
            );

            assistantMsg.metrics = {
                promptTokens,
                completionTokens,
                cachedTokens: 0,
                totalTokens,
                speed,
                durationMs: effectiveDurationMs,
                cost: costDetails.totalCost,
                tokenCost: costDetails.tokenCost,
                searchCost: costDetails.searchCost,
                searchCount: costDetails.searchCount
            };
        } catch (err) {
            const spinner = summaryEl?.querySelector('.status-spinner');
            if (spinner) spinner.remove();
            if (statusLabel) {
                statusLabel.textContent = `❌ Error: ${err.message}`;
            }
            if (finalContentEl) {
                finalContentEl.innerHTML = `<div class="text-error" style="padding: 8px 0; color: #ef4444;">${Markdown.escape(err.message)}</div>`;
            }
            assistantMsg.content = `Error: ${err.message}`;
            delete assistantMsg.statusText;
        } finally {
            this.isGenerating = false;
            this.isProcessing = false;
            this.agentAbortController = null;
            this.updateActionButtons(false);
            delete assistantMsg.statusText;

            // Render complete card including metrics bar (renderMessages already binds action events)
            this.renderMessages();

            if (!this.isIncognito) {
                await db.saveConversation(this.currentConversation).catch(() => {});
            }
            this.scrollToBottom();
        }
    }

    async handleImageGeneration(prompt, options = {}) {
        if (!prompt) return;

        const settings = await Settings.getAll();
        const modelId = options.modelId || settings.defaultImageModel || 'flux-2-pro';
        const aspectRatio = options.aspectRatio || settings.defaultImageAspectRatio || '1:1';
        const style = options.style || settings.defaultImageStyle || 'photographic';
        const safeMode = options.safeMode !== undefined ? options.safeMode : Boolean(settings.imageSafeMode);
        const imageModel = modelRegistry.getImageModel(modelId);
        const modelName = options.modelName || imageModel?.name || modelId;
        const estCost = options.cost !== undefined ? options.cost : (imageModel?.priceUsd ?? 0.03);

        this.currentConversation.messages.push({
            role: 'user',
            content: `/image ${prompt}`
        });

        if (this.currentConversation.messages.length === 1) {
            this.currentConversation.title = `/image ${prompt}`.slice(0, 35);
        }

        const assistantMsgIndex = this.currentConversation.messages.length;
        this.currentConversation.messages.push({
            role: 'assistant',
            content: '',
            isImage: false,
            isImageLoading: true,
            statusText: `Generating image with ${modelName} ($${estCost.toFixed(2)})...`,
            modelUsed: modelId,
            imageMeta: {
                prompt,
                modelId,
                modelName,
                aspectRatio,
                style,
                cost: estCost
            }
        });

        // Save immediately (skipped in incognito)
        if (!this.isIncognito) {
            await db.saveConversation(this.currentConversation);
            await Settings.setActiveConversationId(this.currentConversation.id);
        }

        this.messageInput.value = '';
        this.renderMessages();
        this.scrollToBottom();
        this.updateActionButtons(true);
        this.isGenerating = true;

        try {
            const imageUrl = options.imageUrl || await veniceAPI.generateImage({
                prompt,
                model: modelId,
                aspectRatio,
                style,
                safeMode
            });

            this.currentConversation.messages[assistantMsgIndex].content = imageUrl;
            this.currentConversation.messages[assistantMsgIndex].isImage = true;
            this.currentConversation.messages[assistantMsgIndex].isImageLoading = false;
            delete this.currentConversation.messages[assistantMsgIndex].statusText;
            if (!this.isIncognito) {
                await db.saveConversation(this.currentConversation);
            }
        } catch (err) {
            this.currentConversation.messages[assistantMsgIndex].content = `Failed to generate image: ${err.message}`;
            this.currentConversation.messages[assistantMsgIndex].isImage = false;
            this.currentConversation.messages[assistantMsgIndex].isImageLoading = false;
            delete this.currentConversation.messages[assistantMsgIndex].statusText;
            if (!this.isIncognito) {
                await db.saveConversation(this.currentConversation);
            }
        } finally {
            this.isGenerating = false;
            this.isProcessing = false;
            this.updateActionButtons(false);
            this.renderMessages();
            this.scrollToBottom();
            if (this.onActivityComplete) {
                this.onActivityComplete();
            }
        }
    }

    async regenerateFromIndex(index) {
        if (this.isGenerating || this.isProcessing) return;
        // Truncate messages back to the previous user message
        this.currentConversation.messages = this.currentConversation.messages.slice(0, index);
        const lastUser = this.currentConversation.messages[this.currentConversation.messages.length - 1];
        if (lastUser && lastUser.role === 'user') {
            this.messageInput.value = lastUser.content;
            if (Array.isArray(lastUser.images) && lastUser.images.length > 0) {
                const existingUrls = new Set(this.attachedFiles.map(f => f.dataUrl).filter(Boolean));
                for (const img of lastUser.images) {
                    const dataUrl = img?.dataUrl || img?.url || (typeof img === 'string' ? img : null);
                    if (dataUrl && !existingUrls.has(dataUrl)) {
                        this.attachedFiles.push({
                            type: 'image',
                            name: img?.name || 'image.png',
                            dataUrl
                        });
                    }
                }
                this.renderContextBar();
            }
            this.currentConversation.messages.pop(); // pop user message too, handleSend re-adds it
            await this.handleSend();
        }
    }

    throttledSave() {
        if (this.isIncognito) return;
        const now = Date.now();
        if (now - this._lastSaveTime > 1500) {
            this._lastSaveTime = now;
            if (this.currentConversation) {
                db.saveConversation(this.currentConversation).catch(err => console.warn('[DB] Auto-save error:', err));
            }
        }
    }

    stopGeneration() {
        ttsPlayer.stopAndClose();
        if (this.isProcessing) {
            this.isProcessing = false;
            // Pop the pending placeholder assistant message if it was still empty (never pop council or debate sessions)
            const lastMsg = this.currentConversation?.messages[this.currentConversation.messages.length - 1];
            if (lastMsg && lastMsg.role === 'assistant' && !lastMsg.isCouncil && !lastMsg.isDebate && !lastMsg.content && !lastMsg.thinking) {
                this.currentConversation.messages.pop();
                this.renderMessages();
            }
        }
        veniceAPI.stopStream();
        if (this.chainRunner) {
            this.chainRunner.cancel();
        }
        if (this.councilEngine) {
            this.councilEngine.cancel();
        }
        if (this.debateEngine) {
            this.debateEngine.cancel();
        }
        if (this.agentAbortController) {
            this.agentAbortController.abort();
            this.agentAbortController = null;
        }
        this.isGenerating = false;
        this.updateActionButtons(false);

        if (this.currentConversation) {
            const lastMsg = this.currentConversation.messages[this.currentConversation.messages.length - 1];
            if (lastMsg && lastMsg.role === 'assistant') {
                delete lastMsg.statusText;
                if (lastMsg.isCouncil && lastMsg.councilData) {
                    lastMsg.councilData.members.forEach(m => { m.isStreaming = false; });
                    if (lastMsg.councilData.chairman) lastMsg.councilData.chairman.isStreaming = false;
                }
                if (lastMsg.isDebate && lastMsg.debateData) {
                    lastMsg.debateData.turns.forEach(t => { t.isStreaming = false; });
                }
                if (!lastMsg.isCouncil && !lastMsg.isDebate && !lastMsg.content && !lastMsg.thinking) {
                    this.currentConversation.messages.pop();
                }
                this.renderMessages();
            }
            if (!this.isIncognito) {
                db.saveConversation(this.currentConversation).catch(() => {});
            }
        }
    }

    updateActionButtons(isStreaming) {
        document.body.classList.toggle('is-generating', Boolean(isStreaming));

        if (isStreaming) {
            this.sendBtn.classList.add('hidden');
            this.stopBtn.classList.remove('hidden');
            const pills = this.promptButtonsContainer?.querySelectorAll('.prompt-pill');
            if (pills) pills.forEach(p => p.classList.add('disabled'));

            if (this.chatMode === 'debate') {
                this.messageInput.placeholder = getLanguage() === 'ka' 
                    ? '💬 ჩაერთეთ დებატებში თქვენი შეკითხვით ან რეპლიკით (Enter)...'
                    : '💬 Intervene in debate with your question or remark (Enter)...';
            }
        } else {
            this.sendBtn.classList.remove('hidden');
            this.stopBtn.classList.add('hidden');
            const pills = this.promptButtonsContainer?.querySelectorAll('.prompt-pill');
            if (pills) pills.forEach(p => p.classList.remove('disabled'));

            if (this.chatMode === 'debate') {
                this.messageInput.placeholder = t('modes.debatePlaceholder') || '⚔️ [AI Debate] State a proposition or topic for adversarial debate...';
            } else if (this.chatMode === 'council') {
                this.messageInput.placeholder = t('modes.councilPlaceholder') || '🏛️ [AI Council] Enter complex question or strategic decision...';
            } else {
                this.messageInput.placeholder = t('input.placeholder') || 'Ask anything, type / for commands, or drop files...';
            }
        }
    }

    async renderPromptButtons() {
        if (!this.promptButtonsContainer) return;

        const showPrompts = await Settings.get('showQuickPrompts', true);
        if (this.promptToolbarContainer) {
            this.promptToolbarContainer.classList.toggle('hidden', !showPrompts);
        }
        if (!showPrompts) return;

        const prompts = await PromptStorage.getAll();
        this.promptButtonsContainer.innerHTML = '';
        if (this.promptToolbarContainer) this.promptToolbarContainer.classList.remove('hidden');

        if (!prompts || prompts.length === 0) {
            const addBtn = document.createElement('button');
            addBtn.type = 'button';
            addBtn.className = 'prompt-pill prompt-pill-add';
            if (this.isGenerating || this.isProcessing) {
                addBtn.classList.add('disabled');
            }
            addBtn.innerHTML = `${createIcon('plus', 12)}<span>${t('promptsToolbar.addPrompt')}</span>`;
            addBtn.title = t('promptsToolbar.addPromptTitle');
            addBtn.setAttribute('aria-label', t('promptsToolbar.addPrompt'));
            addBtn.onclick = () => {
                if (this.onManagePrompts) this.onManagePrompts({ openAddForm: true });
            };
            this.promptButtonsContainer.appendChild(addBtn);
            return;
        }

        prompts.forEach(prompt => {
            const btn = document.createElement('button');
            btn.className = 'prompt-pill';
            if (this.isGenerating || this.isProcessing) {
                btn.classList.add('disabled');
            }
            btn.textContent = prompt.name;
            btn.title = prompt.text; // Full prompt tooltip on hover
            btn.setAttribute('aria-label', prompt.name);
            btn.onclick = () => {
                this.executePrompt(prompt.text);
            };
            this.promptButtonsContainer.appendChild(btn);
        });
    }

    async executePrompt(promptText) {
        if (this.isGenerating || this.isProcessing) return;
        this.messageInput.value = promptText;
        this.messageInput.style.height = 'auto';
        this.messageInput.style.height = Math.min(this.messageInput.scrollHeight, 180) + 'px';
        await this.handleSend();
    }

    scrollToBottom(force = false) {
        if (!this.chatContainer) return;
        const threshold = 180;
        const isNearBottom = this.chatContainer.scrollHeight - this.chatContainer.scrollTop - this.chatContainer.clientHeight <= threshold;
        if (force || isNearBottom) {
            this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
        }
    }

    async updateContextMeter() {
        if (!this.contextMeter) return;

        const model = modelRegistry.getModel(this.currentModelId);
        const maxLimit = model?.contextLimit || 128000;

        // 1. System prompt tokens
        let systemTokens = 0;
        try {
            const systemPrompt = await Settings.getEffectiveSystemPrompt();
            systemTokens = estimateTokens(systemPrompt);
        } catch (e) {}

        // 2. Chat messages tokens
        let messagesTokens = 0;
        const msgs = this.currentConversation?.messages || [];
        for (const m of msgs) {
            messagesTokens += estimateTokens(m.content || '') + estimateTokens(m.thinking || '');
        }

        // 3. Page context tokens
        let pageTokens = 0;
        if (this.pageContext && this.pageContext.available && this.pageContext.content) {
            pageTokens = this.pageContext.tokenEstimate || estimateTokens(this.pageContext.content);
        }

        // 4. Attached files tokens
        let filesTokens = 0;
        for (const f of this.attachedFiles) {
            filesTokens += f.tokenEstimate || estimateTokens(f.text || '');
        }

        // 5. Input draft tokens
        const inputDraft = this.messageInput ? this.messageInput.value : '';
        const inputTokens = estimateTokens(inputDraft);

        const totalActive = systemTokens + messagesTokens + pageTokens + filesTokens + inputTokens;
        const percentage = Math.min(100, Math.round((totalActive / maxLimit) * 100));
        const remaining = Math.max(0, maxLimit - totalActive);

        // Determine health level
        let health = 'safe';
        if (percentage >= 85) {
            health = 'danger';
        } else if (percentage >= 60) {
            health = 'warn';
        }

        // Update meter DOM elements
        if (this.meterUsedEl) this.meterUsedEl.textContent = formatTokens(totalActive);
        if (this.meterTotalEl) this.meterTotalEl.textContent = formatTokens(maxLimit);
        if (this.meterPercentEl) {
            this.meterPercentEl.textContent = `${percentage}%`;
            this.meterPercentEl.className = `meter-percent-badge ${health}`;
        }
        if (this.meterBarFill) {
            this.meterBarFill.style.width = `${Math.min(100, Math.max(1, percentage))}%`;
            this.meterBarFill.className = `meter-bar-fill ${health}`;
        }

        // Update header model pill title
        if (this.modelBadgeEl) {
            this.modelBadgeEl.title = `Context: ${formatTokens(totalActive)} / ${formatTokens(maxLimit)} tokens (${percentage}% used)`;
        }

        // Update breakdown popover elements
        if (this.bdMessagesTokens) this.bdMessagesTokens.textContent = `${formatTokens(messagesTokens)} tok (${msgs.length} msgs)`;
        if (this.bdPageTokens) this.bdPageTokens.textContent = `${formatTokens(pageTokens)} tok`;
        if (this.bdFilesTokens) this.bdFilesTokens.textContent = `${formatTokens(filesTokens)} tok (${this.attachedFiles.length} files)`;
        if (this.bdSystemTokens) this.bdSystemTokens.textContent = `${formatTokens(systemTokens)} tok`;
        if (this.bdInputTokens) this.bdInputTokens.textContent = `${formatTokens(inputTokens)} tok`;
        if (this.bdTotalTokens) this.bdTotalTokens.textContent = `${formatTokens(totalActive)} / ${formatTokens(maxLimit)} (${percentage}%)`;
        if (this.bdRemainingTokens) this.bdRemainingTokens.textContent = `${formatTokens(remaining)} tok`;
    }

    async captureTabScreenshot() {
        try {
            if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.captureVisibleTab) {
                alert('Screenshot capture is available when running as a browser extension.');
                return;
            }

            const activeTab = await PageReader.getActiveTab();
            const tabTitle = activeTab?.title ? this.truncate(activeTab.title, 20) : 'Webpage';
            const winId = activeTab?.windowId;

            const handleCapture = (dataUrl) => {
                if (chrome.runtime.lastError || !dataUrl) {
                    console.warn('[Screenshot] Capture error:', chrome.runtime.lastError);
                    alert('Could not capture visible tab. Please ensure the webpage tab is active.');
                    return;
                }

                this.attachedFiles.push({
                    type: 'image',
                    name: `Screenshot - ${tabTitle}.png`,
                    dataUrl: dataUrl,
                    summary: `📸 Screenshot (${tabTitle})`
                });

                this.renderContextBar();
                this.messageInput?.focus();
            };

            if (winId !== undefined) {
                chrome.tabs.captureVisibleTab(winId, { format: 'png' }, handleCapture);
            } else {
                chrome.tabs.captureVisibleTab({ format: 'png' }, handleCapture);
            }
        } catch (err) {
            console.error('[Screenshot] Error:', err);
            alert(`Screenshot failed: ${err.message}`);
        }
    }

    showToast(msg, type = 'info', duration = 4000) {
        const existing = document.querySelector('.toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = msg;
        document.body.appendChild(toast);
        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }

    /**
     * Dynamically adjust font size from keyboard shortcuts
     */
    async adjustFontSize(delta) {
        const currentSize = await Settings.get('fontSize', 14);
        const newSize = Math.min(22, Math.max(11, currentSize + delta));
        if (newSize !== currentSize) {
            await Settings.update({ fontSize: newSize });
            await Settings.loadAndApplyTypography();
            this.showToast(`ტექსტის ზომა: ${newSize}px`);
        }
    }

    /**
     * Reset font size to default 14px
     */
    async resetFontSize() {
        await Settings.update({ fontSize: 14 });
        await Settings.loadAndApplyTypography();
        this.showToast('ტექსტის ზომა: 14px (საწყისი)');
    }

    /**
     * Cycle appearance theme via hotkey (Cmd/Ctrl + Shift + T)
     */
    async cycleTheme() {
        const nextTheme = Theme.cycleNext();
        await Settings.update({ theme: nextTheme, themeExplicitlySet: true });
        Theme.apply(nextTheme);
        const allThemes = Theme.getAllThemes();
        const currentDef = allThemes.find(th => th.id === nextTheme) || { nameKey: 'settings.dark' };
        const label = t(currentDef.nameKey) || nextTheme;
        this.showThemeToast(label, currentDef.bg, currentDef.accent);
    }

    /**
     * Display a floating pill toast when theme is switched via keyboard
     */
    showThemeToast(themeName, bg, accent) {
        let toast = document.getElementById('theme-switch-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'theme-switch-toast';
            toast.className = 'theme-switch-toast';
            document.body.appendChild(toast);
        }
        const swatchHtml = bg ? `<span class="theme-swatch" style="background: ${bg};"><span class="theme-swatch-dot" style="background: ${accent || 'transparent'};"></span></span>` : '';
        toast.innerHTML = `${swatchHtml} <span>${t('settings.themeChangedToast')} <strong>${themeName}</strong></span>`;
        toast.classList.add('show');
        clearTimeout(this._themeToastTimer);
        this._themeToastTimer = setTimeout(() => {
            toast.classList.remove('show');
        }, 1800);
    }

    openMicPermissionPage() {
        if (chrome?.tabs?.create) {
            chrome.tabs.create({
                url: chrome.runtime.getURL('permission.html')
            });
        }
    }

    toggleVoiceLangPopover() {
        if (!this.voiceLangPopover) return;
        const isHidden = this.voiceLangPopover.classList.contains('hidden');
        if (isHidden) {
            this.renderVoiceLangList();
            this.voiceLangPopover.classList.remove('hidden');
        } else {
            this.voiceLangPopover.classList.add('hidden');
        }
    }

    renderVoiceLangList() {
        if (!this.voiceLangList) return;
        this.voiceLangList.innerHTML = SUPPORTED_VOICE_LANGUAGES.map(lang => {
            const isActive = (this.voiceLang === lang.code);
            return `
                <div class="voice-lang-item ${isActive ? 'active' : ''}" data-code="${lang.code}">
                    <div class="voice-lang-item-left">
                        <span>${lang.flag}</span>
                        <span>${lang.name}</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span class="voice-lang-item-code">${lang.label}</span>
                        ${isActive ? '<span class="voice-lang-check">✓</span>' : ''}
                    </div>
                </div>
            `;
        }).join('');

        this.voiceLangList.querySelectorAll('.voice-lang-item').forEach(item => {
            item.onclick = async (e) => {
                e.stopPropagation();
                const code = item.dataset.code;
                await this.setVoiceLanguage(code);
                const selected = SUPPORTED_VOICE_LANGUAGES.find(l => l.code === code);
                this.showToast(`🎙️ ენა: ${selected?.flag || ''} ${selected?.name || code}`, 'info');
                this.voiceLangPopover?.classList.add('hidden');
            };
        });
    }

    async setVoiceLanguage(lang) {
        this.voiceLang = lang;
        await Settings.update({ voiceLang: lang });
        this.updateVoiceLangUI();
    }

    updateVoiceLangUI() {
        if (!this.voiceBtn) return;
        const current = SUPPORTED_VOICE_LANGUAGES.find(l => l.code === this.voiceLang) || SUPPORTED_VOICE_LANGUAGES[0];
        this.voiceBtn.title = `Voice typing (${current.flag} ${current.name}) — Right-click to change language`;
    }

    async loadVoiceLanguage() {
        const lang = await Settings.get('voiceLang', 'ka-GE');
        this.voiceLang = lang;
        this.updateVoiceLangUI();
    }

    updateAutoTTSUI() {
        if (!this.autoTTSBtn) return;
        if (this.autoReadTTS) {
            this.autoTTSBtn.classList.add('is-active');
            this.autoTTSBtn.title = t('input.autoTTSOn') || 'Auto-Read TTS — On';
            this.autoTTSBtn.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
                </svg>
            `;
        } else {
            this.autoTTSBtn.classList.remove('is-active');
            this.autoTTSBtn.title = t('input.autoTTSOff') || 'Auto-Read TTS — Off';
            this.autoTTSBtn.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                    <line x1="22" x2="16" y1="9" y2="15"/>
                    <line x1="16" x2="22" y1="9" y2="15"/>
                </svg>
            `;
        }
    }

    async toggleAutoReadTTS() {
        this.autoReadTTS = !this.autoReadTTS;
        await Settings.update({ autoReadTTS: this.autoReadTTS });
        this.updateAutoTTSUI();
        this.showToast(
            this.autoReadTTS ? '🔊 ავტომატური წაკითხვა ჩაირთო' : '🔇 ავტომატური წაკითხვა გამოირთო',
            'info',
            1800
        );
    }

    async syncAutoTTSFromSettings() {
        this.autoReadTTS = await Settings.get('autoReadTTS', false);
        this.updateAutoTTSUI();
    }

    async syncSuggestedQuestionsFromSettings() {
        this.showSuggestedQuestions = await Settings.get('showSuggestedQuestions', true);
        this.renderMessages();
    }

    /**
     * Resolve the active cost display currency ('DIEM' or 'USD') based on user preference and balance.
     */
    async resolveActiveCurrency() {
        try {
            const pref = await Settings.get('costCurrency', 'auto');
            if (pref === 'diem') return 'DIEM';
            if (pref === 'usd') return 'USD';

            // Auto-detect: if DIEM balance > 0, Venice debits DIEM first
            const balance = await Settings.getCachedBalance().catch(() => null);
            if (balance && typeof balance.diem === 'number' && balance.diem > 0) {
                return 'DIEM';
            }
        } catch (e) {
            console.warn('[Chat] Failed to resolve active cost currency:', e);
        }
        return 'USD';
    }

    /**
     * Update active cost currency and re-render messages if currency changed
     */
    async updateCostCurrency() {
        const prev = this.activeCostCurrency;
        this.activeCostCurrency = await this.resolveActiveCurrency();
        if (prev !== this.activeCostCurrency) {
            this.renderMessages();
        }
    }

    async toggleVoiceInput() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            this.showToast('Speech recognition is not supported in this browser.', 'error');
            return;
        }

        if (this.isRecordingVoice) {
            if (this.recognition) {
                this.recognition.stop();
            }
            return;
        }

        // Warn Brave users: Brave blocks Google's speech recognition backend for privacy
        if (navigator.brave && typeof navigator.brave.isBrave === 'function') {
            try {
                const isBrave = await navigator.brave.isBrave();
                if (isBrave) {
                    this.showToast('Brave blocks Google Speech Recognition by default. Voice typing requires Chrome.', 'error');
                }
            } catch (e) {}
        }

        // Check microphone permission before starting
        if (navigator.permissions && navigator.permissions.query) {
            try {
                const perm = await navigator.permissions.query({ name: 'microphone' });
                if (perm.state === 'prompt') {
                    this.showToast('Microphone permission required. Opening tab to allow...', 'info');
                    this.openMicPermissionPage();
                    return;
                } else if (perm.state === 'denied') {
                    this.showToast('Microphone is blocked in browser settings. Please allow it in settings.', 'error');
                    return;
                }
            } catch (err) {
                // Some browser extension contexts don't allow permissions.query; continue to recognition
            }
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = this.voiceLang || 'ka-GE';

        let initialVal = this.messageInput.value;
        if (initialVal && !initialVal.endsWith(' ')) {
            initialVal += ' ';
        }

        const currentLang = SUPPORTED_VOICE_LANGUAGES.find(l => l.code === this.voiceLang) || SUPPORTED_VOICE_LANGUAGES[0];
        this.recognition.onstart = () => {
            this.isRecordingVoice = true;
            this.voiceBtn?.classList.add('is-recording');
            this.messageInput.placeholder = currentLang.placeholder;
            this.showToast(`🎙️ ${currentLang.placeholder} (${currentLang.flag} ${currentLang.name})`, 'info');
        };

        this.recognition.onresult = (event) => {
            let interimTranscript = '';
            let finalTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }

            const currentSpeech = (finalTranscript || interimTranscript).trim();
            if (currentSpeech) {
                this.messageInput.value = initialVal + currentSpeech;
                this.messageInput.style.height = 'auto';
                this.messageInput.style.height = Math.min(180, this.messageInput.scrollHeight) + 'px';
            }
        };

        this.recognition.onerror = (event) => {
            console.warn('[Voice] Speech recognition error:', event.error);
            this.stopVoiceInput();

            if (event.error === 'not-allowed') {
                this.showToast('Microphone access required. Opening permission page...', 'error');
                this.openMicPermissionPage();
            } else if (event.error === 'network') {
                this.showToast('Speech recognition network error. Note: Brave browser blocks Google speech servers.', 'error');
            } else if (event.error === 'audio-capture') {
                this.showToast('No microphone found or device is busy.', 'error');
            } else if (event.error === 'no-speech') {
                // User didn't speak; clean silent finish
            } else if (event.error !== 'aborted') {
                this.showToast(`Voice input error: ${event.error}`, 'error');
            }
        };

        this.recognition.onend = () => {
            this.stopVoiceInput();
        };

        try {
            this.recognition.start();
        } catch (err) {
            console.error('[Voice] Failed to start:', err);
            this.stopVoiceInput();
            if (err.name === 'NotAllowedError') {
                this.showToast('Microphone permission required. Opening tab to allow...', 'error');
                this.openMicPermissionPage();
            } else {
                this.showToast(`Voice error: ${err.message}`, 'error');
            }
        }
    }

    stopVoiceInput() {
        this.isRecordingVoice = false;
        this.voiceBtn?.classList.remove('is-recording');
        if (this.chatMode === 'council') {
            this.messageInput.placeholder = t('modes.councilPlaceholder') || '🏛️ [AI Council] Present a complex issue...';
        } else if (this.chatMode === 'debate') {
            this.messageInput.placeholder = t('modes.debatePlaceholder') || '⚔️ [AI Debate] State a proposition or topic...';
        } else if (this.isAgentMode) {
            this.messageInput.placeholder = t('input.agentPlaceholder') || '🤖 Give me a research or analysis task...';
        } else if (this.isIncognito) {
            this.messageInput.placeholder = t('input.incognitoPlaceholder');
        } else {
            this.messageInput.placeholder = t('input.placeholder');
        }
    }

    async exportCurrentChat(format) {
        if (!this.currentConversation || !this.currentConversation.messages || this.currentConversation.messages.length === 0) {
            alert('Chat is empty. Start a conversation first.');
            return;
        }

        if (format === 'save-history') {
            await this.saveIncognitoToHistory();
            return;
        }

        const title = this.currentConversation.title || 'Venice AI Conversation';
        const cleanDate = new Date().toISOString().slice(0, 10);
        const filename = `${title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}_${cleanDate}`;

        if (format === 'copy-markdown') {
            const md = this.generateMarkdownExport(this.currentConversation);
            await navigator.clipboard.writeText(md);
            alert('Full conversation copied to clipboard as Markdown!');
            return;
        }

        if (format === 'download-md') {
            const md = this.generateMarkdownExport(this.currentConversation);
            this.triggerFileDownload(`${filename}.md`, md, 'text/markdown');
            return;
        }

        if (format === 'download-txt') {
            let txt = `${title.toUpperCase()}\nExported on: ${new Date().toLocaleString()}\n${'='.repeat(50)}\n\n`;
            for (const msg of this.currentConversation.messages) {
                const role = msg.role === 'user' ? 'USER' : `ASSISTANT (${msg.modelUsed || 'Venice AI'})`;
                txt += `[${role}]:\n${msg.content}\n\n${'-'.repeat(40)}\n\n`;
            }
            this.triggerFileDownload(`${filename}.txt`, txt, 'text/plain');
            return;
        }

        if (format === 'download-json') {
            const json = JSON.stringify(this.currentConversation, null, 2);
            this.triggerFileDownload(`${filename}.json`, json, 'application/json');
            return;
        }
    }

    triggerFileDownload(filename, content, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    copyLastResponse() {
        if (!this.currentConversation || !this.currentConversation.messages) return;
        const lastAssistant = [...this.currentConversation.messages].reverse().find(m => m.role === 'assistant' && m.content);
        if (lastAssistant) {
            navigator.clipboard.writeText(lastAssistant.content);
            alert('Last assistant response copied to clipboard!');
        }
    }

    async openMultiTabPicker() {
        if (!this.multiTabPopover || !this.multiTabList) return;

        this.multiTabPopover.classList.remove('hidden');
        this.multiTabList.innerHTML = '<div style="padding:12px;text-align:center;font-size:11.5px;color:var(--text-muted)">Loading open tabs...</div>';

        const tabs = await PageReader.getOpenTabs();

        // Filter out already attached tabs
        const attachedUrls = new Set(this.attachedFiles.filter(f => f.type === 'tab').map(f => f.url));
        if (this.pageContext?.url) {
            attachedUrls.add(this.pageContext.url);
        }

        const candidateTabs = tabs.filter(t => !attachedUrls.has(t.url));

        if (candidateTabs.length === 0) {
            this.multiTabList.innerHTML = '<div style="padding:12px;text-align:center;font-size:11.5px;color:var(--text-muted)">No other web tabs open to attach.</div>';
            return;
        }

        this.multiTabList.innerHTML = candidateTabs.map(t => `
            <label class="multi-tab-item">
                <input type="checkbox" value="${t.id}" data-tab-title="${this.escape(t.title)}" data-tab-url="${this.escape(t.url)}">
                <span class="multi-tab-item-title" title="${this.escape(t.title)}">${this.escape(t.title || t.url)}</span>
            </label>
        `).join('');
    }

    async attachSelectedTabs() {
        if (!this.multiTabList) return;
        const checkedBoxes = Array.from(this.multiTabList.querySelectorAll('input[type="checkbox"]:checked'));
        if (checkedBoxes.length === 0) {
            this.multiTabPopover?.classList.add('hidden');
            return;
        }

        if (this.attachSelectedTabsBtn) {
            this.attachSelectedTabsBtn.textContent = 'Extracting...';
            this.attachSelectedTabsBtn.disabled = true;
        }

        try {
            const extractions = await Promise.all(checkedBoxes.map(async (box) => {
                const tabId = Number(box.value);
                const tabTitle = box.dataset.tabTitle;
                const tabUrl = box.dataset.tabUrl;

                const extracted = await PageReader.extractTabContent({ id: tabId, title: tabTitle, url: tabUrl });
                return { extracted, tabTitle, tabUrl };
            }));

            for (const item of extractions) {
                if (item.extracted && item.extracted.content) {
                    this.attachedFiles.push({
                        type: 'tab',
                        name: item.extracted.title || item.tabTitle,
                        url: item.tabUrl,
                        text: item.extracted.content,
                        tokenEstimate: item.extracted.tokenEstimate,
                        summary: item.extracted.summary
                    });
                }
            }
        } catch (err) {
            console.error('[ChatController] Error extracting selected tabs:', err);
        }

        if (this.attachSelectedTabsBtn) {
            this.attachSelectedTabsBtn.textContent = 'Attach Selected Tabs';
            this.attachSelectedTabsBtn.disabled = false;
        }
        this.multiTabPopover?.classList.add('hidden');
        this.renderContextBar();
    }

    async runWorkflow(workflowId, input = '') {
        const workflows = getWorkflows();
        const targetId = typeof workflowId === 'object' ? workflowId.id : workflowId;
        const wf = workflows.find(w => w.id === targetId) || (typeof workflowId === 'object' ? workflowId : null);
        if (wf) {
            return this.executeWorkflow(wf, input);
        }
        console.warn('[Chat] Workflow not found:', workflowId);
    }

    async executeWorkflow(workflow, input) {
        if (this.isGenerating || this.isProcessing) return;
        this.isProcessing = true;
        this.isGenerating = true;
        this.updateActionButtons(true);

        // Ensure active workflow matches active language
        const currentWorkflows = getWorkflows();
        const targetId = typeof workflow === 'object' ? workflow.id : workflow;
        const activeWorkflow = currentWorkflows.find(w => w.id === targetId) || (typeof workflow === 'object' ? workflow : null);
        if (!activeWorkflow) {
            this.isProcessing = false;
            this.isGenerating = false;
            this.updateActionButtons(false);
            console.error('[Workflow] Workflow not found:', workflow);
            return;
        }

        // Clean user input from any accidental slash
        let cleanInput = (input || '').replace(/^\/+\s*/, '').trim();

        // 1. Context check & YouTube transcript extraction
        let pageContextToUse = this.pageContext;
        if (!pageContextToUse && !this.pageContextExplicitlyRemoved) {
            try {
                const ctx = await PageReader.extractContext({ autoOpenTranscript: true });
                if (ctx && ctx.available) {
                    this.pageContext = ctx;
                    pageContextToUse = ctx;
                    this.renderContextBar();
                }
            } catch (tabErr) {
                console.warn('[Workflow] Context extraction error:', tabErr);
            }
        }

        const contextParts = [];
        if (pageContextToUse && pageContextToUse.available && pageContextToUse.content) {
            contextParts.push(`--- Context from Current Page (${pageContextToUse.title}) ---\n${pageContextToUse.content}`);
        }
        if (this.attachedFiles && this.attachedFiles.length > 0) {
            for (const f of this.attachedFiles) {
                if (f.text) {
                    contextParts.push(`--- Attached File (${f.name}) ---\n${f.text}`);
                }
            }
            this.attachedFiles = [];
            this.renderContextBar();
        }

        let fullInputForChain = cleanInput;
        if (contextParts.length > 0) {
            fullInputForChain = cleanInput
                ? `${contextParts.join('\n\n')}\n\n--- User Instructions ---\n${cleanInput}`
                : contextParts.join('\n\n');
        }

        let displayContent = cleanInput;
        if (!displayContent && pageContextToUse) {
            displayContent = `[${pageContextToUse.title}]`;
        }

        const isKa = getLanguage() === 'ka';
        const workflowHeader = isKa ? 'აზროვნების ჯაჭვი' : 'Workflow';
        const phaseWord = isKa ? 'ეტაპი' : 'Phase';
        const stepWord = isKa ? 'ნაბიჯი' : 'Step';

        // 2. Add User message
        const userMsg = {
            role: 'user',
            content: `⛓️ **${workflowHeader}: ${activeWorkflow.name}**\n\n${displayContent || '...'}`
        };
        this.currentConversation.messages.push(userMsg);

        if (this.currentConversation.messages.length === 1) {
            this.currentConversation.title = `${workflowHeader}: ${activeWorkflow.name}`;
        }

        // 3. Add Assistant message placeholder
        const assistantMsgIndex = this.currentConversation.messages.length;
        const assistantMsg = {
            role: 'assistant',
            content: '',
            thinking: '',
            statusText: `[${stepWord} 1/${activeWorkflow.steps.length}] ${activeWorkflow.steps[0].title}...`,
            modelUsed: this.currentModelId
        };
        this.currentConversation.messages.push(assistantMsg);

        this.renderMessages();
        this.scrollToBottom();
        if (!this.isIncognito) {
            await db.saveConversation(this.currentConversation);
            await Settings.setActiveConversationId(this.currentConversation.id);
        }

        const getAssistantEl = () => this.chatContainer.querySelector(`.assistant-message[data-idx="${assistantMsgIndex}"]`);

        const updateStatus = (text) => {
            assistantMsg.statusText = text;
            const assistantEl = getAssistantEl();
            const bodyEl = assistantEl?.querySelector('.message-body');
            if (bodyEl && !assistantMsg.content) {
                bodyEl.innerHTML = `
                    <div class="message-status-indicator">
                        <span class="status-spinner"></span>
                        <span>${this.escape(text)}</span>
                        <span class="status-dots"><span></span><span></span><span></span></span>
                    </div>
                `;
            }
        };

        const completedPhases = [];
        let activePhaseContent = '';
        const workflowStartTime = Date.now();

        try {
            await this.chainRunner.run(activeWorkflow, fullInputForChain, this.currentModelId, {
                onStepStart: ({ stepIndex, totalSteps, step }) => {
                    activePhaseContent = '';
                    updateStatus(`[${stepWord} ${stepIndex + 1}/${totalSteps}] ${step.title}...`);
                },
                onStepToken: ({ stepIndex, totalSteps, chunk, fullContent, step }) => {
                    activePhaseContent = fullContent;

                    const isFinalStep = stepIndex === totalSteps - 1;
                    let combinedMarkdown = `### ⛓️ ${activeWorkflow.name}\n\n`;
                    completedPhases.forEach((p, idx) => {
                        combinedMarkdown += `#### ✅ ${phaseWord} ${idx + 1}: ${p.title.replace(/^(Phase|ეტაპი)\s*\d+:\s*/, '')}\n\n${p.content}\n\n---\n\n`;
                    });
                    combinedMarkdown += `#### ⏳ ${phaseWord} ${stepIndex + 1}: ${step.title.replace(/^(Phase|ეტაპი)\s*\d+:\s*/, '')}\n\n${activePhaseContent}`;

                    assistantMsg.workflowData = {
                        workflowName: activeWorkflow.name,
                        phaseWord,
                        phases: [...completedPhases],
                        activePhase: { index: stepIndex, title: step.title, content: activePhaseContent },
                        accordionTitle: (isFinalStep && completedPhases.length > 0)
                            ? (isKa
                                ? `კვლევისა და ლაივ ვებ-გადამოწმების ლოგი (${completedPhases.length} ეტაპი)`
                                : `Research & Live Web Verification Log (${completedPhases.length} Phases)`)
                            : '',
                        badgeText: isKa ? 'გადამოწმებული' : 'Verified',
                        isCompleted: false
                    };
                    assistantMsg.content = combinedMarkdown;
                    delete assistantMsg.statusText;

                    const assistantEl = getAssistantEl();
                    const bodyEl = assistantEl?.querySelector('.message-body');
                    if (bodyEl) {
                        bodyEl.innerHTML = this.renderWorkflowHTML(assistantMsg.workflowData);
                        this.scrollToBottom();
                    }
                },
                onStepDone: ({ stepIndex, step, content, thinking, citations }) => {
                    completedPhases.push({
                        title: step.title,
                        content: content,
                        citations: citations || []
                    });
                },
                onWorkflowDone: async ({ workflow: doneWf, stepResults }) => {
                    // Extract all unique citations from stepResults or completedPhases
                    const wfCitations = [];
                    const allResults = stepResults || completedPhases;
                    if (allResults && Array.isArray(allResults)) {
                        allResults.forEach(res => {
                            if (res.citations && Array.isArray(res.citations)) {
                                res.citations.forEach(cit => {
                                    if (cit && cit.url && !wfCitations.some(c => c.url === cit.url)) {
                                        wfCitations.push(cit);
                                    }
                                });
                            }
                        });
                    }
                    if (wfCitations.length > 0) {
                        assistantMsg.citations = wfCitations;
                    }

                    const totalSteps = activeWorkflow.steps.length;
                    if (totalSteps > 1 && completedPhases.length === totalSteps) {
                        const intermediatePhases = completedPhases.slice(0, -1);
                        const finalPhase = completedPhases[completedPhases.length - 1];

                        assistantMsg.workflowData = {
                            workflowName: activeWorkflow.name,
                            phaseWord,
                            phases: intermediatePhases,
                            finalPhase,
                            accordionTitle: isKa
                                ? `კვლევისა და ლაივ ვებ-გადამოწმების ლოგი (${intermediatePhases.length} ეტაპი)`
                                : `Research & Live Web Verification Log (${intermediatePhases.length} Phases)`,
                            badgeText: isKa ? 'დასრულებული' : 'Completed',
                            isCompleted: true
                        };

                        let finalMarkdown = '';
                        intermediatePhases.forEach((p, idx) => {
                            finalMarkdown += `#### ✅ ${phaseWord} ${idx + 1}: ${p.title.replace(/^(Phase|ეტაპი)\s*\d+:\s*/, '')}\n\n${p.content}\n\n---\n\n`;
                        });
                        finalMarkdown += `### 📋 ${activeWorkflow.name}\n\n${finalPhase.content}`;

                        assistantMsg.content = finalMarkdown;
                        assistantMsg.ttsContent = finalPhase.content;
                    } else {
                        assistantMsg.workflowData = {
                            workflowName: activeWorkflow.name,
                            phaseWord,
                            phases: [...completedPhases],
                            finalPhase: null,
                            accordionTitle: '',
                            badgeText: isKa ? 'დასრულებული' : 'Completed',
                            isCompleted: true
                        };

                        let finalMarkdown = `### ⛓️ ${activeWorkflow.name}\n\n`;
                        completedPhases.forEach((p, idx) => {
                            finalMarkdown += `#### ✅ ${phaseWord} ${idx + 1}: ${p.title.replace(/^(Phase|ეტაპი)\s*\d+:\s*/, '')}\n\n${p.content}\n\n`;
                            if (idx < completedPhases.length - 1) {
                                finalMarkdown += `---\n\n`;
                            }
                        });
                        assistantMsg.content = finalMarkdown;
                        assistantMsg.ttsContent = finalMarkdown;
                    }

                    // Compute aggregate metrics across all workflow steps
                    let totalPromptTokens = 0;
                    let totalCompletionTokens = 0;
                    let totalCost = 0;
                    let totalStepDurationMs = 0;

                    let totalSearchCount = 0;
                    const resultsToInspect = stepResults || completedPhases;
                    if (resultsToInspect && Array.isArray(resultsToInspect)) {
                        resultsToInspect.forEach(res => {
                            if (res.usage) {
                                totalPromptTokens += (res.usage.prompt_tokens || 0);
                                totalCompletionTokens += (res.usage.completion_tokens || 0);
                            } else {
                                totalPromptTokens += estimateTokens(res.stepId || '');
                                totalCompletionTokens += estimateTokens(res.content || '');
                            }
                            if (res.cost) {
                                totalCost += res.cost;
                            }
                            if (res.durationMs) {
                                totalStepDurationMs += res.durationMs;
                            }
                            if (res.webSearch || (res.citations && res.citations.length > 0)) {
                                totalSearchCount++;
                            }
                        });
                    }

                    const promptTokens = totalPromptTokens || estimateTokens(fullInputForChain);
                    const completionTokens = totalCompletionTokens || estimateTokens(assistantMsg.content || '');
                    const totalTokens = promptTokens + completionTokens;
                    const effectiveDurationMs = totalStepDurationMs || (Date.now() - workflowStartTime) || 1200;
                    const speed = effectiveDurationMs > 0 ? (completionTokens / (effectiveDurationMs / 1000)) : 0;
                    const costDetails = calculateCostBreakdown(
                        this.currentModelId,
                        promptTokens,
                        completionTokens,
                        totalCost > 0 ? totalCost : null,
                        0,
                        { searchCount: totalSearchCount }
                    );

                    assistantMsg.metrics = {
                        promptTokens,
                        completionTokens,
                        cachedTokens: 0,
                        totalTokens,
                        speed,
                        durationMs: effectiveDurationMs,
                        cost: costDetails.totalCost,
                        tokenCost: costDetails.tokenCost,
                        searchCost: costDetails.searchCost,
                        searchCount: costDetails.searchCount
                    };

                    delete assistantMsg.statusText;
                },
                onError: (err) => {
                    console.error('[Workflow] Error during execution:', err);
                    const errorMsg = `\n\n⚠️ **${isKa ? 'ჯაჭვი შეწყდა' : 'Workflow Interrupted'}**: ${err.message}`;
                    if (!assistantMsg.content) {
                        assistantMsg.content = errorMsg;
                    } else {
                        assistantMsg.content += errorMsg;
                    }
                    delete assistantMsg.statusText;
                }
            });
        } catch (err) {
            console.error('[Workflow] Execution error:', err);
        } finally {
            this.isGenerating = false;
            this.isProcessing = false;
            this.updateActionButtons(false);
            delete assistantMsg.statusText;
            this.renderMessages();
            if (!this.isIncognito) {
                await db.saveConversation(this.currentConversation);
            }

            if (this.autoReadTTS && assistantMsg.content) {
                const targetBtn = this.chatContainer.querySelector(`.tts-msg-btn[data-tts-idx="${assistantMsgIndex}"]`);
                this.playTTS(assistantMsg.ttsContent || assistantMsg.content, assistantMsgIndex, targetBtn);
            }
        }
    }

    cleanSuggestionsFromText(text = '') {
        if (!text || typeof text !== 'string') return '';
        return text
            .replace(/<\s*(?:[sს]uggest(?:ions?|ed[-_]questions?)?|შემოთავაზებ(?:ები|ული[-_]კითხვები)?)\s*>[\s\S]*?(?:<\s*\/\s*(?:[sს]uggest(?:ions?|ed[-_]questions?)?|შემოთავაზებ(?:ები|ული[-_]კითხვები)?)\s*>|$)/gi, '')
            .replace(/<\s*(?:[sს]ug?g?e?s?t?i?o?n?s?|შემოთავაზებ?)[^>]*$/i, '')
            .trim();
    }

    extractSuggestedQuestions(content) {
        if (!content || typeof content !== 'string') return [];
        const match = content.match(/<\s*(?:[sს]uggest(?:ions?|ed[-_]questions?)?|შემოთავაზებ(?:ები|ული[-_]კითხვები)?)\s*>([\s\S]*?)(?:<\s*\/\s*(?:[sს]uggest(?:ions?|ed[-_]questions?)?|შემოთავაზებ(?:ები|ული[-_]კითხვები)?)\s*>|$)/i);
        if (!match || !match[1]) return [];

        const lines = match[1].split('\n');
        const questions = [];
        for (let line of lines) {
            let cleaned = line.trim()
                .replace(/^[-*•\d.)\]\s]+/, '')
                .replace(/^\[.*?\]\s*/, '')
                .trim();
            if (cleaned.length > 5) {
                if (!/[?!]$/.test(cleaned)) {
                    cleaned += '?';
                }
                questions.push(cleaned);
            }
        }
        return questions.slice(0, 3);
    }

    // =========================================================================
    // AI Council & AI Debate Mode Management & Handlers
    // =========================================================================

    setMode(mode = 'standard') {
        this.chatMode = mode;

        if (this.modeTabStandard) this.modeTabStandard.classList.toggle('active', mode === 'standard');
        if (this.modeTabCouncil) this.modeTabCouncil.classList.toggle('active', mode === 'council');
        if (this.modeTabDebate) this.modeTabDebate.classList.toggle('active', mode === 'debate');

        if (this.councilConfigBar) this.councilConfigBar.classList.toggle('hidden', mode !== 'council');
        if (this.debateConfigBar) this.debateConfigBar.classList.toggle('hidden', mode !== 'debate');

        if (mode === 'council') {
            this.renderCouncilPreview();
            this.messageInput.placeholder = t('modes.councilPlaceholder') || '🏛️ [AI Council] Present a complex issue for multi-expert deliberation...';
        } else if (mode === 'debate') {
            this.renderDebatePreview();
            this.messageInput.placeholder = t('modes.debatePlaceholder') || '⚔️ [AI Debate] State a proposition or topic for adversarial debate...';
        } else {
            this.messageInput.placeholder = this.isIncognito ? t('input.incognitoPlaceholder') : t('input.placeholder');
        }
    }

    async syncModePresetsFromSettings() {
        const settings = await Settings.getAll();
        this.councilPresetId = settings.councilActivePreset || 'custom';
        this.debatePresetId = settings.debateActivePreset || 'custom';
        if (this.councilPresetSelect) this.councilPresetSelect.value = this.councilPresetId;
        if (this.debatePresetSelect) this.debatePresetSelect.value = this.debatePresetId;
        await this.renderCouncilPreview();
        await this.renderDebatePreview();
    }

    async renderCouncilPreview() {
        if (!this.councilMembersPreview) return;
        const lang = getLanguage();
        const isKa = lang === 'ka';
        const settings = await Settings.getAll();
        const preset = getCouncilPreset(this.councilPresetId, settings);

        const chairmanName = modelRegistry.getModel(preset.chairman.modelId)?.name || preset.chairman.modelId;
        let html = `
            <span class="mode-badge chairman" title="${isKa ? preset.chairman.roleKa : preset.chairman.roleEn}">
                🏛️ ${isKa ? 'თავმჯდომარე' : 'Chairman'}: ${chairmanName}
            </span>
        `;

        for (const m of preset.members) {
            const mName = modelRegistry.getModel(m.modelId)?.name || m.modelId;
            const role = isKa ? m.roleKa : m.roleEn;
            html += `
                <span class="mode-badge" title="${role}">
                    👤 ${mName} (${role.split(' ')[0]})
                </span>
            `;
        }
        this.councilMembersPreview.innerHTML = html;
    }

    async renderDebatePreview() {
        if (!this.debateDebatersPreview) return;
        const lang = getLanguage();
        const isKa = lang === 'ka';
        const settings = await Settings.getAll();
        const preset = getDebatePreset(this.debatePresetId, settings);

        const hostName = modelRegistry.getModel(preset.host.modelId)?.name || preset.host.modelId;
        const proName = modelRegistry.getModel(preset.pro.modelId)?.name || preset.pro.modelId;
        const conName = modelRegistry.getModel(preset.con.modelId)?.name || preset.con.modelId;

        this.debateDebatersPreview.innerHTML = `
            <span class="mode-badge host" title="${isKa ? preset.host.roleKa : preset.host.roleEn}">
                🎤 Host: ${hostName}
            </span>
            <span class="mode-badge pro" title="${isKa ? preset.pro.roleKa : preset.pro.roleEn}">
                🟢 PRO: ${proName}
            </span>
            <span class="mode-badge con" title="${isKa ? preset.con.roleKa : preset.con.roleEn}">
                🔴 CON: ${conName}
            </span>
        `;
    }

    async _gatherSessionContext(updateStatus = () => {}) {
        let pageContextToUse = this.pageContext;

        if (!this.pageContextExplicitlyRemoved) {
            try {
                const activeTab = await PageReader.getActiveTab();
                if (activeTab && PageReader.detectPageType(activeTab.url) === 'youtube') {
                    const videoId = PageReader.getYouTubeVideoId(activeTab.url);
                    const isCached = videoId && PageReader.transcriptCache.has(videoId);

                    if (!isCached && (!this.pageContext || !this.pageContext.hasTranscript || this.pageContext.tabId !== activeTab.id)) {
                        updateStatus(t('status.analyzingVideo') || 'ვიდეოს ტრანსკრიპტის ამოღება...');
                    }

                    const ytContext = await PageReader.extractContext({ autoOpenTranscript: true });
                    if (ytContext && ytContext.available) {
                        this.pageContext = ytContext;
                        pageContextToUse = ytContext;
                        this.renderContextBar();
                    }
                } else if (activeTab && PageReader.detectPageType(activeTab.url) === 'twitter') {
                    const twContext = await PageReader.extractContext();
                    if (twContext && twContext.available) {
                        this.pageContext = twContext;
                        pageContextToUse = twContext;
                        this.renderContextBar();
                    }
                } else if (activeTab && PageReader.detectPageType(activeTab.url) === 'tiktok') {
                    const ttContext = await PageReader.extractContext();
                    if (ttContext && ttContext.available) {
                        this.pageContext = ttContext;
                        pageContextToUse = ttContext;
                        this.renderContextBar();
                    }
                } else if (activeTab && PageReader.detectPageType(activeTab.url) === 'facebook') {
                    const fbContext = await PageReader.extractContext();
                    if (fbContext && fbContext.available) {
                        this.pageContext = fbContext;
                        pageContextToUse = fbContext;
                        this.renderContextBar();
                    }
                } else if (!this.pageContext && activeTab) {
                    updateStatus(t('status.analyzingPage') || 'გვერდის ანალიზი...');
                    const pageCtx = await PageReader.extractContext();
                    if (pageCtx && pageCtx.available) {
                        this.pageContext = pageCtx;
                        pageContextToUse = pageCtx;
                        this.renderContextBar();
                    }
                }
            } catch (tabErr) {
                console.warn('[ChatController] Session context check error:', tabErr);
            }
        }

        let contextText = '';
        if (pageContextToUse && pageContextToUse.available && pageContextToUse.content) {
            const pageType = pageContextToUse.type === 'youtube' ? 'YouTube Video Context' : 'Web Page Context';
            contextText += `[${pageType}: ${pageContextToUse.title || ''} (${pageContextToUse.url || ''})]\n${pageContextToUse.content.slice(0, 50000)}\n\n`;
        }

        if (this.attachedFiles && this.attachedFiles.length > 0) {
            for (const f of this.attachedFiles) {
                if (f.text) {
                    contextText += `[Attached File: ${f.name}]\n${f.text.slice(0, 15000)}\n\n`;
                }
            }
        }

        return contextText;
    }

    async handleCouncilSession(customTopic = '') {
        const lang = getLanguage();
        const isKa = lang === 'ka';
        const settings = await Settings.getAll();
        const preset = getCouncilPreset(this.councilPresetId, settings);

        let topic = (customTopic || this.messageInput.value || '').trim();
        if (!topic) {
            this.showToast(isKa ? 'გთხოვთ ჩაწეროთ საკითხი კონსილიუმისთვის' : 'Please enter a topic for the council', 'warning');
            this.messageInput.focus();
            return;
        }

        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';
        this.isGenerating = true;
        this.isProcessing = true;
        this.updateActionButtons(true);

        const userMsg = {
            role: 'user',
            content: `🏛️ [${isKa ? 'კონსილიუმი' : 'Council'}: ${isKa ? preset.nameKa : preset.nameEn}] ${topic}`
        };
        this.currentConversation.messages.push(userMsg);
        if (this.currentConversation.messages.length === 1) {
            const displayTitle = this.pageContext?.title ? this.pageContext.title.slice(0, 30) : topic.slice(0, 30);
            this.currentConversation.title = `🏛️ ${displayTitle}`;
        }

        const councilMsg = {
            role: 'assistant',
            modelUsed: preset.chairman.modelId,
            isCouncil: true,
            statusText: isKa ? 'კონსილიუმის ინიციალიზაცია...' : 'Initializing AI Council...',
            councilData: {
                topic,
                presetId: preset.id,
                presetName: isKa ? preset.nameKa : preset.nameEn,
                members: preset.members.map(m => ({
                    modelId: m.modelId,
                    modelName: modelRegistry.getModel(m.modelId)?.name || m.modelId,
                    role: isKa ? m.roleKa : m.roleEn,
                    content: '',
                    thinking: '',
                    tokens: 0,
                    costUsd: 0,
                    isStreaming: true
                })),
                chairman: {
                    modelId: preset.chairman.modelId,
                    modelName: modelRegistry.getModel(preset.chairman.modelId)?.name || preset.chairman.modelId,
                    role: isKa ? preset.chairman.roleKa : preset.chairman.roleEn,
                    content: '',
                    thinking: '',
                    tokens: 0,
                    costUsd: 0,
                    isStreaming: false
                }
            },
            content: '',
            thinking: ''
        };
        this.currentConversation.messages.push(councilMsg);
        this.renderMessages();
        this.scrollToBottom(true);

        let contextText = await this._gatherSessionContext((status) => {
            councilMsg.statusText = status;
            this._updateCouncilDOMStatus(councilMsg, status);
        });
        if (this.attachedFiles.length > 0) {
            this.attachedFiles = [];
            this.renderContextBar();
        }

        try {
            const sessionResult = await this.councilEngine.runSession({
                topic,
                members: preset.members,
                chairman: preset.chairman,
                context: contextText,
                webSearch: this.webSearchEnabled,
                lang,
                onStageChange: (stage, statusText) => {
                    councilMsg.statusText = statusText;
                    this._updateCouncilDOMStatus(councilMsg, statusText);
                },
                onMemberStart: (index, member) => {
                    if (councilMsg.councilData?.members[index]) {
                        councilMsg.councilData.members[index].isStreaming = true;
                        this._updateCouncilMemberDOM(councilMsg, index);
                        this.scrollToBottom();
                    }
                },
                onMemberChunk: (index, delta, full) => {
                    if (councilMsg.councilData?.members[index]) {
                        councilMsg.councilData.members[index].content = full;
                        this._updateCouncilMemberDOM(councilMsg, index);
                        this.scrollToBottom();
                    }
                },
                onMemberThinking: (index, thinking) => {
                    if (councilMsg.councilData?.members[index]) {
                        councilMsg.councilData.members[index].thinking = thinking;
                        this._updateCouncilMemberDOM(councilMsg, index);
                        this.scrollToBottom();
                    }
                },
                onMemberDone: (index, result) => {
                    if (councilMsg.councilData?.members[index]) {
                        councilMsg.councilData.members[index].isStreaming = false;
                        councilMsg.councilData.members[index].content = result.content;
                        councilMsg.councilData.members[index].thinking = result.thinking;
                        councilMsg.councilData.members[index].tokens = result.tokens;
                        councilMsg.councilData.members[index].costUsd = result.costUsd;
                        this._updateCouncilMemberDOM(councilMsg, index);
                    }
                },
                onChairmanStart: (chairman) => {
                    if (councilMsg.councilData?.chairman) {
                        councilMsg.councilData.chairman.isStreaming = true;
                        this._updateCouncilChairmanDOM(councilMsg);
                        this.scrollToBottom();
                    }
                },
                onChairmanChunk: (delta, full) => {
                    if (councilMsg.councilData?.chairman) {
                        councilMsg.councilData.chairman.content = full;
                        councilMsg.content = full;
                        this._updateCouncilChairmanDOM(councilMsg);
                        this.scrollToBottom();
                    }
                },
                onChairmanThinking: (thinking) => {
                    if (councilMsg.councilData?.chairman) {
                        councilMsg.councilData.chairman.thinking = thinking;
                        councilMsg.thinking = thinking;
                        this._updateCouncilChairmanDOM(councilMsg);
                        this.scrollToBottom();
                    }
                },
                onChairmanDone: (result) => {
                    if (councilMsg.councilData?.chairman) {
                        councilMsg.councilData.chairman.isStreaming = false;
                        councilMsg.councilData.chairman.content = result.content;
                        councilMsg.councilData.chairman.thinking = result.thinking;
                        councilMsg.councilData.chairman.tokens = result.tokens;
                        councilMsg.councilData.chairman.costUsd = result.costUsd;
                        councilMsg.content = result.content;
                        councilMsg.thinking = result.thinking;
                        this._updateCouncilChairmanDOM(councilMsg);
                    }
                }
            });

            if (sessionResult) {
                delete councilMsg.statusText;
                const promptTokens = sessionResult.promptTokens ?? Math.round(sessionResult.totalTokens * 0.4);
                const completionTokens = sessionResult.completionTokens ?? Math.max(0, sessionResult.totalTokens - promptTokens);
                const durationSec = Math.max(0.1, (sessionResult.durationMs || 1000) / 1000);
                const speed = completionTokens > 0 ? Math.round(completionTokens / durationSec) : 0;
                councilMsg.metrics = {
                    totalTokens: sessionResult.totalTokens,
                    promptTokens,
                    completionTokens,
                    cost: sessionResult.totalCostUsd,
                    tokenCost: sessionResult.totalCostUsd,
                    speed,
                    durationMs: sessionResult.durationMs
                };
            }
        } catch (err) {
            console.error('[ChatController] Council error:', err);
            councilMsg.content = `⚠️ შეცდომა კონსილიუმის მსვლელობისას: ${err.message}`;
            delete councilMsg.statusText;
        } finally {
            this.isGenerating = false;
            this.isProcessing = false;
            this.updateActionButtons(false);
            this.renderMessages();
            this.scrollToBottom(true);
            if (!this.isIncognito) {
                await db.saveConversation(this.currentConversation);
            }
            this.onActivityComplete?.();
        }
    }

    async handleDebateSession(customTopic = '') {
        const lang = getLanguage();
        const isKa = lang === 'ka';
        const settings = await Settings.getAll();
        const preset = getDebatePreset(this.debatePresetId, settings);

        let topic = (customTopic || this.messageInput.value || '').trim();
        if (!topic) {
            this.showToast(isKa ? 'გთხოვთ ჩაწეროთ სადებატო თემა' : 'Please enter a topic for the debate', 'warning');
            this.messageInput.focus();
            return;
        }

        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';
        this.isGenerating = true;
        this.isProcessing = true;
        this.updateActionButtons(true);

        const userMsg = {
            role: 'user',
            content: `⚔️ [${isKa ? 'დებატები' : 'Debate'}: ${isKa ? preset.nameKa : preset.nameEn}] ${topic}`
        };
        this.currentConversation.messages.push(userMsg);
        if (this.currentConversation.messages.length === 1) {
            const displayTitle = this.pageContext?.title ? this.pageContext.title.slice(0, 30) : topic.slice(0, 30);
            this.currentConversation.title = `⚔️ ${displayTitle}`;
        }

        const debateMsg = {
            role: 'assistant',
            modelUsed: preset.host.modelId,
            isDebate: true,
            statusText: isKa ? 'დებატების დაწყება...' : 'Starting debate...',
            debateData: {
                topic,
                presetId: preset.id,
                presetName: isKa ? preset.nameKa : preset.nameEn,
                host: preset.host,
                pro: preset.pro,
                con: preset.con,
                rounds: this.debateRounds,
                turns: []
            },
            content: '',
            thinking: ''
        };
        this.currentConversation.messages.push(debateMsg);
        this.renderMessages();
        this.scrollToBottom(true);

        let contextText = await this._gatherSessionContext((status) => {
            debateMsg.statusText = status;
            this._updateDebateDOMStatus(debateMsg, status);
        });
        if (this.attachedFiles.length > 0) {
            this.attachedFiles = [];
            this.renderContextBar();
        }

        let currentTurnIndex = -1;

        try {
            const sessionResult = await this.debateEngine.runDebate({
                topic,
                host: preset.host,
                pro: preset.pro,
                con: preset.con,
                rounds: this.debateRounds,
                context: contextText,
                webSearch: this.webSearchEnabled,
                lang,
                onPhaseChange: ({ phase, statusText }) => {
                    debateMsg.statusText = statusText;
                    this._updateDebateDOMStatus(debateMsg, statusText);
                },
                onTurnStart: (turn) => {
                    currentTurnIndex = debateMsg.debateData.turns.length;
                    debateMsg.debateData.turns.push({
                        ...turn,
                        content: '',
                        thinking: '',
                        isStreaming: true
                    });
                    this._updateDebateTurnDOM(debateMsg, currentTurnIndex);
                    this.scrollToBottom();
                },
                onTurnChunk: (delta, fullText) => {
                    if (currentTurnIndex >= 0 && debateMsg.debateData.turns[currentTurnIndex]) {
                        debateMsg.debateData.turns[currentTurnIndex].content = fullText;
                        this._updateDebateTurnDOM(debateMsg, currentTurnIndex);
                        this.scrollToBottom();
                    }
                },
                onTurnThinking: (thinkingText) => {
                    if (currentTurnIndex >= 0 && debateMsg.debateData.turns[currentTurnIndex]) {
                        debateMsg.debateData.turns[currentTurnIndex].thinking = thinkingText;
                        this._updateDebateTurnDOM(debateMsg, currentTurnIndex);
                        this.scrollToBottom();
                    }
                },
                onTurnDone: (turnResult) => {
                    if (currentTurnIndex >= 0 && debateMsg.debateData.turns[currentTurnIndex]) {
                        debateMsg.debateData.turns[currentTurnIndex] = {
                            ...debateMsg.debateData.turns[currentTurnIndex],
                            ...turnResult,
                            isStreaming: false
                        };
                        this._updateDebateTurnDOM(debateMsg, currentTurnIndex);
                    }
                },
                onComplete: (data) => {
                    debateMsg.content = data.summary;
                    delete debateMsg.statusText;
                    this.renderMessages();
                }
            });

            if (sessionResult) {
                debateMsg.content = sessionResult.summary;
                const promptTokens = sessionResult.promptTokens ?? Math.round(sessionResult.totalTokens * 0.4);
                const completionTokens = sessionResult.completionTokens ?? Math.max(0, sessionResult.totalTokens - promptTokens);
                const durationSec = Math.max(0.1, (sessionResult.durationMs || 1000) / 1000);
                const speed = completionTokens > 0 ? Math.round(completionTokens / durationSec) : 0;
                debateMsg.metrics = {
                    totalTokens: sessionResult.totalTokens,
                    promptTokens,
                    completionTokens,
                    cost: sessionResult.totalCostUsd,
                    tokenCost: sessionResult.totalCostUsd,
                    speed,
                    durationMs: sessionResult.durationMs
                };
            }
        } catch (err) {
            console.error('[ChatController] Debate error:', err);
            debateMsg.content = `⚠️ შეცდომა დებატების მსვლელობისას: ${err.message}`;
            delete debateMsg.statusText;
        } finally {
            this.isGenerating = false;
            this.isProcessing = false;
            this.updateActionButtons(false);
            this.renderMessages();
            this.scrollToBottom(true);
            if (!this.isIncognito) {
                await db.saveConversation(this.currentConversation);
            }
            this.onActivityComplete?.();
        }
    }

    _updateCouncilDOMStatus(councilMsg, text) {
        const msgEl = this.chatContainer?.querySelector(`.council-message[data-idx="${this.currentConversation.messages.indexOf(councilMsg)}"]`);
        const statusEl = msgEl?.querySelector('.message-status-indicator span:nth-child(2)');
        if (statusEl) statusEl.textContent = text;
        const livePill = msgEl?.querySelector('.session-live-status-pill .status-text');
        if (livePill) livePill.textContent = text;
    }

    _updateDebateDOMStatus(debateMsg, text) {
        const msgEl = this.chatContainer?.querySelector(`.debate-message[data-idx="${this.currentConversation.messages.indexOf(debateMsg)}"]`);
        const statusEl = msgEl?.querySelector('.message-status-indicator span:nth-child(2)');
        if (statusEl) statusEl.textContent = text;
        const livePill = msgEl?.querySelector('.session-live-status-pill .status-text');
        if (livePill) livePill.textContent = text;
    }

    _updateCouncilMemberDOM(councilMsg, memberIndex) {
        const msgEl = this.chatContainer?.querySelector(`.council-message[data-idx="${this.currentConversation.messages.indexOf(councilMsg)}"]`);
        if (!msgEl) return;
        const member = councilMsg.councilData.members[memberIndex];
        const cardEl = msgEl.querySelector(`.council-member-card[data-member-idx="${memberIndex}"]`);
        if (cardEl) {
            if (member.isStreaming) {
                cardEl.classList.add('card-streaming-pulse');
            } else {
                cardEl.classList.remove('card-streaming-pulse');
            }

            let thinkingEl = cardEl.querySelector('.thinking-accordion');
            if (member.thinking) {
                if (!thinkingEl) {
                    const div = document.createElement('div');
                    div.innerHTML = Markdown.renderThinking(member.thinking, member.isStreaming);
                    const body = cardEl.querySelector('.council-member-body');
                    cardEl.insertBefore(div.firstElementChild, body);
                } else {
                    const pre = thinkingEl.querySelector('.thinking-content pre');
                    if (pre) pre.textContent = member.thinking;
                    if (!member.isStreaming) thinkingEl.removeAttribute('open');
                }
            }

            const bodyEl = cardEl.querySelector('.council-member-body');
            if (bodyEl) {
                if (member.content) {
                    bodyEl.innerHTML = Markdown.render(member.content);
                } else if (member.isStreaming) {
                    bodyEl.innerHTML = `<div class="message-status-indicator"><span class="status-spinner"></span><span>${this.escape(member.modelName)} ${t('chat.thinking')}...</span></div>`;
                }
            }

            if (member.costUsd && !cardEl.querySelector('.mode-badge-cost')) {
                const header = cardEl.querySelector('.council-member-header');
                const span = document.createElement('span');
                span.className = 'mode-badge mode-badge-cost';
                span.textContent = formatCost(member.costUsd, this.activeCostCurrency);
                header?.appendChild(span);
            }
        }
    }

    _updateCouncilChairmanDOM(councilMsg) {
        const msgEl = this.chatContainer?.querySelector(`.council-message[data-idx="${this.currentConversation.messages.indexOf(councilMsg)}"]`);
        if (!msgEl) return;
        const ch = councilMsg.councilData.chairman;
        const cardEl = msgEl.querySelector('.council-chairman-card');
        if (cardEl) {
            if (ch.isStreaming) {
                cardEl.classList.add('card-streaming-pulse');
            } else {
                cardEl.classList.remove('card-streaming-pulse');
            }

            let thinkingEl = cardEl.querySelector('.thinking-accordion');
            if (ch.thinking) {
                if (!thinkingEl) {
                    const div = document.createElement('div');
                    div.innerHTML = Markdown.renderThinking(ch.thinking, ch.isStreaming);
                    const body = cardEl.querySelector('.council-chairman-body');
                    cardEl.insertBefore(div.firstElementChild, body);
                } else {
                    const pre = thinkingEl.querySelector('.thinking-content pre');
                    if (pre) pre.textContent = ch.thinking;
                    if (!ch.isStreaming) thinkingEl.removeAttribute('open');
                }
            }

            const bodyEl = cardEl.querySelector('.council-chairman-body');
            if (bodyEl) {
                if (ch.content) {
                    bodyEl.innerHTML = Markdown.render(ch.content);
                } else if (ch.isStreaming) {
                    bodyEl.innerHTML = `<div class="message-status-indicator"><span class="status-spinner"></span><span>${this.escape(ch.modelName)} ${t('modes.chairmanSynthesis')}...</span></div>`;
                }
            }

            if (ch.costUsd && !cardEl.querySelector('.mode-badge-cost')) {
                const header = cardEl.querySelector('.council-chairman-header');
                const span = document.createElement('span');
                span.className = 'mode-badge chairman mode-badge-cost';
                span.textContent = formatCost(ch.costUsd, this.activeCostCurrency);
                header?.appendChild(span);
            }
        }
    }

    _updateDebateTurnDOM(debateMsg, turnIndex) {
        const msgEl = this.chatContainer?.querySelector(`.debate-message[data-idx="${this.currentConversation.messages.indexOf(debateMsg)}"]`);
        if (!msgEl) return;
        const pauseBtn = msgEl.querySelector('[data-action="pause-debate"]');
        if (pauseBtn && this.debateEngine) {
            pauseBtn.textContent = this.debateEngine.isPaused
                ? `▶️ ${t('modes.resume')}`
                : `⏸️ ${t('modes.pause')}`;
        }

        const turn = debateMsg.debateData.turns[turnIndex];
        let cardEl = msgEl.querySelector(`.debate-turn-card[data-turn-idx="${turnIndex}"]`);
        if (!cardEl) {
            const container = msgEl.querySelector('.debate-turns-container');
            if (!container) return;
            const badgeClass = turn.position === 'PRO' ? 'pro' : (turn.position === 'CON' ? 'con' : (turn.position === 'HOST' ? 'host' : 'intervention'));
            const icon = turn.position === 'PRO' ? '🟢' : (turn.position === 'CON' ? '🔴' : (turn.position === 'HOST' ? '🎤' : '💬'));
            const div = document.createElement('div');
            div.className = `debate-turn-card ${badgeClass} ${turn.isStreaming ? 'card-streaming-pulse' : ''}`;
            div.dataset.turnIdx = turnIndex;
            div.innerHTML = `
                <div class="debate-turn-header">
                    <span class="mode-badge ${badgeClass}">${icon} [${turn.position}] ${this.escape(turn.speaker)} — <em>${this.escape(turn.role)}</em></span>
                </div>
                <div class="debate-turn-body markdown-body">
                    ${turn.isStreaming ? `<div class="message-status-indicator"><span class="status-spinner"></span><span>${this.escape(turn.speaker)} ${t('chat.thinking')}...</span></div>` : ''}
                </div>
            `;
            container.appendChild(div);
            cardEl = div;
        }

        if (turn.isStreaming) {
            cardEl.classList.add('card-streaming-pulse');
        } else {
            cardEl.classList.remove('card-streaming-pulse');
        }

        let thinkingEl = cardEl.querySelector('.thinking-accordion');
        if (turn.thinking) {
            if (!thinkingEl) {
                const div = document.createElement('div');
                div.innerHTML = Markdown.renderThinking(turn.thinking, turn.isStreaming);
                const body = cardEl.querySelector('.debate-turn-body');
                cardEl.insertBefore(div.firstElementChild, body);
            } else {
                const pre = thinkingEl.querySelector('.thinking-content pre');
                if (pre) pre.textContent = turn.thinking;
                if (!turn.isStreaming) thinkingEl.removeAttribute('open');
            }
        }

        const bodyEl = cardEl.querySelector('.debate-turn-body');
        if (bodyEl) {
            if (turn.content) {
                bodyEl.innerHTML = Markdown.render(turn.content);
            } else if (turn.isStreaming) {
                bodyEl.innerHTML = `<div class="message-status-indicator"><span class="status-spinner"></span><span>${this.escape(turn.speaker)} ${t('chat.thinking')}...</span></div>`;
            }
        }

        if (turn.costUsd && !cardEl.querySelector('.mode-badge-cost')) {
            const header = cardEl.querySelector('.debate-turn-header');
            const span = document.createElement('span');
            span.className = `mode-badge ${turn.position === 'PRO' ? 'pro' : (turn.position === 'CON' ? 'con' : (turn.position === 'HOST' ? 'host' : ''))} mode-badge-cost`;
            span.textContent = formatCost(turn.costUsd, this.activeCostCurrency);
            header?.appendChild(span);
        }
    }

    renderCouncilMessageHTML(msg, index) {
        const cd = msg.councilData;
        const lang = getLanguage();
        const isKa = lang === 'ka';
        const membersHtml = cd.members.map((m, mIdx) => {
            const thinkingHtml = m.thinking ? Markdown.renderThinking(m.thinking, m.isStreaming) : '';
            const contentHtml = m.content ? Markdown.render(m.content) : (m.isStreaming ? `<div class="message-status-indicator"><span class="status-spinner"></span><span>${this.escape(m.modelName)} ${t('chat.thinking')}...</span></div>` : '');
            return `
                <div class="council-member-card ${m.isStreaming ? 'card-streaming-pulse' : ''}" data-member-idx="${mIdx}">
                    <div class="council-member-header">
                        <span class="mode-badge">👤 ${this.escape(m.modelName)} — <em>${this.escape(m.role)}</em></span>
                        <div class="card-header-actions">
                            ${m.costUsd ? `<span class="mode-badge mode-badge-cost">${formatCost(m.costUsd, this.activeCostCurrency)}</span>` : ''}
                            <button type="button" class="card-copy-btn" title="${isKa ? 'ექსპერტის პასუხის კოპირება' : 'Copy response'}">
                                ${createIcon('copy', 12)}
                            </button>
                        </div>
                    </div>
                    ${thinkingHtml}
                    <div class="council-member-body markdown-body">${contentHtml}</div>
                </div>
            `;
        }).join('');

        let chairmanHtml = '';
        if (cd.chairman) {
            const ch = cd.chairman;
            const chThinkingHtml = ch.thinking ? Markdown.renderThinking(ch.thinking, ch.isStreaming) : '';
            const chContentHtml = ch.content ? Markdown.render(ch.content) : (ch.isStreaming ? `<div class="message-status-indicator"><span class="status-spinner"></span><span>${this.escape(ch.modelName)} ${t('modes.chairmanSynthesis')}...</span></div>` : '');
            chairmanHtml = `
                <div class="council-chairman-card ${ch.isStreaming ? 'card-streaming-pulse' : ''}">
                    <div class="council-chairman-header">
                        <span class="mode-badge chairman">🏛️ ${t('modes.chairmanSynthesis')} — ${this.escape(ch.modelName)}</span>
                        <div class="card-header-actions">
                            ${ch.costUsd ? `<span class="mode-badge chairman mode-badge-cost">${formatCost(ch.costUsd, this.activeCostCurrency)}</span>` : ''}
                            <button type="button" class="card-copy-btn" title="${isKa ? 'საბოლოო ვერდიქტის კოპირება' : 'Copy verdict'}">
                                ${createIcon('copy', 13)}
                            </button>
                        </div>
                    </div>
                    ${chThinkingHtml}
                    <div class="council-chairman-body markdown-body">${chContentHtml}</div>
                </div>
            `;
        }

        const metricsHtml = msg.metrics ? this.renderMetricsHTML(msg.metrics) : '';
        const isSessionActive = Boolean(this.isGenerating && msg.statusText);
        const headerControlsHtml = isSessionActive ? `
            <div class="session-inline-controls">
                <span class="session-live-status-pill" title="${this.escape(msg.statusText)}"><span class="status-spinner"></span> <span class="status-text">${this.escape(msg.statusText)}</span></span>
                <button type="button" class="session-ctrl-btn btn-danger" data-action="stop-council" title="Stop Council">⏹️ Stop</button>
            </div>
        ` : `<span class="session-rounds-badge">✅ ${isKa ? 'დასრულებულია' : 'Completed'}</span>`;

        return `
            <div class="message assistant-message council-message" data-idx="${index}">
                <div class="message-header">
                    <div class="message-model-info">
                        <span class="message-model-name">🏛️ ${this.escape(cd.presetName || 'AI Council')}</span>
                    </div>
                </div>
                <div class="message-body">
                    <div class="council-session-card">
                        <div class="session-meta-header">
                            <div class="session-meta-left">
                                <span class="session-brand-badge">🏛️ ${this.escape(cd.presetName || 'AI Council')}</span>
                                <span class="session-rounds-badge">${cd.members.length} ${isKa ? 'ექსპერტი' : 'Experts'}</span>
                            </div>
                            ${headerControlsHtml}
                        </div>
                        <div class="session-topic-box">
                            <div class="topic-box-header">
                                <span class="topic-icon">📌</span>
                                <span class="topic-label">${isKa ? 'საკონსილიუმო საკითხი' : 'Council Topic'}</span>
                            </div>
                            <div class="topic-box-content">${this.escape(cd.topic)}</div>
                        </div>
                        <div class="council-members-container">${membersHtml}</div>
                        ${chairmanHtml}
                    </div>
                </div>
                <div class="message-footer">
                    ${metricsHtml}
                    <div class="message-actions">
                        <button class="action-btn copy-msg-btn" title="${isKa ? 'საბოლოო ვერდიქტის კოპირება' : 'Copy Final Verdict'}" data-copy-idx="${index}">
                            ${createIcon('copy', 14)}
                        </button>
                        <button class="action-btn copy-full-session-btn" title="${isKa ? 'სრული კონსილიუმის კოპირება (Markdown)' : 'Copy Full Deliberation (Markdown)'}" data-session-idx="${index}">
                            ${createIcon('fileText', 14)}
                        </button>
                        <button class="action-btn tts-msg-btn" title="${t('chat.listenTTS')}" data-tts-idx="${index}">
                            ${createIcon('volume', 14)}
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    renderDebateMessageHTML(msg, index) {
        const dd = msg.debateData;
        const lang = getLanguage();
        const isKa = lang === 'ka';
        const turnsHtml = dd.turns.map((turn, tIdx) => {
            const thinkingHtml = turn.thinking ? Markdown.renderThinking(turn.thinking, turn.isStreaming) : '';
            const contentHtml = turn.content ? Markdown.render(turn.content) : (turn.isStreaming ? `<div class="message-status-indicator"><span class="status-spinner"></span><span>${this.escape(turn.speaker)} ${t('chat.thinking')}...</span></div>` : '');
            const badgeClass = turn.position === 'PRO' ? 'pro' : (turn.position === 'CON' ? 'con' : (turn.position === 'HOST' ? 'host' : 'intervention'));
            const icon = turn.position === 'PRO' ? '🟢' : (turn.position === 'CON' ? '🔴' : (turn.position === 'HOST' ? '🎤' : '💬'));
            return `
                <div class="debate-turn-card ${badgeClass} ${turn.isStreaming ? 'card-streaming-pulse' : ''}" data-turn-idx="${tIdx}">
                    <div class="debate-turn-header">
                        <span class="mode-badge ${badgeClass}">${icon} [${turn.position}] ${this.escape(turn.speaker)} — <em>${this.escape(turn.role)}</em></span>
                        <div class="card-header-actions">
                            ${turn.costUsd ? `<span class="mode-badge ${badgeClass} mode-badge-cost">${formatCost(turn.costUsd, this.activeCostCurrency)}</span>` : ''}
                            <button type="button" class="card-copy-btn" title="${isKa ? 'ამ პოზიციის კოპირება' : 'Copy turn'}">
                                ${createIcon('copy', 13)}
                            </button>
                        </div>
                    </div>
                    ${thinkingHtml}
                    <div class="debate-turn-body markdown-body">${contentHtml}</div>
                </div>
            `;
        }).join('');

        const metricsHtml = msg.metrics ? this.renderMetricsHTML(msg.metrics) : '';
        const isSessionActive = Boolean(this.isGenerating && msg.statusText);
        const isPaused = Boolean(this.debateEngine?.isPaused);
        const headerControlsHtml = isSessionActive ? `
            <div class="session-inline-controls">
                <span class="session-live-status-pill" title="${this.escape(msg.statusText)}"><span class="status-spinner"></span> <span class="status-text">${this.escape(msg.statusText)}</span></span>
                <button type="button" class="session-ctrl-btn" data-action="pause-debate" title="${t('modes.pause')} / ${t('modes.resume')}">${isPaused ? `▶️ ${t('modes.resume')}` : `⏸️ ${t('modes.pause')}`}</button>
                <button type="button" class="session-ctrl-btn" data-action="step-debate" title="${t('modes.next')}">⏭️ ${t('modes.next')}</button>
                <button type="button" class="session-ctrl-btn btn-danger" data-action="stop-debate" title="${t('modes.stop')}">⏹️ ${t('modes.stop')}</button>
            </div>
        ` : `<span class="session-rounds-badge">✅ ${isKa ? 'დასრულებულია' : 'Completed'}</span>`;

        const hostModelName = modelRegistry.getModel(dd.host?.modelId)?.name || dd.host?.modelId || 'Host';
        const proModelName = modelRegistry.getModel(dd.pro?.modelId)?.name || dd.pro?.modelId || 'PRO';
        const conModelName = modelRegistry.getModel(dd.con?.modelId)?.name || dd.con?.modelId || 'CON';

        return `
            <div class="message assistant-message debate-message" data-idx="${index}">
                <div class="message-header">
                    <div class="message-model-info">
                        <span class="message-model-name">⚔️ ${this.escape(dd.presetName || 'AI Debate')}</span>
                    </div>
                </div>
                <div class="message-body">
                    <div class="debate-session-card">
                        <div class="session-meta-header">
                            <div class="session-meta-left">
                                <span class="session-brand-badge">⚔️ ${this.escape(dd.presetName || 'AI Debate')}</span>
                                <span class="session-rounds-badge">${dd.rounds} ${isKa ? 'რაუნდი' : 'Rounds'}</span>
                            </div>
                            ${headerControlsHtml}
                        </div>
                        <div class="session-topic-box">
                            <div class="topic-box-header">
                                <span class="topic-icon">📌</span>
                                <span class="topic-label">${isKa ? 'სადებატო თემა / საკითხი' : 'Debate Proposition'}</span>
                            </div>
                            <div class="topic-box-content">${this.escape(dd.topic)}</div>
                        </div>
                        <div class="session-participants-bar">
                            <span class="participant-chip host" title="${isKa ? dd.host?.roleKa : dd.host?.roleEn}">
                                🎤 <strong>${this.escape(hostModelName)}</strong> <span class="chip-role">(${isKa ? 'მოდერატორი' : 'Host'})</span>
                            </span>
                            <span class="participant-chip pro" title="${isKa ? dd.pro?.roleKa : dd.pro?.roleEn}">
                                🟢 <strong>${this.escape(proModelName)}</strong> <span class="chip-role">(PRO)</span>
                            </span>
                            <span class="participant-chip con" title="${isKa ? dd.con?.roleKa : dd.con?.roleEn}">
                                🔴 <strong>${this.escape(conModelName)}</strong> <span class="chip-role">(CON)</span>
                            </span>
                        </div>
                        <div class="debate-turns-container">${turnsHtml}</div>
                    </div>
                </div>
                <div class="message-footer">
                    ${metricsHtml}
                    <div class="message-actions">
                        <button class="action-btn copy-msg-btn" title="${isKa ? 'დებატების შეჯამების კოპირება' : 'Copy Debate Summary'}" data-copy-idx="${index}">
                            ${createIcon('copy', 14)}
                        </button>
                        <button class="action-btn copy-full-session-btn" title="${isKa ? 'სრული დებატების კოპირება (Markdown)' : 'Copy Full Debate (Markdown)'}" data-session-idx="${index}">
                            ${createIcon('fileText', 14)}
                        </button>
                        <button class="action-btn tts-msg-btn" title="${t('chat.listenTTS')}" data-tts-idx="${index}">
                            ${createIcon('volume', 14)}
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    renderMetricsHTML(m) {
        if (!m) return '';
        const currency = this.activeCostCurrency || 'USD';
        const tokenStr = formatTokens(m.totalTokens || 0);
        const promptTokStr = formatTokens(m.promptTokens || 0);
        const compTokStr = formatTokens(m.completionTokens || 0);
        const speedStr = formatSpeed(m.speed || 40);
        const costStr = formatCost(m.cost || 0, currency);
        const durationStr = formatDuration(m.durationMs || 0);

        return `
            <div class="message-metrics" title="Tokens: ${promptTokStr} in · ${compTokStr} out (Total: ${tokenStr}) | Time: ${durationStr}">
                <span class="metric-item metric-tokens" title="Prompt: ${promptTokStr} · Completion: ${compTokStr}">
                    ${createIcon('zap', 12)}
                    <span>${tokenStr} tok</span>
                </span>
                <span class="metric-separator">•</span>
                <span class="metric-item metric-speed" title="Speed: ${speedStr} (${durationStr})">
                    ${createIcon('gauge', 12)}
                    <span>${speedStr}</span>
                </span>
                <span class="metric-separator">•</span>
                <span class="metric-item metric-cost" title="Cost: ${costStr}">
                    ${createIcon('coins', 12)}
                    <span>${costStr}</span>
                </span>
            </div>
        `;
    }

    generateMarkdownExport(conversation) {
        const title = conversation.title || 'Venice AI Conversation';
        let md = `# ${title}\n\n*Exported from Venice AI Assistant on ${new Date().toLocaleString()}*\n\n---\n\n`;

        for (const msg of conversation.messages) {
            if (msg.isCouncil && msg.councilData) {
                const cd = msg.councilData;
                md += `## 🏛️ AI Council Deliberation: ${cd.topic}\n\n`;
                md += `*Preset: ${cd.presetName}*\n\n`;
                for (const member of cd.members) {
                    md += `### 👤 Expert: ${member.modelName} — ${member.role}\n\n`;
                    if (member.thinking) {
                        md += `> **Expert Reasoning Trace:**\n> ${member.thinking.replace(/\n/g, '\n> ')}\n\n`;
                    }
                    md += `${member.content}\n\n---\n\n`;
                }
                if (cd.chairman) {
                    md += `### 🏛️ Chairman Synthesis: ${cd.chairman.modelName} — ${cd.chairman.role}\n\n`;
                    if (cd.chairman.thinking) {
                        md += `> **Chairman Reasoning:**\n> ${cd.chairman.thinking.replace(/\n/g, '\n> ')}\n\n`;
                    }
                    md += `${cd.chairman.content}\n\n---\n\n`;
                }
                continue;
            }

            if (msg.isDebate && msg.debateData) {
                const dd = msg.debateData;
                md += `## ⚔️ AI Debate: ${dd.topic}\n\n`;
                md += `*Preset: ${dd.presetName} | Rounds: ${dd.rounds}*\n\n`;
                for (const turn of dd.turns) {
                    md += `### [${turn.position}] ${turn.speaker} (${turn.role})\n\n`;
                    if (turn.thinking) {
                        md += `> **Debater Reasoning Trace:**\n> ${turn.thinking.replace(/\n/g, '\n> ')}\n\n`;
                    }
                    md += `${turn.content}\n\n---\n\n`;
                }
                continue;
            }

            const role = msg.role === 'user' ? 'User' : (msg.modelUsed || 'Assistant');
            md += `### ${role}\n\n`;
            if (msg.thinking) {
                md += `> **Reasoning Trace:**\n> ${msg.thinking.replace(/\n/g, '\n> ')}\n\n`;
            }
            md += `${msg.content}\n\n---\n\n`;
        }

        return md;
    }

    truncate(str = '', max = 25) {
        if (!str) return '';
        return str.length > max ? str.substring(0, max) + '...' : str;
    }

    escape(str = '') {
        return Markdown.escape(str);
    }
}

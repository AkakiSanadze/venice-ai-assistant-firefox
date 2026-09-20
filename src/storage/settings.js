/**
 * src/storage/settings.js
 * Lightweight, type-safe wrapper around chrome.storage.local for user settings and preferences.
 */

const SETTINGS_KEY = 'venice_settings_v3';

export const DEFAULT_PERSONAS = [
    {
        id: 'default',
        name: 'Default Assistant',
        icon: '🤖',
        prompt: ''
    },
    {
        id: 'coder',
        name: 'Senior Architect & Coder',
        icon: '💻',
        prompt: 'You are an expert Principal Software Engineer. Write clean, production-grade, secure, and modern code. Always explain architectural trade-offs, edge cases, and best practices.'
    },
    {
        id: 'researcher',
        name: 'Fact Checker & Analyst',
        icon: '🔍',
        prompt: 'You are a meticulous research analyst and fact-checker. Critically evaluate claims, distinguish established consensus from speculation, cite evidence, and identify potential biases.'
    },
    {
        id: 'writer',
        name: 'Executive Editor & Writer',
        icon: '✍️',
        prompt: 'You are an elite copywriter and editor. Write with crystal clarity, persuasive structure, engaging tone, and zero fluff.'
    },
    {
        id: 'translator',
        name: 'Polyglot Translator',
        icon: '🌐',
        prompt: 'You are a master polyglot translator. Provide fluent, natural, idiomatically accurate translations that preserve tone, nuance, and cultural context.'
    }
];

export const FONT_PRESETS = [
    {
        id: 'system',
        name: 'System Default (Native OS)',
        family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
    },
    {
        id: 'firago',
        name: 'FiraGO / Fira Sans (ქართულზე ოპტიმიზებული 🇬🇪)',
        family: '"FiraGO", "Fira Sans", "Noto Sans Georgian", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    },
    {
        id: 'inter',
        name: 'Inter (თანამედროვე & სუფთა UI)',
        family: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    },
    {
        id: 'roboto',
        name: 'Roboto (Google Crisp UI)',
        family: '"Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    },
    {
        id: 'noto',
        name: 'Noto Sans (უნივერსალური & ქართული)',
        family: '"Noto Sans", "Noto Sans Georgian", -apple-system, BlinkMacSystemFont, sans-serif'
    },
    {
        id: 'bpg',
        name: 'BPG Georgian Classic (ქართული კლასიკური)',
        family: '"BPG Nino Mtavruli", "BPG Classic", "BPG DejaVu Sans", "FiraGO", sans-serif'
    },
    {
        id: 'georgia',
        name: 'Georgia / Cambria (კლასიკური სერიფი)',
        family: 'Georgia, Cambria, "Times New Roman", Times, serif'
    },
    {
        id: 'mono',
        name: 'JetBrains Mono / Code (პროგრამისტის მონოსფეისი)',
        family: 'ui-monospace, "JetBrains Mono", "SF Mono", "Fira Code", Menlo, Monaco, Consolas, monospace'
    },
    {
        id: 'custom',
        name: 'Custom Font... (საკუთარი შრიფტი)',
        family: ''
    }
];

/**
 * Apply typography (font family and font size) CSS custom variables to document root
 */
export function applyTypography({ fontFamily = 'system', customFontFamily = '', fontSize = 14 } = {}) {
    const size = Math.min(22, Math.max(11, Number(fontSize) || 14));
    document.documentElement.style.setProperty('--font-size-base', `${size}px`);
    document.documentElement.style.setProperty('--font-size-chat', `${size}px`);
    document.documentElement.style.setProperty('--font-size-input', `${Math.max(12, size - 0.5)}px`);

    let selectedPreset = FONT_PRESETS.find(p => p.id === fontFamily);
    let resolvedFamily = selectedPreset?.family;
    if (fontFamily === 'custom' && customFontFamily && customFontFamily.trim()) {
        resolvedFamily = `"${customFontFamily.trim().replace(/"/g, '')}", -apple-system, BlinkMacSystemFont, sans-serif`;
    }
    if (!resolvedFamily) {
        resolvedFamily = FONT_PRESETS[0].family;
    }

    document.documentElement.style.setProperty('--font-family-base', resolvedFamily);
    document.documentElement.style.setProperty('--font-sans', resolvedFamily);
}

const DEFAULT_SETTINGS = {
    apiKey: '',
    theme: 'dark',
    defaultModel: 'deepseek-v4-flash',
    favoriteModels: [
        'deepseek-v4-flash',
        'qwen3-coder-480b-a35b-instruct',
        'llama-3.3-70b',
        'grok-41-fast',
        'venice-uncensored'
    ],
    recentModels: ['deepseek-v4-flash', 'qwen3-coder-480b-a35b-instruct'],
    ttsProvider: 'free-neural',
    defaultTTSVoice: 'auto',
    defaultTTSModel: 'free-neural',
    freeTTSEndpoint: 'https://smart-reader-pro.vercel.app',
    autoDetectGeorgian: true,
    voiceLang: 'ka-GE',
    defaultImageModel: 'flux-2-pro',
    defaultImageAspectRatio: '1:1',
    defaultImageStyle: 'photographic',
    defaultImageResolution: '1K',
    imageSafeMode: false,
    webSearchEnabled: false,
    pageContextEnabled: true,
    fontSize: 14,
    fontFamily: 'system',
    customFontFamily: '',
    activePersonaId: 'default',
    systemPrompt: '',
    showQuickFavorites: true,
    showQuickPrompts: true,
    activeConversationId: null,
    discoveredModels: {}
};

export const Settings = {
    /**
     * Get effective system prompt combining active persona and custom instructions
     */
    async getEffectiveSystemPrompt() {
        const settings = await this.getAll();
        const persona = DEFAULT_PERSONAS.find(p => p.id === settings.activePersonaId);
        const personaPrompt = persona?.prompt || '';
        const customPrompt = settings.systemPrompt || '';

        if (personaPrompt && customPrompt) {
            return `${personaPrompt}\n\n${customPrompt}`;
        }
        return personaPrompt || customPrompt || '';
    },

    /**
     * Get all settings merged with defaults
     */
    async getAll() {
        return new Promise((resolve) => {
            chrome.storage.local.get([SETTINGS_KEY], (result) => {
                const stored = result[SETTINGS_KEY] || {};
                const merged = { ...DEFAULT_SETTINGS, ...stored };

                // Cheap sanitizers (pure, run on every read)
                if (!merged.defaultImageModel || merged.defaultImageModel === 'flux-dev' || merged.defaultImageModel === 'undefined') {
                    merged.defaultImageModel = DEFAULT_SETTINGS.defaultImageModel;
                }
                if (!merged.defaultModel || merged.defaultModel === 'undefined' || merged.defaultModel === 'null') {
                    merged.defaultModel = DEFAULT_SETTINGS.defaultModel;
                }

                // One-time versioned migrations (write back only once per version)
                const SETTINGS_MIGRATION_VERSION = 2;
                if ((stored.settingsVersion || 0) < SETTINGS_MIGRATION_VERSION) {
                    if (merged.defaultModel === 'deepseek-v3.2') {
                        merged.defaultModel = 'deepseek-v4-flash';
                    }
                    if (Array.isArray(merged.favoriteModels)) {
                        merged.favoriteModels = merged.favoriteModels
                            .filter(id => id && id !== 'undefined' && id !== 'null')
                            .map(id => id === 'deepseek-v3.2' ? 'deepseek-v4-flash' : id);
                        if (!merged.favoriteModels.includes('deepseek-v4-flash')) {
                            merged.favoriteModels.unshift('deepseek-v4-flash');
                        }
                    }
                    if (Array.isArray(merged.recentModels)) {
                        merged.recentModels = merged.recentModels
                            .filter(id => id && id !== 'undefined' && id !== 'null')
                            .map(id => id === 'deepseek-v3.2' ? 'deepseek-v4-flash' : id);
                    }
                    if (!stored.ttsProvider) {
                        merged.ttsProvider = 'free-neural';
                        if (stored.defaultTTSVoice === 'af_sky' || !stored.defaultTTSVoice) {
                            merged.defaultTTSVoice = 'auto';
                        }
                    }
                    merged.settingsVersion = SETTINGS_MIGRATION_VERSION;
                    chrome.storage.local.set({ [SETTINGS_KEY]: merged });
                }

                resolve(merged);
            });
        });
    },

    /**
     * Get default model
     */
    async getDefaultModel() {
        return this.get('defaultModel', DEFAULT_SETTINGS.defaultModel);
    },

    /**
     * Get a specific setting by key
     */
    async get(key, fallback = null) {
        const all = await this.getAll();
        return all[key] !== undefined ? all[key] : (fallback ?? DEFAULT_SETTINGS[key]);
    },

    /**
     * Update settings
     */
    async update(partial) {
        const current = await this.getAll();
        const updated = { ...current, ...partial };
        return new Promise((resolve) => {
            chrome.storage.local.set({ [SETTINGS_KEY]: updated }, () => {
                resolve(updated);
            });
        });
    },

    /**
     * Apply typography settings
     */
    applyTypography(settings) {
        applyTypography(settings);
    },

    /**
     * Load current typography settings and apply to document
     */
    async loadAndApplyTypography() {
        const settings = await this.getAll();
        applyTypography(settings);
        return settings;
    },

    /**
     * Save API key
     */
     async setApiKey(key) {
         const trimmed = (key || '').trim();
         return this.update({ apiKey: trimmed });
     },

    /**
     * Get API key
     */
     async getApiKey() {
         const stored = await this.getRawApiKey();
         if (!stored) return '';
         if (typeof stored === 'string') return stored.trim();
         // If an envelope object was left by experimental migrations, ignore safely
         if (typeof stored === 'object' && stored.ct) {
             return '';
         }
         return String(stored).trim();
     },

    /**
     * Read the raw stored apiKey value without decryption
     */
    async getRawApiKey() {
        return new Promise((resolve) => {
            chrome.storage.local.get([SETTINGS_KEY], (result) => {
                const stored = result[SETTINGS_KEY] || {};
                resolve(stored.apiKey || '');
            });
        });
    },

    /**
     * Toggle favorite model
     */
    async toggleFavoriteModel(modelId) {
        const current = await this.get('favoriteModels', []);
        let updated;
        if (current.includes(modelId)) {
            updated = current.filter(id => id !== modelId);
        } else {
            updated = [...current, modelId];
        }
        await this.update({ favoriteModels: updated });
        return updated;
    },

    /**
     * Add to recent models list (keeps up to 5)
     */
    async addRecentModel(modelId) {
        const recents = await this.get('recentModels', []);
        const filtered = recents.filter(id => id !== modelId);
        const updated = [modelId, ...filtered].slice(0, 5);
        await this.update({ recentModels: updated });
        return updated;
    },

    /**
     * Get active conversation ID
     */
    async getActiveConversationId() {
        return this.get('activeConversationId', null);
    },

    /**
     * Set active conversation ID
     */
    async setActiveConversationId(id) {
        return this.update({ activeConversationId: id || null });
    },

    /**
     * Get dictionary of discovered models and their first-seen timestamp
     */
    async getDiscoveredModels() {
        return this.get('discoveredModels', {});
    },

    /**
     * Record newly discovered models with current timestamp if not yet seen
     * @param {string[]} modelIds
     * @returns {Promise<Object>} Updated discoveredModels dictionary
     */
    async recordDiscoveredModels(modelIds = []) {
        if (!Array.isArray(modelIds) || modelIds.length === 0) {
            return this.getDiscoveredModels();
        }

        const discovered = await this.get('discoveredModels', {});
        const now = Date.now();
        let changed = false;

        for (const id of modelIds) {
            if (id && !discovered[id]) {
                discovered[id] = now;
                changed = true;
            }
        }

        if (changed) {
            await this.update({ discoveredModels: discovered });
        }

        return discovered;
    }
};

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
    defaultTTSVoice: 'af_sky',
    defaultTTSModel: 'tts-kokoro',
    voiceLang: 'ka-GE',
    defaultImageModel: 'flux-2-pro',
    defaultImageAspectRatio: '1:1',
    defaultImageStyle: 'photographic',
    defaultImageResolution: '1K',
    imageSafeMode: false,
    webSearchEnabled: false,
    pageContextEnabled: true,
    fontSize: 14,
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

                // One-time migration: force defaultModel to deepseek-v4-flash
                if (!stored.migratedToV4Flash) {
                    merged.defaultModel = 'deepseek-v4-flash';
                    merged.migratedToV4Flash = true;
                    chrome.storage.local.set({ [SETTINGS_KEY]: merged });
                }

                // Sanitize defaultImageModel (migrate from deprecated flux-dev)
                if (!merged.defaultImageModel || merged.defaultImageModel === 'flux-dev' || merged.defaultImageModel === 'undefined') {
                    merged.defaultImageModel = DEFAULT_SETTINGS.defaultImageModel;
                }

                // Sanitize defaultModel if corrupted with undefined/null or migrate from old default
                if (!merged.defaultModel || merged.defaultModel === 'undefined' || merged.defaultModel === 'null' || merged.defaultModel === 'deepseek-v3.2') {
                    merged.defaultModel = DEFAULT_SETTINGS.defaultModel;
                }

                // Sanitize favoriteModels array and migrate deepseek-v3.2 to deepseek-v4-flash
                if (Array.isArray(merged.favoriteModels)) {
                    merged.favoriteModels = merged.favoriteModels
                        .filter(id => id && id !== 'undefined' && id !== 'null')
                        .map(id => id === 'deepseek-v3.2' ? 'deepseek-v4-flash' : id);
                    if (!merged.favoriteModels.includes('deepseek-v4-flash')) {
                        merged.favoriteModels.unshift('deepseek-v4-flash');
                    }
                }

                // Sanitize and migrate recentModels
                if (Array.isArray(merged.recentModels)) {
                    merged.recentModels = merged.recentModels
                        .filter(id => id && id !== 'undefined' && id !== 'null')
                        .map(id => id === 'deepseek-v3.2' ? 'deepseek-v4-flash' : id);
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
     * Save API key
     */
    async setApiKey(key) {
        return this.update({ apiKey: key ? key.trim() : '' });
    },

    /**
     * Get API key
     */
    async getApiKey() {
        return this.get('apiKey', '');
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

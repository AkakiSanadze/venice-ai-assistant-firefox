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

export const THEME_DEFINITIONS = [
    { id: 'system', nameKey: 'settings.systemTheme', bg: 'linear-gradient(135deg, #171923 50%, #ffffff 50%)', accent: '#5b68df', isSystem: true },
    { id: 'dark', nameKey: 'settings.dark', bg: '#0f1117', accent: '#5b68df' },
    { id: 'light', nameKey: 'settings.light', bg: '#f8fafc', accent: '#5b68df' },
    { id: 'sepia', nameKey: 'settings.sepia', bg: '#fbf5e8', accent: '#c25e24' },
    { id: 'oled', nameKey: 'settings.oled', bg: '#000000', accent: '#6366f1' },
    { id: 'nord', nameKey: 'settings.nord', bg: '#242933', accent: '#88c0d0' },
    { id: 'forest', nameKey: 'settings.forest', bg: '#0d1612', accent: '#10b981' }
];

export const VALID_THEMES = ['system', 'dark', 'light', 'sepia', 'oled', 'nord', 'forest'];

/**
 * Unified Theme Manager
 * Controls active theme, reacts to macOS system appearance changes dynamically,
 * caches preference in localStorage, and notifies listeners.
 */
export const Theme = {
    _currentPreference: 'system',
    _mediaQuery: typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null,
    _listenerAttached: false,
    _subscribers: new Set(),

    getResolvedTheme(preference = this._currentPreference) {
        if (preference === 'system') {
            return this._mediaQuery && this._mediaQuery.matches ? 'dark' : 'light';
        }
        const validThemes = ['dark', 'light', 'sepia', 'oled', 'nord', 'forest'];
        return validThemes.includes(preference) ? preference : 'dark';
    },

    getPreference() {
        return this._currentPreference;
    },

    getAllThemes() {
        return THEME_DEFINITIONS;
    },

    cycleNext() {
        const order = ['system', 'dark', 'light', 'sepia', 'oled', 'nord', 'forest'];
        const currentIndex = order.indexOf(this._currentPreference);
        const nextIndex = (currentIndex + 1) % order.length;
        const nextTheme = order[nextIndex];
        return nextTheme;
    },

    apply(themePreference = 'system') {
        this._currentPreference = themePreference;
        try {
            localStorage.setItem('venice_theme_cached', themePreference);
        } catch (e) {
            // ignore localStorage restrictions
        }

        const resolved = this.getResolvedTheme(themePreference);
        if (typeof document !== 'undefined' && document.documentElement) {
            document.documentElement.setAttribute('data-theme', resolved);
            document.documentElement.setAttribute('data-theme-preference', themePreference);
        }

        this._ensureListener();
        this._notify(resolved, themePreference);
        return resolved;
    },

    init(onThemeChangedCallback) {
        if (onThemeChangedCallback) {
            this.subscribe(onThemeChangedCallback);
        }
        this._ensureListener();
    },

    _ensureListener() {
        if (this._listenerAttached || !this._mediaQuery) return;
        const onChange = (e) => {
            if (this._currentPreference === 'system') {
                const resolved = e.matches ? 'dark' : 'light';
                if (typeof document !== 'undefined' && document.documentElement) {
                    document.documentElement.setAttribute('data-theme', resolved);
                }
                this._notify(resolved, 'system');
            }
        };

        if (this._mediaQuery.addEventListener) {
            this._mediaQuery.addEventListener('change', onChange);
        } else if (this._mediaQuery.addListener) {
            this._mediaQuery.addListener(onChange);
        }
        this._listenerAttached = true;
    },

    subscribe(callback) {
        this._subscribers.add(callback);
        return () => this._subscribers.delete(callback);
    },

    _notify(resolvedTheme, preference) {
        for (const cb of this._subscribers) {
            try {
                cb(resolvedTheme, preference);
            } catch (err) {
                console.error('[Theme] Subscriber error:', err);
            }
        }
    }
};

export const DEFAULT_SETTINGS = {
    apiKey: '',
    adminApiKey: '',
    cachedBalance: null,
    theme: 'system',
    themeExplicitlySet: false,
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
    autoReadTTS: false,
    voiceLang: 'ka-GE',
    defaultImageModel: 'flux-2-pro',
    defaultVisionModel: 'e2ee-glm-5-3-flash',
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
    showSuggestedQuestions: true,
    activeConversationId: null,
    discoveredModels: {},
    seenNewModels: [],
    priceAlertsEnabled: true,
    newModelAlertsEnabled: true,
    backgroundCheckIntervalMinutes: 60,
    lastKnownPrices: {},
    priceChangeEvents: [],
    newModelEvents: [],
    language: 'ka',
    discoveryBaselineInitialized: false,
    incognitoShortcut: 'alt-shift-n',
    costCurrency: 'auto',
    agentModel: 'llama-3.3-70b',
    agentConfirmBudget: true,
    agentMaxSteps: 5,
    agentBudgetCap: 0.05,

    // AI Council Custom Configuration
    councilActivePreset: 'custom',
    councilChairman: 'deepseek-v3.2',
    councilMember1: 'deepseek-v4-flash',
    councilMember2: 'llama-3.3-70b',
    councilMember3: 'kimi-k2-thinking',
    councilMember1Role: 'მთავარი ანალიტიკოსი & ლოგიკოსი',
    councilMember2Role: 'სტრატეგი & ორგანიზაციული ლიდერი',
    councilMember3Role: 'კრიტიკოსი & რისკების შემფასებელი',
    councilChairmanRole: 'კონსილიუმის თავმჯდომარე & მთავარი სინთეზატორი',

    // AI Debate Custom Configuration
    debateActivePreset: 'custom',
    debateHost: 'deepseek-v4-flash',
    debatePro: 'deepseek-v3.2',
    debateCon: 'llama-3.3-70b',
    debateHostRole: 'მიუკერძოებელი მოდერატორი & მასპინძელი',
    debateProRole: 'მომხრე / დამცველი (PRO)',
    debateConRole: 'ოპონენტი / კრიტიკოსი (CON)',
    debateDefaultRounds: 2
};

let _cachedSettings = null;
let _updateQueue = Promise.resolve();
let _migrationInFlight = false;

export const Settings = {
    /**
     * Get synchronous cached settings snapshot
     */
    getCached() {
        return _cachedSettings ? { ...DEFAULT_SETTINGS, ..._cachedSettings } : { ...DEFAULT_SETTINGS };
    },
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
                const SETTINGS_MIGRATION_VERSION = 3;
                if ((stored.settingsVersion || 0) < SETTINGS_MIGRATION_VERSION) {
                    if ((stored.settingsVersion || 0) < 2) {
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
                    }

                    // Migration to version 3: Default to 'system' theme so assistant reacts to macOS appearance
                    if ((stored.settingsVersion || 0) < 3) {
                        if (!stored.themeExplicitlySet && (!stored.theme || stored.theme === 'dark')) {
                            merged.theme = 'system';
                        }
                    }

                    merged.settingsVersion = SETTINGS_MIGRATION_VERSION;
                    if (!_migrationInFlight) {
                        _migrationInFlight = true;
                        chrome.storage.local.set({ [SETTINGS_KEY]: merged }, () => {
                            _migrationInFlight = false;
                        });
                    }
                }

                _cachedSettings = merged;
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
     * Update settings (serialized so concurrent updates never clobber each other)
     */
    update(partial) {
        const runUpdate = async () => {
            const current = await this.getAll();
            const updated = { ...current, ...partial };
            _cachedSettings = updated;
            return new Promise((resolve) => {
                chrome.storage.local.set({ [SETTINGS_KEY]: updated }, () => {
                    resolve(updated);
                });
            });
        };
        const next = _updateQueue.then(runUpdate, runUpdate);
        _updateQueue = next.catch(() => {});
        return next;
    },

    /**
     * Apply theme using Theme manager
     */
    applyTheme(theme) {
        return Theme.apply(theme);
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
     * Save Admin API key (optional, for viewing total account deposit/billing)
     */
    async setAdminApiKey(key) {
        const trimmed = (key || '').trim();
        return this.update({ adminApiKey: trimmed });
    },

    /**
     * Get Admin API key
     */
    async getAdminApiKey() {
        return new Promise((resolve) => {
            chrome.storage.local.get([SETTINGS_KEY], (result) => {
                const stored = result[SETTINGS_KEY] || {};
                resolve(typeof stored.adminApiKey === 'string' ? stored.adminApiKey.trim() : '');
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
     * Get cached balance data
     */
    async getCachedBalance() {
        return this.get('cachedBalance', null);
    },

    /**
     * Set cached balance data
     */
    async setCachedBalance(balanceData) {
        return this.update({ cachedBalance: balanceData });
    },

    /**
     * Get preferred cost currency ('auto' | 'diem' | 'usd')
     */
    async getCostCurrency() {
        return this.get('costCurrency', 'auto');
    },

    /**
     * Set preferred cost currency ('auto' | 'diem' | 'usd')
     */
    async setCostCurrency(currency) {
        const val = ['auto', 'diem', 'usd'].includes(currency) ? currency : 'auto';
        return this.update({ costCurrency: val });
    },

    /**
     * Get dictionary of discovered models and their first-seen timestamp
     */
    async getDiscoveredModels() {
        return this.get('discoveredModels', {});
    },

    /**
     * Record newly discovered models with current timestamp if not yet seen.
     * Prevents marking the entire baseline catalog as new on initial run.
     * @param {string[]} modelIds
     * @returns {Promise<Object>} Updated discoveredModels dictionary
     */
    async recordDiscoveredModels(modelIds = []) {
        if (!Array.isArray(modelIds) || modelIds.length === 0) {
            return this.getDiscoveredModels();
        }

        const [discovered, baselineInitialized] = await Promise.all([
            this.get('discoveredModels', {}),
            this.get('discoveryBaselineInitialized', false)
        ]);

        const now = Date.now();
        let changed = false;

        // If this is the first time running discovery (baseline), mark all initial models
        // with timestamp 0 so they are recorded as known baseline and NOT dynamically 'new'.
        if (!baselineInitialized && Object.keys(discovered).length === 0) {
            for (const id of modelIds) {
                if (id) {
                    discovered[id] = 0; // 0 indicates baseline catalog
                }
            }
            await this.update({
                discoveredModels: discovered,
                discoveryBaselineInitialized: true
            });
            return discovered;
        }

        // On subsequent fetches, any model not in discovered is genuinely newly discovered
        for (const id of modelIds) {
            if (id && discovered[id] === undefined) {
                discovered[id] = now;
                changed = true;
            }
        }

        if (changed || !baselineInitialized) {
            await this.update({
                discoveredModels: discovered,
                discoveryBaselineInitialized: true
            });
        }

        return discovered;
    },

    /**
     * Get list of models whose "NEW" badge has been dismissed/seen by the user
     */
    async getSeenNewModels() {
        return this.get('seenNewModels', []);
    },

    /**
     * Mark a model as seen so its NEW badge is permanently dismissed
     */
    async markModelAsSeen(modelId) {
        if (!modelId) return [];
        const seen = await this.getSeenNewModels();
        if (!seen.includes(modelId)) {
            seen.push(modelId);
            await this.update({ seenNewModels: seen });
        }
        return seen;
    },

    /**
     * Mark all provided models as seen
     */
    async markAllNewModelsAsSeen(modelIds = []) {
        if (!Array.isArray(modelIds) || modelIds.length === 0) return [];
        const seen = await this.getSeenNewModels();
        const set = new Set([...seen, ...modelIds]);
        const updated = Array.from(set);
        await this.update({ seenNewModels: updated });
        return updated;
    },

    /**
     * Get snapshot of last known model prices
     */
    async getLastKnownPrices() {
        return this.get('lastKnownPrices', {});
    },

    /**
     * Save snapshot of current model prices
     */
    async saveLastKnownPrices(prices = {}) {
        return this.update({ lastKnownPrices: prices });
    },

    /**
     * Get list of price change events
     */
    async getPriceChangeEvents() {
        return this.get('priceChangeEvents', []);
    },

    /**
     * Add new price change events to log (keeps newest 50 events, deduplicates recent)
     */
    async addPriceChangeEvents(events = []) {
        if (!Array.isArray(events) || events.length === 0) return [];
        const existing = await this.getPriceChangeEvents();
        const filteredNew = events.filter(newEvent => {
            return !existing.some(oldEvent => {
                if (oldEvent.id !== newEvent.id) return false;
                return Math.abs((oldEvent.timestamp || 0) - (newEvent.timestamp || 0)) < 600000;
            });
        });
        if (filteredNew.length === 0) return existing;
        const updated = [...filteredNew, ...existing].slice(0, 50);
        await this.update({ priceChangeEvents: updated });
        return updated;
    },

    /**
     * Mark all price change events as read
     */
    async markPriceChangesAsRead() {
        const existing = await this.getPriceChangeEvents();
        const updated = existing.map(e => ({ ...e, unread: false }));
        await this.update({ priceChangeEvents: updated });
        return updated;
    },

    /**
     * Clear all price change events
     */
    async clearPriceChangeEvents() {
        return this.update({ priceChangeEvents: [] });
    },

    /**
     * Get list of new model events
     */
    async getNewModelEvents() {
        return this.get('newModelEvents', []);
    },

    /**
     * Add new model events to log (keeps newest 50 events, deduplicates by model id)
     */
    async addNewModelEvents(events = []) {
        if (!Array.isArray(events) || events.length === 0) return [];
        const existing = await this.getNewModelEvents();
        const existingIds = new Set(existing.map(e => e.id));
        const filteredNew = events.filter(e => !existingIds.has(e.id));
        if (filteredNew.length === 0) return existing;
        const updated = [...filteredNew, ...existing].slice(0, 50);
        await this.update({ newModelEvents: updated });
        return updated;
    },

    /**
     * Mark all new model events as read
     */
    async markNewModelsAsRead() {
        const existing = await this.getNewModelEvents();
        const updated = existing.map(e => ({ ...e, unread: false }));
        await this.update({ newModelEvents: updated });
        return updated;
    },

    /**
     * Clear all new model events
     */
    async clearNewModelEvents() {
        return this.update({ newModelEvents: [] });
    },

    /**
     * Atomically mark both price change and new model events as read
     */
    async markAllAlertsAsRead() {
        const current = await this.getAll();
        const updatedPrices = (current.priceChangeEvents || []).map(e => ({ ...e, unread: false }));
        const updatedNewModels = (current.newModelEvents || []).map(e => ({ ...e, unread: false }));
        await this.update({
            priceChangeEvents: updatedPrices,
            newModelEvents: updatedNewModels
        });
        return { priceChangeEvents: updatedPrices, newModelEvents: updatedNewModels };
    },

    /**
     * Atomically clear all alert events (both price changes and new models)
     */
    async clearAllAlertEvents() {
        return this.update({
            priceChangeEvents: [],
            newModelEvents: []
        });
    },

    /**
     * Get active language
     */
    async getLanguage() {
        return this.get('language', 'ka');
    },

    /**
     * Set active language
     */
    async setLanguage(lang) {
        return this.update({ language: lang === 'en' ? 'en' : 'ka' });
    }
};

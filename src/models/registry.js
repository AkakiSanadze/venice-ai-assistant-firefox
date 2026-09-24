/**
 * src/models/registry.js
 * Comprehensive Model Registry and Categorization for Venice AI.
 * Handles dynamic fetching, categorization, smart defaults, token limits, and pricing.
 */

export const MODEL_CATEGORIES = [
    { id: 'favorites', name: 'Starred', icon: '⭐' },
    { id: 'all', name: 'All Models', icon: '🌐' },
    { id: 'new', name: 'New', icon: '✨' },
    { id: 'grok', name: 'Grok', icon: '⚡' },
    { id: 'deepseek', name: 'DeepSeek', icon: '🤖' },
    { id: 'qwen', name: 'Qwen', icon: '🐉' },
    { id: 'llama', name: 'Llama', icon: '🦙' },
    { id: 'claude', name: 'Claude', icon: '🎭' },
    { id: 'openai', name: 'OpenAI', icon: '🔮' },
    { id: 'google', name: 'Google', icon: '✨' },
    { id: 'reasoning', name: 'Reasoning', icon: '🧠' },
    { id: 'coding', name: 'Coding', icon: '💻' },
    { id: 'fast', name: 'Fast & Light', icon: '⚡' },
    { id: 'vision', name: 'Vision', icon: '👁️' },
    { id: 'image', name: 'Images', icon: '🎨' },
    { id: 'uncensored', name: 'Uncensored', icon: '🔓' }
];

// Fallback image model specifications
export const IMAGE_MODEL_SPECS = {
    'flux-2-pro': {
        name: 'Flux 2 Pro',
        provider: 'Black Forest Labs',
        priceUsd: 0.03,
        pricing: { generation: { usd: 0.03 } },
        aspectRatios: ['1:1', '3:2', '16:9', '21:9', '9:16', '2:3', '3:4', '4:5'],
        defaultAspectRatio: '1:1',
        description: 'Next-gen flagship image generation with exceptional prompt fidelity and photorealism.',
        traits: ['popular', 'recommended']
    },
    'flux-2-max': {
        name: 'Flux 2 Max',
        provider: 'Black Forest Labs',
        priceUsd: 0.09,
        pricing: { generation: { usd: 0.09 } },
        aspectRatios: ['1:1', '3:2', '16:9', '21:9', '9:16', '2:3', '3:4', '4:5'],
        defaultAspectRatio: '1:1',
        description: 'Maximum visual fidelity, extreme detail, textures, and rich lighting.',
        traits: ['highest_quality']
    },
    'grok-imagine-image': {
        name: 'Grok Imagine',
        provider: 'xAI',
        priceUsd: 0.03,
        pricing: { resolutions: { '1K': { usd: 0.03 }, '2K': { usd: 0.04 } } },
        aspectRatios: ['1:1', '16:9', '9:16', '3:4', '3:2', '2:3'],
        resolutions: ['1K', '2K'],
        defaultAspectRatio: '1:1',
        description: 'Creative and crisp image synthesis powered by xAI Grok.',
        traits: ['popular']
    },
    'z-image-turbo': {
        name: 'Z-Image Turbo',
        provider: 'Tongyi',
        priceUsd: 0.01,
        pricing: { generation: { usd: 0.01 } },
        aspectRatios: null, // Uses width/height
        description: 'Blazing fast sub-second generation at ultra-low cost ($0.01/img).',
        traits: ['fastest', 'budget']
    },
    'venice-sd35': {
        name: 'Venice SD35',
        provider: 'Stability AI',
        priceUsd: 0.01,
        pricing: { generation: { usd: 0.01 } },
        aspectRatios: null, // Uses width/height
        description: 'Stable Diffusion 3.5 Large on Venice private cloud ($0.01/img).',
        traits: ['budget']
    },
    'qwen-image-3': {
        name: 'Qwen Image 3',
        provider: 'Alibaba',
        priceUsd: 0.04,
        pricing: { resolutions: { '1K': { usd: 0.04 }, '2K': { usd: 0.04 } } },
        aspectRatios: ['1:1', '3:2', '16:9', '21:9', '9:16', '2:3', '3:4', '4:5'],
        resolutions: ['1K', '2K'],
        defaultAspectRatio: '1:1',
        uncensored: true,
        description: 'SOTA multimodal generation with deep typography and aesthetic comprehension.',
        traits: ['uncensored', 'popular']
    },
    'qwen-image-3-pro': {
        name: 'Qwen Image 3 Pro',
        provider: 'Alibaba',
        priceUsd: 0.05,
        pricing: { resolutions: { '1K': { usd: 0.05 }, '2K': { usd: 0.09 } } },
        aspectRatios: ['1:1', '3:2', '16:9', '21:9', '9:16', '2:3', '3:4', '4:5'],
        resolutions: ['1K', '2K'],
        defaultAspectRatio: '1:1',
        uncensored: true,
        description: 'High-tier Qwen image generation with rich 2K detail.',
        traits: ['uncensored']
    },
    'chroma': {
        name: 'Chroma',
        provider: 'Venice',
        priceUsd: 0.01,
        pricing: { generation: { usd: 0.01 } },
        aspectRatios: null,
        uncensored: true,
        description: 'Artistic color fidelity, fully uncensored and unrestricted ($0.01/img).',
        traits: ['uncensored', 'budget']
    },
    'wai-Illustrious': {
        name: 'Anime (WAI)',
        provider: 'Civitai',
        priceUsd: 0.01,
        pricing: { generation: { usd: 0.01 } },
        aspectRatios: null,
        uncensored: true,
        description: 'Specialized for anime, manga, and illustrative artwork ($0.01/img).',
        traits: ['anime', 'uncensored']
    },
    'ideogram-v4': {
        name: 'Ideogram V4',
        provider: 'Ideogram',
        priceUsd: 0.06,
        pricing: { generation: { usd: 0.06 } },
        aspectRatios: ['1:1', '3:2', '16:9', '21:9', '9:16', '2:3', '3:4', '4:5'],
        defaultAspectRatio: '1:1',
        description: 'Industry-leading text in images, typography, graphic design, and posters.',
        traits: ['typography']
    },
    'seedream-v5-pro': {
        name: 'Seedream V5 Pro',
        provider: 'ByteDance',
        priceUsd: 0.06,
        pricing: { resolutions: { '1K': { usd: 0.06 }, '2K': { usd: 0.11 } } },
        aspectRatios: ['1:1', '3:2', '16:9', '9:16', '2:3', '3:4'],
        resolutions: ['1K', '2K'],
        defaultAspectRatio: '1:1',
        uncensored: true,
        description: 'High realism and cinematic visual flair.',
        traits: ['uncensored']
    },
    'nano-banana-pro': {
        name: 'Nano Banana Pro',
        provider: 'Venice',
        priceUsd: 0.18,
        pricing: { resolutions: { '1K': { usd: 0.18 }, '2K': { usd: 0.22 } } },
        aspectRatios: ['1:1', '3:2', '16:9', '21:9', '9:16', '2:3', '3:4', '4:5'],
        resolutions: ['1K', '2K'],
        defaultAspectRatio: '1:1',
        description: 'Premium luxury concept art and cinema-grade lighting.',
        traits: ['premium']
    }
};

// Fallback model specifications with realistic context limits and pricing
const MODEL_SPECS = {
    // Fast & Reasoning Models
    'deepseek-v4-flash': {
        name: 'DeepSeek V4 Flash',
        provider: 'DeepSeek',
        category: 'fast',
        contextLimit: 1000000,
        pricing: { input: 0.138, output: 0.275, cache_input: 0.069 },
        isReasoning: true,
        tags: ['deepseek', 'fast', 'reasoning', '1M-context'],
        description: 'Efficiency-optimized 284B MoE (13B active) with 1M context. Tuned for fast inference and strong reasoning.'
    },

    // Reasoning / Thinking Models
    'deepseek-v3.2': {
        name: 'DeepSeek V3.2',
        provider: 'DeepSeek',
        category: 'reasoning',
        contextLimit: 160000,
        pricing: { input: 0.40, output: 1.00, cache_input: 0.10 },
        isReasoning: true,
        tags: ['reasoning', 'math', 'logic'],
        description: 'Elite open reasoning and general intelligence model.'
    },
    'kimi-k2-thinking': {
        name: 'Kimi K2 Thinking',
        provider: 'Moonshot',
        category: 'reasoning',
        contextLimit: 256000,
        pricing: { input: 0.75, output: 3.20, cache_input: 0.188 },
        isReasoning: true,
        tags: ['reasoning', 'long-context'],
        description: 'Deep reasoning model with massive 256k context.'
    },
    'qwen3-235b-a22b-thinking-2507': {
        name: 'Qwen 3 Thinking (235B)',
        provider: 'Alibaba',
        category: 'reasoning',
        contextLimit: 128000,
        pricing: { input: 0.45, output: 3.50, cache_input: 0.225 },
        isReasoning: true,
        tags: ['reasoning', 'thinking'],
        description: 'Chain-of-thought specialized model.'
    },
    'zai-org-glm-4.7': {
        name: 'GLM 4.7',
        provider: 'Zhipu AI',
        category: 'reasoning',
        contextLimit: 198000,
        pricing: { input: 0.55, output: 2.65, cache_input: 0.138 },
        isReasoning: true,
        tags: ['reasoning', 'multilingual'],
        description: 'High-capability bilingual reasoning model.'
    },
    'zai-org-glm-5': {
        name: 'GLM 5',
        provider: 'Zhipu AI',
        category: 'reasoning',
        contextLimit: 198000,
        pricing: { input: 1.00, output: 3.20, cache_input: 0.25 },
        isReasoning: true,
        tags: ['reasoning', 'advanced'],
        description: 'Next-gen flagship reasoning model.'
    },

    // Coding Models
    'qwen3-coder-480b-a35b-instruct': {
        name: 'Qwen 3 Coder (480B)',
        provider: 'Alibaba',
        category: 'coding',
        contextLimit: 256000,
        pricing: { input: 0.75, output: 3.00, cache_input: 0.375 },
        tags: ['code', 'python', 'javascript', 'refactor'],
        description: 'Top-tier code generation, debugging, and system architecture.'
    },
    'grok-code-fast-1': {
        name: 'Grok Code Fast 1',
        provider: 'xAI',
        category: 'coding',
        contextLimit: 256000,
        pricing: { input: 0.25, output: 1.87, cache_input: 0.063 },
        tags: ['code', 'fast'],
        description: 'Blazing fast coding assistant by xAI.'
    },
    'openai-gpt-52-codex': {
        name: 'GPT-5.2 Codex',
        provider: 'OpenAI',
        category: 'coding',
        contextLimit: 256000,
        pricing: { input: 2.19, output: 17.50, cache_input: 0.55 },
        tags: ['code', 'flagship'],
        description: 'OpenAI premier code synthesis and architecture model.'
    },

    // Fast & Light
    'grok-41-fast': {
        name: 'Grok 4.1 Fast',
        provider: 'xAI',
        category: 'fast',
        contextLimit: 256000,
        pricing: { input: 0.50, output: 1.25, cache_input: 0.125 },
        tags: ['fast', 'chat'],
        description: 'Near-instant response times for quick summaries and questions.'
    },
    'gemini-3-flash-preview': {
        name: 'Gemini 3 Flash',
        provider: 'Google',
        category: 'fast',
        contextLimit: 256000,
        pricing: { input: 0.70, output: 3.75, cache_input: 0.175 },
        tags: ['fast', 'google', 'long-context'],
        description: 'Sub-second latency with 256k context window.'
    },
    'zai-org-glm-4.7-flash': {
        name: 'GLM 4.7 Flash',
        provider: 'Zhipu AI',
        category: 'fast',
        contextLimit: 128000,
        pricing: { input: 0.125, output: 0.50, cache_input: 0.031 },
        tags: ['fast', 'budget'],
        description: 'Budget-friendly rapid inference model.'
    },
    'qwen3-4b': {
        name: 'Venice Small (Qwen 4B)',
        provider: 'Venice',
        category: 'fast',
        contextLimit: 32000,
        pricing: { input: 0.05, output: 0.15, cache_input: 0.015 },
        tags: ['fast', 'cheapest'],
        description: 'Ultra-low-cost, rapid answers for straightforward tasks.'
    },
    'google-gemma-3-27b-it': {
        name: 'Gemma 3 27B',
        provider: 'Google',
        category: 'fast',
        contextLimit: 198000,
        pricing: { input: 0.12, output: 0.20, cache_input: 0.03 },
        tags: ['fast', 'google'],
        description: 'High efficiency open weights model with low pricing.'
    },
    'llama-3.2-3b': {
        name: 'Llama 3.2 3B',
        provider: 'Meta',
        category: 'fast',
        contextLimit: 128000,
        pricing: { input: 0.15, output: 0.60, cache_input: 0.075 },
        tags: ['fast', 'meta'],
        description: 'Compact Meta model for everyday queries.'
    },

    // Uncensored & Open
    'venice-uncensored': {
        name: 'Venice Uncensored',
        provider: 'Venice',
        category: 'uncensored',
        contextLimit: 32000,
        pricing: { input: 0.20, output: 0.90, cache_input: 0.05 },
        isUncensored: true,
        tags: ['uncensored', 'private', 'freedom'],
        description: 'Free of arbitrary refusal filters and guardrails.'
    },
    'hermes-3-llama-3.1-405b': {
        name: 'Hermes 3 (405B)',
        provider: 'Nous Research',
        category: 'uncensored',
        contextLimit: 128000,
        pricing: { input: 1.10, output: 3.00, cache_input: 0.55 },
        isUncensored: true,
        tags: ['uncensored', 'giant', 'creative'],
        description: 'Massive 405B parameter model with complete steering freedom.'
    },

    // Vision / Multimodal
    'qwen3-vl-235b-a22b': {
        name: 'Qwen 3 VL (235B)',
        provider: 'Alibaba',
        category: 'vision',
        contextLimit: 256000,
        pricing: { input: 0.25, output: 1.50, cache_input: 0.125 },
        supportsVision: true,
        tags: ['vision', 'images', 'diagrams'],
        description: 'Multimodal vision model for image comprehension and UI parsing.'
    },

    // Flagship
    'claude-opus-4-6': {
        name: 'Claude Opus 4.6',
        provider: 'Anthropic',
        category: 'flagship',
        contextLimit: 1000000,
        pricing: { input: 6.00, output: 30.00, cache_input: 0.60 },
        tags: ['flagship', '1M-context', 'highest-tier'],
        description: 'Unmatched reasoning depth with 1 Million token context window.'
    },
    'claude-sonnet-45': {
        name: 'Claude Sonnet 4.5',
        provider: 'Anthropic',
        category: 'flagship',
        contextLimit: 198000,
        pricing: { input: 3.75, output: 18.75, cache_input: 0.375 },
        tags: ['flagship', 'writing', 'analysis'],
        description: 'Gold standard for balanced intelligence, writing, and coding.'
    },
    'openai-gpt-52': {
        name: 'GPT-5.2',
        provider: 'OpenAI',
        category: 'flagship',
        contextLimit: 256000,
        pricing: { input: 2.19, output: 17.50, cache_input: 0.55 },
        tags: ['flagship', 'openai'],
        description: 'Premier general-purpose AI with broad multimodal capabilities.'
    },
    'gemini-3-pro-preview': {
        name: 'Gemini 3 Pro',
        provider: 'Google',
        category: 'flagship',
        contextLimit: 198000,
        pricing: { input: 2.50, output: 15.00, cache_input: 0.625 },
        tags: ['flagship', 'google'],
        description: 'Google flagship model for deep research and synthesis.'
    },
    'llama-3.3-70b': {
        name: 'Llama 3.3 70B',
        provider: 'Meta',
        category: 'flagship',
        contextLimit: 128000,
        pricing: { input: 0.70, output: 2.80, cache_input: 0.35 },
        tags: ['all-rounder', 'reliable'],
        description: 'Industry workhorse for all everyday conversational workflows.'
    },
    'mistral-31-24b': {
        name: 'Venice Medium (Mistral 24B)',
        provider: 'Mistral',
        category: 'fast',
        contextLimit: 128000,
        pricing: { input: 0.50, output: 2.00, cache_input: 0.25 },
        tags: ['balanced', 'efficient'],
        description: 'Balanced performance, concise responses, and solid coding.'
    }
};

class ModelRegistry {
    constructor() {
        this.models = [];
        this.imageModels = [];
        this.lastFetched = 0;
        this.cacheDuration = 30 * 60 * 1000; // 30 minutes
    }

    /**
     * Determine category based on model ID and metadata
     */
    classifyModel(modelId, spec = {}) {
        const id = modelId.toLowerCase();
        const name = (spec.name || '').toLowerCase();

        if (id.includes('vl-') || id.includes('vision') || spec.capabilities?.supportsVision) {
            return 'vision';
        }
        if (id.includes('coder') || id.includes('codex') || id.includes('code-')) {
            return 'coding';
        }
        if (id.includes('thinking') || id.includes('reason') || spec.isReasoning) {
            return 'reasoning';
        }
        if (id.includes('uncensored') || id.includes('hermes')) {
            return 'uncensored';
        }
        if (id.includes('flash') || id.includes('fast') || id.includes('3b') || id.includes('4b') || id.includes('gemma')) {
            return 'fast';
        }
        if (id.includes('opus') || id.includes('gpt-5') || id.includes('pro-preview') || id.includes('70b') || id.includes('sonnet')) {
            return 'flagship';
        }

        return 'fast';
    }

    /**
     * Format context size (e.g. 128000 -> 128k, 1000000 -> 1M)
     */
    formatContextSize(tokens) {
        if (!tokens) return '128k';
        if (tokens >= 1000000) return `${Math.round(tokens / 1000000)}M`;
        return `${Math.round(tokens / 1000)}k`;
    }

    /**
     * Format raw price number to clean USD representation (e.g. $0.138, $0.50, $2.00)
     */
    formatPriceNumber(val) {
        if (val === undefined || val === null) return '';
        const num = Number(val);
        if (isNaN(num)) return '';
        if (num === 0) return '$0.00';
        // Show 3 decimals if needed for sub-penny precision (e.g. $0.138, $0.125)
        if (num < 1 && (Math.round(num * 1000) % 10 !== 0)) {
            return `$${num.toFixed(3).replace(/0$/, '')}`;
        }
        return `$${num.toFixed(2)}`;
    }

    /**
     * Format price per 1M tokens with input, output, and cache
     */
    formatPrice(pricing) {
        if (!pricing || (pricing.input === undefined && pricing.output === undefined)) return '';
        const inStr = pricing.input !== undefined ? this.formatPriceNumber(pricing.input) : '';
        const outStr = pricing.output !== undefined ? this.formatPriceNumber(pricing.output) : '';
        const cacheVal = pricing.cache_input ?? pricing.cache;
        const cacheStr = cacheVal !== undefined && cacheVal !== null ? this.formatPriceNumber(cacheVal) : '';

        if (inStr && outStr) {
            let res = `In: ${inStr} | Out: ${outStr}`;
            if (cacheStr) res += ` | Cache: ${cacheStr}`;
            return res + ' /1M';
        }
        if (inStr) return `${inStr}/1M`;
        return '';
    }

    /**
     * Check if a model is considered "NEW"
     */
    isModelNew(id, known = {}, spec = {}, item = {}, discoveredMap = {}, seenNewModels = []) {
        // If user explicitly marked this model as seen / dismissed, it's not new
        if (Array.isArray(seenNewModels) && seenNewModels.includes(id)) {
            return false;
        }

        const now = Date.now();
        const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

        // 1. Check explicit API creation timestamp within last 14 days (ground truth from Venice API)
        const created = item.created || item.created_at || item.model_spec?.created;
        if (created) {
            const createdMs = (typeof created === 'number' && created < 1e11) ? created * 1000 : Number(created);
            if (!isNaN(createdMs) && createdMs > 0) {
                const age = now - createdMs;
                // If created within last 14 days (and not future timestamp)
                if (age >= 0 && age < FOURTEEN_DAYS_MS) {
                    return true;
                }
                // If created timestamp is older than 14 days, it is definitely NOT new!
                return false;
            }
        }

        // 2. Check dynamic discovery tracking (for newly added models not in baseline catalog)
        if (discoveredMap && discoveredMap[id] !== undefined) {
            const firstSeen = discoveredMap[id];
            // If firstSeen is a valid timestamp > 0 (0 is baseline marker) and within last 14 days
            if (firstSeen > 0 && (now - firstSeen >= 0) && (now - firstSeen < FOURTEEN_DAYS_MS)) {
                return true;
            }
        }

        // 3. Fallback: only if item/spec specifically flags it as new and no older timestamp contradicts
        if (item.is_new === true || item.model_spec?.is_new === true) {
            return true;
        }

        return false;
    }

    /**
     * Process raw API models and enrich with categorized metadata
     */
    processModels(apiTextModels = [], apiImageModels = [], discoveredMap = {}, seenNewModels = []) {
        const enriched = [];

        // If API models returned, map them
        if (apiTextModels.length > 0) {
            for (const item of apiTextModels) {
                if (item.model_spec?.offline) continue;

                const id = item.id;
                const known = MODEL_SPECS[id] || {};
                const spec = item.model_spec || {};

                const name = spec.name || known.name || id;
                const category = known.category || this.classifyModel(id, spec);
                const contextLimit = spec.availableContextTokens || known.contextLimit || 128000;

                const rawInput = spec.pricing?.input;
                const rawOutput = spec.pricing?.output;
                const rawCacheInput = spec.pricing?.cache_input ?? spec.pricing?.cached_input ?? spec.pricing?.cache_read ?? spec.pricing?.cache;
                const rawCacheWrite = spec.pricing?.cache_write;

                const inputVal = typeof rawInput === 'number' ? rawInput : (rawInput?.usd ?? known.pricing?.input ?? 0.5);
                const outputVal = typeof rawOutput === 'number' ? rawOutput : (rawOutput?.usd ?? known.pricing?.output ?? 2.0);
                const cacheInputVal = typeof rawCacheInput === 'number' ? rawCacheInput : (rawCacheInput?.usd ?? known.pricing?.cache_input ?? known.pricing?.cache ?? null);
                const cacheWriteVal = typeof rawCacheWrite === 'number' ? rawCacheWrite : (rawCacheWrite?.usd ?? known.pricing?.cache_write ?? null);

                const pricing = {
                    input: inputVal,
                    output: outputVal,
                    ...(cacheInputVal !== null && cacheInputVal !== undefined ? { cache_input: cacheInputVal, cache: cacheInputVal } : {}),
                    ...(cacheWriteVal !== null && cacheWriteVal !== undefined ? { cache_write: cacheWriteVal } : {})
                };

                const priceInputFormatted = this.formatPriceNumber(pricing.input);
                const priceOutputFormatted = this.formatPriceNumber(pricing.output);
                const priceCacheFormatted = pricing.cache_input !== undefined ? this.formatPriceNumber(pricing.cache_input) : '';
                const priceFormatted = this.formatPrice(pricing);

                const isNew = this.isModelNew(id, known, spec, item, discoveredMap, seenNewModels);

                enriched.push({
                    id,
                    name,
                    provider: known.provider || 'Venice',
                    category,
                    contextLimit,
                    contextFormatted: this.formatContextSize(contextLimit),
                    pricing,
                    priceFormatted,
                    priceInputFormatted,
                    priceOutputFormatted,
                    priceCacheFormatted,
                    isReasoning: known.isReasoning || id.includes('think'),
                    isUncensored: known.isUncensored || id.includes('uncensored'),
                    supportsVision: spec.capabilities?.supportsVision || known.supportsVision || id.includes('vl'),
                    isNew,
                    description: spec.description || known.description || 'High-performance AI model on Venice.',
                    tags: known.tags || (isNew ? [category, 'new'] : [category])
                });
            }
        } else {
            // Use known specs as fallback
            for (const [id, spec] of Object.entries(MODEL_SPECS)) {
                const pricing = spec.pricing || { input: 0.5, output: 2.0 };
                const inFormatted = this.formatPriceNumber(pricing.input);
                const outFormatted = this.formatPriceNumber(pricing.output);
                const cacheVal = pricing.cache_input ?? pricing.cache;
                const cacheFormatted = cacheVal !== undefined && cacheVal !== null ? this.formatPriceNumber(cacheVal) : '';

                enriched.push({
                    id,
                    name: spec.name,
                    provider: spec.provider,
                    category: spec.category,
                    contextLimit: spec.contextLimit,
                    contextFormatted: this.formatContextSize(spec.contextLimit),
                    pricing,
                    priceFormatted: this.formatPrice(pricing),
                    priceInputFormatted: inFormatted,
                    priceOutputFormatted: outFormatted,
                    priceCacheFormatted: cacheFormatted,
                    isReasoning: !!spec.isReasoning,
                    isUncensored: !!spec.isUncensored,
                    supportsVision: !!spec.supportsVision,
                    isNew: !!spec.isNew,
                    description: spec.description,
                    tags: spec.tags
                });
            }
        }

        this.models = enriched;

        // Process Image Models
        const enrichedImages = [];
        if (apiImageModels && apiImageModels.length > 0) {
            for (const item of apiImageModels) {
                if (item.model_spec?.offline) continue;
                const id = item.id;
                const spec = item.model_spec || {};
                const known = IMAGE_MODEL_SPECS[id] || {};
                const constraints = spec.constraints || {};
                const pricing = spec.pricing || known.pricing || { generation: { usd: 0.03 } };
                const priceUsd = pricing.generation?.usd ?? pricing.resolutions?.['1K']?.usd ?? known.priceUsd ?? 0.03;
                const isNew = this.isModelNew(id, known, spec, item, discoveredMap, seenNewModels);

                enrichedImages.push({
                    id,
                    name: spec.name || known.name || id,
                    provider: known.provider || 'Venice',
                    category: 'image',
                    isImageModel: true,
                    pricing,
                    priceUsd,
                    priceFormatted: `$${priceUsd.toFixed(2)}/img`,
                    aspectRatios: constraints.aspectRatios || known.aspectRatios || null,
                    defaultAspectRatio: constraints.defaultAspectRatio || known.defaultAspectRatio || '1:1',
                    resolutions: constraints.resolutions || known.resolutions || null,
                    supportsAspect: !!(constraints.aspectRatios || known.aspectRatios),
                    supportsDimensions: !constraints.aspectRatios,
                    uncensored: !!(spec.uncensored || known.uncensored),
                    isNew,
                    description: spec.description || known.description || 'Venice AI image generation model.',
                    traits: spec.traits || known.traits || (isNew ? ['new'] : [])
                });
            }
        } else {
            // Use fallback image model specs
            for (const [id, spec] of Object.entries(IMAGE_MODEL_SPECS)) {
                const price = spec.priceUsd ?? (spec.pricing?.generation?.usd ?? 0.03);
                enrichedImages.push({
                    id,
                    name: spec.name,
                    provider: spec.provider,
                    category: 'image',
                    isImageModel: true,
                    pricing: spec.pricing,
                    priceUsd: price,
                    priceFormatted: `$${price.toFixed(2)}/img`,
                    aspectRatios: spec.aspectRatios || null,
                    defaultAspectRatio: spec.defaultAspectRatio || '1:1',
                    resolutions: spec.resolutions || null,
                    supportsAspect: !!spec.aspectRatios,
                    supportsDimensions: !spec.aspectRatios,
                    uncensored: !!spec.uncensored,
                    isNew: !!spec.isNew,
                    description: spec.description,
                    traits: spec.traits || []
                });
            }
        }

        this.imageModels = enrichedImages;
        return enriched;
    }

    /**
     * Get list of all available image models
     */
    getImageModels() {
        if (!this.imageModels || this.imageModels.length === 0) {
            this.processModels([], []);
        }
        return [...this.imageModels];
    }

    /**
     * Get image model by ID
     */
    getImageModel(id) {
        if (!id) return this.getDefaultImageModel();
        const models = this.getImageModels();
        const found = models.find(m => m.id === id);
        if (found) return found;

        if (IMAGE_MODEL_SPECS[id]) {
            const spec = IMAGE_MODEL_SPECS[id];
            const price = spec.priceUsd ?? 0.03;
            return {
                id,
                name: spec.name,
                provider: spec.provider,
                category: 'image',
                isImageModel: true,
                isNew: !!spec.isNew,
                pricing: spec.pricing,
                priceUsd: price,
                priceFormatted: `$${price.toFixed(2)}/img`,
                aspectRatios: spec.aspectRatios || null,
                defaultAspectRatio: spec.defaultAspectRatio || '1:1',
                resolutions: spec.resolutions || null,
                supportsAspect: !!spec.aspectRatios,
                supportsDimensions: !spec.aspectRatios,
                uncensored: !!spec.uncensored,
                description: spec.description,
                traits: spec.traits || []
            };
        }

        return this.getDefaultImageModel();
    }

    /**
     * Get default recommended image model
     */
    getDefaultImageModel() {
        const models = this.getImageModels();
        return models.find(m => m.id === 'flux-2-pro') ||
               models.find(m => m.id === 'grok-imagine-image') ||
               models.find(m => m.id === 'z-image-turbo') ||
               models[0] || {
                   id: 'flux-2-pro',
                   name: 'Flux 2 Pro',
                   provider: 'Black Forest Labs',
                   priceUsd: 0.03,
                   priceFormatted: '$0.03/img',
                   aspectRatios: ['1:1', '16:9', '9:16', '3:2'],
                   defaultAspectRatio: '1:1'
               };
    }

    /**
     * Get model by ID
     */
    getModel(id) {
        if (!id || id === 'undefined' || id === 'null') return null;
        const found = this.models.find(m => m.id === id);
        if (found) return found;

        // Check image models
        const foundImg = this.imageModels?.find(m => m.id === id);
        if (foundImg) return foundImg;
        if (IMAGE_MODEL_SPECS[id]) {
            return this.getImageModel(id);
        }

        if (MODEL_SPECS[id]) {
            const spec = MODEL_SPECS[id];
            const ctx = spec.contextLimit || 128000;
            const pricing = spec.pricing || { input: 0.5, output: 2.0 };
            const inFormatted = this.formatPriceNumber(pricing.input);
            const outFormatted = this.formatPriceNumber(pricing.output);
            const cacheVal = pricing.cache_input ?? pricing.cache;
            const cacheFormatted = cacheVal !== undefined && cacheVal !== null ? this.formatPriceNumber(cacheVal) : '';

            return {
                id,
                ...spec,
                isNew: !!spec.isNew,
                contextLimit: ctx,
                contextFormatted: spec.contextFormatted || this.formatContextSize(ctx),
                pricing,
                priceFormatted: spec.priceFormatted || this.formatPrice(pricing),
                priceInputFormatted: spec.priceInputFormatted || inFormatted,
                priceOutputFormatted: spec.priceOutputFormatted || outFormatted,
                priceCacheFormatted: spec.priceCacheFormatted || cacheFormatted
            };
        }

        return {
            id,
            name: id,
            category: 'fast',
            contextLimit: 128000,
            contextFormatted: '128k',
            priceFormatted: '',
            isNew: false,
            description: ''
        };
    }

    /**
     * Get clean, unique short label for model pills (e.g. "DeepSeek V3", "Grok 4.1", "Qwen Coder")
     */
    getModelShortLabel(model) {
        if (!model) return 'Model';
        const name = model.name || model.id || 'Model';
        const parts = name.trim().split(/\s+/);
        if (parts.length <= 1) return parts[0];

        const first = parts[0];
        const second = parts[1].replace(/[(),]/g, '');

        if (parts.length >= 3 && (second.toLowerCase() === '3' || second.toLowerCase() === '2.5') && parts[2].toLowerCase().includes('coder')) {
            return `${first} Coder`;
        }
        if (parts.length >= 3 && (second.toLowerCase() === 'sonnet' || second.toLowerCase() === 'opus')) {
            return `${first} ${second}`;
        }
        if (second.length > 0) {
            return `${first} ${second}`;
        }
        return first;
    }

    /**
     * Get model family / provider identifier
     */
    getModelFamily(modelId) {
        if (!modelId) return 'all';
        const id = modelId.toLowerCase();
        const model = this.getModel(modelId);
        const name = (model?.name || '').toLowerCase();
        const provider = (model?.provider || '').toLowerCase();

        if (id.includes('grok') || name.includes('grok') || provider.includes('xai')) return 'grok';
        if (id.includes('deepseek') || name.includes('deepseek') || provider.includes('deepseek')) return 'deepseek';
        if (id.includes('qwen') || name.includes('qwen') || provider.includes('alibaba')) return 'qwen';
        if (id.includes('llama') || name.includes('llama') || provider.includes('meta')) return 'llama';
        if (id.includes('claude') || name.includes('claude') || provider.includes('anthropic')) return 'claude';
        if (id.includes('gpt') || id.includes('openai') || name.includes('gpt') || provider.includes('openai')) return 'openai';
        if (id.includes('gemini') || id.includes('gemma') || name.includes('gemini') || provider.includes('google')) return 'google';
        return 'all';
    }

    /**
     * Filter models by category and search query
     */
    filterModels({ category = 'all', query = '', favorites = [] } = {}) {
        let list = [...this.models];

        if (category === 'new') {
            const allModels = [...this.models, ...this.getImageModels()];
            const seen = new Set();
            list = allModels.filter(m => {
                if (!m || seen.has(m.id)) return false;
                seen.add(m.id);
                return m.isNew === true;
            });
        } else if (category === 'image') {
            list = this.getImageModels();
        } else if (category === 'favorites') {
            const favSet = new Set(favorites);
            const foundInModels = this.models.filter(m => favSet.has(m.id));
            const foundIds = new Set(foundInModels.map(m => m.id));
            const remaining = favorites
                .filter(id => !foundIds.has(id))
                .map(id => this.getModel(id))
                .filter(Boolean);
            list = [...foundInModels, ...remaining];
        } else if (category === 'grok') {
            list = list.filter(m => 
                m.id.toLowerCase().includes('grok') || 
                m.name.toLowerCase().includes('grok') ||
                m.provider.toLowerCase().includes('xai')
            );
        } else if (category === 'deepseek') {
            list = list.filter(m => 
                m.id.toLowerCase().includes('deepseek') || 
                m.name.toLowerCase().includes('deepseek') ||
                m.provider.toLowerCase().includes('deepseek')
            );
        } else if (category === 'qwen') {
            list = list.filter(m => 
                m.id.toLowerCase().includes('qwen') || 
                m.name.toLowerCase().includes('qwen') ||
                m.provider.toLowerCase().includes('alibaba')
            );
        } else if (category === 'llama') {
            list = list.filter(m => 
                m.id.toLowerCase().includes('llama') || 
                m.name.toLowerCase().includes('llama') ||
                m.provider.toLowerCase().includes('meta')
            );
        } else if (category === 'claude') {
            list = list.filter(m => 
                m.id.toLowerCase().includes('claude') || 
                m.name.toLowerCase().includes('claude') ||
                m.provider.toLowerCase().includes('anthropic')
            );
        } else if (category === 'openai') {
            list = list.filter(m => 
                m.id.toLowerCase().includes('gpt') || 
                m.id.toLowerCase().includes('openai') || 
                m.name.toLowerCase().includes('gpt') ||
                m.provider.toLowerCase().includes('openai')
            );
        } else if (category === 'google') {
            list = list.filter(m => 
                m.id.toLowerCase().includes('gemini') || 
                m.id.toLowerCase().includes('gemma') || 
                m.name.toLowerCase().includes('gemini') ||
                m.provider.toLowerCase().includes('google')
            );
        } else if (category !== 'all') {
            list = list.filter(m => m.category === category);
        }

        if (query && query.trim()) {
            const q = query.toLowerCase().trim();
            list = list.filter(m =>
                m.name.toLowerCase().includes(q) ||
                m.id.toLowerCase().includes(q) ||
                m.provider.toLowerCase().includes(q) ||
                (m.tags && m.tags.some(t => t.toLowerCase().includes(q))) ||
                (m.description && m.description.toLowerCase().includes(q))
            );
        }

        return list;
    }

    /**
     * Smart Auto-Route: pick best model based on prompt
     */
    recommendModel(prompt = '') {
        const text = (prompt || '').toLowerCase();
        if (text.includes('code') || text.includes('function') || text.includes('bug') || text.includes('git') || text.includes('sql')) {
            return this.getModel('qwen3-coder-480b-a35b-instruct');
        }
        if (text.includes('think') || text.includes('reason') || text.includes('math') || text.includes('solve') || text.includes('proof')) {
            return this.getModel('deepseek-v4-flash') || this.getModel('deepseek-v3.2');
        }
        if (text.includes('summarize') || text.includes('quick') || text.includes('brief') || text.length < 50) {
            return this.getModel('deepseek-v4-flash') || this.getModel('grok-41-fast');
        }
        return this.getModel('deepseek-v4-flash') || this.getModel('deepseek-v3.2') || this.getModel('llama-3.3-70b');
    }
}

export const modelRegistry = new ModelRegistry();

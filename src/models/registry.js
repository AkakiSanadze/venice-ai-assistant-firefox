/**
 * src/models/registry.js
 * Comprehensive Model Registry and Categorization for Venice AI.
 * Handles dynamic fetching, categorization, smart defaults, token limits, and pricing.
 */

export const MODEL_CATEGORIES = [
    { id: 'all', name: 'All Models', icon: '🌐' },
    { id: 'favorites', name: 'Starred', icon: '⭐' },
    { id: 'recent', name: 'Recent', icon: '🕒' },
    { id: 'new', name: 'New', icon: '✨' },
    { id: 'private', name: 'Private', icon: '🔒' },
    { id: 'tee', name: 'TEE / E2EE', icon: '🛡️' },
    { id: 'openai', name: 'OpenAI', isBrand: true },
    { id: 'claude', name: 'Claude', isBrand: true },
    { id: 'deepseek', name: 'DeepSeek', isBrand: true },
    { id: 'llama', name: 'Llama', isBrand: true },
    { id: 'grok', name: 'Grok', isBrand: true },
    { id: 'qwen', name: 'Qwen', isBrand: true },
    { id: 'mistral', name: 'Mistral', isBrand: true },
    { id: 'google', name: 'Google', isBrand: true },
    { id: 'glm', name: 'GLM', isBrand: true },
    { id: 'kimi', name: 'Kimi', isBrand: true },
    { id: 'minimax', name: 'MiniMax', isBrand: true },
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
    // Hardware TEE / E2EE Enclave Models (Verified Hardware Enclaves)
    'e2ee-deepseek-v4-flash': {
        name: 'DeepSeek V4 Flash (TEE)',
        provider: 'DeepSeek',
        category: 'fast',
        contextLimit: 1000000,
        pricing: { input: 0.182, output: 0.373, cache_input: 0.038 },
        isReasoning: true,
        isTEE: true,
        privacy: 'private',
        tags: ['deepseek', 'fast', 'reasoning', 'tee', 'e2ee', '1M-context'],
        description: 'DeepSeek V4 Flash running in a hardware-isolated Trusted Execution Environment (TEE) with cryptographic attestation.'
    },
    'e2ee-glm-5-3-flash': {
        name: 'GLM 5.3 Flash (TEE)',
        provider: 'Zhipu AI',
        category: 'fast',
        contextLimit: 1000000,
        pricing: { input: 0.16, output: 0.54, cache_input: 0.038 },
        isReasoning: true,
        supportsVision: true,
        isTEE: true,
        privacy: 'private',
        tags: ['zhipu', 'glm', 'fast', 'tee', 'e2ee', 'vision', '1M-context'],
        description: 'GLM 5.3 Flash running in a hardware-isolated Trusted Execution Environment (TEE) with cryptographic attestation.'
    },

    // Fast & Reasoning Models
    'deepseek-v4-flash': {
        name: 'DeepSeek V4 Flash',
        provider: 'DeepSeek',
        category: 'fast',
        contextLimit: 1000000,
        pricing: { input: 0.138, output: 0.275, cache_input: 0.069 },
        isReasoning: true,
        privacy: 'private',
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
     * Intelligently detect model provider based on ID, name, and metadata
     */
    detectProvider(id = '', name = '', spec = {}) {
        const idLower = (id || '').toLowerCase();
        const nameLower = (name || '').toLowerCase();
        const specProv = (spec.provider || spec.owned_by || '').trim();
        if (specProv && specProv.toLowerCase() !== 'venice') {
            return specProv;
        }

        if (idLower.includes('glm') || idLower.includes('zai') || nameLower.includes('glm')) return 'Zhipu AI';
        if (idLower.includes('qwen') || nameLower.includes('qwen') || idLower.includes('tongyi')) return 'Alibaba';
        if (idLower.includes('llama') || nameLower.includes('llama') || idLower.includes('meta')) return 'Meta';
        if (idLower.includes('deepseek') || nameLower.includes('deepseek')) return 'DeepSeek';
        if (idLower.includes('claude') || nameLower.includes('claude') || idLower.includes('anthropic')) return 'Anthropic';
        if (idLower.includes('gpt') || idLower.includes('openai') || nameLower.includes('gpt') || /^o[134](-|$)/.test(idLower)) return 'OpenAI';
        if (idLower.includes('gemini') || idLower.includes('gemma') || nameLower.includes('gemini') || nameLower.includes('gemma')) return 'Google';
        if (idLower.includes('grok') || nameLower.includes('grok') || idLower.includes('xai')) return 'xAI';
        if (idLower.includes('mistral') || nameLower.includes('mistral') || idLower.includes('mixtral') || idLower.includes('ministral') || idLower.includes('devstral') || idLower.includes('codestral') || idLower.includes('pixtral')) return 'Mistral';
        if (idLower.includes('hermes') || idLower.includes('nous')) return 'Nous Research';
        if (idLower.includes('kimi') || idLower.includes('moonshot')) return 'Moonshot';
        if (idLower.includes('minimax')) return 'MiniMax';
        if (idLower.includes('flux') || idLower.includes('bfl')) return 'Black Forest Labs';
        if (idLower.includes('sd35') || idLower.includes('stability')) return 'Stability AI';
        if (idLower.includes('civitai') || idLower.includes('wai')) return 'Civitai';
        if (idLower.includes('ideogram')) return 'Ideogram';
        if (idLower.includes('bytedance') || idLower.includes('seedream')) return 'ByteDance';

        return 'Venice';
    }

    /**
     * Determine category based on model ID, metadata, and capability flags
     */
    classifyModel(modelId, spec = {}, flags = {}) {
        const id = modelId.toLowerCase();
        const desc = (spec.description || '').toLowerCase();

        if (flags.isCoding || id.includes('coder') || id.includes('codex') || id.includes('code-')) {
            return 'coding';
        }
        if (flags.supportsVision || id.includes('vl-') || id.includes('vision') || spec.capabilities?.supportsVision) {
            return 'vision';
        }
        if (flags.isUncensored || id.includes('uncensored') || id.includes('heretic')) {
            return 'uncensored';
        }
        if (flags.isReasoning || id.includes('thinking') || id.includes('reason') || desc.includes('reasoning')) {
            return 'reasoning';
        }
        if (flags.isFast) {
            return 'fast';
        }

        // Default for standard general-purpose models (do not mislabel as reasoning)
        return 'flagship';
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

                // Skip models whose scheduled removal date has already passed; badge the rest
                const deprecation = spec.deprecation || null;
                const removesAtMs = deprecation?.removesAt ? Date.parse(deprecation.removesAt) : NaN;
                if (!isNaN(removesAtMs) && removesAtMs <= Date.now()) continue;
                const isDeprecated = !!deprecation;

                const name = spec.name || known.name || id;
                const provider = known.provider || this.detectProvider(id, name, spec);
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

                const idLower = id.toLowerCase();
                const nameLower = name.toLowerCase();
                const descLower = (spec.description || known.description || '').toLowerCase();
                const traits = Array.isArray(spec.traits) ? spec.traits : (known.tags || []);

                const caps = spec.capabilities || {};
                const isTEE = !!(caps.supportsTeeAttestation || caps.supportsE2EE || known.isTEE || idLower.startsWith('e2ee-'));
                const isPrivate = isTEE || spec.privacy === 'private' || known.privacy === 'private' || idLower.includes('heretic') || idLower.includes('abliterated') || idLower.includes('venice-uncensored');
                const isAnonymized = !isPrivate;
                const privacyTier = isTEE ? 'tee' : (isPrivate ? 'private' : 'anonymized');

                const heuristicCoding = !!(known.category === 'coding' || spec.capabilities?.isCoding || idLower.includes('coder') || idLower.includes('codex') || idLower.includes('code-') || idLower.includes('-code') || descLower.includes('code') || descLower.includes('coding') || traits.includes('code') || traits.includes('coding'));
                // Prefer authoritative API capability flag; fall back to heuristics only when absent
                const isCoding = typeof caps.optimizedForCode === 'boolean' ? (caps.optimizedForCode || known.category === 'coding') : heuristicCoding;

                const heuristicReasoning = !!(known.isReasoning || spec.capabilities?.isReasoning || spec.capabilities?.supportsReasoning || idLower.includes('thinking') || idLower.includes('reason') || idLower.includes('think') || idLower.includes('-r1') || idLower.includes('qwq') || idLower.includes('o1') || idLower.includes('o3') || descLower.includes('reasoning') || descLower.includes('chain-of-thought') || traits.includes('reasoning') || idLower.includes('glm-5.3') || idLower.includes('glm-5.2') || idLower.includes('glm-5.1'));
                const isReasoning = typeof caps.supportsReasoning === 'boolean' ? (caps.supportsReasoning || !!known.isReasoning) : heuristicReasoning;

                const supportsVision = !!(spec.capabilities?.supportsVision || known.supportsVision || idLower.includes('vl-') || idLower.includes('vision') || idLower.includes('-vl') || traits.includes('vision'));

                const isUncensored = !!(spec.uncensored || known.isUncensored || idLower.includes('uncensored') || idLower.includes('heretic') || idLower.includes('abliterated') || idLower.includes('hermes') || descLower.includes('uncensored') || traits.includes('uncensored'));

                // Fast / Lightweight: strict criteria (small/budget/low-latency)
                const isFlashVariant = idLower.includes('flash') || idLower.includes('mini') || idLower.includes('lite');
                const isHeavyFlagship = !isFlashVariant && (idLower.includes('5.3') || idLower.includes('5-3') || idLower.includes('5.2') || idLower.includes('5-2') || idLower.includes('5.1') || idLower.includes('5-1') || idLower.includes('405b') || idLower.includes('70b') || idLower.includes('opus') || idLower.includes('gpt-5') || inputVal > 0.8);

                const isFast = !isHeavyFlagship && !!(
                    known.category === 'fast' ||
                    idLower.includes('flash') ||
                    idLower.includes('fast') ||
                    idLower.includes('turbo') ||
                    idLower.includes('mini') ||
                    idLower.includes('lite') ||
                    idLower.includes('-small') ||
                    idLower.includes('3b') ||
                    idLower.includes('4b') ||
                    idLower.includes('7b') ||
                    idLower.includes('8b') ||
                    idLower.includes('gemma') ||
                    traits.includes('fast') ||
                    traits.includes('fastest') ||
                    traits.includes('budget') ||
                    (inputVal <= 0.35 && outputVal <= 1.5)
                );

                const category = known.category || this.classifyModel(id, spec, { isCoding, isReasoning, supportsVision, isUncensored, isFast });

                enriched.push({
                    id,
                    name,
                    provider,
                    category,
                    contextLimit,
                    contextFormatted: this.formatContextSize(contextLimit),
                    pricing,
                    priceFormatted,
                    priceInputFormatted,
                    priceOutputFormatted,
                    priceCacheFormatted,
                    isReasoning,
                    isCoding,
                    isFast,
                    isUncensored,
                    supportsVision,
                    isTEE,
                    isPrivate,
                    isAnonymized,
                    privacyTier,
                    isNew,
                    isDeprecated,
                    deprecation,
                    description: spec.description || known.description || 'High-performance AI model on Venice.',
                    tags: known.tags || (isNew ? [category, 'new'] : [category])
                });
            }
            this.models = enriched;
        } else if (!this.models || this.models.length === 0) {
            // Use known specs as fallback
            for (const [id, spec] of Object.entries(MODEL_SPECS)) {
                const pricing = spec.pricing || { input: 0.5, output: 2.0 };
                const inFormatted = this.formatPriceNumber(pricing.input);
                const outFormatted = this.formatPriceNumber(pricing.output);
                const cacheVal = pricing.cache_input ?? pricing.cache;
                const cacheFormatted = cacheVal !== undefined && cacheVal !== null ? this.formatPriceNumber(cacheVal) : '';

                const isCoding = spec.category === 'coding' || (spec.tags && spec.tags.includes('code')) || false;
                const isReasoning = !!spec.isReasoning || spec.category === 'reasoning';
                const isFast = spec.category === 'fast' || (spec.tags && spec.tags.includes('fast')) || false;
                const isUncensored = !!spec.isUncensored;
                const supportsVision = !!spec.supportsVision;

                const isTEE = !!spec.isTEE || id.toLowerCase().startsWith('e2ee-');
                const isPrivate = isTEE || spec.privacy === 'private' || !['OpenAI', 'Anthropic', 'Google', 'xAI'].includes(spec.provider);
                const isAnonymized = !isPrivate;
                const privacyTier = isTEE ? 'tee' : (isPrivate ? 'private' : 'anonymized');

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
                    isReasoning,
                    isCoding,
                    isFast,
                    isUncensored,
                    supportsVision,
                    isTEE,
                    isPrivate,
                    isAnonymized,
                    privacyTier,
                    isNew: !!spec.isNew,
                    description: spec.description,
                    tags: spec.tags
                });
            }
            this.models = enriched;
        } else {
            // Preserve existing models if already loaded
            enriched.push(...this.models);
        }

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

                const isPrivate = spec.privacy === 'private' || known.privacy === 'private' || (item.owned_by === 'venice.ai' && spec.privacy !== 'anonymized');
                const isAnonymized = !isPrivate;
                const privacyTier = isPrivate ? 'private' : 'anonymized';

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
                    isTEE: false,
                    isPrivate,
                    isAnonymized,
                    privacyTier,
                    isNew,
                    description: spec.description || known.description || 'Venice AI image generation model.',
                    traits: spec.traits || known.traits || (isNew ? ['new'] : [])
                });
            }
            this.imageModels = enrichedImages;
        } else if (!this.imageModels || this.imageModels.length === 0) {
            // Use fallback image model specs
            for (const [id, spec] of Object.entries(IMAGE_MODEL_SPECS)) {
                const price = spec.priceUsd ?? (spec.pricing?.generation?.usd ?? 0.03);
                const isPrivate = spec.privacy === 'private' || ['Venice', 'Civitai', 'Stability AI', 'Tongyi'].includes(spec.provider);
                const isAnonymized = !isPrivate;
                const privacyTier = isPrivate ? 'private' : 'anonymized';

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
                    isTEE: false,
                    isPrivate,
                    isAnonymized,
                    privacyTier,
                    isNew: !!spec.isNew,
                    description: spec.description,
                    traits: spec.traits || []
                });
            }
            this.imageModels = enrichedImages;
        } else {
            enrichedImages.push(...this.imageModels);
        }

        if ((apiTextModels && apiTextModels.length > 0) || (apiImageModels && apiImageModels.length > 0)) {
            this.lastFetched = Date.now();
        }
        return enriched;
    }

    /**
     * Get list of all available text models
     */
    getModels() {
        if (!this.models || this.models.length === 0) {
            this.processModels([], []);
        }
        return [...this.models];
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

            const isTEE = !!spec.isTEE || id.toLowerCase().startsWith('e2ee-');
            const isPrivate = isTEE || spec.privacy === 'private' || !['OpenAI', 'Anthropic', 'Google', 'xAI'].includes(spec.provider);
            const isAnonymized = !isPrivate;
            const privacyTier = isTEE ? 'tee' : (isPrivate ? 'private' : 'anonymized');

            return {
                id,
                ...spec,
                isNew: !!spec.isNew,
                isTEE,
                isPrivate,
                isAnonymized,
                privacyTier,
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
            provider: 'Venice',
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
        if (id.includes('qwen') || name.includes('qwen') || provider.includes('alibaba') || provider.includes('tongyi')) return 'qwen';
        if (id.includes('llama') || name.includes('llama') || provider.includes('meta')) return 'llama';
        if (id.includes('claude') || name.includes('claude') || id.includes('anthropic') || provider.includes('anthropic')) return 'claude';
        if (id.includes('gpt') || id.includes('openai') || name.includes('gpt') || /^o[134](-|$)/.test(id) || provider.includes('openai')) return 'openai';
        if (id.includes('gemini') || id.includes('gemma') || name.includes('gemini') || name.includes('gemma') || provider.includes('google')) return 'google';
        if (id.includes('mistral') || name.includes('mistral') || provider.includes('mistral') || id.includes('mixtral') || id.includes('ministral') || id.includes('devstral') || id.includes('codestral') || id.includes('pixtral')) return 'mistral';
        if (id.includes('glm') || id.includes('zai') || name.includes('glm') || provider.includes('zhipu')) return 'glm';
        if (id.includes('kimi') || name.includes('kimi') || provider.includes('moonshot')) return 'kimi';
        if (id.includes('minimax') || name.includes('minimax') || provider.includes('minimax')) return 'minimax';
        return 'all';
    }

    /**
     * Resolve an ordered list of model IDs into unique, valid model objects
     */
    _resolveModelList(ids = []) {
        if (!Array.isArray(ids) || ids.length === 0) return [];
        const byId = new Map();
        for (const m of this.models) {
            if (m?.id) byId.set(m.id, m);
        }
        for (const m of this.getImageModels()) {
            if (m?.id && !byId.has(m.id)) byId.set(m.id, m);
        }

        const seen = new Set();
        const result = [];
        for (const id of ids) {
            if (!id || id === 'undefined' || id === 'null' || seen.has(id)) continue;
            seen.add(id);
            const resolved = byId.get(id) || (MODEL_SPECS[id] || IMAGE_MODEL_SPECS[id] ? this.getModel(id) : null);
            if (resolved) result.push(resolved);
        }
        return result;
    }

    /**
     * Filter models by category and search query
     */
    filterModels({ category = 'all', query = '', favorites = [], recentModels = [] } = {}) {
        if (!this.models || this.models.length === 0) {
            this.processModels([], []);
        }
        let list = [...this.models];

        const brandMatchers = {
            openai: m => {
                const id = m.id.toLowerCase();
                const name = m.name.toLowerCase();
                const prov = (m.provider || '').toLowerCase();
                return id.includes('gpt') || id.includes('openai') || name.includes('gpt') || /^o[134](-|$)/.test(id) || prov.includes('openai');
            },
            claude: m => {
                const id = m.id.toLowerCase();
                const name = m.name.toLowerCase();
                const prov = (m.provider || '').toLowerCase();
                return id.includes('claude') || id.includes('anthropic') || name.includes('claude') || prov.includes('anthropic');
            },
            deepseek: m => m.id.toLowerCase().includes('deepseek') || m.name.toLowerCase().includes('deepseek') || (m.provider || '').toLowerCase().includes('deepseek'),
            llama: m => m.id.toLowerCase().includes('llama') || m.name.toLowerCase().includes('llama') || (m.provider || '').toLowerCase().includes('meta'),
            grok: m => m.id.toLowerCase().includes('grok') || m.name.toLowerCase().includes('grok') || (m.provider || '').toLowerCase().includes('xai'),
            qwen: m => m.id.toLowerCase().includes('qwen') || m.name.toLowerCase().includes('qwen') || (m.provider || '').toLowerCase().includes('alibaba') || (m.provider || '').toLowerCase().includes('tongyi'),
            mistral: m => {
                const id = m.id.toLowerCase();
                const name = m.name.toLowerCase();
                const prov = (m.provider || '').toLowerCase();
                return id.includes('mistral') || id.includes('mixtral') || id.includes('ministral') || id.includes('devstral') || id.includes('codestral') || id.includes('pixtral') || name.includes('mistral') || prov.includes('mistral');
            },
            google: m => {
                const id = m.id.toLowerCase();
                const name = m.name.toLowerCase();
                const prov = (m.provider || '').toLowerCase();
                return id.includes('gemini') || id.includes('gemma') || name.includes('gemini') || name.includes('gemma') || prov.includes('google');
            },
            glm: m => m.id.toLowerCase().includes('glm') || m.id.toLowerCase().includes('zai') || m.name.toLowerCase().includes('glm') || (m.provider || '').toLowerCase().includes('zhipu'),
            kimi: m => m.id.toLowerCase().includes('kimi') || m.name.toLowerCase().includes('kimi') || (m.provider || '').toLowerCase().includes('moonshot'),
            minimax: m => m.id.toLowerCase().includes('minimax') || m.name.toLowerCase().includes('minimax') || (m.provider || '').toLowerCase().includes('minimax')
        };

        const dedupeAllCandidates = (predicate) => {
            const allCandidates = [...this.models, ...this.getImageModels()];
            const seen = new Set();
            return allCandidates.filter(m => {
                if (!m || seen.has(m.id)) return false;
                seen.add(m.id);
                return predicate(m);
            });
        };

        if (category === 'new') {
            list = dedupeAllCandidates(m => m.isNew === true);
        } else if (category === 'private') {
            // Return all zero-log private models (both standard Venice private cloud and hardware enclave TEE)
            list = dedupeAllCandidates(m => m.isPrivate === true || m.privacyTier === 'private' || m.privacyTier === 'tee');
        } else if (category === 'tee') {
            // Return hardware-isolated enclave models only
            list = dedupeAllCandidates(m => m.isTEE === true || m.privacyTier === 'tee');
        } else if (category === 'image') {
            list = this.getImageModels();
        } else if (category === 'favorites') {
            list = this._resolveModelList(favorites);
        } else if (category === 'recent') {
            list = this._resolveModelList(recentModels);
        } else if (brandMatchers[category]) {
            // When filtering by brand, include all models (text and image) belonging to this provider
            list = dedupeAllCandidates(brandMatchers[category]);
        } else if (category === 'reasoning') {
            list = list.filter(m => m.isReasoning || m.category === 'reasoning' || (m.tags && m.tags.includes('reasoning')));
        } else if (category === 'coding') {
            list = list.filter(m => m.isCoding || m.category === 'coding' || m.id.toLowerCase().includes('coder') || (m.tags && (m.tags.includes('coding') || m.tags.includes('code'))));
        } else if (category === 'fast') {
            list = list.filter(m => {
                if (m.isFast) return true;
                const idLower = (m.id || '').toLowerCase();
                const isFlash = idLower.includes('flash') || idLower.includes('mini') || idLower.includes('lite');
                const isHeavyVersion = !isFlash && (idLower.includes('5.3') || idLower.includes('5.2') || idLower.includes('5.1'));
                if (isHeavyVersion) return false;
                return m.category === 'fast' || (m.tags && m.tags.includes('fast'));
            });
        } else if (category === 'vision') {
            list = list.filter(m => m.supportsVision || m.category === 'vision' || (m.tags && m.tags.includes('vision')));
        } else if (category === 'uncensored') {
            list = list.filter(m => m.isUncensored || m.category === 'uncensored' || (m.tags && m.tags.includes('uncensored')));
        } else if (category !== 'all') {
            list = list.filter(m => m.category === category);
        }

        if (query && query.trim()) {
            const q = query.toLowerCase().trim();
            const scoreModel = (m) => {
                const name = (m.name || '').toLowerCase();
                const id = (m.id || '').toLowerCase();
                const provider = (m.provider || '').toLowerCase();
                const tagsMatch = m.tags && m.tags.some(t => String(t).toLowerCase().includes(q));
                const descMatch = m.description && m.description.toLowerCase().includes(q);

                if (id === q || name === q) return 100;
                if (name.startsWith(q) || id.startsWith(q)) return 80;
                if (name.includes(q) || id.includes(q)) return 60;
                if (provider.includes(q)) return 40;
                if (tagsMatch) return 30;
                if (descMatch) return 10;
                return 0;
            };

            list = list
                .map(m => ({ model: m, score: scoreModel(m) }))
                .filter(item => item.score > 0)
                .sort((a, b) => b.score - a.score)
                .map(item => item.model);
        }

        return list;
    }
}

export const modelRegistry = new ModelRegistry();

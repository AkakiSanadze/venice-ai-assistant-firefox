/**
 * src/utils/tokens.js
 * High-accuracy token estimation, cost calculation, and formatting utilities.
 * Tailored for OpenAI/Venice tokenizers with support for multilingual (Georgian/Unicode) scripts.
 */

import { modelRegistry } from '../models/registry.js';

/**
 * Estimate token count for a string of text.
 * - Latin/ASCII: ~4 characters per token
 * - Non-ASCII (Georgian, Cyrillic, CJK, Emoji): ~1.5 to 2 characters per token in BPE tokenizers
 */
export function estimateTokens(text = '') {
    if (!text || typeof text !== 'string') return 0;

    let asciiChars = 0;
    let nonAsciiChars = 0;

    for (let i = 0; i < text.length; i++) {
        if (text.charCodeAt(i) <= 127) {
            asciiChars++;
        } else {
            nonAsciiChars++;
        }
    }

    return Math.ceil(asciiChars / 4 + nonAsciiChars / 1.5);
}

/**
 * Calculate cost breakdown for a prompt + completion including token costs and optional web search fees.
 * Venice charges a flat $0.01 USD / 0.01 DIEM per web search-augmented request.
 * @param {string} modelId
 * @param {number} promptTokens Total prompt tokens (including cached)
 * @param {number} completionTokens
 * @param {object|number|null} exactCost API-reported cost object (e.g. { usd: 0.00042 }) or numeric cost
 * @param {number} cachedTokens Number of prompt tokens served from cache
 * @param {Object} options
 * @param {boolean} [options.hasWebSearch=false] Whether web search was invoked
 * @param {number} [options.searchCount=0] Number of web search requests executed in workflow
 * @returns {{ tokenCost: number, searchCost: number, searchCount: number, totalCost: number }}
 */
export function calculateCostBreakdown(
    modelId,
    promptTokens = 0,
    completionTokens = 0,
    exactCost = null,
    cachedTokens = 0,
    { hasWebSearch = false, searchCount = 0 } = {}
) {
    let tokenCost = 0;

    if (exactCost && typeof exactCost.usd === 'number' && exactCost.usd > 0) {
        tokenCost = exactCost.usd;
    } else if (typeof exactCost === 'number' && exactCost > 0) {
        tokenCost = exactCost;
    } else {
        const model = modelRegistry.getModel(modelId);
        const pricing = model?.pricing || { input: 0.50, output: 2.00 }; // Fallback per 1M tokens

        const effectiveCached = Math.min(promptTokens, Math.max(0, cachedTokens));
        const nonCachedPrompt = Math.max(0, promptTokens - effectiveCached);
        const cacheRate = pricing.cache_input ?? pricing.cache ?? (pricing.input || 0.50);

        const inputCost = (nonCachedPrompt * (pricing.input || 0.50)) / 1_000_000;
        const cacheCost = (effectiveCached * cacheRate) / 1_000_000;
        const outputCost = (completionTokens * (pricing.output || 2.00)) / 1_000_000;

        tokenCost = inputCost + cacheCost + outputCost;
    }

    const effectiveSearchCount = searchCount > 0 ? searchCount : (hasWebSearch ? 1 : 0);
    // Venice charges 0.01 USD / 0.01 DIEM per web search request
    const searchCost = effectiveSearchCount * 0.01;

    return {
        tokenCost,
        searchCost,
        searchCount: effectiveSearchCount,
        totalCost: tokenCost + searchCost
    };
}

/**
 * Calculate cost for a prompt + completion based on model pricing or API response.
 * Supports discounted prompt caching read tokens and Venice web search fee ($0.01/search).
 * @param {string} modelId
 * @param {number} promptTokens Total prompt tokens (including cached)
 * @param {number} completionTokens
 * @param {object|number|null} exactCost API-reported cost object (e.g. { usd: 0.00042 })
 * @param {number} cachedTokens Number of prompt tokens served from cache
 * @param {Object} [options]
 * @param {boolean} [options.hasWebSearch=false]
 * @param {number} [options.searchCount=0]
 * @returns {number} Cost in active currency parity (USD or DIEM)
 */
export function calculateCost(
    modelId,
    promptTokens = 0,
    completionTokens = 0,
    exactCost = null,
    cachedTokens = 0,
    options = {}
) {
    const breakdown = calculateCostBreakdown(modelId, promptTokens, completionTokens, exactCost, cachedTokens, options);
    return breakdown.totalCost;
}

/**
 * Pricing for Venice Text-to-Speech (TTS) models (USD per 1,000 characters)
 */
export const TTS_MODEL_PRICING = {
    'free-neural': { per1kChars: 0, name: 'Free Neural AI' },
    'edge-tts': { per1kChars: 0, name: 'Edge TTS (Free)' },
    'tts-kokoro': { per1kChars: 0.005, name: 'Kokoro' }, // $0.005 per 1,000 characters ($5.00 / 1M)
    'tts-chatterbox-hd': { per1kChars: 0.015, name: 'Chatterbox HD' },
    'default': { per1kChars: 0.005, name: 'TTS' }
};

/**
 * Calculate cost for TTS synthesis based on character count and model.
 * @param {string|number} textOrLength Clean text string or number of characters
 * @param {string} modelId TTS model identifier
 * @param {string} voice TTS voice identifier
 * @returns {number} Cost in USD
 */
export function calculateTTSCost(textOrLength, modelId = 'free-neural', voice = '') {
    if (modelId === 'free-neural' || modelId === 'edge-tts' || (typeof voice === 'string' && (voice.startsWith('ka-GE') || voice.includes('Neural') || voice === 'auto'))) {
        return 0;
    }
    const chars = typeof textOrLength === 'number' ? textOrLength : (textOrLength || '').length;
    if (chars <= 0) return 0;

    const lowerId = (modelId || '').toLowerCase();
    const modelKey = Object.keys(TTS_MODEL_PRICING).find(k => lowerId.includes(k)) || 'default';
    const rate = TTS_MODEL_PRICING[modelKey].per1kChars;

    return (chars / 1000) * rate;
}

/**
 * Format token count into a readable string (e.g. 750 -> "750", 1240 -> "1.2k", 160000 -> "160k")
 */
export function formatTokens(count = 0) {
    const num = Math.max(0, Math.round(count));
    if (num >= 1_000_000) {
        return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (num >= 1_000) {
        return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
    }
    return num.toLocaleString();
}

/**
 * Format cost into a clean string with currency support (USD or DIEM) and high precision (e.g. $0.0004 or 0.0104 DIEM).
 * Uses 4-5 decimal places for sub-dollar amounts to avoid misleading $0.00 / 0.00 DIEM rounding.
 * @param {number} costValue Numeric cost amount
 * @param {string} [currency='USD'] Currency identifier ('USD' or 'DIEM')
 * @returns {string} Formatted cost string
 */
export function formatCost(costValue = 0, currency = 'USD') {
    const cost = Number(costValue) || 0;
    const isDiem = String(currency).toUpperCase() === 'DIEM';

    let formattedNum;
    if (cost === 0) {
        formattedNum = '0.00';
    } else if (cost < 0.0001) {
        formattedNum = cost.toFixed(5);
    } else if (cost < 0.10) {
        formattedNum = cost.toFixed(4);
    } else if (cost < 1.00) {
        formattedNum = cost.toFixed(3);
    } else {
        formattedNum = cost.toFixed(2);
    }

    return isDiem ? `${formattedNum} DIEM` : `$${formattedNum}`;
}

/**
 * Format transmission speed (e.g. 48.2 tok/s)
 */
export function formatSpeed(tokensPerSec = 0) {
    const speed = Math.max(0, Number(tokensPerSec) || 0);
    if (speed >= 100) return `${Math.round(speed)} tok/s`;
    return `${speed.toFixed(1)} tok/s`;
}

/**
 * Format duration in ms (e.g. "1.4s" or "620ms")
 */
export function formatDuration(durationMs = 0) {
    const ms = Math.max(0, Number(durationMs) || 0);
    if (ms >= 1000) {
        return `${(ms / 1000).toFixed(1)}s`;
    }
    return `${Math.round(ms)}ms`;
}

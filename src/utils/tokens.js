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
 * Calculate cost for a prompt + completion based on model pricing or API response.
 * Supports discounted prompt caching read tokens.
 * @param {string} modelId
 * @param {number} promptTokens Total prompt tokens (including cached)
 * @param {number} completionTokens
 * @param {object|null} exactCost API-reported cost object (e.g. { usd: 0.00042 })
 * @param {number} cachedTokens Number of prompt tokens served from cache
 * @returns {number} Cost in USD
 */
export function calculateCost(modelId, promptTokens = 0, completionTokens = 0, exactCost = null, cachedTokens = 0) {
    if (exactCost && typeof exactCost.usd === 'number' && exactCost.usd > 0) {
        return exactCost.usd;
    }

    const model = modelRegistry.getModel(modelId);
    const pricing = model?.pricing || { input: 0.50, output: 2.00 }; // Fallback per 1M tokens

    const effectiveCached = Math.min(promptTokens, Math.max(0, cachedTokens));
    const nonCachedPrompt = Math.max(0, promptTokens - effectiveCached);
    const cacheRate = pricing.cache_input ?? pricing.cache ?? (pricing.input || 0.50);

    const inputCost = (nonCachedPrompt * (pricing.input || 0.50)) / 1_000_000;
    const cacheCost = (effectiveCached * cacheRate) / 1_000_000;
    const outputCost = (completionTokens * (pricing.output || 2.00)) / 1_000_000;

    return inputCost + cacheCost + outputCost;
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
 * Format cost into a clean USD string with high precision (e.g. $0.0004, $0.0996)
 * Uses 4-5 decimal places for sub-dollar amounts to avoid misleading $0.00 rounding.
 */
export function formatCost(costUsd = 0) {
    const cost = Number(costUsd) || 0;
    if (cost === 0) return '$0.00';
    if (cost < 0.0001) return `$${cost.toFixed(5)}`;
    if (cost < 0.10) return `$${cost.toFixed(4)}`;
    if (cost < 1.00) return `$${cost.toFixed(3)}`;
    return `$${cost.toFixed(2)}`;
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

/**
 * src/api/venice.js
 * Clean, modern Venice AI API Client with streaming, reasoning detection, image generation, and TTS.
 */

import { modelRegistry } from '../models/registry.js';
import { Settings } from '../storage/settings.js';

const OPEN_TAG = '<think>';
const CLOSE_TAG = '</think>';

export const VENICE_STYLE_PRESETS = [
    "3D Model", "Analog Film", "Anime", "Cinematic", "Comic Book", "Craft Clay",
    "Digital Art", "Enhance", "Fantasy Art", "Isometric Style", "Line Art",
    "Lowpoly", "Neon Punk", "Origami", "Photographic", "Pixel Art", "Texture",
    "Advertising", "Food Photography", "Real Estate", "Abstract", "Cubist",
    "Graffiti", "Hyperrealism", "Impressionist", "Pointillism", "Pop Art",
    "Psychedelic", "Renaissance", "Steampunk", "Surrealist", "Typography",
    "Watercolor", "Fighting Game", "GTA", "Super Mario", "Minecraft", "Pokemon",
    "Retro Arcade", "Retro Game", "RPG Fantasy Game", "Strategy Game",
    "Street Fighter", "Legend of Zelda", "Architectural", "Disco", "Dreamscape",
    "Dystopian", "Fairy Tale", "Gothic", "Grunge", "Horror", "Minimalist",
    "Monochrome", "Nautical", "Space", "Stained Glass", "Techwear Fashion",
    "Tribal", "Zentangle", "Collage", "Flat Papercut", "Kirigami", "Paper Mache",
    "Paper Quilling", "Papercut Collage", "Papercut Shadow Box", "Stacked Papercut",
    "Thick Layered Papercut", "Alien", "Film Noir", "HDR", "Long Exposure",
    "Neon Noir", "Silhouette", "Tilt-Shift"
];

function getPartialTagLength(str, tag) {
    const max = Math.min(tag.length - 1, str.length);
    for (let len = max; len > 0; len--) {
        if (str.endsWith(tag.slice(0, len))) return len;
    }
    return 0;
}

export class VeniceAPI {
    constructor() {
        this.baseUrl = 'https://api.venice.ai/api/v1';
        this.currentController = null;
        this.activeReader = null;
    }

    async getApiKey() {
        return Settings.getApiKey();
    }

    /**
     * Fetch active models from Venice API
     */
    async fetchModels(forceRefresh = false) {
        if (
            !forceRefresh &&
            modelRegistry.models.length > 0 &&
            modelRegistry.lastFetched &&
            (Date.now() - modelRegistry.lastFetched < modelRegistry.cacheDuration)
        ) {
            return modelRegistry.models;
        }

        const apiKey = await this.getApiKey();
        const headers = {
            'Accept': 'application/json'
        };
        if (apiKey) {
            headers['Authorization'] = `Bearer ${apiKey}`;
        }

        try {
            let [textResp, imageResp] = await Promise.all([
                fetch(`${this.baseUrl}/models`, { headers }),
                fetch(`${this.baseUrl}/models?type=image`, { headers }).catch(() => ({ ok: false }))
            ]);

            // If authenticated request failed with 401/403, retry with public endpoints (no key)
            if (!textResp.ok && apiKey && (textResp.status === 401 || textResp.status === 403)) {
                console.warn('[API] /models failed with user key (' + textResp.status + '), retrying public catalog...');
                const publicHeaders = { 'Accept': 'application/json' };
                [textResp, imageResp] = await Promise.all([
                    fetch(`${this.baseUrl}/models`, { headers: publicHeaders }),
                    fetch(`${this.baseUrl}/models?type=image`, { headers: publicHeaders }).catch(() => ({ ok: false }))
                ]);
            }

            if (!textResp.ok) {
                console.warn('[API] /models returned error status:', textResp.status);
                const [discoveredMap, seenNewModels] = await Promise.all([
                    Settings.getDiscoveredModels().catch(() => ({})),
                    Settings.getSeenNewModels().catch(() => ([]))
                ]);
                return modelRegistry.processModels([], [], discoveredMap, seenNewModels);
            }

            const textJson = await textResp.json();
            const textData = textJson.data || [];

            let imageData = [];
            if (imageResp.ok) {
                const imgJson = await imageResp.json();
                imageData = imgJson.data || [];
            }

            const allFetchedIds = [
                ...textData.map(m => m.id),
                ...imageData.map(m => m.id)
            ].filter(Boolean);

            const [discoveredMap, seenNewModels] = await Promise.all([
                Settings.recordDiscoveredModels(allFetchedIds),
                Settings.getSeenNewModels().catch(() => ([]))
            ]);

            return modelRegistry.processModels(textData, imageData, discoveredMap, seenNewModels);
        } catch (err) {
            console.warn('[API] fetchModels failed, using registry defaults:', err.message);
            const [discoveredMap, seenNewModels] = await Promise.all([
                Settings.getDiscoveredModels().catch(() => ({})),
                Settings.getSeenNewModels().catch(() => ([]))
            ]);
            return modelRegistry.processModels([], [], discoveredMap, seenNewModels);
        }
    }

    /**
     * Fetch rate limits & account balance (DIEM, USD, Bundled Credits, Epoch Reset)
     * Works with standard INFERENCE keys as well as ADMIN keys.
     */
    async fetchBalance() {
        const [apiKey, adminApiKey] = await Promise.all([
            this.getApiKey(),
            Settings.getAdminApiKey().catch(() => '')
        ]);

        if (!apiKey) {
            return {
                ok: false,
                error: 'NO_API_KEY',
                message: 'No API key configured'
            };
        }

        const headers = {
            'Authorization': `Bearer ${apiKey}`,
            'Accept': 'application/json'
        };

        try {
            const resp = await fetch(`${this.baseUrl}/api_keys/rate_limits`, { headers });
            if (!resp.ok) {
                let errMessage = `HTTP ${resp.status}`;
                try {
                    const errJson = await resp.json();
                    errMessage = errJson.error?.message || errJson.message || errJson.error || errMessage;
                } catch {
                    // Ignore JSON parsing failure
                }
                return {
                    ok: false,
                    status: resp.status,
                    error: 'FETCH_FAILED',
                    message: errMessage
                };
            }

            const json = await resp.json();
            const data = json.data || json || {};
            const balances = data.balances || {};

            const diem = Number(balances.DIEM ?? balances.diem ?? 0);
            const keyLimitUsd = Number(balances.USD ?? balances.usd ?? 0);
            const bundled = Number(balances.BUNDLED_CREDITS ?? balances.bundledCredits ?? balances.bundled_credits ?? 0);
            const nextEpochBegins = data.nextEpochBegins || null;
            const accessPermitted = Boolean(data.accessPermitted ?? true);
            const apiTier = data.apiTier || null;

            // Attempt to retrieve full account USD deposit via /billing/balance only if dedicated adminApiKey is present
            let accountDepositUsd = null;
            let hasAdminAccess = false;
            let needsAdminKey = true;

            const keyForBilling = adminApiKey && adminApiKey.trim();
            if (keyForBilling) {
                try {
                    const billingResp = await fetch(`${this.baseUrl}/billing/balance`, {
                        headers: {
                            'Authorization': `Bearer ${keyForBilling}`,
                            'Accept': 'application/json'
                        }
                    });
                    if (billingResp.ok) {
                        const billingJson = await billingResp.json();
                        const billingData = billingJson.data || billingJson || {};
                        const billingBalances = billingData.balances || {};
                        if (billingBalances.usd !== undefined || billingBalances.USD !== undefined) {
                            accountDepositUsd = Number(billingBalances.usd ?? billingBalances.USD ?? 0);
                            hasAdminAccess = true;
                            needsAdminKey = false;
                        }
                    } else if (billingResp.status === 401) {
                        hasAdminAccess = false;
                        needsAdminKey = true;
                    }
                } catch (billingErr) {
                    console.debug('[API] /billing/balance check skipped or failed:', billingErr.message);
                }
            }

            return {
                ok: true,
                diem,
                usd: keyLimitUsd,
                keyLimitUsd,
                accountDepositUsd,
                hasAdminAccess,
                needsAdminKey,
                bundled,
                nextEpochBegins,
                accessPermitted,
                apiTier,
                timestamp: Date.now()
            };
        } catch (err) {
            console.warn('[API] fetchBalance failed:', err.message);
            return {
                ok: false,
                error: 'NETWORK_ERROR',
                message: err.message
            };
        }
    }

    /**
     * Stop active stream
     */
    stopStream() {
        if (this.activeReader) {
            try {
                this.activeReader.cancel();
            } catch (e) {
                // ignore
            }
            this.activeReader = null;
        }
        if (this.currentController) {
            this.currentController.abort();
            this.currentController = null;
        }
    }

    /**
     * Non-streaming chat completion for autonomous agent steps & tool calls
     */
    async chatCompletion({
        model = 'deepseek-v4-flash',
        messages = [],
        systemPrompt = '',
        webSearch = false,
        temperature = 0.2,
        signal = null
    }) {
        const apiKey = await this.getApiKey();
        if (!apiKey) {
            throw new Error('Venice API Key is required. Please add it in Settings.');
        }

        const effectiveModel = (!model || model === 'default') ? 'deepseek-v4-flash' : model;

        const formattedMessages = [];
        if (systemPrompt && systemPrompt.trim()) {
            formattedMessages.push({ role: 'system', content: systemPrompt.trim() });
        }
        for (const msg of messages) {
            let messageContent = msg.content;
            if (msg.role === 'user' && msg.images && Array.isArray(msg.images) && msg.images.length > 0) {
                messageContent = [
                    { type: 'text', text: typeof msg.content === 'string' ? msg.content : '' },
                    ...msg.images.map(img => ({
                        type: 'image_url',
                        image_url: {
                            url: typeof img === 'string' ? img : (img.dataUrl || img.url)
                        }
                    }))
                ];
            }
            formattedMessages.push({
                role: msg.role === 'system' ? 'system' : (msg.role === 'assistant' ? 'assistant' : 'user'),
                content: messageContent
            });
        }

        const payload = {
            model: effectiveModel,
            messages: formattedMessages,
            stream: false,
            temperature,
            venice_parameters: {
                enable_web_search: webSearch ? 'on' : 'off',
                enable_web_citations: Boolean(webSearch),
                include_venice_system_prompt: true,
                strip_thinking_response: false
            }
        };

        const res = await fetch(`${this.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload),
            signal: signal || this.currentController?.signal
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `Venice API HTTP ${res.status}`);
        }

        const data = await res.json();
        const content = data.choices?.[0]?.message?.content || '';
        const citations = data.venice_parameters?.web_search_citations || [];
        return {
            content,
            citations,
            usage: data.usage,
            cost: data.cost
        };
    }

    /**
     * Analyze image(s) using a Vision model
     * @param {Object} options - { model, images, prompt }
     * @returns {Promise<string>} Structured visual description & transcription
     */
    async analyzeImages({ model = 'e2ee-glm-5-3-flash', images = [], prompt = '' }) {
        if (!images || images.length === 0) return '';
        const defaultPrompt = 'Analyze the attached image(s) in detail. Describe visual contents, scene, people, charts, infographics, memes, and transcribe any visible text verbatim in a clear, structured summary.';
        const res = await this.chatCompletion({
            model: model || 'e2ee-glm-5-3-flash',
            messages: [
                {
                    role: 'user',
                    content: prompt || defaultPrompt,
                    images
                }
            ],
            temperature: 0.2
        });
        return res?.content?.trim() || '';
    }

    /**
     * Stream chat completion with live reasoning (<think>) parsing
     */
    async streamChat({
        model = 'deepseek-v4-flash',
        messages = [],
        systemPrompt = '',
        webSearch = false,
        onChunk = () => {},
        onThinking = () => {},
        onDone = () => {},
        onError = () => {}
    }) {
        this.stopStream();
        this.currentController = new AbortController();

        const apiKey = await this.getApiKey();
        if (!apiKey) {
            onError(new Error('Venice API Key is required. Please add it in Settings.'));
            return;
        }

        const formattedMessages = [];
        if (systemPrompt && systemPrompt.trim()) {
            formattedMessages.push({ role: 'system', content: systemPrompt.trim() });
        }
        for (const msg of messages) {
            let messageContent = msg.content;

            // Multimodal Vision Support (OpenAI / Venice AI format)
            if (msg.role === 'user' && msg.images && Array.isArray(msg.images) && msg.images.length > 0) {
                messageContent = [
                    { type: 'text', text: typeof msg.content === 'string' ? msg.content : '' },
                    ...msg.images.map(img => ({
                        type: 'image_url',
                        image_url: {
                            url: typeof img === 'string' ? img : (img.dataUrl || img.url)
                        }
                    }))
                ];
            }

            formattedMessages.push({
                role: msg.role === 'user' ? 'user' : 'assistant',
                content: messageContent
            });
        }

        const payload = {
            model,
            messages: formattedMessages,
            stream: true,
            stream_options: {
                include_usage: true
            },
            venice_parameters: {
                enable_web_search: webSearch ? 'on' : 'off',
                enable_web_citations: Boolean(webSearch),
                include_search_results_in_stream: Boolean(webSearch),
                include_venice_system_prompt: true,
                strip_thinking_response: false
            }
        };

        const startTime = performance.now();
        let firstTokenTime = null;
        let apiUsage = null;
        let apiCost = null;

        try {
            const response = await fetch(`${this.baseUrl}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload),
                signal: this.currentController.signal
            });

            if (!response.ok) {
                let errorDetails = `Status ${response.status}`;
                try {
                    const errorJson = await response.json();
                    errorDetails = errorJson.error?.message || errorJson.message || errorDetails;
                } catch (e) {
                    const text = await response.text();
                    if (text) errorDetails = text.substring(0, 100);
                }
                throw new Error(errorDetails);
            }

            const reader = response.body.getReader();
            this.activeReader = reader;
            const decoder = new TextDecoder('utf-8');
            let buffer = '';
            let fullContent = '';
            let thinkingContent = '';
            let webSearchCitations = [];
            let isInsideThinkTag = false;
            let contentCarry = ''; // holds back chars that may be part of a split think tag

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop(); // Keep last partial line

                for (const line of lines) {
                    const trimmed = line.trim();
                    if (!trimmed || trimmed.startsWith(':')) continue;
                    if (trimmed === 'data: [DONE]') continue;
                    if (!trimmed.startsWith('data: ')) continue;

                    try {
                        const json = JSON.parse(trimmed.slice(6));

                        // Capture web search citations emitted before [DONE]
                        const incomingCitations = json.venice_parameters?.web_search_citations || json.web_search_citations;
                        if (incomingCitations && Array.isArray(incomingCitations) && incomingCitations.length > 0) {
                            webSearchCitations = incomingCitations;
                        }

                        // Capture usage and cost if provided by Venice
                        if (json.usage) {
                            apiUsage = json.usage;
                        }
                        if (json.cost) {
                            apiCost = json.cost;
                        }

                        const delta = json.choices?.[0]?.delta || {};

                        // Handle reasoning_content from DeepSeek/GLM API
                        if (delta.reasoning_content) {
                            if (!firstTokenTime) firstTokenTime = performance.now();
                            thinkingContent += delta.reasoning_content;
                            onThinking(thinkingContent);
                        }

                        if (delta.content) {
                            if (!firstTokenTime) firstTokenTime = performance.now();

                            // Tag-aware streaming parser.
                            // Tags may be split across SSE chunks, so text is
                            // processed through a carry buffer: trailing characters
                            // are held back ONLY if they form a prefix of a tag.
                            let text = contentCarry + delta.content;
                            contentCarry = '';

                            while (text.length > 0) {
                                if (isInsideThinkTag) {
                                    const closeIdx = text.indexOf(CLOSE_TAG);
                                    if (closeIdx !== -1) {
                                        thinkingContent += text.substring(0, closeIdx);
                                        onThinking(thinkingContent);
                                        isInsideThinkTag = false;
                                        text = text.substring(closeIdx + CLOSE_TAG.length);
                                    } else {
                                        // Hold back only if text ends with a prefix of CLOSE_TAG
                                        const hold = getPartialTagLength(text, CLOSE_TAG);
                                        if (hold > 0) {
                                            const ready = text.substring(0, text.length - hold);
                                            if (ready) {
                                                thinkingContent += ready;
                                                onThinking(thinkingContent);
                                            }
                                            contentCarry = text.substring(text.length - hold);
                                        } else {
                                            thinkingContent += text;
                                            onThinking(thinkingContent);
                                        }
                                        text = '';
                                    }
                                } else {
                                    const openIdx = text.indexOf(OPEN_TAG);
                                    if (openIdx !== -1) {
                                        const visible = text.substring(0, openIdx);
                                        if (visible) {
                                            fullContent += visible;
                                            const elapsed = Math.max(1, performance.now() - (firstTokenTime || startTime));
                                            onChunk(visible, fullContent, { elapsedMs: elapsed });
                                        }
                                        isInsideThinkTag = true;
                                        text = text.substring(openIdx + OPEN_TAG.length);
                                    } else {
                                        // Hold back only if text ends with a prefix of OPEN_TAG
                                        const hold = getPartialTagLength(text, OPEN_TAG);
                                        if (hold > 0) {
                                            const ready = text.substring(0, text.length - hold);
                                            if (ready) {
                                                fullContent += ready;
                                                const elapsed = Math.max(1, performance.now() - (firstTokenTime || startTime));
                                                onChunk(ready, fullContent, { elapsedMs: elapsed });
                                            }
                                            contentCarry = text.substring(text.length - hold);
                                        } else {
                                            fullContent += text;
                                            const elapsed = Math.max(1, performance.now() - (firstTokenTime || startTime));
                                            onChunk(text, fullContent, { elapsedMs: elapsed });
                                        }
                                        text = '';
                                    }
                                }
                            }
                        }
                    } catch (parseErr) {
                        // ignore malformed SSE line
                    }
                }
            }

            // Flush any text held back as a possible partial tag at stream end
            if (contentCarry) {
                if (isInsideThinkTag) {
                    thinkingContent += contentCarry;
                    onThinking(thinkingContent);
                } else {
                    fullContent += contentCarry;
                    const elapsedFlush = Math.max(1, performance.now() - (firstTokenTime || startTime));
                    onChunk(contentCarry, fullContent, { elapsedMs: elapsedFlush });
                }
                contentCarry = '';
            }

            const endTime = performance.now();
            const durationMs = Math.max(1, Math.round(endTime - (firstTokenTime || startTime)));
            const totalDurationMs = Math.max(1, Math.round(endTime - startTime));

            this.currentController = null;
            this.activeReader = null;
            onDone({
                fullContent,
                thinkingContent,
                citations: webSearchCitations,
                usage: apiUsage,
                cost: apiCost,
                durationMs,
                totalDurationMs,
                startTime,
                endTime
            });
        } catch (err) {
            if (err.name === 'AbortError') {
                console.log('[API] Stream cancelled by user');
                onDone({ fullContent: '', cancelled: true });
            } else {
                console.error('[API] Stream error:', err);
                onError(err);
            }
        }
    }

    /**
     * Generate an image using Venice AI
     * Supports both aspect_ratio models, resolution tiers (1K/2K), and dimension-based models
     */
    async generateImage({
        prompt,
        model = 'flux-2-pro',
        aspectRatio = '1:1',
        resolution = '1K',
        style = 'photographic',
        negativePrompt = '',
        safeMode = false,
        width,
        height
    }) {
        const apiKey = await this.getApiKey();
        if (!apiKey) {
            throw new Error('Venice API Key is required for image generation.');
        }

        const effectiveModel = model && model !== 'flux-dev' ? model : 'flux-2-pro';
        const modelMeta = modelRegistry.getImageModel(effectiveModel);

        const payload = {
            model: effectiveModel,
            prompt: prompt.trim(),
            return_binary: false
        };

        // Negative prompt
        if (negativePrompt && negativePrompt.trim()) {
            payload.negative_prompt = negativePrompt.trim();
        }

        // Style preset (validate case-insensitively and handle legacy hyphenated values)
        if (style && style !== 'none' && style !== 'raw') {
            const clean = String(style).trim().toLowerCase().replace(/-/g, ' ');
            const matched = VENICE_STYLE_PRESETS.find(s => s.toLowerCase() === clean);
            if (matched) {
                payload.style_preset = matched;
            }
        }

        // Safe mode (Venice safe_mode: true blurs adult content, false disables safe mode)
        if (typeof safeMode === 'boolean') {
            payload.safe_mode = safeMode;
        }

        // Sizing logic:
        const supportsAspect = modelMeta?.supportsAspect || (modelMeta?.aspectRatios && modelMeta.aspectRatios.length > 0);
        const supportsResolutions = modelMeta?.resolutions && modelMeta.resolutions.length > 0;

        if (supportsAspect) {
            // Aspect-ratio models: MUST NOT pass width or height (e.g. Qwen, Flux 2, Grok)
            payload.aspect_ratio = aspectRatio || modelMeta?.defaultAspectRatio || '1:1';

            // Resolution tiers (1K, 2K, 4K) if supported
            if (supportsResolutions && resolution && modelMeta?.resolutions?.includes(resolution)) {
                payload.resolution = resolution;
            }
        } else {
            // Pixel-based models (e.g. venice-sd35, z-image-turbo, chroma, Civitai checkpoints)
            let targetW = width;
            let targetH = height;

            if (!targetW || !targetH) {
                const DIMENSION_MAP = {
                    '1:1': [1024, 1024],
                    '16:9': [1280, 720],
                    '9:16': [720, 1280],
                    '3:2': [1152, 768],
                    '2:3': [768, 1152],
                    '4:3': [1024, 768],
                    '3:4': [768, 1024],
                    '4:5': [896, 1152],
                    '21:9': [1344, 576]
                };
                const dims = DIMENSION_MAP[aspectRatio] || [1024, 1024];
                targetW = dims[0];
                targetH = dims[1];
            }

            payload.width = targetW;
            payload.height = targetH;
            payload.steps = 25;
        }

        const response = await fetch(`${this.baseUrl}/image/generate`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            let errMsg = response.statusText;
            try {
                const errJson = await response.json();
                errMsg = errJson.error?.message || errJson.error || JSON.stringify(errJson);
            } catch {
                const text = await response.text();
                errMsg = text.substring(0, 150);
            }
            throw new Error(`Image generation failed: ${errMsg}`);
        }

        const data = await response.json();
        // Venice returns images array with base64 strings or URLs
        const image = data.images?.[0];
        if (!image) {
            throw new Error('No image returned by Venice AI.');
        }

        if (image.startsWith('http') || image.startsWith('data:image')) {
            return image;
        }
        return `data:image/png;base64,${image}`;
    }

    /**
     * Fetch or retrieve list of supported image style presets
     */
    async fetchImageStyles() {
        const apiKey = await this.getApiKey();
        if (apiKey) {
            try {
                const resp = await fetch(`${this.baseUrl}/image/styles`, {
                    headers: { 'Authorization': `Bearer ${apiKey}` }
                });
                if (resp.ok) {
                    const json = await resp.json();
                    if (json.data && Array.isArray(json.data)) {
                        return json.data;
                    }
                }
            } catch (e) {
                // fallback to static list
            }
        }
        return [
            'Photographic', 'Cinematic', 'Anime', 'Digital Art', '3D Model',
            'Comic Book', 'Fantasy Art', 'Neon Punk', 'Origami', 'Pixel Art',
            'Hyperrealism', 'Line Art', 'Lowpoly', 'Pop Art', 'Retro Game',
            'Space', 'Steampunk', 'Surrealist', 'Watercolor', 'Minimalist',
            'Architectural', 'Food Photography', 'Film Noir', 'HDR'
        ];
    }

    /**
     * Generate speech from text (TTS)
     */
    async generateSpeech({ text, voice = 'af_sky', model = 'tts-kokoro', signal = null, speed = 1 }) {
        const apiKey = await this.getApiKey();
        if (!apiKey) {
            throw new Error('Venice API Key is required for TTS.');
        }

        const cleanText = text.replace(/<[^>]*>/g, '').trim().slice(0, 4000); // 4000 char safety margin
        if (!cleanText) {
            throw new Error('No text provided for speech synthesis.');
        }

        // Guard: 'auto' is a Free-TTS concept; 'free-neural'/'edge-tts' are Free-TTS engine IDs
        const safeVoice = (!voice || voice === 'auto') ? 'af_sky' : voice;
        const safeModel = (!model || model === 'free-neural' || model === 'edge-tts') ? 'tts-kokoro' : model;

        const response = await fetch(`${this.baseUrl}/audio/speech`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: safeModel,
                voice: safeVoice,
                input: cleanText,
                speed: speed || 1
            }),
            signal
        });

        if (!response.ok) {
            let errorDetail = '';
            try {
                const errJson = await response.json();
                errorDetail = errJson.error?.message || errJson.message || JSON.stringify(errJson);
            } catch {
                errorDetail = await response.text().catch(() => response.statusText);
            }
            throw new Error(`TTS generation failed (${response.status}): ${errorDetail || 'Unknown error'}`);
        }

        const audioBlob = await response.blob();
        const url = URL.createObjectURL(audioBlob);

        return {
            blob: audioBlob,
            url,
            toString() { return url; },
            valueOf() { return url; }
        };
    }

    /**
     * Transcribe audio/video using Venice ASR API
     * POST /api/v1/audio/transcriptions
     * @param {Blob|File} file - Audio or video file (wav, mp3, mp4, m4a, webm, etc., max 25 MB)
     * @param {Object} options
     * @param {string} options.model - ASR model ('openai/whisper-large-v3' default)
     * @param {string} options.language - Optional ISO 639-1 language code (e.g. 'ka', 'ru', 'en')
     * @param {boolean} options.timestamps - Request segment timestamps (true by default)
     */
    async transcribeAudio(file, options = {}) {
        const apiKey = await this.getApiKey();
        if (!apiKey) {
            throw new Error('Venice API Key is required for audio transcription.');
        }

        const model = options.model || 'openai/whisper-large-v3';
        const formData = new FormData();
        const fileName = file.name || (file.type?.includes('mp4') ? 'video.mp4' : 'audio.mp4');
        formData.append('file', file, fileName);
        formData.append('model', model);
        formData.append('response_format', 'json');
        formData.append('timestamps', options.timestamps !== false ? 'true' : 'false');
        if (options.language) {
            formData.append('language', options.language);
        }

        const response = await fetch(`${this.baseUrl}/audio/transcriptions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`
            },
            body: formData,
            signal: options.signal
        });

        if (!response.ok) {
            let errorDetail = '';
            try {
                const errJson = await response.json();
                errorDetail = errJson.error?.message || errJson.error || JSON.stringify(errJson);
            } catch {
                errorDetail = await response.text().catch(() => response.statusText);
            }
            throw new Error(`Transcription failed (${response.status}): ${errorDetail || 'Unknown error'}`);
        }

        return await response.json();
    }
}

export const veniceAPI = new VeniceAPI();

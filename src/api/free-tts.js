/**
 * src/api/free-tts.js
 * High-fidelity Free Neural Text-to-Speech (TTS) Engine for Venice AI Assistant.
 * Powered by Microsoft Edge Neural Voices (ka-GE-EkaNeural, ka-GE-GiorgiNeural, en-US, ru-RU, etc.)
 * 100% Free - Zero Venice Tokens - Zero Cost.
 */

import { Settings } from '../storage/settings.js';

export const FREE_TTS_VOICES = [
    { id: 'auto', name: '🎯 ავტომატური ამოცნობა (Auto-detect Language)', lang: 'auto', gender: 'Neutral' },
    { id: 'ka-GE-EkaNeural', name: '🇬🇪 ეკა (ქართული, ნეირონული)', lang: 'ka-GE', gender: 'Female' },
    { id: 'ka-GE-GiorgiNeural', name: '🇬🇪 გიორგი (ქართული, ნეირონული)', lang: 'ka-GE', gender: 'Male' },
    { id: 'en-US-JennyNeural', name: '🇺🇸 Jenny (English US, Neural)', lang: 'en-US', gender: 'Female' },
    { id: 'en-US-GuyNeural', name: '🇺🇸 Guy (English US, Neural)', lang: 'en-US', gender: 'Male' },
    { id: 'ru-RU-SvetlanaNeural', name: '🇷🇺 Светлана (Русский, Neural)', lang: 'ru-RU', gender: 'Female' },
    { id: 'ru-RU-DmitryNeural', name: '🇷🇺 Дмитрий (Русский, Neural)', lang: 'ru-RU', gender: 'Male' },
    { id: 'de-DE-KatjaNeural', name: '🇩🇪 Katja (Deutsch, Neural)', lang: 'de-DE', gender: 'Female' },
    { id: 'fr-FR-DeniseNeural', name: '🇫🇷 Denise (Français, Neural)', lang: 'fr-FR', gender: 'Female' },
    { id: 'es-ES-ElviraNeural', name: '🇪🇸 Elvira (Español, Neural)', lang: 'es-ES', gender: 'Female' }
];

export class FreeTTSClient {
    constructor() {
        this.primaryEndpoint = 'https://smart-reader-pro.vercel.app';
        this.fallbackEndpoint = 'http://localhost:8080';
        this.activeEndpoint = this.primaryEndpoint;
        this.isServerActive = true;
        this.audioCache = new Map();
        this.maxCacheSize = 40;
    }

    /**
     * Check if text contains Georgian characters (Unicode \u10A0-\u10FF)
     */
    isGeorgian(text = '') {
        return /[\u10A0-\u10FF]/.test(text);
    }

    /**
     * Detect language of the input text
     */
    detectLanguage(text = '') {
        if (!text) return 'ka';
        const kaCount = (text.match(/[\u10A0-\u10FF]/g) || []).length;
        const ruCount = (text.match(/[\u0400-\u04FF]/g) || []).length;
        const latinCount = (text.match(/[a-zA-Z]/g) || []).length;

        if (kaCount > 0 && kaCount >= ruCount && kaCount >= latinCount) {
            return 'ka';
        }
        if (ruCount > kaCount && ruCount >= latinCount) {
            return 'ru';
        }
        if (latinCount > 0) {
            const lower = text.toLowerCase();
            if (/[äöüß]/.test(lower)) return 'de';
            if (/[éèêëàâùûçœæ]/.test(lower)) return 'fr';
            if (/[áéíóúüñ¿¡]/.test(lower)) return 'es';
            return 'en';
        }
        return 'ka';
    }

    /**
     * Resolve effective neural voice based on text and requested voice
     */
    resolveVoice(text = '', requestedVoice = 'auto') {
        const validIds = new Set(FREE_TTS_VOICES.map(v => v.id));

        // If specific valid voice was requested and is not 'auto', respect it
        if (requestedVoice && requestedVoice !== 'auto' && validIds.has(requestedVoice)) {
            // However, if text contains Georgian characters and requested voice is NOT Georgian,
            // automatically route to Georgian Eka to prevent garbled speech
            if (this.isGeorgian(text) && !requestedVoice.startsWith('ka-GE')) {
                return 'ka-GE-EkaNeural';
            }
            return requestedVoice;
        }

        // Auto-detection
        const lang = this.detectLanguage(text);
        switch (lang) {
            case 'ka':
                return 'ka-GE-EkaNeural';
            case 'ru':
                return 'ru-RU-SvetlanaNeural';
            case 'de':
                return 'de-DE-KatjaNeural';
            case 'fr':
                return 'fr-FR-DeniseNeural';
            case 'es':
                return 'es-ES-ElviraNeural';
            case 'en':
            default:
                return 'en-US-JennyNeural';
        }
    }

    /**
     * Get display voice name and metadata
     */
    getVoiceInfo(voiceId) {
        const found = FREE_TTS_VOICES.find(v => v.id === voiceId);
        if (found) return found;
        if (voiceId === 'ka-GE-GiorgiNeural') {
            return { id: voiceId, name: '🇬🇪 გიორგი (ნეირონული)', lang: 'ka-GE', gender: 'Male' };
        }
        return { id: voiceId, name: voiceId, lang: 'ka-GE', gender: 'Female' };
    }

    /**
     * Check health/status of TTS endpoint
     */
    async checkStatus() {
        const testEndpoint = async (url) => {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 4000);
            try {
                const res = await fetch(`${url}/api/status`, {
                    mode: 'cors',
                    signal: ctrl.signal
                });
                clearTimeout(timer);
                return res.ok;
            } catch (e) {
                clearTimeout(timer);
                return false;
            }
        };

        if (await testEndpoint(this.primaryEndpoint)) {
            this.activeEndpoint = this.primaryEndpoint;
            this.isServerActive = true;
            return true;
        }

        if (await testEndpoint(this.fallbackEndpoint)) {
            this.activeEndpoint = this.fallbackEndpoint;
            this.isServerActive = true;
            return true;
        }

        this.isServerActive = false;
        return false;
    }

    /**
     * Convert speed multiplier to Edge TTS rate string (e.g. 1.0 -> "+0%", 1.25 -> "+25%")
     */
    formatRate(speed = 1.0) {
        try {
            const num = Number(speed) || 1.0;
            const pct = Math.round((num - 1.0) * 100);
            return `${pct >= 0 ? '+' : ''}${pct}%`;
        } catch (e) {
            return '+0%';
        }
    }

    /**
     * Synthesize speech using free neural Edge TTS
     * Returns: { blob: Blob, boundaries: Array, duration: number, isFree: true, voice: string }
     */
    async generateSpeech({ text, voice = 'auto', speed = 1.0, signal = null }) {
        if (!text || !text.trim()) {
            throw new Error('No text provided for speech synthesis.');
        }

        const resolvedVoice = this.resolveVoice(text, voice);
        const rateStr = this.formatRate(speed);
        const cacheKey = `${text.trim()}|${resolvedVoice}|${rateStr}`;

        // Return cached audio blob if available
        if (this.audioCache.has(cacheKey)) {
            const cached = this.audioCache.get(cacheKey);
            return {
                blob: cached.blob,
                boundaries: cached.boundaries,
                isFree: true,
                voice: resolvedVoice,
                duration: cached.duration || 0
            };
        }

        const configuredEndpoint = (await Settings.get('freeTTSEndpoint', this.primaryEndpoint).catch(() => this.primaryEndpoint) || '').trim().replace(/\/+$/, '');
        const isSafeConfigured = /^https?:\/\/[^/\s]+/i.test(configuredEndpoint);
        const startEndpoint = isSafeConfigured ? configuredEndpoint : this.activeEndpoint;

        const endpoints = [startEndpoint];
        if (!endpoints.includes(this.fallbackEndpoint)) {
            endpoints.push(this.fallbackEndpoint);
        }
        if (!endpoints.includes(this.primaryEndpoint)) {
            endpoints.push(this.primaryEndpoint);
        }

        let lastError = null;
        let primaryError = null;

        for (const endpoint of endpoints) {
            try {
                const url = `${endpoint}/api/tts?text=${encodeURIComponent(text.trim())}&voice=${encodeURIComponent(resolvedVoice)}&rate=${encodeURIComponent(rateStr)}`;
                
                const response = await fetch(url, {
                    method: 'GET',
                    mode: 'cors',
                    signal
                });

                if (!response.ok) {
                    const errDetail = await response.text().catch(() => '');
                    throw new Error(`TTS server (${endpoint}) responded with HTTP ${response.status}${errDetail ? ': ' + errDetail.slice(0, 150) : ''}`);
                }

                // Parse exact neural word boundaries from response header if provided
                let boundaries = [];
                const b64 = response.headers.get('x-word-boundaries');
                if (b64) {
                    try {
                        const binary = atob(b64);
                        const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
                        const decoded = new TextDecoder('utf-8').decode(bytes);
                        boundaries = JSON.parse(decoded);
                    } catch (e) {
                        // Silently ignore header decoding issues
                    }
                }

                const blob = await response.blob();
                if (!blob || blob.size === 0) {
                    throw new Error('Received empty audio blob from TTS server');
                }

                this.activeEndpoint = endpoint;
                this.isServerActive = true;

                // Cache in LRU
                if (this.audioCache.size >= this.maxCacheSize) {
                    const oldestKey = this.audioCache.keys().next().value;
                    this.audioCache.delete(oldestKey);
                }
                this.audioCache.set(cacheKey, { blob, boundaries });

                return {
                    blob,
                    boundaries,
                    isFree: true,
                    voice: resolvedVoice,
                    duration: 0
                };
            } catch (err) {
                if (err.name === 'AbortError') throw err;
                if (!primaryError && endpoint === this.primaryEndpoint) {
                    primaryError = err;
                }
                lastError = err;
            }
        }

        const reportedError = primaryError || lastError;
        throw new Error(`Free Neural TTS synthesis failed: ${reportedError?.message || 'Server unreachable'}`);
    }

    /**
     * Clear memory cache
     */
    clearCache() {
        this.audioCache.clear();
    }
}

export const freeTTS = new FreeTTSClient();

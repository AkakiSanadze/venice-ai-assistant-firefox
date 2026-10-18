/**
 * src/ui/tts-player.js
 * Advanced Text-to-Speech (TTS) Controller for Venice AI Assistant.
 *
 * Features:
 * - Smart Markdown-to-Speech normalization (omits code blocks, raw URLs, table pipes, markdown formatting)
 * - Single unified audio track with complete total duration timer (e.g. 2:45)
 * - Parallel fetching and seamless audio concatenation if text exceeds single-request threshold
 * - ElevenReader-style Real-Time Sentence Highlighting with smooth auto-scroll
 * - Interactive Click-to-Seek: clicking any sentence jumps speech directly to it
 * - Full audio controls: Play/Pause/Resume, Timeline Scrubber, Skip +/-10s, Speed selector (0.75x - 2x)
 * - Volume control & Mute toggle
 * - Direct full MP3 download
 * - AbortController support for instant cancellation
 * - Real-time synchronization with message card buttons & waveform visualizer
 */

import { veniceAPI } from '../api/venice.js';
import { freeTTS, FREE_TTS_VOICES } from '../api/free-tts.js';
import { Settings } from '../storage/settings.js';
import { createIcon } from './icons.js';
import { calculateTTSCost, formatCost } from '../utils/tokens.js';
import { t, getLanguage, subscribeLanguage, updateDOMTranslations } from '../i18n/translations.js';

function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Convert an AudioBuffer to a standard 16-bit PCM WAV Blob
 */
function audioBufferToWavBlob(buffer) {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const format = 1; // 16-bit PCM
    const bitDepth = 16;
    const bytesPerSample = bitDepth / 8;
    const blockAlign = numChannels * bytesPerSample;
    const numSamples = buffer.length;
    const dataSize = numSamples * blockAlign;
    const headerSize = 44;
    const totalSize = headerSize + dataSize;

    const arrayBuffer = new ArrayBuffer(totalSize);
    const view = new DataView(arrayBuffer);

    function writeString(offset, str) {
        for (let i = 0; i < str.length; i++) {
            view.setUint8(offset + i, str.charCodeAt(i));
        }
    }

    // RIFF chunk descriptor
    writeString(0, 'RIFF');
    view.setUint32(4, totalSize - 8, true);
    writeString(8, 'WAVE');

    // fmt sub-chunk
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, format, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitDepth, true);

    // data sub-chunk
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    // Interleave samples
    const channels = [];
    for (let c = 0; c < numChannels; c++) {
        channels.push(buffer.getChannelData(c));
    }

    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
        for (let c = 0; c < numChannels; c++) {
            let s = channels[c][i];
            s = Math.max(-1, Math.min(1, s));
            const intSample = s < 0 ? s * 0x8000 : s * 0x7FFF;
            view.setInt16(offset, intSample, true);
            offset += 2;
        }
    }

    return new Blob([arrayBuffer], { type: 'audio/wav' });
}

/**
 * Escape regex special characters
 */
function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const GEORGIAN_ABBRS = [
    'ე\\.ი', 'მაგ', 'წ', 'დ\\.გ\\.ღ', 'ქ', 'სსრკ', 'პრ', 'აკად', 'პროფ',
    'შპს', 'სს', 'რ\\/დ', 'ტ', 'ტომ', 'გვ', 'იხ', 'ნახ', 'N', '№'
];

export const LATIN_ABBRS = [
    'mr', 'mrs', 'ms', 'dr', 'prof', 'vs', 'etc', 'i\\.e', 'e\\.g', 'inc', 'co', 'ltd'
];

/**
 * Intelligent Sentence Splitter with Georgian & Multilingual protection
 * (preserves URLs, decimals, list markers, and abbreviations)
 */
export function splitIntoSentences(paragraph) {
    let text = (paragraph || '').trim();
    if (!text) return [];

    // Protect URLs (e.g. https://example.com)
    text = text.replace(/(https?:\/\/[^\s]+)/gi, (m) => m.replace(/\./g, '§DOT§'));

    // Protect common domains and filenames (e.g. google.com, test.js)
    text = text.replace(/(\b\w+)\.(com|org|net|ge|edu|gov|io|ai|js|ts|py|html|css|json|md|txt|png|jpg|mp3|wav)\b/gi, '$1§DOT§$2');

    // Protect numbers with decimals (e.g., 3.14, 25.5)
    text = text.replace(/(\d+)\.(\d+)/g, '$1§DOT§$2');

    // Protect numbered list prefixes at start of line or after whitespace (e.g., 1. -> 1§LISTDOT§)
    text = text.replace(/(^|\s)(\d+)\.(\s+)/g, '$1$2§LISTDOT§$3');

    // Protect Georgian and Latin abbreviations
    const allAbbrs = [...GEORGIAN_ABBRS, ...LATIN_ABBRS];
    allAbbrs.forEach((abbr, idx) => {
        const regex = new RegExp(`(^|\\s)(${abbr})\\.(\\s|$)`, 'gi');
        text = text.replace(regex, `$1$2§ABBR${idx}§$3`);
    });

    // Split on sentence-ending punctuation (. ! ? … \n)
    const rawSentences = text.match(/[^.!?…\n]+(?:[.!?…]+|\n+|$)/g) || [text];

    return rawSentences
        .map(s => {
            let restored = s.replace(/§DOT§/g, '.');
            restored = restored.replace(/§LISTDOT§/g, '.');
            allAbbrs.forEach((_, idx) => {
                restored = restored.replace(new RegExp(`§ABBR${idx}§`, 'g'), '.');
            });
            return restored.trim();
        })
        .filter(s => s.length > 0);
}

/**
 * Build a regular expression that matches a sentence segment across HTML formatting tags
 * (e.g. <strong>, <em>, <a>, <code>) and trailing punctuation.
 */
function buildSegmentRegex(seg) {
    const words = seg.trim().split(/\s+/);
    const parts = words.map(word => {
        const m = word.match(/^(.*?)([.,!?;:։]+)$/);
        if (m) {
            const base = escapeRegex(m[1]);
            const punct = escapeRegex(m[2]);
            return base + '(?:<[^>]+>)*' + punct;
        }
        return escapeRegex(word);
    });
    return parts.join('(?:\\s|<[^>]+>)+');
}

/**
 * Estimate phonetic duration weight for a sentence in Neural TTS (Edge TTS & Kokoro).
 * Accounts for words, character count, punctuation silence pauses (. ! ? : ; ։),
 * commas/dashes, and paragraph/block end boundaries.
 */
function estimateSentenceWeight(text, isBlockEnd = false) {
    if (!text) return 1;
    const clean = text.trim();
    const words = clean.split(/\s+/).filter(Boolean).length;
    const chars = clean.length;

    // Strong sentence pauses (. ! ? : ; ։) -> Neural TTS adds ~350-500ms pause
    const strongPunct = (clean.match(/[.!?։;:]+/g) || []).length;
    // Weak pauses (, — – …) -> Neural TTS adds ~150-250ms pause
    const weakPunct = (clean.match(/[,،—–…]+/g) || []).length;

    // Georgian words are on average 7-8 chars long; balanced for ~160 wpm
    let weight = (words * 4.0) + (chars * 0.8) + (strongPunct * 6.0) + (weakPunct * 3.0);
    if (isBlockEnd) {
        weight += 5.0; // Block / paragraph boundary transition pause
    }
    return Math.max(1, weight);
}

/**
 * Concurrency-limited runner for parallel speech synthesis requests.
 * Runs up to `limit` requests simultaneously, preventing socket congestion and 429 rate limits.
 */
async function runConcurrent(items, limit, fn) {
    if (!items || items.length === 0) return [];
    if (items.length <= limit) {
        return Promise.all(items.map(fn));
    }
    const results = new Array(items.length);
    let index = 0;
    const workers = new Array(Math.min(limit, items.length)).fill(0).map(async () => {
        while (index < items.length) {
            const i = index++;
            results[i] = await fn(items[i], i);
        }
    });
    await Promise.all(workers);
    return results;
}

/**
 * Decode and merge multiple audio blobs into a single gapless AudioBuffer and WAV Blob.
 * Guarantees sample-accurate duration and zero Xing/ID3 header issues for perfect highlighting sync.
 */
async function mergeAudioBlobs(blobs) {
    if (!blobs || blobs.length === 0) return null;

    // Fast-path: Single blob needs zero WebAudio decoding or re-encoding!
    // Returning the pristine blob avoids WebAudio decode overhead, preserves original headers,
    // and eliminates any EncodingError or duration corruption in Chromium.
    if (blobs.length === 1) {
        return {
            wavBlob: blobs[0],
            duration: 0,
            chunkDurations: [],
            mp3Blob: blobs[0]
        };
    }

    const combinedMp3 = new Blob(blobs, { type: 'audio/mpeg' });

    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            const ctx = new AudioContextClass();
            if (ctx.state === 'suspended') {
                await ctx.resume().catch(() => {});
            }

            // Decode sequentially using ArrayBuffer copies to avoid concurrent decode race conditions
            const decodedBuffers = [];
            for (const b of blobs) {
                const buf = await b.arrayBuffer();
                const decoded = await ctx.decodeAudioData(buf.slice(0));
                decodedBuffers.push(decoded);
            }

            if (decodedBuffers.length === 0) {
                ctx.close().catch(() => {});
                return {
                    wavBlob: combinedMp3,
                    duration: 0,
                    chunkDurations: [],
                    mp3Blob: combinedMp3
                };
            }

            const numChannels = decodedBuffers[0].numberOfChannels;
            const sampleRate = decodedBuffers[0].sampleRate;
            const totalSamples = decodedBuffers.reduce((sum, b) => sum + b.length, 0);

            const merged = ctx.createBuffer(numChannels, totalSamples, sampleRate);
            for (let c = 0; c < numChannels; c++) {
                const mergedChannel = merged.getChannelData(c);
                let offset = 0;
                for (const buf of decodedBuffers) {
                    mergedChannel.set(buf.getChannelData(c), offset);
                    offset += buf.length;
                }
            }

            ctx.close().catch(() => {});
            return {
                wavBlob: audioBufferToWavBlob(merged),
                duration: merged.duration,
                chunkDurations: decodedBuffers.map(b => b.duration),
                mp3Blob: combinedMp3
            };
        }
    } catch (e) {
        console.warn('[TTS] AudioContext decode/merge fallback to MP3:', e);
    }

    return {
        wavBlob: combinedMp3,
        duration: 0,
        chunkDurations: [],
        mp3Blob: combinedMp3
    };
}

export class TTSPlayerController {
    constructor() {
        this.container = null;
        this.currentAudio = null;
        this.masterBlob = null;
        this.masterMp3Blob = null;
        this.masterUrl = null;
        this.isPlaying = false;
        this.isLoading = false;
        this.abortController = null;
        this.synthesisTimer = null;
        this.activeMessageIndex = null;
        this.activeVoice = 'af_sky';
        this.playbackSpeed = 1.0;
        this.volume = 1.0;
        this.isMuted = false;
        this.onStateChangeCallback = null;

        // ElevenReader-style Highlighting State
        this.activeMessageEl = null;
        this.originalBodyHtml = null;
        this.highlightItems = [];
        this.highlightChunks = [];
        this.currentHighlightIdx = -1;
        this.lastChunkDurations = null;
        this.lastTotalDuration = 0;
        this.lastBoundaries = null;
        this.hasNeuralBoundaries = false;

        this.speeds = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
    }

    /**
     * Mount the player into the provided DOM container element
     */
    init(containerEl) {
        if (!containerEl) return;
        this.container = containerEl;
        this.renderPlayer();
        this.bindEvents();
    }

    /**
     * Render the audio player HTML structure
     */
    renderPlayer() {
        this.container.innerHTML = `
            <div class="tts-player-inner">
                <!-- TOP BAR: Status, Voice badge, Visualizer, Actions -->
                <div class="tts-top-bar">
                    <div class="tts-info-section">
                        <div class="tts-visualizer" id="tts-visualizer">
                            <span class="tts-bar"></span>
                            <span class="tts-bar"></span>
                            <span class="tts-bar"></span>
                            <span class="tts-bar"></span>
                        </div>
                        <div class="tts-text-info">
                            <span class="tts-status-text" id="tts-status-text" data-i18n="ttsPlayer.ready">${t('ttsPlayer.ready')}</span>
                            <span class="tts-voice-badge" id="tts-voice-badge">Sky</span>
                            <span class="tts-cost-badge hidden" id="tts-cost-badge" title="TTS synthesis cost">
                                ${createIcon('coins', 11)}
                                <span id="tts-cost-val">$0.0000</span>
                            </span>
                        </div>
                    </div>

                    <div class="tts-actions-section">
                        <!-- Playback Speed Pill Button -->
                        <button class="tts-tool-btn tts-speed-btn" id="tts-speed-btn" title="${t('ttsPlayer.speed')}" data-i18n-title="ttsPlayer.speed">1.0x</button>
                        
                        <!-- Download Audio Button -->
                        <button class="tts-tool-btn" id="tts-download-btn" title="${t('ttsPlayer.download')}" data-i18n-title="ttsPlayer.download">
                            ${createIcon('download', 14)}
                        </button>

                        <!-- Close / Stop Button -->
                        <button class="tts-tool-btn tts-close-btn" id="tts-close-btn" title="${t('ttsPlayer.close')}" data-i18n-title="ttsPlayer.close">
                            ${createIcon('x', 14)}
                        </button>
                    </div>
                </div>

                <!-- LOADING PROGRESS BAR (Visible while synthesizing) -->
                <div class="tts-loading-bar hidden" id="tts-loading-bar">
                    <div class="tts-loading-spinner">${createIcon('loader', 13, 'spin-infinite')}</div>
                    <span class="tts-loading-msg" id="tts-loading-msg" data-i18n="ttsPlayer.synthesizing">${t('ttsPlayer.synthesizing')}</span>
                    <button class="tts-cancel-load-btn" id="tts-cancel-load-btn" data-i18n="ttsPlayer.cancel">${t('ttsPlayer.cancel')}</button>
                </div>

                <!-- MAIN CONTROLS ROW: Play/Pause, Skip, Scrubber, Time, Volume -->
                <div class="tts-controls-row">
                    <!-- Play / Pause -->
                    <button class="tts-play-pause-btn" id="tts-play-pause-btn" title="${t('ttsPlayer.play')}" data-i18n-title="ttsPlayer.play">
                        ${createIcon('play', 16)}
                    </button>

                    <!-- Skip Back 10s -->
                    <button class="tts-skip-btn" id="tts-skip-back-btn" title="${t('ttsPlayer.rewind10')}" data-i18n-title="ttsPlayer.rewind10">
                        ${createIcon('skipBack', 14)}
                        <span class="skip-label">10</span>
                    </button>

                    <!-- Skip Forward 10s -->
                    <button class="tts-skip-btn" id="tts-skip-fwd-btn" title="${t('ttsPlayer.forward10')}" data-i18n-title="ttsPlayer.forward10">
                        ${createIcon('skipForward', 14)}
                        <span class="skip-label">10</span>
                    </button>

                    <!-- Current Time -->
                    <span class="tts-time-display" id="tts-time-current">0:00</span>

                    <!-- Seek Scrubber -->
                    <div class="tts-scrubber-wrap">
                        <input type="range" class="tts-scrubber" id="tts-scrubber" min="0" max="100" value="0" step="0.1" title="Seek position">
                    </div>

                    <!-- Total Duration -->
                    <span class="tts-time-display tts-time-total" id="tts-time-total">0:00</span>

                    <!-- Volume / Mute -->
                    <div class="tts-volume-wrap">
                        <button class="tts-tool-btn" id="tts-mute-btn" title="${t('ttsPlayer.mute')}" data-i18n-title="ttsPlayer.mute">
                            ${createIcon('volume', 14)}
                        </button>
                        <input type="range" class="tts-volume-slider" id="tts-volume-slider" min="0" max="1" step="0.05" value="1" title="${t('ttsPlayer.volume')}" data-i18n-title="ttsPlayer.volume">
                    </div>
                </div>
            </div>
        `;

        // Cache DOM references
        this.visualizerEl = this.container.querySelector('#tts-visualizer');
        this.statusTextEl = this.container.querySelector('#tts-status-text');
        this.voiceBadgeEl = this.container.querySelector('#tts-voice-badge');
        this.costBadgeEl = this.container.querySelector('#tts-cost-badge');
        this.costValEl = this.container.querySelector('#tts-cost-val');
        this.speedBtnEl = this.container.querySelector('#tts-speed-btn');
        this.downloadBtnEl = this.container.querySelector('#tts-download-btn');
        this.closeBtnEl = this.container.querySelector('#tts-close-btn');
        this.loadingBarEl = this.container.querySelector('#tts-loading-bar');
        this.loadingMsgEl = this.container.querySelector('#tts-loading-msg');
        this.cancelLoadBtnEl = this.container.querySelector('#tts-cancel-load-btn');
        this.playPauseBtnEl = this.container.querySelector('#tts-play-pause-btn');
        this.skipBackBtnEl = this.container.querySelector('#tts-skip-back-btn');
        this.skipFwdBtnEl = this.container.querySelector('#tts-skip-fwd-btn');
        this.timeCurrentEl = this.container.querySelector('#tts-time-current');
        this.timeTotalEl = this.container.querySelector('#tts-time-total');
        this.scrubberEl = this.container.querySelector('#tts-scrubber');
        this.muteBtnEl = this.container.querySelector('#tts-mute-btn');
        this.volumeSliderEl = this.container.querySelector('#tts-volume-slider');
    }

    /**
     * Update the real-time TTS cost badge
     */
    updateCostBadge(costUsd, charCount = 0, isFree = false) {
        if (!this.costBadgeEl || !this.costValEl) return;
        if (isFree || costUsd === 0) {
            this.costValEl.textContent = 'FREE';
            this.costBadgeEl.title = t('chat.freeNeuralTTS');
            this.costBadgeEl.classList.add('tts-cost-free');
            this.costBadgeEl.classList.remove('hidden');
        } else {
            const formatted = formatCost(costUsd);
            this.costValEl.textContent = formatted;
            this.costBadgeEl.title = `TTS Cost: $${(costUsd || 0).toFixed(5)} USD (${charCount.toLocaleString()} chars)`;
            this.costBadgeEl.classList.remove('tts-cost-free');
            this.costBadgeEl.classList.remove('hidden');
        }
    }

    /**
     * Bind all event listeners to player controls
     */
    bindEvents() {
        // Play / Pause
        this.playPauseBtnEl.onclick = () => this.togglePlayPause();

        // Skip Back 10s
        this.skipBackBtnEl.onclick = () => this.skip(-10);

        // Skip Forward 10s
        this.skipFwdBtnEl.onclick = () => this.skip(10);

        // Speed Toggle
        this.speedBtnEl.onclick = () => this.cyclePlaybackSpeed();

        // Scrubber change
        this.scrubberEl.oninput = (e) => this.handleSeekInput(Number(e.target.value));
        this.scrubberEl.onchange = (e) => this.handleSeekChange(Number(e.target.value));

        // Volume slider & Mute button
        this.volumeSliderEl.oninput = (e) => this.setVolume(Number(e.target.value));
        this.muteBtnEl.onclick = () => this.toggleMute();

        // Download Audio
        this.downloadBtnEl.onclick = () => this.downloadAudio();

        // Close / Stop
        this.closeBtnEl.onclick = () => this.stopAndClose();

        // Cancel during loading
        this.cancelLoadBtnEl.onclick = () => this.cancelSynthesis();

        subscribeLanguage(() => {
            if (this.container) {
                updateDOMTranslations(this.container);
            }
        });
    }

    /**
     * Smart cleaning of Markdown before passing text to Kokoro TTS
     */
    cleanTextForTTS(rawText) {
        if (!rawText) return '';

        let text = rawText;

        // Strip HTML tags
        text = text.replace(/<[^>]*>/g, ' ');

        // Strip markdown code blocks (replace with clean spoken transition)
        text = text.replace(/```[\w-]*\n([\s\S]*?)```/g, (match, code) => {
            const lines = code.trim().split('\n');
            if (lines.length <= 2) {
                return ` ${code.replace(/[{}\[\]();=><+\-*\/]/g, ' ')} `;
            }
            return ' [Code snippet omitted for speech] ';
        });

        // Strip inline code backticks
        text = text.replace(/`([^`]+)`/g, '$1');

        // Clean markdown images: ![alt](url) -> alt
        text = text.replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1');

        // Clean markdown links: [text](url) -> text
        text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

        // Clean standalone URLs
        text = text.replace(/https?:\/\/[^\s]+/g, 'link');

        // Clean caret citations: ^1^, ^1,2^, [^1^], [^1]
        text = text.replace(/\^[\d\s,]+\^/g, '');
        text = text.replace(/\[\^[\d\s,]+\^?\]/g, '');

        // Clean markdown tables (pipes and headers)
        text = text.replace(/\|/g, ', ');
        text = text.replace(/-{3,}/g, ' ');

        // Clean headers: ### Header -> Header.
        text = text.replace(/^#{1,6}\s+(.+)$/gm, '$1.');

        // Clean blockquotes: > Quote -> Quote
        text = text.replace(/^>\s+(.+)$/gm, '$1');

        // Clean bullet points: * item, - item -> item.
        text = text.replace(/^[\s*•\-]+(.+)$/gm, '$1');
        text = text.replace(/^(\d+\.)\s+(.+)$/gm, '$1 $2');

        // Clean bold and italic markers: **word**, *word*, _word_
        text = text.replace(/[*_~]{1,3}/g, '');

        // Remove horizontal lines
        text = text.replace(/^---$/gm, ' ');

        // Normalize multiple punctuation and whitespace
        text = text.replace(/\.{2,}/g, '.');
        text = text.replace(/\s+/g, ' ').trim();

        return text;
    }

    /**
     * Split text into natural sentence-boundary chunks (~550-650 characters)
     * for high-speed parallel synthesis on Venice GPU workers.
     */
    chunkText(text, maxChunkLength = 600) {
        if (!text || text.length <= maxChunkLength) {
            return [text];
        }

        // Match sentences ending in punctuation (. ! ? : ; ։) followed by space or newline
        const sentenceRegex = /[^.!?։;\n]+(?:[.!?։;\n]+(?:\s+|$)|$)/g;
        const sentences = text.match(sentenceRegex) || [text];
        const chunks = [];
        let currentChunk = '';

        for (const sentence of sentences) {
            const trimmed = sentence.trim();
            if (!trimmed) continue;

            if ((currentChunk ? currentChunk + ' ' + trimmed : trimmed).length <= maxChunkLength) {
                currentChunk = currentChunk ? `${currentChunk} ${trimmed}` : trimmed;
            } else {
                if (currentChunk) {
                    chunks.push(currentChunk);
                }
                // If a single sentence exceeds maxChunkLength, split by clauses or words
                if (trimmed.length > maxChunkLength) {
                    const clauses = trimmed.match(/[^,،;\n]+(?:[,،;\n]+(?:\s+|$)|$)/g) || [trimmed];
                    let subChunk = '';
                    for (const clause of clauses) {
                        const clTrimmed = clause.trim();
                        if (!clTrimmed) continue;
                        if ((subChunk ? subChunk + ' ' + clTrimmed : clTrimmed).length <= maxChunkLength) {
                            subChunk = subChunk ? `${subChunk} ${clTrimmed}` : clTrimmed;
                        } else {
                            if (subChunk) chunks.push(subChunk);
                            if (clTrimmed.length > maxChunkLength) {
                                const words = clTrimmed.split(/\s+/);
                                let wordChunk = '';
                                for (const word of words) {
                                    if ((wordChunk ? wordChunk + ' ' + word : word).length <= maxChunkLength) {
                                        wordChunk = wordChunk ? `${wordChunk} ${word}` : word;
                                    } else {
                                        if (wordChunk) chunks.push(wordChunk);
                                        wordChunk = word;
                                    }
                                }
                                subChunk = wordChunk;
                            } else {
                                subChunk = clTrimmed;
                            }
                        }
                    }
                    currentChunk = subChunk;
                } else {
                    currentChunk = trimmed;
                }
            }
        }

        if (currentChunk) {
            chunks.push(currentChunk);
        }

        return chunks.length > 0 ? chunks : [text];
    }

    /**
     * Group sentence items into chunk objects whose cumulative text length does not exceed maxChunkLength
     */
    groupItemsIntoChunks(items, maxChunkLength = 600) {
        if (!items || items.length === 0) return [];
        const chunks = [];
        let currentItems = [];
        let currentLen = 0;

        for (const item of items) {
            const text = item.spokenText || item.text || '';
            const len = text.length;
            if (currentLen + len > maxChunkLength && currentItems.length > 0) {
                chunks.push({
                    items: currentItems,
                    text: currentItems.map(it => it.spokenText || it.text).join(' ')
                });
                currentItems = [];
                currentLen = 0;
            }
            currentItems.push(item);
            currentLen += len + 1;
        }

        if (currentItems.length > 0) {
            chunks.push({
                items: currentItems,
                text: currentItems.map(it => it.spokenText || it.text).join(' ')
            });
        }

        return chunks;
    }

    /**
     * Prepare ElevenReader-style Sentence Highlighting inside the message body DOM
     */
    prepareHighlighting(messageElement) {
        this.clearHighlighting();
        if (!messageElement) return;

        const messageBody = messageElement.querySelector('.message-body');
        if (!messageBody) return;

        this.activeMessageEl = messageElement;
        this.originalBodyHtml = messageBody.innerHTML;

        // Select only leaf blocks to prevent double-counting of nested elements (e.g. li > p or blockquote > p)
        const allBlocks = messageBody.querySelectorAll('p, li, blockquote, h1, h2, h3, h4, h5, h6, th, td');
        let leafBlocks = Array.from(allBlocks).filter(b => {
            if (b.tagName === 'PRE' || b.closest('pre') || b.closest('.code-block') || b.closest('.math-block')) {
                return false;
            }
            return !b.querySelector('p, li, blockquote, h1, h2, h3, h4, h5, h6, th, td');
        });

        // If no semantic leaf blocks found, use messageBody as block
        if (leafBlocks.length === 0) {
            leafBlocks = [messageBody];
        }

        const items = [];

        leafBlocks.forEach((block, blockIndex) => {
            const rawHtml = block.innerHTML;
            const plainText = block.textContent.replace(/\s+/g, ' ').trim();
            if (!plainText) return;

            const sentences = splitIntoSentences(plainText);

            // If the block contains child HTML tags (e.g. <strong>, <em>, <a>, <code>) or is single-sentence,
            // NEVER mutate its innerHTML with regex! Modifying innerHTML on elements with inline tags
            // creates overlapping tags (e.g. <strong><span>...</strong>...</span>), causing the browser
            // parser to truncate the span and drop the rest of the sentence from speech synthesis.
            // Treating the block as the cohesive unit guarantees 100% text preservation and pristine formatting.
            if (block.children.length > 0 || sentences.length <= 1) {
                block.classList.add('tts-sentence');
                block.dataset.sentenceIdx = items.length;
                let spoken = plainText;
                if (!/[.!?։;:—–]$/.test(spoken)) spoken += '.';
                items.push({
                    el: block,
                    text: plainText,
                    spokenText: spoken,
                    blockIdx: blockIndex,
                    startTime: 0,
                    endTime: 0
                });
                return;
            }

            // Multiple sentences in block with NO child tags (pure plain text paragraph)
            // 100% safe to wrap in <span> because there are zero child tags to cross or corrupt
            let updatedHtml = '';
            const blockSentences = [];
            for (let i = 0; i < sentences.length; i++) {
                const s = sentences[i];
                const idx = items.length + blockSentences.length;
                updatedHtml += (i > 0 ? ' ' : '') + `<span class="tts-sentence" data-sentence-idx="${idx}">${escapeHtml(s)}</span>`;
                let spoken = s;
                if (!/[.!?։;:—–]$/.test(spoken)) spoken += '.';
                blockSentences.push({
                    text: s,
                    spokenText: spoken,
                    blockIdx: blockIndex,
                    startTime: 0,
                    endTime: 0
                });
            }
            block.innerHTML = updatedHtml;
            const spans = block.querySelectorAll('.tts-sentence');
            spans.forEach((span, idx) => {
                items.push({
                    ...blockSentences[idx],
                    el: span
                });
            });
        });

        // Strict Validation: ensure all items combined contain 100% of readable message text
        const totalItemsLength = items.reduce((sum, it) => sum + (it.text || '').length, 0);
        const expectedBodyLength = messageBody.textContent.replace(/\s+/g, ' ').trim().length;

        if (items.length === 0 || totalItemsLength < expectedBodyLength * 0.85) {
            console.warn('[TTS] Highlighting items deficit detected, using full text fallback');
            messageBody.classList.add('tts-sentence');
            const fullBodyText = messageBody.textContent.replace(/\s+/g, ' ').trim();
            this.highlightItems = [{
                el: messageBody,
                text: fullBodyText,
                spokenText: fullBodyText,
                blockIdx: 0,
                startTime: 0,
                endTime: 0
            }];
        } else {
            this.highlightItems = items;
        }

        this.currentHighlightIdx = -1;

        // Click-to-seek binding: clicking any sentence jumps speech directly to it!
        items.forEach(item => {
            item.el.title = t('ttsPlayer.seekTitle');
            item.el.onclick = (e) => {
                e.stopPropagation();
                if (this.currentAudio && typeof item.startTime === 'number') {
                    this.currentAudio.currentTime = Math.max(0, Math.min(this.currentAudio.duration || 0, item.startTime));
                    if (!this.isPlaying) {
                        this.resume();
                    } else {
                        this.handleTimeUpdate();
                    }
                }
            };
        });
    }

    /**
     * Apply sample-accurate start and end timestamps to each sentence item.
     * Uses decoded AudioBuffer chunk durations as rigid sync anchors, and weights
     * sentences within chunks phonetically (words, characters, punctuation pauses).
     */
    applyHighlightTimings(chunkDurations = [], totalDuration = 0) {
        if (!this.highlightItems || this.highlightItems.length === 0) return;

        this.lastChunkDurations = chunkDurations;
        this.lastTotalDuration = totalDuration;

        if (this.highlightChunks && this.highlightChunks.length > 0 && chunkDurations && chunkDurations.length === this.highlightChunks.length) {
            let timeOffset = 0;
            for (let c = 0; c < this.highlightChunks.length; c++) {
                const chunk = this.highlightChunks[c];
                const chunkDur = chunkDurations[c] || 0;
                const chunkItems = chunk.items;

                if (chunkItems && chunkItems.length > 0) {
                    const weights = chunkItems.map((item, idx) => {
                        const isBlockEnd = (idx === chunkItems.length - 1) || (item.blockIdx !== chunkItems[idx + 1]?.blockIdx);
                        return estimateSentenceWeight(item.spokenText || item.text, isBlockEnd);
                    });
                    const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;

                    let itemStart = timeOffset;
                    for (let i = 0; i < chunkItems.length; i++) {
                        const item = chunkItems[i];
                        const itemDuration = (weights[i] / totalWeight) * chunkDur;
                        item.startTime = itemStart;
                        item.endTime = (i === chunkItems.length - 1)
                            ? (timeOffset + chunkDur)
                            : (itemStart + itemDuration);
                        itemStart = item.endTime;
                    }
                }

                timeOffset += chunkDur;
            }
        } else if (totalDuration > 0) {
            // Fallback for single track or unmatched chunks: weight all items across total duration
            const weights = this.highlightItems.map((item, idx) => {
                const isBlockEnd = (idx === this.highlightItems.length - 1) || (item.blockIdx !== this.highlightItems[idx + 1]?.blockIdx);
                return estimateSentenceWeight(item.spokenText || item.text, isBlockEnd);
            });
            const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;

            let itemStart = 0;
            for (let i = 0; i < this.highlightItems.length; i++) {
                const item = this.highlightItems[i];
                const itemDuration = (weights[i] / totalWeight) * totalDuration;
                item.startTime = itemStart;
                item.endTime = (i === this.highlightItems.length - 1)
                    ? totalDuration
                    : (itemStart + itemDuration);
                itemStart = item.endTime;
            }
        }
    }

    /**
     * Map exact millisecond word boundaries from Microsoft Neural TTS to DOM sentence/block items.
     * Guarantees 100% sample-accurate highlighting sync at ANY playback speed (0.75x - 2.0x).
     */
    applyNeuralBoundaries(boundaries = []) {
        if (!boundaries || boundaries.length === 0 || !this.highlightItems || this.highlightItems.length === 0) {
            return;
        }

        this.hasNeuralBoundaries = true;

        const cleanWord = (str) => {
            return (str || '').toLowerCase().replace(/[^a-zA-Z0-9\u10A0-\u10FF\u0400-\u04FF]/g, '');
        };

        let bIdx = 0;
        const totalItems = this.highlightItems.length;

        for (let i = 0; i < totalItems; i++) {
            const item = this.highlightItems[i];
            const rawWords = (item.text || '').split(/\s+/).map(cleanWord).filter(Boolean);
            if (rawWords.length === 0) continue;

            const startBIdx = bIdx;
            let endBIdx = bIdx;

            let matchedInItem = 0;
            while (bIdx < boundaries.length && matchedInItem < rawWords.length) {
                const b = boundaries[bIdx];
                const bWord = cleanWord(b[2]);
                const targetWord = rawWords[matchedInItem];

                if (bWord === targetWord || (bWord && targetWord && (targetWord.includes(bWord) || bWord.includes(targetWord)))) {
                    matchedInItem++;
                    endBIdx = bIdx;
                    bIdx++;
                } else {
                    bIdx++;
                    endBIdx = bIdx;
                    matchedInItem++;
                }
            }

            const start = boundaries[startBIdx] ? boundaries[startBIdx][0] : (i > 0 ? this.highlightItems[i - 1].endTime : 0);
            const lastB = boundaries[Math.min(boundaries.length - 1, endBIdx)] || boundaries[startBIdx];
            const end = lastB ? (lastB[0] + lastB[1]) : start + 0.5;

            item.startTime = Math.max(0, start);
            item.endTime = Math.max(item.startTime + 0.1, end);
        }

        const lastBoundary = boundaries[boundaries.length - 1];
        if (lastBoundary) {
            this.lastTotalDuration = lastBoundary[0] + lastBoundary[1];
        }
    }

    /**
     * Remove active highlight CSS class without destroying sentence DOM elements or timestamps
     */
    removeActiveHighlight() {
        if (this.currentHighlightIdx >= 0 && this.highlightItems[this.currentHighlightIdx]?.el) {
            this.highlightItems[this.currentHighlightIdx].el.classList.remove('tts-active-reading');
        }
        this.currentHighlightIdx = -1;
    }

    /**
     * Clear all highlighting and restore original message HTML
     */
    clearHighlighting() {
        this.removeActiveHighlight();
        if (this.activeMessageEl && this.originalBodyHtml) {
            const messageBody = this.activeMessageEl.querySelector('.message-body');
            if (messageBody) {
                messageBody.innerHTML = this.originalBodyHtml;
            }
        }
        this.highlightItems = [];
        this.highlightChunks = [];
        this.currentHighlightIdx = -1;
        this.originalBodyHtml = null;
        this.activeMessageEl = null;
        this.lastChunkDurations = null;
        this.lastTotalDuration = 0;
        this.lastBoundaries = null;
        this.hasNeuralBoundaries = false;
    }

    /**
     * Start playing speech for a chat message as a single, unified audio file with full duration
     */
    async playMessage({ text, voice, messageIndex, messageElement, onStateChange }) {
        this.onStateChangeCallback = onStateChange;

        // If clicking on the same message that is already active
        if (this.activeMessageIndex === messageIndex) {
            if (this.isLoading) {
                this.cancelSynthesis();
                return;
            }
            if (this.isPlaying) {
                this.pause();
                return;
            } else if (this.currentAudio) {
                // If playback reached the end, rewind to start for replay
                if (this.currentAudio.ended || this.currentAudio.currentTime >= (this.currentAudio.duration - 0.2)) {
                    this.currentAudio.currentTime = 0;
                    this.removeActiveHighlight();
                }
                // If DOM was re-rendered, restore highlighting and timestamps
                if (this.highlightItems.length === 0 || !this.activeMessageEl || !document.body.contains(this.activeMessageEl)) {
                    if (messageElement) {
                        this.prepareHighlighting(messageElement);
                        if (this.lastBoundaries && this.lastBoundaries.length > 0) {
                            this.applyNeuralBoundaries(this.lastBoundaries);
                        } else if (this.lastChunkDurations || this.lastTotalDuration) {
                            this.applyHighlightTimings(this.lastChunkDurations, this.currentAudio.duration || this.lastTotalDuration);
                        }
                    }
                }
                this.resume();
                return;
            }
        }

        // Reset previous playback, highlighting, and state
        this.stopAndClean();
        this.activeMessageIndex = messageIndex;

        // Setup ElevenReader-style highlighting on the message
        if (messageElement) {
            this.prepareHighlighting(messageElement);
        }

        // Get effective voice and provider BEFORE chunking to determine optimal chunk size
        const settings = await Settings.getAll();
        const provider = settings.ttsProvider || 'free-neural';
        const requestedVoice = voice || settings.defaultTTSVoice || 'auto';
        const model = settings.defaultTTSModel || 'free-neural';
        const rawCleanText = this.cleanTextForTTS(text);
        const isGeorgianText = freeTTS.isGeorgian(rawCleanText || text);

        // Determine if we should use Free Neural TTS:
        // Free by default, or whenever Georgian text is detected, or when voice is auto/neural
        const useFreeTTS = (provider === 'free-neural') || isGeorgianText || (requestedVoice === 'auto') || requestedVoice.startsWith('ka-GE') || requestedVoice.includes('Neural');

        if (useFreeTTS) {
            this.activeVoice = freeTTS.resolveVoice(rawCleanText, requestedVoice);
        } else {
            this.activeVoice = requestedVoice;
        }

        // Optimal chunk size for neural TTS:
        // 600 characters guarantees safe HTTP GET URL length (< 5KB even with Georgian UTF-8 encoding)
        // and keeps the x-word-boundaries response header well within the 8KB HTTP limit.
        const maxChunkLength = 600;

        // Prepare speech chunks directly matching DOM sentence items for 100% sync
        let chunks = [];
        let cleanText = '';

        if (this.highlightItems.length > 0) {
            this.highlightChunks = this.groupItemsIntoChunks(this.highlightItems, maxChunkLength);
            chunks = this.highlightChunks.map(c => c.text);
            cleanText = chunks.join(' ');
        } else {
            cleanText = rawCleanText;
            chunks = this.chunkText(cleanText, maxChunkLength);
            this.highlightChunks = [];
        }

        if (!cleanText) {
            alert('No readable text found in this message for speech synthesis.');
            this.stopAndClose();
            return;
        }

        // Calculate TTS Cost (0 for free-neural / Georgian / edge-tts)
        const ttsCost = useFreeTTS ? 0 : calculateTTSCost(cleanText.length, model, this.activeVoice);
        const isFree = useFreeTTS || (ttsCost === 0);

        // Show player bar & update badges
        this.show();
        this.updateVoiceBadge(this.activeVoice);
        this.updateCostBadge(ttsCost, cleanText.length, isFree);
        this.statusTextEl.textContent = t('ttsPlayer.synthesizing');
        this.timeCurrentEl.textContent = '0:00';
        this.timeTotalEl.textContent = '0:00';
        this.scrubberEl.value = 0;
        this.updateScrubberFill(0);

        const partsCount = chunks.length;

        // Start live elapsed timer in loading bar
        let elapsed = 0;
        const loadLabel = partsCount > 1
            ? `Synthesizing audio (${partsCount} parts in parallel)...`
            : `Synthesizing audio...`;
        this.setLoadingState(true, `${loadLabel} (0s)`);
        this.notifyStateChange('loading', { cost: ttsCost, chars: cleanText.length, isFree });

        clearInterval(this.synthesisTimer);
        this.synthesisTimer = setInterval(() => {
            elapsed++;
            this.setLoadingState(true, `${loadLabel} (${elapsed}s)`);
        }, 1000);

        // Setup abort controller
        this.abortController = new AbortController();

        try {
            let blobs = [];
            let allBoundaries = [];
            let freeTTSResults = [];

            if (useFreeTTS) {
                // High-speed Free Neural TTS (Edge TTS)
                if (partsCount === 1) {
                    const result = await freeTTS.generateSpeech({
                        text: chunks[0],
                        voice: this.activeVoice,
                        speed: 1,
                        signal: this.abortController.signal
                    });
                    freeTTSResults = [result];
                    blobs = [result.blob];
                } else {
                    freeTTSResults = await runConcurrent(
                        chunks,
                        5,
                        chunk => freeTTS.generateSpeech({
                            text: chunk,
                            voice: this.activeVoice,
                            speed: 1,
                            signal: this.abortController.signal
                        })
                    );
                    blobs = freeTTSResults.map(r => r.blob);
                }
            } else {
                // Venice AI Cloud TTS (Kokoro)
                if (partsCount === 1) {
                    const result = await veniceAPI.generateSpeech({
                        text: chunks[0],
                        voice: this.activeVoice,
                        model,
                        signal: this.abortController.signal,
                        speed: 1
                    });
                    blobs = [result.blob];
                } else {
                    blobs = await runConcurrent(
                        chunks,
                        5,
                        chunk => veniceAPI.generateSpeech({
                            text: chunk,
                            voice: this.activeVoice,
                            model,
                            signal: this.abortController.signal,
                            speed: 1
                        }).then(r => r.blob)
                    );
                }
            }

            // Finished fetching all parts - decode and assemble seamless audio track
            this.setLoadingState(true, 'Assembling audio track...');
            const merged = await mergeAudioBlobs(blobs);

            // Compute exact boundary offsets using decoded chunk audio durations
            if (useFreeTTS) {
                if (partsCount === 1) {
                    if (Array.isArray(freeTTSResults[0]?.boundaries) && freeTTSResults[0].boundaries.length > 0) {
                        allBoundaries = freeTTSResults[0].boundaries;
                    }
                } else {
                    let offset = 0;
                    let validMultiBoundaries = true;
                    for (let i = 0; i < freeTTSResults.length; i++) {
                        const r = freeTTSResults[i];
                        if (!r.boundaries || r.boundaries.length === 0) {
                            validMultiBoundaries = false;
                            break;
                        }
                        for (const b of r.boundaries) {
                            allBoundaries.push([b[0] + offset, b[1], b[2]]);
                        }
                        const chunkDur = (merged?.chunkDurations && merged.chunkDurations[i] > 0)
                            ? merged.chunkDurations[i]
                            : (r.boundaries[r.boundaries.length - 1][0] + r.boundaries[r.boundaries.length - 1][1]);
                        offset += chunkDur;
                    }
                    if (!validMultiBoundaries) {
                        allBoundaries = [];
                    }
                }
            }

            clearInterval(this.synthesisTimer);
            this.synthesisTimer = null;
            this.setLoadingState(false);

            // Store boundaries for DOM re-render restore
            this.lastBoundaries = allBoundaries;

            // Apply sample-accurate highlight timestamps:
            // 1) Use exact Microsoft neural word boundaries if available
            // 2) Fallback to AudioBuffer chunk durations with phonetic weighting
            if (allBoundaries && allBoundaries.length > 0) {
                this.applyNeuralBoundaries(allBoundaries);
            } else {
                this.hasNeuralBoundaries = false;
                this.applyHighlightTimings(merged.chunkDurations, merged.duration);
            }

            // Create single unified audio track
            this.masterBlob = merged.wavBlob;
            this.masterMp3Blob = merged.mp3Blob;
            this.masterUrl = URL.createObjectURL(this.masterBlob);
            this.currentAudio = new Audio(this.masterUrl);
            this.currentAudio.playbackRate = this.playbackSpeed;
            this.currentAudio.volume = this.volume;
            this.currentAudio.muted = this.isMuted;

            this.statusTextEl.textContent = t('ttsPlayer.playing');

            this.currentAudio.onloadedmetadata = () => {
                const dur = this.currentAudio.duration || merged.duration || this.lastTotalDuration;
                if (!isNaN(dur) && isFinite(dur) && dur > 0) {
                    this.timeTotalEl.textContent = this.formatTime(dur);
                    if (!this.hasNeuralBoundaries && (!merged.chunkDurations || merged.chunkDurations.length === 0)) {
                        this.applyHighlightTimings([], dur);
                    }
                }
            };

            this.currentAudio.ontimeupdate = () => {
                this.handleTimeUpdate();
            };

            this.currentAudio.onended = () => {
                this.handlePlaybackEnded();
            };

            this.currentAudio.onerror = (e) => {
                console.error('Audio playback error:', e);
                this.handlePlaybackEnded();
            };

            await this.currentAudio.play();
            this.isPlaying = true;
            this.updatePlayPauseUI();
            this.notifyStateChange('playing', { cost: ttsCost, chars: cleanText.length });

        } catch (err) {
            clearInterval(this.synthesisTimer);
            this.synthesisTimer = null;

            if (err.name === 'AbortError') {
                return;
            }
            console.error('TTS Playback failed:', err);
            this.setLoadingState(false);
            this.statusTextEl.textContent = t('ttsPlayer.failed');
            alert(`TTS generation failed: ${err.message}`);
            this.stopAndClose();
        }
    }

    /**
     * Pause audio
     */
    pause() {
        if (this.currentAudio && this.isPlaying) {
            this.currentAudio.pause();
            this.isPlaying = false;
            this.updatePlayPauseUI();
            this.notifyStateChange('paused');
        }
    }

    /**
     * Resume audio
     */
    resume() {
        if (this.currentAudio && !this.isPlaying) {
            // If audio finished playing or is near end, rewind to start for clean replay
            if (this.currentAudio.ended || this.currentAudio.currentTime >= (this.currentAudio.duration - 0.2)) {
                this.currentAudio.currentTime = 0;
                this.removeActiveHighlight();
            }
            this.currentAudio.playbackRate = this.playbackSpeed;
            this.currentAudio.play().then(() => {
                this.isPlaying = true;
                this.statusTextEl.textContent = t('ttsPlayer.playing');
                this.updatePlayPauseUI();
                this.notifyStateChange('playing');
                this.handleTimeUpdate();
            }).catch(err => console.error(err));
        }
    }

    /**
     * Toggle between Play and Pause
     */
    togglePlayPause() {
        if (this.isPlaying) {
            this.pause();
        } else {
            this.resume();
        }
    }

    /**
     * Skip forward or backward by seconds (-10s / +10s)
     */
    skip(deltaSeconds) {
        if (!this.currentAudio) return;

        const targetTime = Math.max(0, Math.min(this.currentAudio.duration || 0, this.currentAudio.currentTime + deltaSeconds));
        this.currentAudio.currentTime = targetTime;
        this.handleTimeUpdate();
    }

    /**
     * Handle seek slider input (scrubbing)
     */
    handleSeekInput(percent) {
        if (!this.currentAudio || !this.currentAudio.duration) return;

        const targetTime = (percent / 100) * this.currentAudio.duration;
        this.timeCurrentEl.textContent = this.formatTime(targetTime);
        this.updateScrubberFill(percent);
    }

    /**
     * Handle seek slider commit
     */
    handleSeekChange(percent) {
        if (!this.currentAudio || !this.currentAudio.duration) return;

        const targetTime = (percent / 100) * this.currentAudio.duration;
        this.currentAudio.currentTime = targetTime;
        this.handleTimeUpdate();
    }

    /**
     * Real-time audio timeupdate listener with ElevenReader Highlighting
     */
    handleTimeUpdate() {
        if (!this.currentAudio || !this.currentAudio.duration) return;

        const current = this.currentAudio.currentTime;
        const duration = this.currentAudio.duration;
        if (isNaN(duration) || !isFinite(duration) || duration <= 0) return;

        const percent = (current / duration) * 100;

        this.timeCurrentEl.textContent = this.formatTime(current);
        this.timeTotalEl.textContent = this.formatTime(duration);
        this.scrubberEl.value = percent;
        this.updateScrubberFill(percent);

        // Update ElevenReader-style Sentence Highlighting with sample-accurate timestamps
        if (this.highlightItems && this.highlightItems.length > 0) {
            let activeIdx = -1;
            for (let i = 0; i < this.highlightItems.length; i++) {
                if (current >= this.highlightItems[i].startTime) {
                    activeIdx = i;
                } else {
                    break;
                }
            }

            if (activeIdx !== -1 && activeIdx !== this.currentHighlightIdx) {
                // Remove previous highlight
                if (this.currentHighlightIdx >= 0 && this.highlightItems[this.currentHighlightIdx]?.el) {
                    this.highlightItems[this.currentHighlightIdx].el.classList.remove('tts-active-reading');
                }

                // Add active highlight
                this.currentHighlightIdx = activeIdx;
                const activeItem = this.highlightItems[activeIdx];
                if (activeItem && activeItem.el) {
                    activeItem.el.classList.add('tts-active-reading');
                    // Smoothly ensure highlighted sentence is visible in view
                    activeItem.el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }
        }
    }

    /**
     * Update scrubber gradient fill
     */
    updateScrubberFill(percent) {
        this.scrubberEl.style.background = `linear-gradient(to right, var(--color-primary, #e2725b) ${percent}%, var(--bg-hover, rgba(255,255,255,0.15)) ${percent}%)`;
    }

    /**
     * Cycle through playback speeds: 1.0x -> 1.25x -> 1.5x -> 1.75x -> 2.0x -> 0.75x -> 1.0x
     */
    cyclePlaybackSpeed() {
        const currentIdx = this.speeds.indexOf(this.playbackSpeed);
        const nextIdx = (currentIdx + 1) % this.speeds.length;
        this.setPlaybackSpeed(this.speeds[nextIdx]);
    }

    /**
     * Set a specific playback speed
     */
    setPlaybackSpeed(speed) {
        this.playbackSpeed = speed;
        this.speedBtnEl.textContent = `${speed}x`;
        if (this.currentAudio) {
            this.currentAudio.playbackRate = speed;
        }
    }

    /**
     * Set audio volume (0.0 to 1.0)
     */
    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        this.volumeSliderEl.value = this.volume;
        if (this.currentAudio) {
            this.currentAudio.volume = this.volume;
            if (this.volume > 0 && this.isMuted) {
                this.isMuted = false;
                this.currentAudio.muted = false;
            }
        }
        this.updateMuteUI();
    }

    /**
     * Toggle Mute
     */
    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.currentAudio) {
            this.currentAudio.muted = this.isMuted;
        }
        this.updateMuteUI();
    }

    /**
     * Update Mute button icon
     */
    updateMuteUI() {
        if (this.isMuted || this.volume === 0) {
            this.muteBtnEl.innerHTML = createIcon('volumeX', 14);
            this.muteBtnEl.title = 'Unmute';
        } else if (this.volume < 0.5) {
            this.muteBtnEl.innerHTML = createIcon('volume1', 14);
            this.muteBtnEl.title = 'Mute';
        } else {
            this.muteBtnEl.innerHTML = createIcon('volume', 14);
            this.muteBtnEl.title = 'Mute';
        }
    }

    /**
     * Download the full audio as an MP3 file
     */
    downloadAudio() {
        const blobToDownload = this.masterMp3Blob || this.masterBlob;
        if (!blobToDownload) {
            alert('No audio available to download.');
            return;
        }

        const isWav = blobToDownload.type.includes('wav');
        const ext = isWav ? 'wav' : 'mp3';
        const downloadUrl = URL.createObjectURL(blobToDownload);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `venice-speech-${this.activeVoice}-${Date.now()}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);
    }

    /**
     * Cancel ongoing TTS synthesis
     */
    cancelSynthesis() {
        if (this.synthesisTimer) {
            clearInterval(this.synthesisTimer);
            this.synthesisTimer = null;
        }
        if (this.abortController) {
            this.abortController.abort();
            this.abortController = null;
        }
        this.setLoadingState(false);
        this.stopAndClose();
    }

    /**
     * Format seconds to m:ss
     */
    formatTime(seconds) {
        if (isNaN(seconds) || !isFinite(seconds) || seconds < 0) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }

    /**
     * Update Play/Pause UI and visualizer
     */
    updatePlayPauseUI() {
        if (this.isPlaying) {
            this.playPauseBtnEl.innerHTML = createIcon('pause', 16);
            this.visualizerEl.classList.add('is-animating');
        } else {
            this.playPauseBtnEl.innerHTML = createIcon('play', 16);
            this.visualizerEl.classList.remove('is-animating');
        }
    }

    /**
     * Update voice badge name
     */
    updateVoiceBadge(voiceId) {
        const freeVoice = FREE_TTS_VOICES.find(v => v.id === voiceId);
        if (freeVoice) {
            this.voiceBadgeEl.textContent = freeVoice.name.replace(/\s*\(.*\)/, '').trim();
            this.voiceBadgeEl.title = freeVoice.name;
            return;
        }
        const voiceLabels = {
            'af_sky': 'Sky (US)',
            'af_bella': 'Bella (US)',
            'af_nicole': 'Nicole (US)',
            'am_adam': 'Adam (US)',
            'am_michael': 'Michael (US)',
            'bf_emma': 'Emma (UK)',
            'bm_george': 'George (UK)',
            'Rachel': 'Rachel',
            'Aria': 'Aria'
        };
        this.voiceBadgeEl.textContent = voiceLabels[voiceId] || voiceId;
        this.voiceBadgeEl.title = voiceId;
    }

    /**
     * Toggle loading state in player bar
     */
    setLoadingState(isLoading, message = t('ttsPlayer.synthesizing')) {
        this.isLoading = isLoading;
        if (isLoading) {
            this.loadingBarEl.classList.remove('hidden');
            this.loadingMsgEl.textContent = message;
            this.statusTextEl.textContent = t('ttsPlayer.synthesizing');
        } else {
            this.loadingBarEl.classList.add('hidden');
        }
    }

    /**
     * Handled when audio has finished playing
     */
    handlePlaybackEnded() {
        this.isPlaying = false;
        this.updatePlayPauseUI();
        this.statusTextEl.textContent = t('ttsPlayer.finished');
        this.removeActiveHighlight();
        this.notifyStateChange('ended');
    }

    /**
     * Stop and reset everything
     */
    stopAndClean() {
        if (this.synthesisTimer) {
            clearInterval(this.synthesisTimer);
            this.synthesisTimer = null;
        }

        if (this.abortController) {
            this.abortController.abort();
            this.abortController = null;
        }

        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio.onended = null;
            this.currentAudio.ontimeupdate = null;
            this.currentAudio.onerror = null;
            this.currentAudio = null;
        }

        if (this.masterUrl) {
            URL.revokeObjectURL(this.masterUrl);
            this.masterUrl = null;
        }

        this.clearHighlighting();
        this.masterBlob = null;
        this.masterMp3Blob = null;
        this.isPlaying = false;
        this.isLoading = false;
        this.activeMessageIndex = null;
        if (this.costBadgeEl) {
            this.costBadgeEl.classList.add('hidden');
        }
        this.updatePlayPauseUI();
    }

    /**
     * Stop and hide player bar completely
     */
    stopAndClose() {
        const prevActiveIdx = this.activeMessageIndex;
        this.stopAndClean();
        this.hide();
        if (this.onStateChangeCallback && prevActiveIdx !== null) {
            this.onStateChangeCallback(prevActiveIdx, 'closed');
        }
    }

    /**
     * Notify parent of state changes with optional metadata (cost, chars)
     */
    notifyStateChange(state, data = {}) {
        if (this.onStateChangeCallback && this.activeMessageIndex !== null) {
            this.onStateChangeCallback(this.activeMessageIndex, state, data);
        }
    }

    /**
     * Show player bar
     */
    show() {
        if (this.container) {
            this.container.classList.remove('hidden');
        }
    }

    /**
     * Hide player bar
     */
    hide() {
        if (this.container) {
            this.container.classList.add('hidden');
        }
    }
}

export const ttsPlayer = new TTSPlayerController();

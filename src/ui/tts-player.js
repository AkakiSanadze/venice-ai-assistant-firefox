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
import { Settings } from '../storage/settings.js';
import { createIcon } from './icons.js';
import { calculateTTSCost, formatCost } from '../utils/tokens.js';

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
 * Decode and merge multiple audio blobs into a single gapless AudioBuffer and WAV Blob.
 * Guarantees sample-accurate duration and zero Xing/ID3 header issues for perfect highlighting sync.
 */
async function mergeAudioBlobs(blobs) {
    if (!blobs || blobs.length === 0) return null;

    const combinedMp3 = new Blob(blobs, { type: 'audio/mpeg' });

    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            const ctx = new AudioContextClass();
            const decodedBuffers = await Promise.all(
                blobs.map(async b => {
                    const buf = await b.arrayBuffer();
                    return ctx.decodeAudioData(buf);
                })
            );

            if (decodedBuffers.length === 1) {
                const single = decodedBuffers[0];
                ctx.close().catch(() => {});
                return {
                    wavBlob: audioBufferToWavBlob(single),
                    duration: single.duration,
                    mp3Blob: blobs[0]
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
                mp3Blob: combinedMp3
            };
        }
    } catch (e) {
        console.warn('[TTS] AudioContext decode/merge fallback to MP3:', e);
    }

    return {
        wavBlob: combinedMp3,
        duration: 0,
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
        this.currentHighlightIdx = -1;
        this.totalHighlightChars = 0;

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
                            <span class="tts-status-text" id="tts-status-text">Ready</span>
                            <span class="tts-voice-badge" id="tts-voice-badge">Sky</span>
                            <span class="tts-cost-badge hidden" id="tts-cost-badge" title="TTS synthesis cost">
                                ${createIcon('coins', 11)}
                                <span id="tts-cost-val">$0.0000</span>
                            </span>
                        </div>
                    </div>

                    <div class="tts-actions-section">
                        <!-- Playback Speed Pill Button -->
                        <button class="tts-tool-btn tts-speed-btn" id="tts-speed-btn" title="Playback Speed">1.0x</button>
                        
                        <!-- Download Audio Button -->
                        <button class="tts-tool-btn" id="tts-download-btn" title="Download Audio (MP3)">
                            ${createIcon('download', 14)}
                        </button>

                        <!-- Close / Stop Button -->
                        <button class="tts-tool-btn tts-close-btn" id="tts-close-btn" title="Close Audio Player">
                            ${createIcon('x', 14)}
                        </button>
                    </div>
                </div>

                <!-- LOADING PROGRESS BAR (Visible while synthesizing) -->
                <div class="tts-loading-bar hidden" id="tts-loading-bar">
                    <div class="tts-loading-spinner">${createIcon('loader', 13, 'spin-infinite')}</div>
                    <span class="tts-loading-msg" id="tts-loading-msg">Synthesizing audio...</span>
                    <button class="tts-cancel-load-btn" id="tts-cancel-load-btn">Cancel</button>
                </div>

                <!-- MAIN CONTROLS ROW: Play/Pause, Skip, Scrubber, Time, Volume -->
                <div class="tts-controls-row">
                    <!-- Play / Pause -->
                    <button class="tts-play-pause-btn" id="tts-play-pause-btn" title="Play / Pause">
                        ${createIcon('play', 16)}
                    </button>

                    <!-- Skip Back 10s -->
                    <button class="tts-skip-btn" id="tts-skip-back-btn" title="Rewind 10 seconds">
                        ${createIcon('skipBack', 14)}
                        <span class="skip-label">10</span>
                    </button>

                    <!-- Skip Forward 10s -->
                    <button class="tts-skip-btn" id="tts-skip-fwd-btn" title="Forward 10 seconds">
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
                        <button class="tts-tool-btn" id="tts-mute-btn" title="Mute / Unmute">
                            ${createIcon('volume', 14)}
                        </button>
                        <input type="range" class="tts-volume-slider" id="tts-volume-slider" min="0" max="1" step="0.05" value="1" title="Volume">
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
    updateCostBadge(costUsd, charCount = 0) {
        if (!this.costBadgeEl || !this.costValEl) return;
        const formatted = formatCost(costUsd);
        this.costValEl.textContent = formatted;
        this.costBadgeEl.title = `TTS Cost: $${(costUsd || 0).toFixed(5)} USD (${charCount.toLocaleString()} chars)`;
        this.costBadgeEl.classList.remove('hidden');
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

        // Clean markdown tables (pipes and headers)
        text = text.replace(/\|/g, ', ');
        text = text.replace(/-{3,}/g, ' ');

        // Clean headers: ### Header -> Header.
        text = text.replace(/^#{1,6}\s+(.+)$/gm, '$1.');

        // Clean blockquotes: > Quote -> Quote
        text = text.replace(/^>\s+(.+)$/gm, '$1');

        // Clean bullet points and list markers: * item, - item, 1. item -> item.
        text = text.replace(/^[\s*•\-]+(.+)$/gm, '$1.');
        text = text.replace(/^\d+\.\s+(.+)$/gm, '$1.');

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
        const allBlocks = messageBody.querySelectorAll('p, li, blockquote, h1, h2, h3, h4, h5, h6');
        const leafBlocks = Array.from(allBlocks).filter(b => {
            if (b.tagName === 'PRE' || b.closest('pre') || b.closest('.code-block') || b.closest('.math-block')) {
                return false;
            }
            return !b.querySelector('p, li, blockquote, h1, h2, h3, h4, h5, h6');
        });

        const segmenter = (typeof Intl !== 'undefined' && Intl.Segmenter)
            ? new Intl.Segmenter(undefined, { granularity: 'sentence' })
            : null;

        const items = [];

        leafBlocks.forEach(block => {
            const rawHtml = block.innerHTML;
            const plainText = block.textContent.replace(/\s+/g, ' ').trim();
            if (!plainText) return;

            let segments = [];
            if (segmenter) {
                const cleanForSegment = rawHtml
                    .replace(/<br\s*\/?>/gi, '\n')
                    .replace(/<[^>]+>/g, '');
                segments = [...segmenter.segment(cleanForSegment)]
                    .map(s => s.segment.trim())
                    .filter(s => s.length > 1);
            } else {
                // Fallback: match by punctuation (. ! ? ։ ; :)
                segments = (plainText.match(/[^.!?։;\n]+(?:[.!?։;\n]+(?:\s+|$)|$)/g) || [])
                    .map(s => s.trim())
                    .filter(s => s.length > 1);
            }

                if (segments.length > 1) {
                    let updatedHtml = rawHtml;
                    let replacedCount = 0;

                    for (const seg of segments) {
                        // Allow optional HTML tags and whitespace between words in the sentence
                        const escaped = seg
                            .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                            .replace(/\s+/g, '(?:\\s|<[^>]+>)+');
                        const re = new RegExp(`(?<!<[^>]*)(${escaped})(?![^<]*>)`, 'i');

                        if (re.test(updatedHtml)) {
                            updatedHtml = updatedHtml.replace(re, `<span class="tts-sentence" data-sentence-idx="${items.length + replacedCount}">$1</span>`);
                            replacedCount++;
                        }
                    }

                    if (replacedCount > 1) {
                        block.innerHTML = updatedHtml;
                        const spans = block.querySelectorAll('.tts-sentence');
                        spans.forEach(span => {
                            const txt = span.textContent.trim();
                            if (txt) {
                                items.push({
                                    el: span,
                                    text: txt,
                                    length: Math.max(1, txt.length)
                                });
                            }
                        });
                        return;
                    }
                }

            // If 1 sentence or fallback, mark block as the speaking unit
            block.classList.add('tts-sentence');
            items.push({
                el: block,
                text: plainText,
                length: Math.max(1, plainText.length)
            });
        });

        // Compute cumulative character ranges
        let totalChars = 0;
        items.forEach(item => {
            item.start = totalChars;
            totalChars += item.length;
            item.end = totalChars;
        });

        this.totalHighlightChars = totalChars;
        this.highlightItems = items;
        this.currentHighlightIdx = -1;

        // Click-to-seek binding: clicking any sentence jumps speech to it!
        items.forEach(item => {
            item.el.title = 'Click to listen from here';
            item.el.onclick = (e) => {
                e.stopPropagation();
                if (this.currentAudio && this.currentAudio.duration && this.totalHighlightChars > 0) {
                    const targetTime = (item.start / this.totalHighlightChars) * this.currentAudio.duration;
                    this.currentAudio.currentTime = Math.max(0, Math.min(this.currentAudio.duration, targetTime));
                    if (!this.isPlaying) {
                        this.resume();
                    }
                }
            };
        });
    }

    /**
     * Clear all highlighting and restore original message HTML
     */
    clearHighlighting() {
        if (this.activeMessageEl && this.originalBodyHtml) {
            const messageBody = this.activeMessageEl.querySelector('.message-body');
            if (messageBody) {
                messageBody.innerHTML = this.originalBodyHtml;
            }
        }
        this.highlightItems = [];
        this.currentHighlightIdx = -1;
        this.totalHighlightChars = 0;
        this.originalBodyHtml = null;
        this.activeMessageEl = null;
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

        // Get effective voice
        const settings = await Settings.getAll();
        this.activeVoice = voice || settings.defaultTTSVoice || 'af_sky';
        const model = settings.defaultTTSModel || 'tts-kokoro';

        // Prepare clean text
        const cleanText = this.cleanTextForTTS(text);
        if (!cleanText) {
            alert('No readable text found in this message for speech synthesis.');
            this.stopAndClose();
            return;
        }

        // Calculate TTS Cost
        const ttsCost = calculateTTSCost(cleanText.length, model);

        // Show player bar & update badges
        this.show();
        this.updateVoiceBadge(this.activeVoice);
        this.updateCostBadge(ttsCost, cleanText.length);
        this.statusTextEl.textContent = 'Synthesizing...';
        this.timeCurrentEl.textContent = '0:00';
        this.timeTotalEl.textContent = '0:00';
        this.scrubberEl.value = 0;
        this.updateScrubberFill(0);

        // Chunk text with optimal 600-char sentence limit for rapid parallel synthesis
        const chunks = this.chunkText(cleanText, 600);
        const partsCount = chunks.length;

        // Start live elapsed timer in loading bar
        let elapsed = 0;
        const loadLabel = partsCount > 1
            ? `Synthesizing audio (${partsCount} parts in parallel)...`
            : `Synthesizing audio...`;
        this.setLoadingState(true, `${loadLabel} (0s)`);
        this.notifyStateChange('loading', { cost: ttsCost, chars: cleanText.length });

        clearInterval(this.synthesisTimer);
        this.synthesisTimer = setInterval(() => {
            elapsed++;
            this.setLoadingState(true, `${loadLabel} (${elapsed}s)`);
        }, 1000);

        // Setup abort controller
        this.abortController = new AbortController();

        try {
            let blobs = [];

            if (partsCount === 1) {
                // Single request for short text
                const result = await veniceAPI.generateSpeech({
                    text: chunks[0],
                    voice: this.activeVoice,
                    model,
                    signal: this.abortController.signal,
                    speed: 1
                });
                blobs = [result.blob];
            } else {
                // High-speed parallel synthesis on Venice GPU workers
                const promises = chunks.map(chunk =>
                    veniceAPI.generateSpeech({
                        text: chunk,
                        voice: this.activeVoice,
                        model,
                        signal: this.abortController.signal,
                        speed: 1
                    }).then(r => r.blob)
                );
                blobs = await Promise.all(promises);
            }

            // Finished fetching all parts - decode and assemble seamless audio track
            this.setLoadingState(true, 'Assembling audio track...');
            const merged = await mergeAudioBlobs(blobs);

            clearInterval(this.synthesisTimer);
            this.synthesisTimer = null;
            this.setLoadingState(false);

            // Create single unified audio track
            this.masterBlob = merged.wavBlob;
            this.masterMp3Blob = merged.mp3Blob;
            this.masterUrl = URL.createObjectURL(this.masterBlob);
            this.currentAudio = new Audio(this.masterUrl);
            this.currentAudio.playbackRate = this.playbackSpeed;
            this.currentAudio.volume = this.volume;
            this.currentAudio.muted = this.isMuted;

            this.statusTextEl.textContent = 'Playing response';

            this.currentAudio.onloadedmetadata = () => {
                const dur = this.currentAudio.duration || merged.duration;
                if (!isNaN(dur) && isFinite(dur) && dur > 0) {
                    this.timeTotalEl.textContent = this.formatTime(dur);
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
            this.statusTextEl.textContent = 'Playback failed';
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
            this.currentAudio.playbackRate = this.playbackSpeed;
            this.currentAudio.play().then(() => {
                this.isPlaying = true;
                this.updatePlayPauseUI();
                this.notifyStateChange('playing');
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

        // Update ElevenReader-style Sentence Highlighting
        if (this.highlightItems.length > 0 && this.totalHighlightChars > 0) {
            const ratio = Math.max(0, Math.min(1, current / duration));
            const charPos = ratio * this.totalHighlightChars;
            const activeIdx = this.highlightItems.findIndex(item => charPos >= item.start && charPos <= item.end);

            if (activeIdx !== -1 && activeIdx !== this.currentHighlightIdx) {
                // Remove previous highlight
                if (this.currentHighlightIdx >= 0 && this.highlightItems[this.currentHighlightIdx]) {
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
    }

    /**
     * Toggle loading state in player bar
     */
    setLoadingState(isLoading, message = 'Synthesizing audio...') {
        this.isLoading = isLoading;
        if (isLoading) {
            this.loadingBarEl.classList.remove('hidden');
            this.loadingMsgEl.textContent = message;
            this.statusTextEl.textContent = 'Synthesizing...';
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
        this.statusTextEl.textContent = 'Finished';
        this.clearHighlighting();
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

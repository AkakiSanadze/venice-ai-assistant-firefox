import { DocumentReader } from './document-reader.js';
import { veniceAPI } from '../api/venice.js';
import { estimateTokens } from '../utils/tokens.js';

export const PageReader = {
    // Memory cache for extracted transcripts by YouTube video ID
    transcriptCache: new Map(),
    // Memory cache for parsed PDF tabs by tab URL
    pdfCache: new Map(),
    // In-flight extraction promises to prevent duplicate concurrent extractions
    inFlightExtractions: new Map(),

    _setBoundedCache(map, key, val, max = 20) {
        if (!map || !key) return;
        if (map.has(key)) {
            map.delete(key);
        } else if (map.size >= max) {
            const oldestKey = map.keys().next().value;
            if (oldestKey !== undefined) map.delete(oldestKey);
        }
        map.set(key, val);
    },

    /**
     * Helper to determine if a URL or Title represents a PDF file
     */
    isPdfUrl(url = '', title = '') {
        if (!url && !title) return false;
        try {
            const u = new URL(url);
            const path = u.pathname.toLowerCase();
            if (path.endsWith('.pdf') || path.includes('.pdf/')) return true;
            if (u.search.toLowerCase().includes('.pdf')) return true;
        } catch (_) {}
        if (url.toLowerCase().endsWith('.pdf')) return true;
        if (title && title.toLowerCase().endsWith('.pdf')) return true;
        return false;
    },

    /**
     * Helper to extract YouTube video ID from URL (watch, shorts, live, youtu.be)
     */
    getYouTubeVideoId(url = '') {
        if (!url) return null;
        try {
            const u = new URL(url);
            if (u.searchParams.has('v')) {
                return u.searchParams.get('v');
            }
            if (u.hostname === 'youtu.be') {
                return u.pathname.slice(1).split('/')[0] || null;
            }
            if (u.pathname.startsWith('/shorts/')) {
                return u.pathname.split('/shorts/')[1].split('/')[0].split('?')[0] || null;
            }
            if (u.pathname.startsWith('/live/')) {
                return u.pathname.split('/live/')[1].split('/')[0].split('?')[0] || null;
            }
            return null;
        } catch (e) {
            return null;
        }
    },

    /**
     * Get information about the currently active tab
     */
    async getActiveTab() {
        return new Promise((resolve) => {
            if (typeof chrome === 'undefined' || !chrome.tabs) {
                resolve(null);
                return;
            }

            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                if (tabs && tabs[0]) {
                    resolve(tabs[0]);
                } else {
                    resolve(null);
                }
            });
        });
    },

    /**
     * Identify page type from URL and title
     */
    detectPageType(url = '', title = '') {
        if (this.isPdfUrl(url, title)) {
            return 'pdf';
        }
        try {
            const u = new URL(url);
            if ((u.hostname.includes('youtube.com') || u.hostname === 'youtu.be') && (u.searchParams.has('v') || u.pathname.startsWith('/shorts/') || u.pathname.startsWith('/live/') || u.hostname === 'youtu.be')) {
                return 'youtube';
            }
            if (u.hostname.includes('github.com')) {
                return 'github';
            }
            if (u.hostname.includes('twitter.com') || u.hostname.includes('x.com')) {
                return 'twitter';
            }
            if (u.hostname.includes('tiktok.com')) {
                return 'tiktok';
            }
            if (u.hostname.includes('facebook.com')) {
                return 'facebook';
            }
            if (url.startsWith('chrome://') || url.startsWith('chrome-extension://') || url.startsWith('moz-extension://') || url.startsWith('about:') || url.startsWith('resource://') || url.startsWith('view-source:')) {
                return 'internal';
            }
            return 'webpage';
        } catch (e) {
            return 'unknown';
        }
    },

    /**
     * Extract text from a browser tab containing a PDF document
     */
    async extractPdfTab(tab, options = {}) {
        if (!tab || !tab.url) {
            return { available: false, type: 'pdf', reason: 'Invalid tab' };
        }

        if (options.forceRefresh) {
            this.pdfCache.delete(tab.url);
        }

        // 1. Cache hit check (0ms return on tab re-activation)
        if (!options.forceRefresh && this.pdfCache.has(tab.url)) {
            const cached = this.pdfCache.get(tab.url);
            return {
                available: true,
                tabId: tab.id,
                type: 'pdf',
                title: cached.title || tab.title,
                url: tab.url,
                content: cached.content,
                tokenEstimate: cached.tokenEstimate,
                summary: cached.summary
            };
        }

        // 2. Check local file:// permissions if tab is on file system
        if (tab.url.startsWith('file://')) {
            const isAllowed = await new Promise((resolve) => {
                if (typeof chrome !== 'undefined' && chrome.extension?.isAllowedFileSchemeAccess) {
                    chrome.extension.isAllowedFileSchemeAccess(resolve);
                } else {
                    resolve(false);
                }
            });

            if (!isAllowed) {
                return {
                    available: false,
                    tabId: tab.id,
                    type: 'pdf',
                    title: tab.title || 'Local PDF',
                    url: tab.url,
                    reason: 'Local file:// access not enabled. Enable "Allow access to file URLs" in chrome://extensions or drag-and-drop the PDF into chat.'
                };
            }
        }

        try {
            const fallbackName = tab.title || 'document.pdf';
            const parsed = await DocumentReader.readPDFFromUrl(tab.url, fallbackName);

            const summary = `📄 PDF: ${this.truncate(parsed.name, 35)} (${parsed.pages} pgs, ~${this.formatTokens(parsed.tokenEstimate)})`;
            const result = {
                available: true,
                tabId: tab.id,
                type: 'pdf',
                title: parsed.name,
                url: tab.url,
                content: parsed.text,
                tokenEstimate: parsed.tokenEstimate,
                summary
            };

            // Cache result for quick tab switching (LRU max 20)
            this._setBoundedCache(this.pdfCache, tab.url, {
                title: parsed.name,
                content: parsed.text,
                pages: parsed.pages,
                tokenEstimate: parsed.tokenEstimate,
                summary,
                timestamp: Date.now()
            });

            return result;
        } catch (err) {
            console.warn('[PageReader] PDF extraction failed:', err);
            return {
                available: false,
                tabId: tab.id,
                type: 'pdf',
                title: tab.title,
                url: tab.url,
                reason: `Failed to load PDF tab: ${err.message}`
            };
        }
    },

    /**
     * Helper to format YouTube content combining transcript and top audience comments
     */
    formatYouTubeContent(title, transcript, comments = []) {
        let content = `[YouTube Title]: ${title}\n\n[Transcript]:\n${transcript}`;
        if (comments && comments.length > 0) {
            content += `\n\n[Top Comments & Audience Reactions (${comments.length})]:\n` +
                comments.slice(0, 15).map((c, i) => `${i + 1}. ${c.author} (${c.likes} likes): "${c.text.slice(0, 300)}"`).join('\n');
        }
        return content;
    },

    /**
     * Extract top YouTube comments via InnerTube continuation or DOM
     */
    async extractYouTubeComments(tabId) {
        if (typeof chrome === 'undefined' || !chrome.scripting || !chrome.scripting.executeScript) {
            return [];
        }
        try {
            const results = await chrome.scripting.executeScript({
                target: { tabId },
                world: 'MAIN',
                func: async () => {
                    let comments = [];
                    try {
                        const win = (typeof window.wrappedJSObject !== 'undefined') ? window.wrappedJSObject : window;
                        let commentsToken = null;
                        const contents = (win.ytInitialData || window.ytInitialData)?.contents?.twoColumnWatchNextResults?.results?.results?.contents;
                        if (Array.isArray(contents)) {
                            for (const item of contents) {
                                const itemSec = item?.itemSectionRenderer;
                                if (itemSec?.sectionIdentifier === 'comment-item-section' || itemSec?.targetId === 'comments-section') {
                                    const contItem = itemSec?.contents?.find(c => c?.continuationItemRenderer);
                                    commentsToken = contItem?.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
                                    if (commentsToken) break;
                                }
                            }
                        }

                        const ytcfgObj = win.ytcfg || window.ytcfg;
                        const apiKey = ytcfgObj?.get?.('INNERTUBE_API_KEY');
                        const context = ytcfgObj?.get?.('INNERTUBE_CONTEXT');

                        if (commentsToken && apiKey && context) {
                            const cResp = await fetch(`https://www.youtube.com/youtubei/v1/next?key=${apiKey}`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ context, continuation: commentsToken })
                            });
                            if (cResp.ok) {
                                const cJson = await cResp.json();
                                const endpoints = cJson?.onResponseReceivedEndpoints || [];
                                for (const ep of endpoints) {
                                    const items = ep?.reloadContinuationItemsCommand?.continuationItems || ep?.appendContinuationItemsAction?.continuationItems || [];
                                    for (const it of items) {
                                        const cRenderer = it?.commentThreadRenderer?.comment?.commentRenderer;
                                        if (cRenderer) {
                                            const author = cRenderer.authorText?.simpleText || '@User';
                                            const text = cRenderer.contentText?.runs?.map(r => r.text).join('') || '';
                                            const likes = cRenderer.voteCount?.simpleText || '0';
                                            if (text.trim()) {
                                                comments.push({ author, text: text.trim(), likes });
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    } catch (_) {}

                    if (comments.length === 0) {
                        try {
                            const commentThreads = document.querySelectorAll('ytd-comment-thread-renderer, ytd-comment-view-model');
                            commentThreads.forEach((node, idx) => {
                                if (idx >= 20) return;
                                const author = node.querySelector('#author-text, a[href^="/@"]')?.textContent?.trim() || '@User';
                                const text = node.querySelector('#content-text, yt-attributed-string#content-text, [class*="content-text"]')?.textContent?.trim() || '';
                                const likes = node.querySelector('#vote-count-middle, [aria-label*="likes"]')?.textContent?.trim() || '0';
                                if (text) {
                                    comments.push({ author, text, likes });
                                }
                            });
                        } catch (_) {}
                    }
                    return comments;
                }
            });
            return results?.[0]?.result || [];
        } catch (e) {
            console.warn('[PageReader] extractYouTubeComments error:', e);
            return [];
        }
    },

    /**
     * Ultra-fast YouTube transcript extractor (adapted from proven Antigravity MAIN-world architecture).
     * Works seamlessly on both active tabs and background/multi-tabs!
     * Tier 1: Direct MAIN world caption tracks + fetch (<200ms)
     * Tier 2: Visible DOM transcript scrape (0ms)
     * Tier 3: DOM button click & fast poll (<1.5s)
     */
    async extractYouTubeTranscript(tabId, url, fallbackTitle = '', options = {}) {
        const videoId = this.getYouTubeVideoId(url);
        if (options.forceRefresh && videoId) {
            this.transcriptCache.delete(videoId);
            this.inFlightExtractions.delete(videoId);
        }

        if (videoId && !options.forceRefresh && this.transcriptCache.has(videoId)) {
            const cached = this.transcriptCache.get(videoId);
            console.log('[PageReader] Instant transcript cache HIT for video:', videoId);
            return {
                available: true,
                tabId,
                type: 'youtube',
                title: cached.title || fallbackTitle,
                url,
                content: cached.content,
                transcript: cached.transcript,
                comments: cached.comments || [],
                tokenEstimate: cached.tokenEstimate,
                hasTranscript: true,
                summary: `📺 YouTube: ${this.truncate(cached.title || fallbackTitle, 35)} (~${this.formatTokens(cached.tokenEstimate)})`
            };
        }

        // Shared in-flight promise to prevent duplicate concurrent requests
        if (videoId && !options.forceRefresh && this.inFlightExtractions.has(videoId)) {
            console.log('[PageReader] Reusing in-flight extraction promise for video:', videoId);
            return await this.inFlightExtractions.get(videoId);
        }

        const extractPromise = (async () => {
            try {
                // Tier 1: Direct MAIN world execution (reads playerResponse in page context & fetches timedtext directly)
                if (typeof chrome !== 'undefined' && chrome.scripting && chrome.scripting.executeScript) {
                    try {
                        const tier1Results = await chrome.scripting.executeScript({
                            target: { tabId },
                            world: 'MAIN',
                            func: async (targetVid) => {
                                try {
                                    // 1. Get player response object strictly matching targetVid (prevents stale playerResponse from SPA video transitions)
                                    let playerRes = null;
                                    const moviePlayer = document.querySelector('#movie_player');
                                    if (moviePlayer && typeof moviePlayer.getPlayerResponse === 'function') {
                                        try {
                                            const liveResp = moviePlayer.getPlayerResponse();
                                            if (liveResp && (!targetVid || liveResp.videoDetails?.videoId === targetVid)) {
                                                playerRes = liveResp;
                                            }
                                        } catch (_) {}
                                    }
                                    if (!playerRes && window.ytInitialPlayerResponse) {
                                        if (!targetVid || window.ytInitialPlayerResponse.videoDetails?.videoId === targetVid) {
                                            playerRes = window.ytInitialPlayerResponse;
                                        }
                                    }

                                    const videoTitle = playerRes?.videoDetails?.title || document.title || 'YouTube Video';
                                    const captionTracks = playerRes?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];

                                    if (captionTracks.length > 0) {
                                        // Prioritize: 1. Georgian, 2. English, 3. First available
                                        const selectedTrack = captionTracks.find(t => t.languageCode === 'ka' || t.languageCode === 'ka-GE')
                                            || captionTracks.find(t => t.languageCode === 'en' || (t.name && (t.name.simpleText || '').toLowerCase().includes('english')))
                                            || captionTracks[0];

                                        if (selectedTrack && selectedTrack.baseUrl) {
                                            const resp = await fetch(selectedTrack.baseUrl);
                                            const rawText = await resp.text();

                                            if (rawText && rawText.length > 20) {
                                                // Support JSON3 timedtext format if returned
                                                if (rawText.trim().startsWith('{')) {
                                                    try {
                                                        const parsedJson = JSON.parse(rawText);
                                                        if (parsedJson.events && Array.isArray(parsedJson.events)) {
                                                            const lines = [];
                                                            for (const ev of parsedJson.events) {
                                                                if (ev.segs && Array.isArray(ev.segs)) {
                                                                    const text = ev.segs.map(s => s.utf8 || '').join('').trim();
                                                                    if (text) {
                                                                        const secTotal = Math.floor((ev.tStartMs || 0) / 1000);
                                                                        const m = Math.floor(secTotal / 60);
                                                                        const s = secTotal % 60;
                                                                        lines.push(`[${m}:${s.toString().padStart(2, '0')}] ${text}`);
                                                                    }
                                                                }
                                                            }
                                                            if (lines.length > 0) {
                                                                return {
                                                                    success: true,
                                                                    transcript: lines.join('\n'),
                                                                    title: videoTitle,
                                                                    trackLang: selectedTrack.languageCode || 'unknown'
                                                                };
                                                            }
                                                        }
                                                    } catch (_) {}
                                                }

                                                // Parse XML timedtext
                                                const parser = new DOMParser();
                                                const xmlDoc = parser.parseFromString(rawText, 'text/xml');
                                                const textNodes = xmlDoc.querySelectorAll('text, p');

                                                if (textNodes.length > 0) {
                                                    const lines = [];
                                                    textNodes.forEach(node => {
                                                        const startAttr = node.getAttribute('start') || node.getAttribute('t');
                                                        let txt = node.textContent || '';
                                                        txt = txt
                                                            .replace(/&amp;/g, '&')
                                                            .replace(/&lt;/g, '<')
                                                            .replace(/&gt;/g, '>')
                                                            .replace(/&#39;/g, "'")
                                                            .replace(/&quot;/g, '"')
                                                            .trim();

                                                        if (txt) {
                                                            if (startAttr) {
                                                                let secTotal = 0;
                                                                if (node.getAttribute('start')) {
                                                                    secTotal = Math.floor(parseFloat(startAttr));
                                                                } else {
                                                                    secTotal = Math.floor(parseInt(startAttr, 10) / 1000);
                                                                }
                                                                const m = Math.floor(secTotal / 60);
                                                                const s = secTotal % 60;
                                                                lines.push(`[${m}:${s.toString().padStart(2, '0')}] ${txt}`);
                                                            } else {
                                                                lines.push(txt);
                                                            }
                                                        }
                                                    });

                                                    if (lines.length > 0) {
                                                        return {
                                                            success: true,
                                                            transcript: lines.join('\n'),
                                                            title: videoTitle,
                                                            trackLang: selectedTrack.languageCode || 'unknown'
                                                        };
                                                    }
                                                }
                                            }
                                        }
                                    }
                                } catch (e) {
                                    return { success: false, error: e.message };
                                }
                                return null;
                            },
                            args: [videoId]
                        });

                        if (tier1Results?.[0]?.result?.success && tier1Results[0].result.transcript) {
                            const data = tier1Results[0].result;
                            const title = data.title || fallbackTitle;
                            const comments = await this.extractYouTubeComments(tabId);
                            const content = this.formatYouTubeContent(title, data.transcript, comments);
                            const tokenEstimate = estimateTokens(content);
                            const result = {
                                available: true,
                                tabId,
                                type: 'youtube',
                                title,
                                url,
                                content,
                                transcript: data.transcript,
                                comments,
                                tokenEstimate,
                                hasTranscript: true,
                                summary: `📺 YouTube: ${this.truncate(title, 35)} (~${this.formatTokens(tokenEstimate)})`
                            };

                            if (videoId) {
                                this._setBoundedCache(this.transcriptCache, videoId, {
                                    title,
                                    content,
                                    transcript: data.transcript,
                                    comments,
                                    tokenEstimate,
                                    timestamp: Date.now()
                                });
                            }
                            console.log('[PageReader] Ultra-fast Tier 1 transcript extraction success for:', videoId);
                            return result;
                        }
                    } catch (tier1Err) {
                        console.warn('[PageReader] Tier 1 MAIN world timedtext extraction skipped/failed:', tier1Err);
                    }
                }

                // Tier 2: Check visible DOM transcript segments (fast scrape)
                if (typeof chrome !== 'undefined' && chrome.scripting && chrome.scripting.executeScript) {
                    try {
                        const tier2Results = await chrome.scripting.executeScript({
                            target: { tabId },
                            world: 'MAIN',
                            func: () => {
                                const newSegments = document.querySelectorAll('transcript-segment-view-model');
                                if (newSegments.length > 0) {
                                    const lines = [];
                                    newSegments.forEach(s => {
                                        const timeEl = s.querySelector('.segment-timestamp, [class*="timestamp"]') || s.querySelector('.yt-core-attributed-string--link-inherit-color');
                                        const textEl = s.querySelector('.segment-text, [class*="segment-text"]') || s.querySelector('.yt-core-attributed-string:not(.yt-core-attributed-string--link-inherit-color)') || s;
                                        const time = timeEl ? timeEl.textContent.trim() : '';
                                        const text = textEl ? textEl.textContent.trim() : s.textContent.trim();
                                        if (text) {
                                            if (time && !text.startsWith(time)) {
                                                lines.push(`[${time}] ${text}`);
                                            } else {
                                                lines.push(text);
                                            }
                                        }
                                    });
                                    if (lines.length > 0) return { success: true, transcript: lines.join('\n'), title: document.title };
                                }

                                const oldSegments = document.querySelectorAll('ytd-transcript-segment-renderer');
                                if (oldSegments.length > 0) {
                                    const lines = [];
                                    oldSegments.forEach(s => {
                                        const textEl = s.querySelector('yt-formatted-string.segment-text') || s.querySelector('.segment-text') || s;
                                        const t = textEl.textContent.trim();
                                        if (t) lines.push(t);
                                    });
                                    if (lines.length > 0) return { success: true, transcript: lines.join('\n'), title: document.title };
                                }

                                const panel = document.querySelector('ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]');
                                if (panel && panel.innerText && panel.innerText.trim().length > 50) {
                                    const cleaned = panel.innerText.split('\n')
                                        .filter(l => !/^\s*(Transcript|Search transcript|Follow along|სუბტიტრები|ტრანსკრიპტი)\s*$/i.test(l))
                                        .map(l => l.trim())
                                        .filter(Boolean)
                                        .join('\n');
                                    if (cleaned.length > 50) return { success: true, transcript: cleaned, title: document.title };
                                }
                                return null;
                            }
                        });

                        if (tier2Results?.[0]?.result?.success && tier2Results[0].result.transcript) {
                            const data = tier2Results[0].result;
                            const title = data.title || fallbackTitle;
                            const comments = await this.extractYouTubeComments(tabId);
                            const content = this.formatYouTubeContent(title, data.transcript, comments);
                            const tokenEstimate = estimateTokens(content);
                            const result = {
                                available: true,
                                tabId,
                                type: 'youtube',
                                title,
                                url,
                                content,
                                transcript: data.transcript,
                                comments,
                                tokenEstimate,
                                hasTranscript: true,
                                summary: `📺 YouTube: ${this.truncate(title, 35)} (~${this.formatTokens(tokenEstimate)})`
                            };
                            if (videoId) {
                                this._setBoundedCache(this.transcriptCache, videoId, {
                                    title,
                                    content,
                                    transcript: data.transcript,
                                    comments,
                                    tokenEstimate,
                                    timestamp: Date.now()
                                });
                            }
                            return result;
                        }
                    } catch (tier2Err) {
                        console.warn('[PageReader] Tier 2 DOM check skipped/failed:', tier2Err);
                    }
                }

                // Tier 3: Async UI description expansion, button click & fast poll (<2.5s total)
                if (typeof chrome !== 'undefined' && chrome.scripting && chrome.scripting.executeScript) {
                    try {
                        const tier3Results = await chrome.scripting.executeScript({
                            target: { tabId },
                            world: 'MAIN',
                            func: async () => {
                                const sleep = (ms) => new Promise(r => setTimeout(r, ms));
                                const extractVisibleSegments = () => {
                                    const newSegs = document.querySelectorAll('transcript-segment-view-model');
                                    if (newSegs.length > 0) {
                                        const lines = [];
                                        newSegs.forEach(s => {
                                            const timeEl = s.querySelector('.segment-timestamp, [class*="timestamp"]') || s.querySelector('.yt-core-attributed-string--link-inherit-color');
                                            const textEl = s.querySelector('.segment-text, [class*="segment-text"]') || s.querySelector('.yt-core-attributed-string:not(.yt-core-attributed-string--link-inherit-color)') || s;
                                            const time = timeEl ? timeEl.textContent.trim() : '';
                                            const text = textEl ? textEl.textContent.trim() : s.textContent.trim();
                                            if (text) {
                                                if (time && !text.startsWith(time)) {
                                                    lines.push(`[${time}] ${text}`);
                                                } else {
                                                    lines.push(text);
                                                }
                                            }
                                        });
                                        if (lines.length > 0) return lines.join('\n');
                                    }

                                    const oldSegs = document.querySelectorAll('ytd-transcript-segment-renderer');
                                    if (oldSegs.length > 0) {
                                        const lines = [];
                                        oldSegs.forEach(s => {
                                            const textEl = s.querySelector('yt-formatted-string.segment-text') || s.querySelector('.segment-text') || s;
                                            const t = textEl.textContent.trim();
                                            if (t) lines.push(t);
                                        });
                                        if (lines.length > 0) return lines.join('\n');
                                    }

                                    const panel = document.querySelector('ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]');
                                    if (panel && panel.innerText && panel.innerText.trim().length > 50) {
                                        const cleaned = panel.innerText.split('\n')
                                            .filter(l => !/^\s*(Transcript|Search transcript|Follow along|სუბტიტრები|ტრანსკრიპტი)\s*$/i.test(l))
                                            .map(l => l.trim())
                                            .filter(Boolean)
                                            .join('\n');
                                        if (cleaned.length > 50) return cleaned;
                                    }
                                    return null;
                                };

                                // Check if already open
                                let segs = extractVisibleSegments();
                                if (segs) return { success: true, transcript: segs, title: document.title };

                                // 1. Expand description first so that transcript buttons become rendered and visible
                                const expandSelectors = [
                                    '#description-inline-expander #expand',
                                    'tp-yt-paper-button#expand',
                                    'ytd-text-inline-expander #expand',
                                    '#expand.ytd-text-inline-expander',
                                    'button#expand',
                                    '[id="expand"]'
                                ];
                                for (const sel of expandSelectors) {
                                    const btn = document.querySelector(sel);
                                    if (btn && btn.offsetParent !== null) {
                                        btn.click();
                                        break;
                                    }
                                }

                                await sleep(200);

                                // 2. Find and click transcript button
                                const transcriptSelectors = [
                                    'ytd-video-description-transcript-section-renderer button',
                                    'button[aria-label*="transcript" i]',
                                    'button[aria-label*="ტრანსკრიპტ" i]',
                                    'button[aria-label*="სუბტიტრ" i]',
                                    'button[aria-label*="расшифровка" i]'
                                ];
                                let clicked = false;
                                for (const sel of transcriptSelectors) {
                                    const btn = document.querySelector(sel);
                                    if (btn) {
                                        btn.click();
                                        clicked = true;
                                        break;
                                    }
                                }

                                if (!clicked) {
                                    const allButtons = document.querySelectorAll('button, ytd-button-renderer button');
                                    for (const btn of allButtons) {
                                        const t = (btn.textContent || '').toLowerCase();
                                        const a = (btn.getAttribute('aria-label') || '').toLowerCase();
                                        if (
                                            t.includes('show transcript') ||
                                            t.includes('transcript') ||
                                            t.includes('ტრანსკრიპტ') ||
                                            t.includes('სუბტიტრ') ||
                                            t.includes('расшифровка') ||
                                            a.includes('transcript') ||
                                            a.includes('ტრანსკრიპტ') ||
                                            a.includes('სუბტიტრ')
                                        ) {
                                            btn.click();
                                            clicked = true;
                                            break;
                                        }
                                    }
                                }

                                // 3. Poll for segments up to ~2.5 seconds
                                for (let i = 0; i < 7; i++) {
                                    await sleep(350);
                                    segs = extractVisibleSegments();
                                    if (segs && segs.length > 30) {
                                        return { success: true, transcript: segs, title: document.title };
                                    }
                                }

                                return null;
                            }
                        });

                        if (tier3Results?.[0]?.result?.success && tier3Results[0].result.transcript) {
                            const data = tier3Results[0].result;
                            const title = data.title || fallbackTitle;
                            const comments = await this.extractYouTubeComments(tabId);
                            const content = this.formatYouTubeContent(title, data.transcript, comments);
                            const tokenEstimate = estimateTokens(content);
                            const result = {
                                available: true,
                                tabId,
                                type: 'youtube',
                                title,
                                url,
                                content,
                                transcript: data.transcript,
                                comments,
                                tokenEstimate,
                                hasTranscript: true,
                                summary: `📺 YouTube: ${this.truncate(title, 35)} (~${this.formatTokens(tokenEstimate)})`
                            };
                            if (videoId) {
                                this._setBoundedCache(this.transcriptCache, videoId, {
                                    title,
                                    content,
                                    transcript: data.transcript,
                                    comments,
                                    tokenEstimate,
                                    timestamp: Date.now()
                                });
                            }
                            console.log('[PageReader] Tier 3 button click poll succeeded for:', videoId);
                            return result;
                        }
                    } catch (tier3Err) {
                        console.warn('[PageReader] Tier 3 button click poll failed:', tier3Err);
                    }
                }

                // Fallback: If transcript is unavailable on this video, extract page metadata/description + comments
                try {
                    const pageResp = await this.sendMessageToTab(tabId, { action: 'getPageContent' });
                    if (pageResp && pageResp.content) {
                        const comments = await this.extractYouTubeComments(tabId);
                        let finalContent = pageResp.content;
                        if (comments && comments.length > 0) {
                            finalContent += `\n\n[Top Comments & Audience Reactions (${comments.length})]:\n` +
                                comments.slice(0, 15).map((c, i) => `${i + 1}. ${c.author} (${c.likes} likes): "${c.text.slice(0, 300)}"`).join('\n');
                        }
                        const tokenEstimate = estimateTokens(finalContent);
                        return {
                            available: true,
                            tabId,
                            type: 'youtube',
                            title: pageResp.title || fallbackTitle,
                            url,
                            content: finalContent,
                            comments,
                            tokenEstimate,
                            hasTranscript: false,
                            summary: `📺 YouTube: ${this.truncate(pageResp.title || fallbackTitle, 35)} (No transcript)`
                        };
                    }
                } catch (_) {}

                return {
                    available: false,
                    tabId,
                    type: 'youtube',
                    title: fallbackTitle,
                    url,
                    reason: 'Transcript not available for this video'
                };
            } finally {
                if (videoId) {
                    this.inFlightExtractions.delete(videoId);
                }
            }
        })();

        if (videoId) {
            this.inFlightExtractions.set(videoId, extractPromise);
        }

        return await extractPromise;
    },

    /**
     * Extract Twitter/X post and audience comments/replies
     */
    async extractTwitterContext(tabId, url, fallbackTitle = '', options = {}) {
        try {
            const response = await this.sendMessageToTab(tabId, { action: 'getTwitterThread', options: { maxComments: 15 } });
            if (response && response.mainTweet) {
                const { mainTweet, comments = [] } = response;
                const authorStr = mainTweet.user ? `@${mainTweet.user.handle} (${mainTweet.user.name})` : 'Author';
                const metricsStr = mainTweet.stats ?
                    `[Metrics: ${mainTweet.stats.likes || 0} Likes, ${mainTweet.stats.retweets || 0} Retweets, ${mainTweet.stats.replies || 0} Replies]` : '';

                let content = `[X/Twitter Post by ${authorStr}]:\n${mainTweet.text}\n${metricsStr}`;

                const images = mainTweet.media?.images || [];
                if (images.length > 0) {
                    content += `\n\n[Post Images (${images.length})]:\n` +
                        images.map((img, i) => `${i + 1}. ${typeof img === 'object' && img.alt ? img.alt : (img.url || img)}`).join('\n');
                }

                if (comments.length > 0) {
                    content += `\n\n[Top Comments & Replies (${comments.length})]:\n` +
                        comments.map((c, i) => {
                            const cAuthor = c.user?.handle ? `@${c.user.handle}` : '@User';
                            const cLikes = c.stats?.likes ? ` (${c.stats.likes} likes)` : '';
                            return `${i + 1}. ${cAuthor}${cLikes}: "${c.text.slice(0, 300)}"`;
                        }).join('\n');
                }

                const videoInfo = mainTweet.media?.video || null;
                let videoNeedsTranscription = false;

                if (videoInfo && videoInfo.hasVideo) {
                    if (videoInfo.subtitles) {
                        content += `\n\n[X/Twitter Video Subtitles (CC)]:\n${videoInfo.subtitles}`;
                    } else if (videoInfo.mediaUrl) {
                        videoNeedsTranscription = true;
                    }
                }

                const tokenEstimate = estimateTokens(content);
                const title = mainTweet.text ? this.truncate(mainTweet.text, 40) : (fallbackTitle || 'X/Twitter Post');

                return {
                    available: true,
                    tabId,
                    type: 'twitter',
                    title,
                    url,
                    content,
                    comments,
                    images,
                    videoInfo,
                    videoNeedsTranscription,
                    tokenEstimate,
                    hasTranscript: !!(videoInfo?.subtitles),
                    summary: `📱 X/Twitter: ${this.truncate(title, 35)} (~${this.formatTokens(tokenEstimate)})`
                };
            }
        } catch (threadErr) {
            console.warn('[PageReader] getTwitterThread failed, attempting generic twitter extraction:', threadErr);
        }

        // Fallback: try standard getPageContent which now also extracts tweet and comments
        try {
            const pageResp = await this.sendMessageToTab(tabId, { action: 'getPageContent' });
            if (pageResp && pageResp.content) {
                const tokenEstimate = estimateTokens(pageResp.content);
                return {
                    available: true,
                    tabId,
                    type: 'twitter',
                    title: pageResp.title || fallbackTitle,
                    url: pageResp.url || url,
                    content: pageResp.content,
                    tokenEstimate,
                    hasTranscript: false,
                    summary: `📱 X/Twitter: ${this.truncate(pageResp.title || fallbackTitle, 35)} (~${this.formatTokens(tokenEstimate)})`
                };
            }
        } catch (_) {}

        return {
            available: false,
            type: 'twitter',
            title: fallbackTitle,
            url,
            reason: 'Could not extract Twitter content'
        };
    },

    /**
     * Parse WebVTT or JSON subtitles into readable timestamped text
     */
    parseWebVTT(vttText = '') {
        if (!vttText) return '';
        // Check if JSON format
        if (vttText.trim().startsWith('{') || vttText.trim().startsWith('[')) {
            try {
                const parsed = JSON.parse(vttText);
                const list = Array.isArray(parsed) ? parsed : (parsed.body || parsed.utterances || []);
                if (list.length > 0) {
                    return list.map(item => {
                        const start = (item.start_time || item.start || 0) / (item.start_time > 1000 ? 1000 : 1);
                        const m = Math.floor(start / 60);
                        const s = Math.floor(start % 60);
                        return `[${m}:${s.toString().padStart(2, '0')}] ${item.text || item.lines || ''}`;
                    }).join('\n');
                }
            } catch (_) {}
        }
        // Standard WebVTT
        const lines = vttText.split(/\r?\n/);
        const result = [];
        let currentTime = '';
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed === 'WEBVTT' || /^\d+$/.test(trimmed)) continue;
            const timeMatch = trimmed.match(/^(\d{2}:)?(\d{2}):(\d{2})[.,]\d{3}\s*-->/);
            if (timeMatch) {
                const m = timeMatch[2] || '00';
                const s = timeMatch[3] || '00';
                currentTime = `[${m}:${s}]`;
            } else if (currentTime && !trimmed.startsWith('NOTE') && !trimmed.startsWith('STYLE')) {
                result.push(`${currentTime} ${trimmed.replace(/<[^>]+>/g, '')}`);
                currentTime = '';
            }
        }
        return result.join('\n');
    },

    /**
     * Extract TikTok video caption, subtitles, metrics and comments
     */
    async extractTikTokContext(tabId, url, fallbackTitle = '', options = {}) {
        try {
            const response = await this.sendMessageToTab(tabId, { action: 'getTikTokData' });
            if (response && response.data) {
                const tt = response.data;
                const authorStr = tt.handle ? `@${tt.handle} (${tt.creator || 'Creator'})` : (tt.creator || 'TikTok Creator');
                let metricsStr = '';
                if (tt.metrics && (tt.metrics.likes || tt.metrics.comments)) {
                    metricsStr = `[Metrics: ${tt.metrics.likes || 0} Likes, ${tt.metrics.comments || 0} Comments, ${tt.metrics.shares || 0} Shares]`;
                }

                let content = `[TikTok Video by ${authorStr}]:\nCaption: ${tt.desc || fallbackTitle || 'No caption'}\n${metricsStr}`;

                // Check for subtitles
                let subtitles = tt.subtitles || '';
                if (!subtitles && tt.subtitlesUrl) {
                    try {
                        const subResp = await fetch(tt.subtitlesUrl);
                        if (subResp.ok) {
                            const subText = await subResp.text();
                            subtitles = this.parseWebVTT(subText);
                        }
                    } catch (subErr) {
                        console.warn('[PageReader] Failed to fetch TikTok subtitle URL:', subErr);
                    }
                }

                let videoNeedsTranscription = false;
                const videoInfo = {
                    hasVideo: true,
                    duration: tt.duration || 0,
                    mediaUrl: tt.mediaUrl || null,
                    platform: 'TikTok'
                };

                if (subtitles) {
                    content += `\n\n[TikTok Video Subtitles (CC)]:\n${subtitles}`;
                } else if (tt.mediaUrl) {
                    videoNeedsTranscription = true;
                }

                if (tt.comments && tt.comments.length > 0) {
                    content += `\n\n[Top Comments & Reactions (${tt.comments.length})]:\n` +
                        tt.comments.slice(0, 15).map((c, i) => `${i + 1}. ${c.author} (${c.likes} likes): "${c.text.slice(0, 300)}"`).join('\n');
                }

                const tokenEstimate = estimateTokens(content);
                const title = tt.desc ? this.truncate(tt.desc, 40) : (fallbackTitle || 'TikTok Video');

                return {
                    available: true,
                    tabId,
                    type: 'tiktok',
                    title,
                    url,
                    content,
                    comments: tt.comments || [],
                    videoInfo,
                    videoNeedsTranscription,
                    tokenEstimate,
                    hasTranscript: !!subtitles,
                    summary: `🎵 TikTok: ${this.truncate(title, 35)} (~${this.formatTokens(tokenEstimate)})`
                };
            }
        } catch (ttErr) {
            console.warn('[PageReader] getTikTokData failed, attempting generic extraction:', ttErr);
        }

        // Fallback: try standard getPageContent
        try {
            const pageResp = await this.sendMessageToTab(tabId, { action: 'getPageContent' });
            if (pageResp && pageResp.content) {
                const tokenEstimate = estimateTokens(pageResp.content);
                return {
                    available: true,
                    tabId,
                    type: 'tiktok',
                    title: pageResp.title || fallbackTitle,
                    url: pageResp.url || url,
                    content: pageResp.content,
                    tokenEstimate,
                    hasTranscript: false,
                    summary: `🎵 TikTok: ${this.truncate(pageResp.title || fallbackTitle, 35)} (~${this.formatTokens(tokenEstimate)})`
                };
            }
        } catch (_) {}

        return {
            available: false,
            type: 'tiktok',
            title: fallbackTitle,
            url,
            reason: 'Could not extract TikTok content'
        };
    },

    /**
     * Extract Facebook post, images, metrics, and comments
     */
    async extractFacebookContext(tabId, url, fallbackTitle = '', options = {}) {
        try {
            const response = await this.sendMessageToTab(tabId, { action: 'getFacebookData' });
            if (response && response.data) {
                const fb = response.data;
                const authorStr = fb.authorHandle ? `${fb.author} (${fb.authorHandle})` : (fb.author || 'Facebook User');
                let metricsStr = '';
                if (fb.metrics && (fb.metrics.reactions || fb.metrics.comments || fb.metrics.shares)) {
                    metricsStr = `[Metrics: ${fb.metrics.reactions || 0} Reactions, ${fb.metrics.comments || 0} Comments, ${fb.metrics.shares || 0} Shares]`;
                }

                let content = `[Facebook Post by ${authorStr}]:\n${fb.text || fallbackTitle || 'No text'}\n${metricsStr}`;

                const images = fb.images || [];
                if (images.length > 0) {
                    content += `\n\n[Post Images (${images.length})]:\n` +
                        images.map((img, i) => `${i + 1}. ${typeof img === 'object' && img.alt ? img.alt : (img.url || img)}`).join('\n');
                }

                if (fb.comments && fb.comments.length > 0) {
                    content += `\n\n[Top Comments & Reactions (${fb.comments.length})]:\n` +
                        fb.comments.slice(0, 15).map((c, i) => `${i + 1}. ${c.author} (${c.likes} likes): "${c.text.slice(0, 300)}"`).join('\n');
                }

                const videoInfo = fb.video || null;
                let videoNeedsTranscription = false;

                if (videoInfo && videoInfo.hasVideo) {
                    if (videoInfo.subtitles) {
                        content += `\n\n[Facebook Video Subtitles (CC)]:\n${videoInfo.subtitles}`;
                    } else if (videoInfo.mediaUrl) {
                        videoNeedsTranscription = true;
                    }
                }

                const tokenEstimate = estimateTokens(content);
                const title = fb.text ? this.truncate(fb.text, 40) : (fallbackTitle || 'Facebook Post');

                return {
                    available: true,
                    tabId,
                    type: 'facebook',
                    title,
                    url,
                    content,
                    comments: fb.comments || [],
                    images,
                    videoInfo,
                    videoNeedsTranscription,
                    tokenEstimate,
                    hasTranscript: !!(videoInfo?.subtitles),
                    summary: `📘 Facebook: ${this.truncate(title, 35)} (~${this.formatTokens(tokenEstimate)})`
                };
            }
        } catch (fbErr) {
            console.warn('[PageReader] getFacebookData failed, attempting generic extraction:', fbErr);
        }

        // Fallback: try standard getPageContent
        try {
            const pageResp = await this.sendMessageToTab(tabId, { action: 'getPageContent' });
            if (pageResp && pageResp.content) {
                const tokenEstimate = estimateTokens(pageResp.content);
                return {
                    available: true,
                    tabId,
                    type: 'facebook',
                    title: pageResp.title || fallbackTitle,
                    url: pageResp.url || url,
                    content: pageResp.content,
                    tokenEstimate,
                    hasTranscript: false,
                    summary: `📘 Facebook: ${this.truncate(pageResp.title || fallbackTitle, 35)} (~${this.formatTokens(tokenEstimate)})`
                };
            }
        } catch (_) {}

        return {
            available: false,
            type: 'facebook',
            title: fallbackTitle,
            url,
            reason: 'Could not extract Facebook content'
        };
    },

    /**
     * Transcribe video stream (Twitter, TikTok, etc.) using Venice ASR API (OpenAI Whisper Large v3)
     * @param {Object} videoInfo - { mediaUrl, duration, platform }
     * @returns {Promise<string>} Formatted transcript with timestamps
     */
    async transcribeMediaVideo(videoInfo) {
        if (!videoInfo || !videoInfo.mediaUrl) {
            throw new Error('No video stream URL found for transcription');
        }

        const platformName = videoInfo.platform || 'Media';
        console.log(`[PageReader] Downloading ${platformName} video stream for transcription:`, videoInfo.mediaUrl);
        const resp = await fetch(videoInfo.mediaUrl);
        if (!resp.ok) {
            throw new Error(`Failed to download ${platformName} video stream (${resp.status})`);
        }
        const blob = await resp.blob();
        const MAX_WHISPER_BYTES = 25 * 1024 * 1024;
        if (blob.size > MAX_WHISPER_BYTES) {
            throw new Error(`${platformName} video stream exceeds 25 MB Whisper limit (${(blob.size / 1024 / 1024).toFixed(1)} MB)`);
        }

        console.log(`[PageReader] Sending ${platformName} video blob to Venice ASR API, size:`, (blob.size / 1024 / 1024).toFixed(2), 'MB');
        const asrResult = await veniceAPI.transcribeAudio(blob, {
            model: 'openai/whisper-large-v3',
            timestamps: true
        });

        if (asrResult && asrResult.timestamps?.segment && asrResult.timestamps.segment.length > 0) {
            return asrResult.timestamps.segment.map(seg => {
                const sec = Math.floor(seg.start || 0);
                const m = Math.floor(sec / 60);
                const s = sec % 60;
                return `[${m}:${s.toString().padStart(2, '0')}] ${seg.text?.trim() || ''}`;
            }).filter(Boolean).join('\n');
        }

        return asrResult?.text?.trim() || '';
    },

    /**
     * Transcribe X/Twitter video using Venice ASR API (backward compatibility alias)
     */
    async transcribeTwitterVideo(videoInfo) {
        return this.transcribeMediaVideo(videoInfo);
    },

    /**
     * Extract context from active tab
     * @param {Object} options
     * @param {boolean} options.autoOpenTranscript
     */
    async extractContext(options = {}) {
        const tab = await this.getActiveTab();
        if (!tab || !tab.id || !tab.url) {
            return { available: false, reason: 'No active tab' };
        }

        const type = this.detectPageType(tab.url, tab.title);
        if (type === 'internal') {
            return {
                available: false,
                type: 'internal',
                title: tab.title,
                url: tab.url,
                reason: 'Cannot read internal browser page'
            };
        }

        if (type === 'pdf') {
            return await this.extractPdfTab(tab, options);
        }

        if (type === 'youtube') {
            return await this.extractYouTubeTranscript(tab.id, tab.url, tab.title, options);
        }

        if (type === 'twitter') {
            return await this.extractTwitterContext(tab.id, tab.url, tab.title, options);
        }

        if (type === 'tiktok') {
            return await this.extractTikTokContext(tab.id, tab.url, tab.title, options);
        }

        if (type === 'facebook') {
            return await this.extractFacebookContext(tab.id, tab.url, tab.title, options);
        }

        // Standard web page extraction
        try {
            const response = await this.sendMessageToTab(tab.id, { action: 'getPageContent' });
            if (response && response.content) {
                const tokenEstimate = estimateTokens(response.content);

                return {
                    available: true,
                    tabId: tab.id,
                    type,
                    title: response.title || tab.title,
                    url: response.url || tab.url,
                    content: response.content,
                    tokenEstimate,
                    hasTranscript: false,
                    summary: `${this.getTypeLabel(type)}: ${this.truncate(tab.title, 40)} (~${this.formatTokens(tokenEstimate)})`
                };
            }
        } catch (err) {
            console.warn('[PageReader] Content script message failed, attempting direct scripting:', err.message);
        }

        // Fallback: inject small script via chrome.scripting
        try {
            const results = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: () => {
                    const clone = document.body.cloneNode(true);
                    const removeSelectors = 'script, style, nav, footer, header, aside, .ads, .ad, iframe';
                    clone.querySelectorAll(removeSelectors).forEach(el => el.remove());
                    return {
                        title: document.title,
                        url: location.href,
                        text: (clone.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40000)
                    };
                }
            });

            if (results && results[0]?.result?.text) {
                const data = results[0].result;
                const tokenEstimate = estimateTokens(data.text);
                return {
                    available: true,
                    tabId: tab.id,
                    type,
                    title: data.title || tab.title,
                    url: data.url || tab.url,
                    content: data.text,
                    tokenEstimate,
                    summary: `${this.getTypeLabel(type)}: ${this.truncate(data.title, 40)} (~${this.formatTokens(tokenEstimate)})`
                };
            }
        } catch (scriptErr) {
            console.warn('[PageReader] Scripting fallback failed:', scriptErr.message);
        }

        return {
            available: false,
            type,
            title: tab.title,
            url: tab.url,
            reason: 'Could not extract page text'
        };
    },

    /**
     * Send message to tab with automatic content-script injection fallback
     */
    sendMessageToTab(tabId, message) {
        return new Promise((resolve, reject) => {
            chrome.tabs.sendMessage(tabId, message, async (response) => {
                if (chrome.runtime.lastError) {
                    const errMsg = chrome.runtime.lastError.message || '';
                    // If content-script is not yet injected into tab, inject it and retry once
                    if (errMsg.includes('Receiving end does not exist') || errMsg.includes('Could not establish connection')) {
                        try {
                            if (chrome.scripting && chrome.scripting.executeScript) {
                                await chrome.scripting.executeScript({
                                    target: { tabId },
                                    files: ['content-script.js']
                                });
                                // Small delay for script initialization
                                await new Promise(r => setTimeout(r, 150));
                                chrome.tabs.sendMessage(tabId, message, (retryResponse) => {
                                    if (chrome.runtime.lastError) {
                                        reject(new Error(chrome.runtime.lastError.message));
                                    } else {
                                        resolve(retryResponse);
                                    }
                                });
                                return;
                            }
                        } catch (injectErr) {
                            reject(new Error(errMsg));
                            return;
                        }
                    }
                    reject(new Error(errMsg));
                } else {
                    resolve(response);
                }
            });
        });
    },

    /**
     * Get all open web and document tabs in current window
     */
    async getOpenTabs() {
        return new Promise((resolve) => {
            if (typeof chrome === 'undefined' || !chrome.tabs) {
                resolve([]);
                return;
            }
            chrome.tabs.query({ currentWindow: true }, (tabs) => {
                const filtered = (tabs || []).filter(t => t.url && (
                    t.url.startsWith('http://') || 
                    t.url.startsWith('https://') || 
                    t.url.startsWith('file://')
                ));
                resolve(filtered);
            });
        });
    },

    /**
     * Extract page content from a specific tab by tab object (including PDF and YouTube tabs)
     */
    async extractTabContent(tab, options = {}) {
        if (!tab || !tab.id) return null;

        const type = this.detectPageType(tab.url, tab.title);

        // Check if tab is a PDF document
        if (type === 'pdf') {
            const pdfContext = await this.extractPdfTab(tab, options);
            if (pdfContext && pdfContext.available && pdfContext.content) {
                return {
                    available: true,
                    tabId: tab.id,
                    type: 'pdf',
                    title: pdfContext.title,
                    url: tab.url,
                    content: pdfContext.content,
                    tokenEstimate: pdfContext.tokenEstimate,
                    summary: pdfContext.summary
                };
            }
        }

        // Check if tab is a YouTube video
        if (type === 'youtube') {
            const ytContext = await this.extractYouTubeTranscript(tab.id, tab.url, tab.title, options);
            if (ytContext && ytContext.available && ytContext.content) {
                return ytContext;
            }
        }

        // Check if tab is a Twitter/X post
        if (type === 'twitter') {
            const twContext = await this.extractTwitterContext(tab.id, tab.url, tab.title, options);
            if (twContext && twContext.available && twContext.content) {
                return twContext;
            }
        }

        // Check if tab is a TikTok video
        if (type === 'tiktok') {
            const ttContext = await this.extractTikTokContext(tab.id, tab.url, tab.title, options);
            if (ttContext && ttContext.available && ttContext.content) {
                return ttContext;
            }
        }

        // Check if tab is a Facebook post
        if (type === 'facebook') {
            const fbContext = await this.extractFacebookContext(tab.id, tab.url, tab.title, options);
            if (fbContext && fbContext.available && fbContext.content) {
                return fbContext;
            }
        }

        try {
            const resp = await this.sendMessageToTab(tab.id, { action: 'getPageContent' });
            if (resp && resp.content) {
                const tokenEstimate = estimateTokens(resp.content);
                return {
                    available: true,
                    tabId: tab.id,
                    type: 'webpage',
                    title: resp.title || tab.title,
                    url: resp.url || tab.url,
                    content: resp.content,
                    tokenEstimate,
                    summary: `🌐 ${this.truncate(resp.title || tab.title, 30)} (~${this.formatTokens(tokenEstimate)})`
                };
            }
        } catch (e) {
            try {
                if (chrome.scripting && chrome.scripting.executeScript) {
                    const results = await chrome.scripting.executeScript({
                        target: { tabId: tab.id },
                        func: () => {
                            const clone = document.body.cloneNode(true);
                            const removeSelectors = 'script, style, nav, footer, header, aside, .ads, .ad, iframe';
                            clone.querySelectorAll(removeSelectors).forEach(el => el.remove());
                            return {
                                title: document.title,
                                url: location.href,
                                text: (clone.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40000)
                            };
                        }
                    });
                    if (results && results[0]?.result?.text) {
                        const data = results[0].result;
                        const tokenEstimate = estimateTokens(data.text);
                        return {
                            available: true,
                            tabId: tab.id,
                            type: 'webpage',
                            title: data.title || tab.title,
                            url: data.url || tab.url,
                            content: data.text,
                            tokenEstimate,
                            summary: `🌐 ${this.truncate(data.title || tab.title, 30)} (~${this.formatTokens(tokenEstimate)})`
                        };
                    }
                }
            } catch (scriptErr) {
                console.warn('[PageReader] Tab extract fallback failed:', scriptErr.message);
            }
        }
        return null;
    },

    getTypeLabel(type) {
        switch (type) {
            case 'pdf': return '📄 PDF';
            case 'youtube': return '📺 YouTube';
            case 'github': return '🐙 GitHub';
            case 'twitter': return '📱 X/Twitter';
            case 'tiktok': return '🎵 TikTok';
            case 'facebook': return '📘 Facebook';
            default: return '📄 Page';
        }
    },

    formatTokens(count) {
        if (count >= 1000) return `${(count / 1000).toFixed(1)}k tokens`;
        return `${count} tokens`;
    },

    truncate(str = '', max = 35) {
        if (!str) return '';
        return str.length > max ? str.substring(0, max) + '...' : str;
    }
};

/**
 * src/context/page-reader.js
 * Inspects active browser tab, automatically determines page type (YouTube, Article, GitHub),
 * and extracts relevant context cleanly.
 */

export const PageReader = {
    // Memory cache for extracted transcripts by YouTube video ID
    transcriptCache: new Map(),
    // In-flight extraction promises to prevent duplicate concurrent extractions
    inFlightExtractions: new Map(),

    /**
     * Helper to extract YouTube video ID from URL
     */
    getYouTubeVideoId(url = '') {
        try {
            const u = new URL(url);
            return u.searchParams.get('v') || null;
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
     * Identify page type from URL
     */
    detectPageType(url = '') {
        try {
            const u = new URL(url);
            if (u.hostname.includes('youtube.com') && u.searchParams.has('v')) {
                return 'youtube';
            }
            if (u.hostname.includes('github.com')) {
                return 'github';
            }
            if (u.hostname.includes('twitter.com') || u.hostname.includes('x.com')) {
                return 'twitter';
            }
            if (url.startsWith('chrome://') || url.startsWith('chrome-extension://') || url.startsWith('moz-extension://') || url.startsWith('about:') || url.startsWith('resource:') || url.startsWith('view-source:')) {
                return 'internal';
            }
            return 'webpage';
        } catch (e) {
            return 'unknown';
        }
    },

    /**
     * Extract context from active tab
     * @param {Object} options
     * @param {boolean} options.autoOpenTranscript - When true on YouTube, opens the transcript panel and reads DOM segments
     */
    async extractContext(options = {}) {
        const { autoOpenTranscript = false } = options;
        const tab = await this.getActiveTab();
        if (!tab || !tab.id || !tab.url) {
            return { available: false, reason: 'No active tab' };
        }

        const type = this.detectPageType(tab.url);
        if (type === 'internal') {
            return {
                available: false,
                type: 'internal',
                title: tab.title,
                url: tab.url,
                reason: 'Cannot read internal browser page'
            };
        }

        const isYouTube = type === 'youtube';
        const videoId = isYouTube ? this.getYouTubeVideoId(tab.url) : null;

        // 1. YouTube Transcript Cache Check: If already cached, return INSTANTLY (0ms)
        if (isYouTube && videoId && this.transcriptCache.has(videoId)) {
            const cached = this.transcriptCache.get(videoId);
            console.log('[PageReader] Instant transcript cache HIT for video:', videoId);
            return {
                available: true,
                tabId: tab.id,
                type,
                title: cached.title || tab.title,
                url: tab.url,
                content: cached.content,
                tokenEstimate: cached.tokenEstimate,
                hasTranscript: true,
                summary: `${this.getTypeLabel(type)}: ${this.truncate(cached.title || tab.title, 40)} (~${this.formatTokens(cached.tokenEstimate)})`
            };
        }

        // 2. YouTube In-Flight Check: If already extracting, share the same Promise
        if (isYouTube && videoId && this.inFlightExtractions.has(videoId)) {
            console.log('[PageReader] Reusing in-flight extraction promise for video:', videoId);
            return await this.inFlightExtractions.get(videoId);
        }

        // Wrap actual extraction in promise to deduplicate concurrent calls
        const extractionPromise = (async () => {
            try {
                // If YouTube and autoOpenTranscript requested (e.g. user gave prompt to analyze video)
                if (isYouTube && autoOpenTranscript) {
                    try {
                        console.log('[PageReader] Auto-opening transcript panel on YouTube page...');
                        const ytResponse = await this.sendMessageToTab(tab.id, { action: 'ensureTranscriptOpenAndGet' });
                        if (ytResponse && ytResponse.transcript) {
                            const content = `[YouTube Title]: ${tab.title}\n\n[Transcript]:\n${ytResponse.transcript}`;
                            const charCount = content.length;
                            const tokenEstimate = Math.ceil(charCount / 4);

                            // Cache for subsequent prompts
                            if (videoId) {
                                this.transcriptCache.set(videoId, {
                                    title: tab.title,
                                    content,
                                    transcript: ytResponse.transcript,
                                    tokenEstimate,
                                    timestamp: Date.now()
                                });
                            }

                            return {
                                available: true,
                                tabId: tab.id,
                                type,
                                title: tab.title,
                                url: tab.url,
                                content,
                                tokenEstimate,
                                hasTranscript: true,
                                summary: `${this.getTypeLabel(type)}: ${this.truncate(tab.title, 40)} (~${this.formatTokens(tokenEstimate)})`
                            };
                        }
                    } catch (ytErr) {
                        console.warn('[PageReader] ensureTranscriptOpenAndGet failed:', ytErr.message);
                    }
                }

                // Standard page content extraction
                const response = await this.sendMessageToTab(tab.id, { action: 'getPageContent' });
                if (response && response.content) {
                    let finalContent = response.content;
                    let hasTranscript = false;

                    // For YouTube, if transcript wasn't already in page content, attempt fetch
                    if (isYouTube) {
                        try {
                            const action = autoOpenTranscript ? 'ensureTranscriptOpenAndGet' : 'getYouTubeTranscript';
                            const ytResponse = await this.sendMessageToTab(tab.id, { action });
                            if (ytResponse && ytResponse.transcript) {
                                finalContent = `[YouTube Title]: ${tab.title}\n\n[Transcript]:\n${ytResponse.transcript}`;
                                hasTranscript = true;

                                if (videoId) {
                                    this.transcriptCache.set(videoId, {
                                        title: tab.title,
                                        content: finalContent,
                                        transcript: ytResponse.transcript,
                                        tokenEstimate: Math.ceil(finalContent.length / 4),
                                        timestamp: Date.now()
                                    });
                                }
                            }
                        } catch (ytErr) {
                            console.log('[PageReader] Secondary transcript fetch:', ytErr.message);
                        }
                    }

                    const charCount = finalContent.length;
                    const tokenEstimate = Math.ceil(charCount / 4);

                    return {
                        available: true,
                        tabId: tab.id,
                        type,
                        title: response.title || tab.title,
                        url: response.url || tab.url,
                        content: finalContent,
                        tokenEstimate,
                        hasTranscript,
                        summary: `${this.getTypeLabel(type)}: ${this.truncate(tab.title, 40)} (~${this.formatTokens(tokenEstimate)})`
                    };
                }
            } catch (err) {
                console.warn('[PageReader] Content script message failed, attempting direct scripting:', err.message);
            } finally {
                if (isYouTube && videoId) {
                    this.inFlightExtractions.delete(videoId);
                }
            }
            return null;
        })();

        if (isYouTube && videoId) {
            this.inFlightExtractions.set(videoId, extractionPromise);
        }

        const result = await extractionPromise;
        if (result) return result;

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
                const tokenEstimate = Math.ceil(data.text.length / 4);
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
     * Get all open web tabs in current window
     */
    async getOpenTabs() {
        return new Promise((resolve) => {
            if (typeof chrome === 'undefined' || !chrome.tabs) {
                resolve([]);
                return;
            }
            chrome.tabs.query({ currentWindow: true }, (tabs) => {
                const filtered = (tabs || []).filter(t => t.url && (t.url.startsWith('http://') || t.url.startsWith('https://')));
                resolve(filtered);
            });
        });
    },

    /**
     * Extract page content from a specific tab by tab object
     */
    async extractTabContent(tab) {
        if (!tab || !tab.id) return null;
        try {
            const resp = await this.sendMessageToTab(tab.id, { action: 'getPageContent' });
            if (resp && resp.content) {
                const tokenEstimate = Math.ceil(resp.content.length / 4);
                return {
                    available: true,
                    tabId: tab.id,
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
                        const tokenEstimate = Math.ceil(data.text.length / 4);
                        return {
                            available: true,
                            tabId: tab.id,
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
            case 'youtube': return '📺 YouTube';
            case 'github': return '🐙 GitHub';
            case 'twitter': return '📱 X/Twitter';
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

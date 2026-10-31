/**
 * content-script.js
 * Page Interaction Layer for Venice AI Assistant
 */

/**
 * Validate that message comes from our extension's background script
 * Prevents malicious websites from exploiting the content script
 */
function validateMessageSender(sender) {
    // sender.url is only available for content scripts, not extension pages
    // sender.id should match our extension ID for security
    if (!sender || !sender.id) {
        console.warn('[Content Script] Message rejected: missing sender information');
        return false;
    }

    // Validate sender ID matches our extension
    if (sender.id !== chrome.runtime.id) {
        console.warn('[Content Script] Message rejected: unknown sender ID');
        return false;
    }

    return true;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    // Security: Validate sender is from our extension
    if (!validateMessageSender(sender)) {
        sendResponse({ error: 'Unauthorized request' });
        return false;
    }

    switch (msg.action) {
        case 'getPageContent':
            const mainContent = extractMainContent();
            sendResponse({
                title: document.title,
                url: location.href,
                content: mainContent
            });
            break;

        case 'getYouTubeTranscript':
            getYouTubeTranscript().then(transcript => {
                sendResponse({ transcript, title: document.title });
            }).catch(err => {
                sendResponse({ error: err.message });
            });
            return true; // Keep channel open for async

        case 'openTranscriptPanel':
            openTranscriptPanel().then(result => {
                sendResponse(result);
            }).catch(err => {
                sendResponse({ success: false, error: err.message });
            });
            return true; // Keep channel open for async

        case 'ensureTranscriptOpenAndGet':
            ensureTranscriptOpenAndGetTranscript().then(result => {
                sendResponse(result);
            }).catch(err => {
                sendResponse({ success: false, error: err.message });
            });
            return true; // Keep channel open for async


        case 'getTwitterData':
            getTwitterPosts(msg.options || {}).then(posts => {
                sendResponse({
                    success: true,
                    tweets: posts,
                    url: location.href,
                    pageType: detectTwitterPageType()
                });
            }).catch(err => {
                sendResponse({ success: false, error: err.message });
            });
            return true; // Keep channel open for async

        case 'getTwitterThread':
            getTwitterThread(msg.options || {}).then(data => {
                sendResponse({
                    success: true,
                    mainTweet: data.mainTweet,
                    comments: data.comments,
                    url: location.href,
                    pageType: 'tweet'
                });
            }).catch(err => {
                sendResponse({ success: false, error: err.message });
            });
            return true;

        case 'getTikTokData':
            try {
                const ttData = typeof extractTikTokData === 'function' ? extractTikTokData() : null;
                sendResponse({ success: true, data: ttData, url: location.href });
            } catch (err) {
                sendResponse({ success: false, error: err.message });
            }
            return true;

        case 'getFacebookData':
            try {
                const fbData = typeof extractFacebookData === 'function' ? extractFacebookData() : null;
                sendResponse({ success: true, data: fbData, url: location.href });
            } catch (err) {
                sendResponse({ success: false, error: err.message });
            }
            return true;

        default:
            sendResponse({ error: 'Unknown action' });
            return false;
    }
});

function extractMainContent() {
    // YouTube-specific extraction: get video description + transcript, minimize noise
    if (location.hostname.includes('youtube.com') && location.search.includes('v=')) {
        return extractYouTubePageContent();
    }

    // Twitter/X specific extraction: extract main tweet + replies/comments
    if (typeof isTwitterPage === 'function' && isTwitterPage()) {
        const visible = typeof extractAllVisibleTweets === 'function' ? extractAllVisibleTweets() : [];
        if (visible.length > 0) {
            const mainTweetId = typeof getTweetIdFromUrl === 'function' ? getTweetIdFromUrl() : '';
            const mainTweet = (mainTweetId && visible.find(t => t.id === mainTweetId)) || visible[0];
            const comments = visible.filter(t => t.id !== (mainTweet?.id || ''));
            const author = mainTweet?.user ? `@${mainTweet.user.handle} (${mainTweet.user.name})` : 'Author';
            let formatted = `[X/Twitter Post by ${author}]:\n${mainTweet?.text || ''}`;
            if (mainTweet?.stats) {
                formatted += `\n[Metrics: ${mainTweet.stats.likes || 0} Likes, ${mainTweet.stats.retweets || 0} Retweets, ${mainTweet.stats.replies || 0} Replies]`;
            }
            if (mainTweet?.media?.images && mainTweet.media.images.length > 0) {
                formatted += `\n\n[Post Images (${mainTweet.media.images.length})]:\n` +
                    mainTweet.media.images.map((img, i) => `${i + 1}. ${typeof img === 'object' && img.alt ? img.alt : (img.url || img)}`).join('\n');
            }
            if (comments.length > 0) {
                formatted += `\n\n[Top Comments & Replies (${comments.length})]:\n` +
                    comments.slice(0, 15).map((c, i) => {
                        const handle = c.user?.handle ? `@${c.user.handle}` : '@User';
                        const likes = c.stats?.likes ? ` (${c.stats.likes} likes)` : '';
                        return `${i + 1}. ${handle}${likes}: "${c.text.slice(0, 300)}"`;
                    }).join('\n');
            }
            return formatted;
        }
    }

    // TikTok specific extraction: video metadata, captions & comments
    if (typeof isTikTokPage === 'function' && isTikTokPage()) {
        const ttData = typeof extractTikTokData === 'function' ? extractTikTokData() : null;
        if (ttData) {
            let formatted = `[TikTok Video by @${ttData.handle || 'user'} (${ttData.creator || 'Creator'})]:\nCaption: ${ttData.desc || 'No caption'}`;
            if (ttData.metrics && (ttData.metrics.likes || ttData.metrics.comments)) {
                formatted += `\n[Metrics: ${ttData.metrics.likes || 0} Likes, ${ttData.metrics.comments || 0} Comments, ${ttData.metrics.shares || 0} Shares]`;
            }
            if (ttData.subtitles) {
                formatted += `\n\n[TikTok Video Subtitles (CC)]:\n${ttData.subtitles}`;
            }
            if (ttData.comments && ttData.comments.length > 0) {
                formatted += `\n\n[Top Comments & Reactions (${ttData.comments.length})]:\n` +
                    ttData.comments.slice(0, 15).map((c, i) => `${i + 1}. ${c.author} (${c.likes} likes): "${c.text.slice(0, 300)}"`).join('\n');
            }
            return formatted;
        }
    }

    // Facebook specific extraction: post metadata, images & comments
    if (typeof isFacebookPage === 'function' && isFacebookPage()) {
        const fbData = typeof extractFacebookData === 'function' ? extractFacebookData() : null;
        if (fbData) {
            const authorStr = fbData.authorHandle ? `${fbData.author} (${fbData.authorHandle})` : (fbData.author || 'Facebook User');
            let formatted = `[Facebook Post by ${authorStr}]:\n${fbData.text || 'No text'}`;
            if (fbData.metrics && (fbData.metrics.reactions || fbData.metrics.comments || fbData.metrics.shares)) {
                formatted += `\n[Metrics: ${fbData.metrics.reactions || 0} Reactions, ${fbData.metrics.comments || 0} Comments, ${fbData.metrics.shares || 0} Shares]`;
            }
            if (fbData.images && fbData.images.length > 0) {
                formatted += `\n\n[Post Images (${fbData.images.length})]:\n` +
                    fbData.images.map((img, i) => `${i + 1}. ${typeof img === 'object' && img.alt ? img.alt : (img.url || img)}`).join('\n');
            }
            if (fbData.comments && fbData.comments.length > 0) {
                formatted += `\n\n[Top Comments & Reactions (${fbData.comments.length})]:\n` +
                    fbData.comments.slice(0, 15).map((c, i) => `${i + 1}. ${c.author} (${c.likes} likes): "${c.text.slice(0, 300)}"`).join('\n');
            }
            return formatted;
        }
    }

    // Simple heuristic to extract main text
    const selectors = ['article', 'main', '.content', '#content', '.post', '.article'];
    let container = null;

    for (const s of selectors) {
        container = document.querySelector(s);
        if (container) break;
    }

    if (!container) container = document.body;

    // Clone and clean
    const clone = container.cloneNode(true);
    const toRemove = clone.querySelectorAll('nav, footer, aside, script, style, ad, .ad, .social');
    toRemove.forEach(el => el.remove());

    return clone.innerText.replace(/\s+/g, ' ').trim().slice(0, 50000); // 50K char limit - balances comprehensive content with memory safety
}

/**
 * Extract YouTube page content with minimal noise
 * Focuses on video title, description, and transcript
 * Removes navigation, recommendations, and other UI noise
 */
function extractYouTubePageContent() {
    const parts = [];

    // 1. Video title
    const titleEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1.ytd-video-primary-info-renderer, #title h1');
    if (titleEl) {
        const title = titleEl.innerText?.trim();
        if (title) {
            parts.push(`[Video Title]: ${title}`);
        }
    }

    // 2. Channel name
    const channelEl = document.querySelector('ytd-channel-name a, #channel-name .yt-formatted-string');
    if (channelEl) {
        const channel = channelEl.innerText?.trim();
        if (channel) {
            parts.push(`[Channel]: ${channel}`);
        }
    }

    // 3. Video description (expanded)
    const descEl = document.querySelector('#description-inner, ytd-text-inline-expander #snippet-text, #meta-contents #description');
    if (descEl) {
        const desc = descEl.innerText?.trim();
        if (desc) {
            parts.push(`[Description]: ${desc}`);
        }
    }

    // 4. Transcript - try to extract from the transcript panel if visible
    // Look for the transcript section which has timestamp-text pairs
    const pageText = document.body.innerText;

    // Try to find transcript section by looking for the "Transcript" header followed by timestamps
    const transcriptHeaderPatterns = [
        /Transcript\s*Search transcript/i,
        /NaN\s*\/\s*NaN\s*Transcript/i,
        /ტრანსკრიპტი/i
    ];

    let transcriptText = '';
    for (const pattern of transcriptHeaderPatterns) {
        const match = pageText.match(pattern);
        if (match) {
            // Extract everything after the transcript header
            const afterHeader = pageText.substring(match.index + match[0].length).trim();

            // Find transcript lines with timestamps
            const lines = afterHeader.split('\n');
            const transcriptLines = [];
            let timestampCount = 0;

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;

                // Stop at UI elements that indicate end of transcript
                if (trimmed.includes('Show more') || trimmed.includes('Show less') ||
                    trimmed.startsWith('©') || trimmed.includes('Related videos') ||
                    trimmed.includes('Comments') || trimmed.length < 2) {
                    if (timestampCount > 3) break;
                }

                // Check for timestamp pattern
                if (/^\d+:\d+/.test(trimmed)) {
                    timestampCount++;
                    // Remove timestamp and "N seconds" suffix, keep only text
                    const cleaned = trimmed
                        .replace(/^\d+:\d+\s*/, '')
                        .replace(/\d+\s*seconds?\s*/gi, '')
                        .trim();
                    if (cleaned) transcriptLines.push(cleaned);
                } else if (timestampCount > 0 && trimmed.length > 5) {
                    // Continuation text after a timestamp line
                    transcriptLines.push(trimmed);
                }
            }

            if (transcriptLines.length > 3) {
                transcriptText = transcriptLines.join(' ').replace(/\s+/g, ' ').trim();
                break;
            }
        }
    }

    if (transcriptText) {
        parts.push(`[Transcript]: ${transcriptText}`);
    }

    // Combine all parts
    const result = parts.join('\n\n');

    if (result.length > 100) {
        return result.slice(0, 50000);
    }

    // Fallback: if structured extraction failed, use generic extraction but filter YouTube noise
    const clone = document.body.cloneNode(true);
    const toRemove = clone.querySelectorAll(
        'script, style, ytd-app-header, ytd-miniplayer, ytd-sidebar, ' +
        'ytd-comments, ytd-live-chat-frame, ytd-notification-topbar-button-renderer, ' +
        'ytd-masthead, ytd-guide-renderer, #secondary-inner ytd-related-video-renderer'
    );
    toRemove.forEach(el => el.remove());

    return clone.innerText.replace(/\s+/g, ' ').trim().slice(0, 50000);
}

/**
 * Extract JSON object from YouTube script content using brace matching
 * This handles nested objects and strings containing semicolons
 */
function extractYouTubeJson(scriptContent, variableName) {
    // Method 1: Try regex extraction with brace matching
    const patterns = [
        new RegExp(`${variableName}\\s*=\\s*\\{`, 'g'),
        new RegExp(`var\\s+${variableName}\\s*=\\s*\\{`, 'g')
    ];

    for (const pattern of patterns) {
        pattern.lastIndex = 0;
        const match = pattern.exec(scriptContent);
        if (match) {
            const startIndex = match.index + match[0].length - 1; // Position of opening brace
            const jsonStr = extractJsonObject(scriptContent, startIndex);
            if (jsonStr) {
                console.log(`[Transcript] Extracted JSON via ${pattern.source}`);
                return jsonStr;
            }
        }
    }

    // Method 2: Fallback to improved split method
    try {
        const parts = scriptContent.split(`${variableName} = `);
        if (parts.length > 1) {
            const afterVar = parts[1];
            const jsonStr = extractJsonObject(afterVar, 0);
            if (jsonStr) {
                console.log('[Transcript] Extracted JSON via split fallback');
                return jsonStr;
            }
        }
    } catch (e) {
        console.warn('[Transcript] Fallback extraction failed:', e);
    }

    return null;
}

/**
 * Extract a complete JSON object starting from a given position
 * Uses brace counting to handle nested objects
 */
function extractJsonObject(str, startPos) {
    if (str[startPos] !== '{') {
        // Find the first opening brace
        const bracePos = str.indexOf('{', startPos);
        if (bracePos === -1) return null;
        startPos = bracePos;
    }

    let depth = 0;
    let inString = false;
    let escapeNext = false;

    for (let i = startPos; i < str.length; i++) {
        const char = str[i];

        if (escapeNext) {
            escapeNext = false;
            continue;
        }

        if (char === '\\' && inString) {
            escapeNext = true;
            continue;
        }

        if (char === '"') {
            inString = !inString;
            continue;
        }

        if (!inString) {
            if (char === '{') {
                depth++;
            } else if (char === '}') {
                depth--;
                if (depth === 0) {
                    // Found the closing brace
                    return str.substring(startPos, i + 1);
                }
            }
        }
    }

    console.warn('[Transcript] Could not find closing brace, JSON may be truncated');
    return null;
}

/**
 * Fetch transcript via MAIN world execution (page context with cookies)
 * Routes through background service worker which uses chrome.scripting.executeScript
 * with world: 'MAIN' to run fetch in the page context (bypasses CSP, includes cookies).
 */
function fetchInPageContext(url) {
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(
            { action: 'fetchInPageContext', url },
            (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                    return;
                }
                if (!response) {
                    reject(new Error('No response from background'));
                    return;
                }
                // Log diagnostic info
                console.log(`[Transcript] MAIN world fetch result: status=${response.status}, length=${response.length}, ok=${response.ok}`);
                if (response.error) {
                    reject(new Error(response.error));
                    return;
                }
                resolve(response.text);
            }
        );
    });
}

/**
 * Get fresh caption tracks from MAIN world's live player response
 * This avoids stale URLs from cached script tags
 */
function getFreshCaptionTracks() {
    return new Promise((resolve) => {
        chrome.runtime.sendMessage(
            { action: 'getPlayerResponseFromMainWorld' },
            (response) => {
                if (chrome.runtime.lastError) {
                    console.warn('[Transcript] Failed to get MAIN world player response:', chrome.runtime.lastError.message);
                    resolve(null);
                    return;
                }
                if (response && response.captionTracks) {
                    console.log('[Transcript] Got fresh caption tracks from MAIN world:', response.captionTracks.length, 'tracks');
                    if (response.source) {
                        console.log('[Transcript] Source:', response.source);
                    }
                    resolve(response.captionTracks);
                } else {
                    console.warn('[Transcript] No caption tracks from MAIN world:', response?.error);
                    resolve(null);
                }
            }
        );
    });
}

/**
 * Parse YouTube caption XML response
 */
function parseCaptionXml(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');

    // Check for parse errors
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
        console.warn('[Transcript] XML parse error:', parseError.textContent);
        return null;
    }

    // Extract text from <text> elements
    const textElements = doc.querySelectorAll('text');
    if (textElements.length === 0) {
        // Try <p> elements (timedtext format)
        const pElements = doc.querySelectorAll('p');
        if (pElements.length > 0) {
            return Array.from(pElements)
                .map(p => p.textContent)
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim();
        }
        return null;
    }

    return Array.from(textElements)
        .map(t => {
            // Decode HTML entities
            const text = t.textContent
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&apos;/g, "'")
                .replace(/&quot;/g, '"');
            return text;
        })
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Try fetching transcript with different format parameters
 * Uses page context fetch to include YouTube session cookies
 */
async function fetchTranscriptWithFormats(baseUrl) {
    // Different format parameters to try
    const formats = [
        { param: 'json3', type: 'json' },
        { param: 'json', type: 'json' },
        { param: 'srv1', type: 'xml' },
        { param: 'srv2', type: 'xml' },
        { param: 'srv3', type: 'xml' },
        { param: '', type: 'xml' }  // No format param (default XML)
    ];

    // Clean the base URL - remove existing format parameter if present
    let cleanUrl = baseUrl.split('&fmt=')[0].split('&format=')[0];

    for (const format of formats) {
        try {
            const url = format.param ? `${cleanUrl}&fmt=${format.param}` : cleanUrl;
            console.log(`[Transcript] Trying format: ${format.param || 'default'}`);

            // Use page context fetch to include YouTube cookies
            const text = await fetchInPageContext(url);

            if (!text || text.trim().length === 0) {
                console.warn(`[Transcript] Empty response for format ${format.param}`);
                continue;
            }

            console.log(`[Transcript] Got response for format ${format.param}, length: ${text.length}`);

            // Try to parse based on expected type
            if (format.type === 'json') {
                try {
                    const data = JSON.parse(text);
                    if (data.events && Array.isArray(data.events)) {
                        console.log(`[Transcript] Successfully parsed JSON format: ${format.param}`);
                        return data.events
                            .filter(e => e.segs)
                            .map(e => e.segs.map(s => s.utf8).join(''))
                            .join(' ')
                            .replace(/\s+/g, ' ')
                            .trim();
                    }
                } catch (jsonErr) {
                    console.warn(`[Transcript] JSON parse failed for ${format.param}:`, jsonErr.message);
                    // Might be XML despite json format param, try XML parsing
                    const xmlResult = parseCaptionXml(text);
                    if (xmlResult) {
                        console.log(`[Transcript] Parsed as XML despite JSON format param`);
                        return xmlResult;
                    }
                }
            } else {
                // Try XML parsing
                const xmlResult = parseCaptionXml(text);
                if (xmlResult) {
                    console.log(`[Transcript] Successfully parsed XML format: ${format.param || 'default'}`);
                    return xmlResult;
                }
            }
        } catch (e) {
            console.warn(`[Transcript] Failed for format ${format.param}:`, e.message);
        }
    }

    return null;
}

/**
 * Opens the YouTube transcript panel by clicking the "Show transcript" button.
 * Supports multilingual UIs (English, Georgian, Russian, etc.), description expansion,
 * and 3-dots overflow action menu fallback.
 */
async function openTranscriptPanel() {
    if (!location.hostname.includes('youtube.com') || !location.search.includes('v=')) {
        return { success: false, error: 'Not a YouTube video page' };
    }

    try {
        // 1. Fast check: If transcript panel or segments already exist and visible, return immediately
        const segmentCount = document.querySelectorAll(
            'ytd-transcript-segment-renderer, transcript-segment-view-model, .ytwTranscriptSegmentViewModelHost, #segments-container .segment-text'
        ).length;
        if (segmentCount > 3) {
            console.log('[Transcript] Transcript segments already present in DOM (' + segmentCount + ' found)');
            return { success: true, alreadyOpen: true };
        }

        const existingPanel = document.querySelector(
            'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]'
        );
        if (existingPanel) {
            const vis = existingPanel.getAttribute('visibility');
            if (vis === 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED' || (!existingPanel.hasAttribute('hidden') && existingPanel.offsetWidth > 0)) {
                console.log('[Transcript] Transcript panel is already open');
                return { success: true, alreadyOpen: true };
            }
        }
        const searchPanel = document.querySelector('ytd-transcript-search-panel-renderer');
        if (searchPanel && searchPanel.offsetWidth > 0) {
            console.log('[Transcript] Transcript search panel is already visible');
            return { success: true, alreadyOpen: true };
        }

        // Keywords for transcript in multiple languages
        const isTranscriptMatch = (str) => {
            if (!str) return false;
            const s = str.toLowerCase();
            return s.includes('transcript') ||
                   s.includes('ტრანსკრიპტ') ||
                   s.includes('расшиფrovk') ||
                   s.includes('расшифровк') ||
                   s.includes('транскрипц') ||
                   s.includes('transkript') ||
                   s.includes('transcrip');
        };

        const findTranscriptButton = () => {
            return document.querySelector('ytd-video-description-transcript-section-renderer button')
                || document.querySelector('ytd-video-description-transcript-section-renderer ytd-button-renderer button')
                || document.querySelector('ytd-video-description-header-renderer button')
                || document.querySelector('button[aria-label*="transcript" i]')
                || document.querySelector('button[aria-label*="ტრანსკრიპტ" i]')
                || document.querySelector('button[aria-label*="расшифровк" i]')
                || Array.from(document.querySelectorAll('#description button, #description-inner button, ytd-watch-metadata button, tp-yt-paper-button')).find(b => {
                    const t = b.innerText || b.textContent || '';
                    const a = b.getAttribute('aria-label') || '';
                    return isTranscriptMatch(t) || isTranscriptMatch(a);
                });
        };

        // 2. Check if transcript button is already queryable before expanding description
        let btn = findTranscriptButton();

        if (!btn) {
            // Expand description if collapsed to reveal transcript button
            const moreBtn = document.querySelector(
                'tp-yt-paper-button#expand, ytd-text-inline-expander #expand, #expand.ytd-text-inline-expander, button#expand, #bottom-row #expand, #description-inline-expander #expand'
            );
            if (moreBtn && moreBtn.getAttribute('aria-expanded') !== 'true') {
                console.log('[Transcript] Expanding description via expand button');
                moreBtn.click();
                await new Promise(r => setTimeout(r, 100));
            } else {
                const expander = document.querySelector('ytd-text-inline-expander[collapsed], #description.ytd-watch-metadata');
                if (expander) {
                    const expandInside = expander.querySelector('#expand') || expander;
                    console.log('[Transcript] Expanding description container');
                    expandInside.click();
                    await new Promise(r => setTimeout(r, 100));
                }
            }
            btn = findTranscriptButton();
        }

        if (!btn) {
            // Search across all buttons on page
            const allButtons = Array.from(document.querySelectorAll('button, tp-yt-paper-button'));
            btn = allButtons.find(b => {
                const t = b.innerText || b.textContent || '';
                const a = b.getAttribute('aria-label') || '';
                return isTranscriptMatch(t) || isTranscriptMatch(a);
            });
        }

        // 3. If still not found, check 3-dots ("More actions") menu under the video
        if (!btn) {
            console.log('[Transcript] Transcript button not in description, checking 3-dots overflow menu');
            const moreActionsBtn = document.querySelector(
                '#actions ytd-menu-renderer yt-icon-button button, #actions button[aria-label*="More" i], #actions button[aria-label*="მეტი" i], button[aria-label*="More actions" i]'
            );
            if (moreActionsBtn) {
                moreActionsBtn.click();
                await new Promise(r => setTimeout(r, 200));

                const menuItems = Array.from(document.querySelectorAll(
                    'ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer, tp-yt-paper-item'
                ));
                btn = menuItems.find(item => {
                    const t = item.innerText || item.textContent || '';
                    const a = item.getAttribute('aria-label') || '';
                    return isTranscriptMatch(t) || isTranscriptMatch(a);
                });
            }
        }

        if (!btn) {
            return {
                success: false,
                error: 'ტრანსკრიპტის ღილაკი ვერ მოიძებნა — შესაძლოა ამ ვიდეოს ტრანსკრიპტი არ ჰქონდეს'
            };
        }

        console.log('[Transcript] Clicking transcript button...');
        btn.click();

        // 4. Wait for panel and segments to appear (up to 4 seconds)
        const selectors = [
            '#segments-container .segment-text',
            '#segments-container yt-formatted-string',
            '.ytwTranscriptSegmentViewModelHost .yt-core-attributed-string',
            'transcript-segment-view-model .yt-core-attributed-string',
            'ytd-transcript-segment-renderer .segment-text',
            'ytd-transcript-search-panel-renderer',
            '[class*="transcript-segment"] [class*="text"]'
        ];

        const appeared = await new Promise(resolve => {
            // Check if already available immediately
            for (const sel of selectors) {
                if (document.querySelector(sel)) {
                    resolve(true);
                    return;
                }
            }

            const observer = new MutationObserver(() => {
                for (const sel of selectors) {
                    if (document.querySelector(sel)) {
                        observer.disconnect();
                        resolve(true);
                        return;
                    }
                }
            });
            observer.observe(document.body, { childList: true, subtree: true });
            setTimeout(() => {
                observer.disconnect();
                const exists = selectors.some(s => document.querySelector(s));
                resolve(exists);
            }, 1800);
        });

        if (appeared) {
            // Check if segments are already populated
            const earlyCheck = extractTranscriptFromDom();
            if (!earlyCheck || earlyCheck.length < 150) {
                // Quick single scroll to trigger lazy loading if needed
                const scrollContainer = document.querySelector(
                    '#segments-container, ytd-transcript-segment-list-renderer, ' +
                    'ytd-transcript-search-panel-renderer #content, ' +
                    '[class*="transcript"] [class*="scroll"]'
                );
                if (scrollContainer) {
                    scrollContainer.scrollTop = scrollContainer.scrollHeight;
                    await new Promise(r => setTimeout(r, 100));
                    scrollContainer.scrollTop = 0;
                }
            }
            return { success: true };
        } else {
            return { success: false, error: 'პანელი გაიხსნა, მაგრამ სეგმენტები ვერ ჩაიტვირთა' };
        }
    } catch (e) {
        return { success: false, error: e.message };
    }
}

/**
 * Extract transcript text directly from visible DOM segments with timestamps
 */
function extractTranscriptFromDom() {
    try {
        // 1. Structured extraction: segment nodes with timestamps
        const segmentNodes = document.querySelectorAll(
            'ytd-transcript-segment-renderer, transcript-segment-view-model, .ytwTranscriptSegmentViewModelHost'
        );
        if (segmentNodes.length > 3) {
            const lines = [];
            for (const node of segmentNodes) {
                const timeEl = node.querySelector('.segment-timestamp, [class*="timestamp"], yt-formatted-string[class*="time"]');
                const textEl = node.querySelector('.segment-text, .yt-core-attributed-string, [class*="text"]');
                const time = timeEl?.innerText?.trim();
                const text = (textEl || node).innerText?.replace(time || '', '').trim();
                if (text) {
                    lines.push(time ? `[${time}] ${text}` : text);
                }
            }
            if (lines.length > 3) {
                const fullText = lines.join('\n');
                console.log('[Transcript] extractTranscriptFromDom structured success, length:', fullText.length);
                return fullText;
            }
        }

        // 2. Generic segment text query
        const textSelectors = [
            '#segments-container .segment-text',
            '#segments-container yt-formatted-string',
            '.ytwTranscriptSegmentViewModelHost .yt-core-attributed-string',
            'transcript-segment-view-model .yt-core-attributed-string',
            'ytd-transcript-segment-renderer .segment-text',
            '[class*="transcript-segment"] [class*="text"]'
        ];
        for (const sel of textSelectors) {
            const items = document.querySelectorAll(sel);
            if (items.length > 3) {
                const text = Array.from(items)
                    .map(i => i.innerText?.trim())
                    .filter(Boolean)
                    .join(' ')
                    .replace(/\s+/g, ' ');
                if (text.length > 50) {
                    console.log(`[Transcript] extractTranscriptFromDom selector ${sel} success, length:`, text.length);
                    return text;
                }
            }
        }

        // 3. Transcript container innerText fallback
        const container = document.querySelector(
            '#segments-container, ytd-transcript-search-panel-renderer, ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]'
        );
        if (container) {
            const text = container.innerText?.trim();
            if (text && text.length > 100 && /\d+:\d+/.test(text)) {
                return text
                    .replace(/\d+:\d+\s*\d*\s*seconds?/gi, '')
                    .replace(/\s+/g, ' ')
                    .trim();
            }
        }
    } catch (e) {
        console.warn('[Transcript] extractTranscriptFromDom error:', e);
    }
    return null;
}

/**
 * Ensures the transcript panel is opened on YouTube, extracts text from DOM,
 * and falls back to API methods if needed to guarantee model gets the transcript.
 */
async function ensureTranscriptOpenAndGetTranscript() {
    if (!location.hostname.includes('youtube.com') || !location.search.includes('v=')) {
        return { success: false, error: 'Not a YouTube video page' };
    }

    // 0. Immediate check: If transcript is already present in DOM, return in 0ms!
    const immediateText = extractTranscriptFromDom();
    if (immediateText && immediateText.length > 50) {
        console.log('[Transcript] ensureTranscriptOpenAndGet: Immediate DOM hit, length:', immediateText.length);
        return {
            success: true,
            transcript: immediateText,
            title: document.title,
            source: 'dom-panel-immediate'
        };
    }

    // 1. Open the transcript panel in the YouTube page UI
    const openRes = await openTranscriptPanel();
    console.log('[Transcript] ensureTranscriptOpenAndGet open result:', openRes);

    // 2. Read directly from the opened transcript panel
    const domText = extractTranscriptFromDom();
    if (domText && domText.length > 50) {
        return {
            success: true,
            transcript: domText,
            title: document.title,
            source: 'dom-panel'
        };
    }

    // 3. If DOM didn't yield text, try full getYouTubeTranscript (InnerTube, timedtext)
    try {
        console.log('[Transcript] DOM extraction empty after open, trying full getYouTubeTranscript fallback');
        const fallbackText = await getYouTubeTranscript();
        if (fallbackText && fallbackText.length > 50) {
            return {
                success: true,
                transcript: fallbackText,
                title: document.title,
                source: 'api-fallback'
            };
        }
    } catch (e) {
        console.warn('[Transcript] Fallback getYouTubeTranscript failed:', e);
    }

    return {
        success: false,
        error: openRes?.error || 'Could not extract transcript from YouTube video',
        title: document.title
    };
}

async function getYouTubeTranscript() {
    if (!location.hostname.includes('youtube.com') || !location.search.includes('v=')) {
        throw new Error('Not a YouTube video page');
    }

    // Method 0: Try to get transcript from DOM if panel is already open
    try {
        console.log('[Transcript] Method 0: Checking for visible transcript panel in DOM');
        const selectors = [
            // 2025-2026 selectors (newest YouTube UI)
            '#segments-container .segment-text',
            '#segments-container yt-formatted-string',
            'ytd-transcript-segment-renderer .segment-text',
            'ytd-transcript-segment-list-renderer .segment-text',
            '.cue-group .cue',
            '.ytwTranscriptSegmentViewModelHost .yt-core-attributed-string',
            'transcript-segment-view-model .yt-core-attributed-string',
            'ytd-transcript-search-panel-renderer .segment-text',
            // Generic class-based selectors (resilient to YouTube UI changes)
            '[class*="transcript-segment"] [class*="text"]',
            '[class*="TranscriptSegment"] [class*="text"]',
            'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"] .segment-text',
            // Legacy selectors
            'ytd-transcript-body-renderer .cue',
            'ytd-transcript-renderer .cue',
            // Attribute-based selectors (most resilient)
            '[data-testid="transcript-segment-text"]',
            '[data-target-id="transcript-segment-text"]'
        ];

        let foundText = '';
        for (const selector of selectors) {
            try {
                const segments = document.querySelectorAll(selector);
                if (segments.length > 0) {
                    foundText = Array.from(segments).map(s => s.innerText || s.textContent).filter(t => t && t.trim()).join(' ');
                    if (foundText.length > 50) {
                        console.log(`[Transcript] Method 0 (DOM) succeeded via ${selector}, length:`, foundText.length);
                        return foundText.replace(/\s+/g, ' ').trim();
                    }
                }
            } catch (selErr) {
                console.warn(`[Transcript] Method 0 selector ${selector} failed:`, selErr);
            }
        }

        // Method 0b: Broader search - find transcript container and extract all text
        const transcriptContainers = document.querySelectorAll(
            'ytd-transcript-search-panel-renderer, ytd-transcript-renderer, ' +
            'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"], ' +
            '[class*="transcript-panel"], [class*="TranscriptPanel"], ' +
            '[class*="transcript-body"], [class*="TranscriptBody"]'
        );
        for (const container of transcriptContainers) {
            const text = container.innerText?.trim();
            if (text && text.length > 100) {
                // Check if it looks like a transcript (has timestamp patterns)
                const hasTimestamps = /\d+:\d+/.test(text);
                if (hasTimestamps) {
                    console.log('[Transcript] Method 0b (container) succeeded, length:', text.length);
                    // Clean up timestamps from the text
                    const cleaned = text
                        .replace(/\d+:\d+\s*\d*\s*seconds?/gi, '')
                        .replace(/\d+:\d+/g, '')
                        .replace(/\s+/g, ' ')
                        .trim();
                    if (cleaned.length > 50) {
                        return cleaned;
                    }
                }
            }
        }
    } catch (e) {
        console.warn('[Transcript] Method 0 (DOM) failed:', e);
    }

    // Method 1 (PRIORITY): DOM Interaction - Click "Show transcript" button
    // This is now the FIRST method tried because it uses YouTube's own UI
    // and cannot be blocked by API changes. Most reliable approach.
    try {
        console.log('[Transcript] Method 1: Trying DOM interaction (click transcript button)');

        // 1. Expand description if not already expanded
        const moreBtn = document.querySelector('tp-yt-paper-button#expand, ytd-text-inline-expander #expand, button#expand');
        if (moreBtn) {
            const isCollapsed = moreBtn.getAttribute('aria-expanded') !== 'true';
            // Also check if there's a "Show more" visible
            const expandBtn = document.querySelector('#expand.ytd-text-inline-expander');
            if (isCollapsed || expandBtn) {
                console.log('[Transcript] Expanding description...');
                moreBtn.click();
                await new Promise(r => setTimeout(r, 800));
            }
        }

        // 2. Find "Show transcript" button - comprehensive selectors
        let showTranscriptBtn = document.querySelector('ytd-video-description-transcript-section-renderer button')
            || document.querySelector('#description-inner ytd-button-renderer button')
            || document.querySelector('ytd-video-description-header-renderer button[aria-label*="transcript" i]')
            || document.querySelector('button[aria-label*="transcript" i]')
            || document.querySelector('ytd-menu-renderer ytd-button-renderer button[aria-label*="transcript" i]')
            // 2025-2026: YouTube may use icon-based buttons
            || document.querySelector('ytd-button-renderer button[aria-label*="transcript" i]')
            || document.querySelector('#top-row ytd-button-renderer button');

        if (!showTranscriptBtn) {
            // Fallback: search by text content in all button-like elements
            showTranscriptBtn = Array.from(document.querySelectorAll('button, ytd-button-renderer, yt-button-renderer, tp-yt-paper-button'))
                .find(b => {
                    const txt = (b.innerText || b.textContent || '').toLowerCase();
                    const ariaLabel = (b.getAttribute('aria-label') || '').toLowerCase();
                    return txt.includes('transcript')
                        || txt.includes('ტრანსკრიპტ')
                        || txt.includes('show transcript')
                        || txt.includes('open transcript')
                        || ariaLabel.includes('transcript')
                        || ariaLabel.includes('ტრანსკრიპტ');
                });
        }

        if (showTranscriptBtn) {
            console.log('[Transcript] Found transcript button, clicking...');
            showTranscriptBtn.click();

            // Wait for panel to load using MutationObserver (more reliable than polling)
            const transcriptSelectors = [
                '#segments-container .segment-text',
                '#segments-container yt-formatted-string',
                '.ytwTranscriptSegmentViewModelHost .yt-core-attributed-string',
                'transcript-segment-view-model .yt-core-attributed-string',
                'ytd-transcript-segment-renderer .segment-text',
                '[class*="transcript-segment"] [class*="text"]'
            ];

            // Use MutationObserver to detect when transcript segments appear
            let segmentsFound = false;
            const observePromise = new Promise((resolve) => {
                const observer = new MutationObserver(() => {
                    for (const selector of transcriptSelectors) {
                        const segments = document.querySelectorAll(selector);
                        if (segments.length > 3) {
                            observer.disconnect();
                            segmentsFound = true;
                            resolve(segments);
                            return;
                        }
                    }
                });
                observer.observe(document.body, { childList: true, subtree: true });
                // Timeout after 2.5 seconds
                setTimeout(() => {
                    observer.disconnect();
                    resolve(null);
                }, 2500);
            });

            const segments = await observePromise;

            if (segments && segments.length > 3) {
                // Quick single scroll to ensure lazy-loaded items are triggered if needed
                const scrollContainer = document.querySelector(
                    '#segments-container, ytd-transcript-segment-list-renderer, ' +
                    'ytd-transcript-search-panel-renderer #content, ' +
                    '[class*="transcript"] [class*="scroll"]'
                );
                if (scrollContainer && scrollContainer.scrollHeight > scrollContainer.clientHeight) {
                    scrollContainer.scrollTop = scrollContainer.scrollHeight;
                    await new Promise(r => setTimeout(r, 80));
                    scrollContainer.scrollTop = 0;
                }

                // Re-query after scrolling (more segments may have loaded)
                let allText = '';
                for (const selector of transcriptSelectors) {
                    const allSegments = document.querySelectorAll(selector);
                    if (allSegments.length > 3) {
                        allText = Array.from(allSegments).map(s => s.innerText || s.textContent).filter(t => t && t.trim()).join(' ');
                        if (allText.length > 50) break;
                    }
                }

                if (allText.length > 50) {
                    console.log('[Transcript] Method 1 (DOM interaction) succeeded, length:', allText.length);
                    return allText.replace(/\s+/g, ' ').trim();
                }
            }

            // Fallback: try broader container text extraction after click
            await new Promise(r => setTimeout(r, 500));
            const panelContainers = document.querySelectorAll(
                'ytd-transcript-search-panel-renderer, ytd-transcript-renderer, ' +
                'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"], #segments-container'
            );
            for (const container of panelContainers) {
                const text = container.innerText?.trim();
                if (text && text.length > 100 && /\d+:\d+/.test(text)) {
                    const cleaned = text
                        .replace(/\d+:\d+\s*\d*\s*seconds?/gi, '')
                        .replace(/\d+:\d+/g, '')
                        .replace(/\s+/g, ' ')
                        .trim();
                    if (cleaned.length > 50) {
                        console.log('[Transcript] Method 1 (container text) succeeded, length:', cleaned.length);
                        return cleaned;
                    }
                }
            }

            console.warn('[Transcript] Method 1: Clicked button but no segments appeared');
        } else {
            console.warn('[Transcript] Method 1: No transcript button found on page');
        }
    } catch (e) {
        console.warn('[Transcript] Method 1 (DOM interaction) failed:', e);
    }

    // Method 2: Use YouTube InnerTube API (get_transcript endpoint)
    try {
        const videoId = new URLSearchParams(location.search).get('v');
        if (videoId) {
            console.log('[Transcript] Method 2: Trying InnerTube API for video:', videoId);
            const innerTubeResult = await new Promise((resolve) => {
                chrome.runtime.sendMessage(
                    { action: 'fetchTranscriptViaInnerTube', videoId },
                    (response) => {
                        if (chrome.runtime.lastError) {
                            console.warn('[Transcript] InnerTube message error:', chrome.runtime.lastError.message);
                            resolve(null);
                            return;
                        }
                        resolve(response);
                    }
                );
            });

            if (innerTubeResult && innerTubeResult.transcript && innerTubeResult.transcript.length > 0) {
                console.log('[Transcript] Method 2 (InnerTube) succeeded, length:', innerTubeResult.transcript.length);
                return innerTubeResult.transcript;
            }
            console.warn('[Transcript] Method 2 (InnerTube) failed:', innerTubeResult?.error, 'responseKeys:', innerTubeResult?.responseKeys);
        }
    } catch (e) {
        console.warn('[Transcript] Method 2 failed:', e);
    }

    // Method 3: Try timedtext URL from fresh MAIN world player response
    try {
        const freshTracks = await getFreshCaptionTracks();
        if (freshTracks && freshTracks.length > 0) {
            console.log('[Transcript] Method 3: Using fresh MAIN world caption tracks');
            console.log('[Transcript] Fresh baseUrl:', freshTracks[0].baseUrl.substring(0, 100) + '...');

            const transcript = await fetchTranscriptWithFormats(freshTracks[0].baseUrl);
            if (transcript && transcript.length > 0) {
                console.log('[Transcript] Method 3 succeeded, length:', transcript.length);
                return transcript;
            }
            console.warn('[Transcript] Method 3: All format attempts failed with fresh tracks');
        }
    } catch (e) {
        console.warn('[Transcript] Method 3 failed:', e);
    }

    // Method 4: Try timedtext URL from script tag (ytInitialPlayerResponse)
    try {
        const scripts = Array.from(document.querySelectorAll('script'));
        const playerScript = scripts.find(s => s.textContent.includes('ytInitialPlayerResponse ='));
        if (playerScript) {
            const scriptContent = playerScript.textContent;
            const jsonStr = extractYouTubeJson(scriptContent, 'ytInitialPlayerResponse');

            if (jsonStr) {
                console.log('[Transcript] Extracted JSON length:', jsonStr.length);
                const data = JSON.parse(jsonStr);
                const captions = data.captions?.playerCaptionsTracklistRenderer?.captionTracks;

                if (captions && captions.length > 0) {
                    console.log('[Transcript] Found', captions.length, 'caption tracks');
                    console.log('[Transcript] Caption track baseUrl:', captions[0].baseUrl.substring(0, 100) + '...');

                    const transcript = await fetchTranscriptWithFormats(captions[0].baseUrl);

                    if (transcript && transcript.length > 0) {
                        console.log('[Transcript] Method 4 succeeded, length:', transcript.length);
                        return transcript;
                    }

                    console.warn('[Transcript] All format attempts failed for Method 4');
                }
            }
        }
    } catch (e) {
        console.warn('Transcript Method 4 failed', e);
    }

    // Method 5: Extract transcript from page body text using timestamp patterns
    // This is the most resilient fallback - works even when all DOM selectors fail
    // because YouTube's transcript text is always present in the page when the panel is open
    try {
        console.log('[Transcript] Method 5: Trying to extract transcript from page text via timestamp patterns');
        const pageText = document.body.innerText;

        if (pageText && pageText.length > 0) {
            // YouTube transcript format: "0:011 secondWelcome back..." or "0:099 seconds..."
            // Pattern: timestamp followed by optional duration, then the text
            // We look for the transcript section which has many timestamp-text pairs

            // Strategy: Find a section of text with many timestamp patterns
            // Split by lines and look for lines containing timestamps
            const lines = pageText.split('\n');
            const transcriptLines = [];
            let inTranscriptSection = false;
            let consecutiveTimestampLines = 0;

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line) continue;

                // Check if this line starts with or contains a timestamp pattern
                // YouTube formats: "0:01", "1:23", "1:02:15", "0:011 second", "0:099 seconds"
                const timestampPattern = /^\d+:\d+/;
                const isTimestampLine = timestampPattern.test(line);

                if (isTimestampLine) {
                    consecutiveTimestampLines++;
                    inTranscriptSection = true;

                    // Extract text after the timestamp
                    // Remove timestamp and optional "N seconds/N second" suffix
                    const cleanedLine = line
                        .replace(/^\d+:\d+\s*/, '')  // Remove leading timestamp
                        .replace(/\d+\s*seconds?\s*/gi, '')  // Remove "N seconds"
                        .trim();

                    if (cleanedLine) {
                        transcriptLines.push(cleanedLine);
                    }
                } else if (inTranscriptSection) {
                    // If we're in a transcript section and hit a non-timestamp line,
                    // it might be continuation text or end of transcript
                    // Check if it looks like transcript content (not navigation/UI text)
                    if (line.length > 20 && !line.includes('Search') && !line.includes('Subscribe')
                        && !line.includes('Share') && !line.includes('Like') && !line.includes('Save')
                        && !line.includes('Home') && !line.includes('Shorts')) {
                        transcriptLines.push(line);
                    } else if (consecutiveTimestampLines > 3) {
                        // We had a good run of timestamps, this might be the end
                        break;
                    }
                }
            }

            const transcriptText = transcriptLines.join(' ').replace(/\s+/g, ' ').trim();

            if (transcriptText.length > 200 && consecutiveTimestampLines >= 30) {
                console.log('[Transcript] Method 5 (page text) succeeded, length:', transcriptText.length,
                    'timestamp lines:', consecutiveTimestampLines);
                return transcriptText;
            }

            // Alternative approach: regex extraction of all timestamp-text pairs from raw text
            // This handles the case where YouTube puts everything on fewer lines
            const timestampTextPattern = /\d+:\d+\s*\d*\s*seconds?\s*([^\d]+?)(?=\d+:\d+|$)/gi;
            const matches = [...pageText.matchAll(timestampTextPattern)];

            if (matches.length > 30) {
                const regexTranscript = matches
                    .map(m => m[1]?.trim())
                    .filter(t => t && t.length > 0)
                    .join(' ')
                    .replace(/\s+/g, ' ')
                    .trim();

                if (regexTranscript.length > 200) {
                    console.log('[Transcript] Method 5 (regex) succeeded, length:', regexTranscript.length,
                        'matches:', matches.length);
                    return regexTranscript;
                }
            }

            console.warn('[Transcript] Method 5: Found', consecutiveTimestampLines, 'timestamp lines but transcript too short:', transcriptText.length);
        }
    } catch (e) {
        console.warn('[Transcript] Method 5 failed:', e);
    }

    throw new Error('transcript not found');
}

// === TWITTER/X POST EXTRACTION ===

/**
 * Detect current Twitter page type
 */
function detectTwitterPageType() {
    const path = location.pathname;
    if (path === '/home' || path === '/') return 'home';
    if (path.match(/\/i\/lists\/\d+/)) return 'list';
    if (path.match(/\/\w+\/status\/\d+/)) return 'tweet';
    if (path.match(/\/\w+\/lists/)) return 'user_lists';
    if (path === '/search' || path.startsWith('/search')) return 'search';

    // Check for profile (usually /username, but avoid reserved words)
    if (path.match(/^\/[\w]+\/?$/)) {
        const reserved = ['home', 'explore', 'notifications', 'messages', 'settings', 'i', 'search', 'compose'];
        const segment = path.split('/')[1];
        if (!reserved.includes(segment)) return 'profile';
    }

    return 'feed';
}

/**
 * Check if current page is Twitter/X
 */
function isTwitterPage() {
    const hostname = location.hostname;
    return hostname === 'twitter.com' ||
        hostname === 'x.com' ||
        hostname === 'www.twitter.com' ||
        hostname === 'www.x.com';
}

/**
 * Check if current page is a single tweet page
 */
function isTweetPage() {
    return isTwitterPage() && detectTwitterPageType() === 'tweet';
}

/**
 * Extract tweet ID from URL
 */
function getTweetIdFromUrl() {
    const match = location.pathname.match(/\/status\/(\d+)/);
    return match ? match[1] : null;
}

/**
 * Wait for element to appear in DOM
 */
function waitForElement(selector, timeout = 5000) {
    return new Promise((resolve, reject) => {
        const element = document.querySelector(selector);
        if (element) {
            resolve(element);
            return;
        }

        const observer = new MutationObserver((mutations, obs) => {
            const el = document.querySelector(selector);
            if (el) {
                obs.disconnect();
                resolve(el);
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        setTimeout(() => {
            observer.disconnect();
            reject(new Error('Element not found within timeout'));
        }, timeout);
    });
}

/**
 * Extract data from a single tweet element
 */
function extractTweetData(tweetElement) {
    try {
        // Tweet text
        const textElement = tweetElement.querySelector('[data-testid="tweetText"]');
        const text = textElement ? textElement.innerText : '';

        // Author info
        const userElement = tweetElement.querySelector('[data-testid="User-Name"]');
        const authorName = userElement?.querySelector('span')?.innerText || '';

        // Extract handle - look for @pattern
        const handleMatch = userElement?.innerText.match(/@[\w]+/);
        const handle = handleMatch ? handleMatch[0] : '';

        // Check for verified status (blue check, gold check, gray check)
        const verifiedBadge = tweetElement.querySelector('[data-testid="icon-verified"]') ||
            tweetElement.querySelector('.r-1habvwh');
        let verified = false;
        let verifiedType = 'none';
        if (verifiedBadge) {
            // Check for different verification types by looking at the SVG or element
            const svg = verifiedBadge.querySelector('svg');
            if (svg) {
                const fill = svg.getAttribute('fill');
                if (fill === '#1d9bf0' || svg.innerHTML.includes('#1d9bf0')) {
                    verified = true;
                    verifiedType = 'blue';
                } else if (fill === '#ffd400' || svg.innerHTML.includes('#ffd400')) {
                    verified = true;
                    verifiedType = 'gold';
                } else if (fill === '#536471' || svg.innerHTML.includes('#536471')) {
                    verified = true;
                    verifiedType = 'gray';
                }
            } else {
                verified = true;
                verifiedType = 'blue';
            }
        }

        // Timestamp
        const timeElement = tweetElement.querySelector('time');
        const timestamp = timeElement?.getAttribute('datetime') || '';

        // Tweet link/ID
        const linkElement = tweetElement.querySelector('a[href*="/status/"]');
        const tweetPath = linkElement?.getAttribute('href') || '';
        const tweetId = tweetPath.match(/\/status\/(\d+)/)?.[1] || '';

        // Engagement metrics
        const replies = extractMetric(tweetElement, 'reply');
        const retweets = extractMetric(tweetElement, 'retweet');
        const likes = extractMetric(tweetElement, 'like');

        // Views count - try to extract from the metrics area
        let views = 0;
        const viewElement = tweetElement.querySelector('[data-testid="cellInnerDiv"]');
        if (viewElement) {
            const viewText = viewElement.textContent || '';
            const viewMatch = viewText.match(/([\d,.]+)[KkMm]?\s*views?/i);
            if (viewMatch) {
                views = parseMetricCount(viewMatch[1]);
            }
        }
        // Also try common aria-label patterns for views
        if (views === 0) {
            const viewButton = tweetElement.querySelector('[role="group"]');
            if (viewButton) {
                const ariaLabel = viewButton.getAttribute('aria-label') || '';
                const viewMatch = ariaLabel.match(/([\d,.]+)/);
                if (viewMatch) {
                    views = parseMetricCount(viewMatch[1]);
                }
            }
        }

        // Media (Images & Video Thumbnails)
        let images = Array.from(tweetElement.querySelectorAll('[data-testid="tweetPhoto"] img'))
            .map(img => img.src)
            .filter(src => !src.includes('profile_images')); // Exclude profile pics

        const videoElement = tweetElement.querySelector('[data-testid="videoPlayer"], [data-testid="videoComponent"]');
        const hasVideo = videoElement !== null;
        let videoThumbnails = [];
        let videoInfo = null;

        if (hasVideo) {
            const videoEl = videoElement.querySelector('video');
            const poster = videoEl?.getAttribute('poster');
            const img = videoElement.querySelector('img')?.src;
            if (poster) videoThumbnails.push(poster);
            if (img && !videoThumbnails.includes(img)) videoThumbnails.push(img);

            let duration = videoEl?.duration || 0;
            let subtitles = '';

            // Check if HTML5 video has active textTracks (cues)
            if (videoEl && videoEl.textTracks && videoEl.textTracks.length > 0) {
                try {
                    for (let i = 0; i < videoEl.textTracks.length; i++) {
                        const track = videoEl.textTracks[i];
                        if (track.cues && track.cues.length > 0) {
                            subtitles = Array.from(track.cues).map(c => {
                                const m = Math.floor(c.startTime / 60);
                                const s = Math.floor(c.startTime % 60);
                                return `[${m}:${s.toString().padStart(2, '0')}] ${c.text?.trim() || ''}`;
                            }).filter(Boolean).join('\n');
                            if (subtitles) break;
                        }
                    }
                } catch (_) {}
            }

            // Find direct media stream URL (lowest-bitrate MP4 for optimal ASR audio)
            let mediaUrl = '';
            try {
                let curr = videoElement;
                for (let depth = 0; depth < 10 && curr && !mediaUrl; depth++) {
                    const key = Object.keys(curr).find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
                    if (key) {
                        let fiber = curr[key];
                        for (let fDepth = 0; fDepth < 25 && fiber && !mediaUrl; fDepth++) {
                            const props = fiber.memoizedProps;
                            if (props) {
                                const mediaList = props.media || props.tweet?.extended_entities?.media || props.tweet?.entities?.media;
                                if (Array.isArray(mediaList)) {
                                    for (const m of mediaList) {
                                        if (m?.video_info?.variants) {
                                            if (!duration && m.video_info.duration_millis) {
                                                duration = m.video_info.duration_millis / 1000;
                                            }
                                            const mp4Variants = m.video_info.variants
                                                .filter(v => v.content_type === 'video/mp4' && v.url)
                                                .sort((a, b) => (a.bitrate || 0) - (b.bitrate || 0));
                                            if (mp4Variants.length > 0) {
                                                mediaUrl = mp4Variants[0].url;
                                                break;
                                            }
                                        }
                                    }
                                }
                            }
                            fiber = fiber.return;
                        }
                    }
                    curr = curr.parentElement;
                }
            } catch (_) {}

            if (!mediaUrl && typeof performance !== 'undefined' && performance.getEntriesByType) {
                try {
                    const resources = performance.getEntriesByType('resource');
                    const mp4s = resources.filter(r => r.name.includes('video.twimg.com') && r.name.includes('.mp4'));
                    if (mp4s.length > 0) {
                        mediaUrl = mp4s[mp4s.length - 1].name;
                    }
                } catch (_) {}
            }

            if (!mediaUrl && videoEl) {
                const vSrc = videoEl.currentSrc || videoEl.src;
                if (vSrc && vSrc.startsWith('http')) {
                    mediaUrl = vSrc;
                }
            }

            videoInfo = {
                hasVideo: true,
                duration: Math.round(duration || 0),
                subtitles: subtitles || null,
                mediaUrl: mediaUrl || null
            };
        }

        // Check if reply
        const isReply = tweetElement.closest('[data-testid="cellInnerDiv"]')?.previousElementSibling !== null;

        // Check for quote tweet - look for the quoted tweet element
        const quoteElement = tweetElement.querySelector('[data-testid="tweetQuoteLink"]') ||
            tweetElement.querySelector('[data-testid="quoted tweet"]');
        let quotedTweet = null;
        const isQuote = quoteElement !== null;

        if (isQuote) {
            // Try to extract quoted tweet info
            const quoteContainer = tweetElement.querySelector('[data-testid="tweet"') ||
                tweetElement.parentElement?.querySelector('[data-testid="tweet"');
            if (quoteContainer) {
                const quoteText = quoteContainer.querySelector('[data-testid="tweetText"]')?.innerText || '';
                const quoteUser = quoteContainer.querySelector('[data-testid="User-Name"]')?.innerText || '';
                const quoteHandleMatch = quoteUser.match(/@[\w]+/);
                quotedTweet = {
                    text: quoteText,
                    author: quoteHandleMatch ? quoteHandleMatch[0] : ''
                };
            }
        }

        // Extract link cards
        let linkCard = null;
        const cardLink = tweetElement.querySelector('[data-testid="card.wrapper"] a');
        if (cardLink) {
            const cardTitle = cardLink.querySelector('[data-testid="cardTitle"]')?.innerText ||
                cardLink.querySelector('.r-1habvwh')?.innerText || '';
            const cardDescription = cardLink.querySelector('[data-testid="cardDescription"]')?.innerText || '';
            const cardImage = cardLink.querySelector('img')?.src || '';
            linkCard = {
                url: cardLink.href,
                title: cardTitle,
                description: cardDescription,
                image: cardImage
            };
        }

        return {
            id: tweetId,
            text: text,
            user: {
                name: authorName,
                handle: handle,
                verified: verified,
                verifiedType: verifiedType
            },
            author: {
                name: authorName,
                handle: handle,
                verified: verified,
                verifiedType: verifiedType
            },
            timestamp: timestamp,
            url: `https://twitter.com${tweetPath}`,
            media: {
                images: images,
                videoThumbnails: videoThumbnails,
                hasVideo: hasVideo,
                video: videoInfo
            },
            stats: {
                replies: replies,
                retweets: retweets,
                likes: likes,
                views: views
            },
            engagement: {
                replies: replies,
                retweets: retweets,
                likes: likes,
                views: views
            },
            isReply: isReply,
            isQuote: isQuote,
            quotedTweet: quotedTweet,
            linkCard: linkCard
        };
    } catch (e) {
        console.warn('Failed to extract tweet data:', e);
        return null;
    }
}

/**
 * Extract X Article content (long-form posts)
 */
function extractArticleData(articleElement) {
    try {
        // Article title
        const titleElement = articleElement.querySelector('[data-testid="articleTitle"]') ||
            articleElement.querySelector('header h1') ||
            articleElement.querySelector('h1');
        const title = titleElement ? titleElement.innerText : '';

        // Article body - try multiple selectors
        const bodyElement = articleElement.querySelector('[data-testid="articleBody"]') ||
            articleElement.querySelector('[data-testid="articleContent"]') ||
            articleElement.querySelector('article div[lang]') ||
            articleElement.querySelector('div[dir="auto"]');
        const bodyText = bodyElement ? bodyElement.innerText : '';

        // Author info
        const userElement = articleElement.querySelector('[data-testid="User-Name"]');
        const authorName = userElement?.querySelector('span')?.innerText || '';
        const handleMatch = userElement?.innerText.match(/@[\w]+/);
        const handle = handleMatch ? handleMatch[0] : '';

        // Article URL
        const linkElement = articleElement.querySelector('a[href*="/status/"]');
        const articlePath = linkElement?.getAttribute('href') || '';
        const articleId = articlePath.match(/\/status\/(\d+)/)?.[1] || '';

        // Extract images
        const images = Array.from(articleElement.querySelectorAll('img'))
            .map(img => img.src)
            .filter(src => !src.includes('profile_images') && !src.includes('emoji'));

        // Timestamp
        const timeElement = articleElement.querySelector('time');
        const timestamp = timeElement?.getAttribute('datetime') || '';

        return {
            type: 'article',
            id: articleId,
            title: title,
            text: bodyText,
            author: {
                name: authorName,
                handle: handle
            },
            timestamp: timestamp,
            url: `https://x.com${articlePath}`,
            media: {
                images: images
            }
        };
    } catch (e) {
        console.warn('Failed to extract article data:', e);
        return null;
    }
}

/**
 * Extract engagement metric from tweet
 */
function extractMetric(tweetElement, type) {
    try {
        const button = tweetElement.querySelector(`[data-testid="${type}"]`);
        if (!button) return 0;

        const countSpan = button.querySelector('span');
        if (!countSpan || !countSpan.innerText) return 0;

        return parseMetricCount(countSpan.innerText);
    } catch (e) {
        return 0;
    }
}

/**
 * Parse Twitter metric strings like 1.2K, 5M
 * Supports multiple languages including Georgian
 */
function parseMetricCount(str) {
    if (!str || str === '') return 0;

    str = str.trim().toUpperCase();

    // Handle English suffixes
    if (str.includes('K')) return Math.round(parseFloat(str) * 1000);
    if (str.includes('M')) return Math.round(parseFloat(str) * 1000000);
    if (str.includes('B')) return Math.round(parseFloat(str) * 1000000000);

    // Handle Georgian suffixes
    // "ათასი" = thousand (1,000)
    // "მილიონი" = million (1,000,000)
    // "მილიარდი" = billion (1,000,000,000)
    // Also handle short forms: ათ., მლს, მლრდ
    if (str.includes('ათასი') || str.includes('ათ.')) {
        const num = parseFloat(str.replace(/[^0-9.,]/g, '').replace(',', '.'));
        return Math.round(num * 1000);
    }
    if (str.includes('მილიონი') || str.includes('მლ.')) {
        const num = parseFloat(str.replace(/[^0-9.,]/g, '').replace(',', '.'));
        return Math.round(num * 1000000);
    }
    if (str.includes('მილიარდი') || str.includes('მლრდ.')) {
        const num = parseFloat(str.replace(/[^0-9.,]/g, '').replace(',', '.'));
        return Math.round(num * 1000000000);
    }

    // Handle other European number formats (1.234 or 1,234)
    const cleanStr = str.replace(/[^0-9.,]/g, '');
    if (cleanStr.includes(',') && cleanStr.includes('.')) {
        // Both present - determine which is decimal separator
        if (cleanStr.lastIndexOf(',') > cleanStr.lastIndexOf('.')) {
            // Comma is thousand separator
            return parseInt(cleanStr.replace(/,/g, '')) || 0;
        } else {
            // Period is thousand separator
            return parseInt(cleanStr.replace(/\./g, '').replace(',', '.')) || 0;
        }
    } else if (cleanStr.includes(',')) {
        // Could be 1,000 or 1,5
        if (cleanStr.indexOf(',') === cleanStr.length - 2 || cleanStr.indexOf(',') === cleanStr.length - 3) {
            // Likely decimal separator (e.g., 1,5)
            return parseFloat(cleanStr.replace(',', '.')) || 0;
        } else {
            // Likely thousand separator
            return parseInt(cleanStr.replace(/,/g, '')) || 0;
        }
    }

    return parseInt(cleanStr) || 0;
}

/**
 * Wait for new content to load after scroll using MutationObserver
 */
async function waitForNewContent(timeout = 3000) {
    return new Promise((resolve) => {
        const startTime = Date.now();
        let previousCount = document.querySelectorAll('article[data-testid="tweet"]').length;

        const observer = new MutationObserver((mutations, obs) => {
            const currentCount = document.querySelectorAll('article[data-testid="tweet"]').length;

            // Check if new tweets loaded
            if (currentCount > previousCount) {
                observer.disconnect();
                resolve(true);
            }

            // Timeout check
            if (Date.now() - startTime > timeout) {
                observer.disconnect();
                resolve(false);
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        // Fallback timeout
        setTimeout(() => {
            observer.disconnect();
            resolve(false);
        }, timeout);
    });
}

/**
 * Auto-scroll to load more posts with proper load detection
 */
async function autoScrollAndCollect(maxPosts = 30, maxScrolls = 5) {
    let collected = [];

    // Initial collection
    const initial = extractAllVisibleTweets();
    initial.forEach(t => {
        if (!collected.find(c => c.id === t.id)) collected.push(t);
    });

    if (collected.length >= maxPosts) return collected;

    const originalScrollY = window.scrollY;

    try {
        for (let i = 0; i < maxScrolls; i++) {
            // Scroll down
            window.scrollBy(0, window.innerHeight * 1.5);

            // Wait for new content to load with MutationObserver
            const loadedNew = await waitForNewContent(2000);

            const visible = extractAllVisibleTweets();
            let newCount = 0;
            visible.forEach(t => {
                if (!collected.find(c => c.id === t.id)) {
                    collected.push(t);
                    newCount++;
                }
            });

            // Stop if no new content loaded or we have enough
            if (collected.length >= maxPosts || (!loadedNew && newCount === 0)) break;
        }
    } finally {
        // Restore user scroll position so experience is not disrupted
        window.scrollTo({ top: originalScrollY, behavior: 'instant' });
    }

    return collected;
}

/**
 * Extract thread/comments from a single tweet page
 */
async function getTwitterThread(options = {}) {
    const { maxComments = 20 } = options;

    if (!isTweetPage()) {
        throw new Error('Not a single tweet page');
    }

    // 1. Extract main tweet
    const tweetElements = document.querySelectorAll('article[data-testid="tweet"]');
    if (tweetElements.length === 0) {
        await waitForElement('article[data-testid="tweet"]');
    }

    const allVisible = extractAllVisibleTweets();
    const mainTweetId = getTweetIdFromUrl();
    const mainTweet = allVisible.find(t => t.id === mainTweetId) || allVisible[0];

    // 2. Extract comments/replies
    // On a status page, the first tweet is usually the main one, and subsequent ones are replies
    let comments = allVisible.filter(t => t.id !== mainTweetId);

    // If not enough comments, scroll a bit
    if (comments.length < maxComments) {
        const scrolled = await autoScrollAndCollect(maxComments + 5, 3);
        scrolled.forEach(t => {
            if (t.id !== mainTweetId && !comments.find(c => c.id === t.id)) {
                comments.push(t);
            }
        });
    }

    return {
        mainTweet,
        comments: comments.slice(0, maxComments)
    };
}

/**
 * Extract all visible tweets on the page
 */
function extractAllVisibleTweets() {
    try {
        if (!isTwitterPage()) {
            return [];
        }

        const results = [];

        // Extract regular tweets
        const tweetElements = document.querySelectorAll('article[data-testid="tweet"]');
        tweetElements.forEach(el => {
            const data = extractTweetData(el);
            if (data) {
                data.type = 'tweet';
                results.push(data);
            }
        });

        // Extract X Articles
        const articleSelectors = [
            'article[data-testid="article"]',
            '[data-testid="articleBody"]',
            'div[data-testid="article"]'
        ];

        for (const selector of articleSelectors) {
            const articleElements = document.querySelectorAll(selector);
            if (articleElements.length > 0) {
                articleElements.forEach(el => {
                    const articleData = extractArticleData(el);
                    if (articleData) results.push(articleData);
                });
                break;
            }
        }

        return results;
    } catch (e) {
        console.warn('Failed to extract content:', e);
        return [];
    }
}

/**
 * Extract main tweet from a tweet page
 */
async function extractMainTweet() {
    if (!isTwitterPage()) {
        throw new Error('Not a Twitter/X page');
    }

    // Check if it's an article page
    const isArticle = location.pathname.includes('/status/') &&
        (document.querySelector('article[data-testid="article"]') ||
            document.querySelector('[data-testid="articleBody"]'));

    if (isArticle) {
        // Wait for article to load
        await waitForElement('[data-testid="articleBody"], article[data-testid="article"]');

        const articleElement = document.querySelector('article[data-testid="article"]') ||
            document.querySelector('[data-testid="articleBody"]') ||
            document.querySelector('div[data-testid="article"]');

        if (!articleElement) {
            throw new Error('Article not found');
        }

        return extractArticleData(articleElement);
    }

    // Wait for tweet to load
    await waitForElement('article[data-testid="tweet"]');

    const tweetArticle = document.querySelector('article[data-testid="tweet"]');
    if (!tweetArticle) {
        throw new Error('Tweet not found');
    }

    const tweetData = extractTweetData(tweetArticle);
    tweetData.type = 'tweet';
    return tweetData;
}

/**
 * Get all visible tweets with options
 */
async function getTwitterPosts(options = {}) {
    const { limit = 20, includeReplies = false, autoScroll = true } = options;

    if (!isTwitterPage()) {
        throw new Error('Not a Twitter/X page');
    }

    // If autoScroll is enabled, use the scrolling collector
    if (autoScroll) {
        return await autoScrollAndCollect(limit, 3);
    }

    // Wait for tweets to load
    await waitForElement('article[data-testid="tweet"]');

    const results = [];

    // Extract regular tweets
    const tweetElements = document.querySelectorAll('article[data-testid="tweet"]');
    for (const element of tweetElements) {
        if (results.length >= limit) break;

        try {
            const tweetData = extractTweetData(element);

            // Skip if extraction failed
            if (!tweetData) continue;

            // Skip replies if not included
            if (!includeReplies && tweetData.isReply) continue;

            tweetData.type = 'tweet';
            results.push(tweetData);
        } catch (e) {
            console.warn('Failed to extract tweet:', e);
        }
    }

    return results;
}

// === TIKTOK EXTRACTION ===

/**
 * Check if current page is TikTok
 */
function isTikTokPage() {
    const hostname = location.hostname;
    return hostname === 'tiktok.com' ||
        hostname === 'www.tiktok.com' ||
        hostname.endsWith('.tiktok.com');
}

/**
 * Check if current page is a single TikTok video page
 */
function isTikTokVideoPage() {
    return isTikTokPage() && (location.pathname.includes('/video/') || location.pathname.includes('/v/'));
}

/**
 * Extract data from current TikTok video page
 */
function extractTikTokData() {
    let result = {
        creator: '',
        handle: '',
        desc: '',
        metrics: {},
        duration: 0,
        subtitles: '',
        subtitlesUrl: '',
        subtitlesLang: '',
        mediaUrl: '',
        hasVideo: true,
        comments: []
    };

    // Method 1: Check script#__UNIVERSAL_DATA_FOR_REHYDRATION__ (rich structured metadata)
    try {
        const scriptEl = document.getElementById('__UNIVERSAL_DATA_FOR_REHYDRATION__') ||
            document.getElementById('SIGI_STATE') ||
            document.getElementById('sigi-persisted-data');
        if (scriptEl && scriptEl.textContent) {
            const data = JSON.parse(scriptEl.textContent);
            const defaultScope = data['__DEFAULT_SCOPE__'] || data;
            const videoDetail = defaultScope['webapp.video-detail'] || defaultScope;
            const itemStruct = videoDetail?.itemInfo?.itemStruct || defaultScope?.ItemModule?.[Object.keys(defaultScope?.ItemModule || {})[0]];

            if (itemStruct) {
                result.desc = itemStruct.desc || '';
                result.handle = itemStruct.author?.uniqueId || '';
                result.creator = itemStruct.author?.nickname || result.handle;
                if (itemStruct.stats) {
                    result.metrics = {
                        likes: itemStruct.stats.diggCount,
                        comments: itemStruct.stats.commentCount,
                        shares: itemStruct.stats.shareCount,
                        plays: itemStruct.stats.playCount
                    };
                }
                if (itemStruct.video) {
                    result.duration = Math.round(itemStruct.video.duration || 0);
                    result.mediaUrl = itemStruct.video.playAddr || itemStruct.video.downloadAddr || '';

                    // Check subtitleInfos
                    const subInfos = itemStruct.video.subtitleInfos || [];
                    if (subInfos.length > 0) {
                        const sub = subInfos.find(s => s.LanguageCodeName?.startsWith('kat') || s.LanguageCodeName?.startsWith('ka')) ||
                            subInfos.find(s => s.LanguageCodeName?.startsWith('eng') || s.LanguageCodeName?.startsWith('en')) ||
                            subInfos[0];
                        if (sub && sub.Url) {
                            result.subtitlesUrl = sub.Url;
                            result.subtitlesLang = sub.LanguageCodeName || '';
                        }
                    }
                }
            }
        }
    } catch (e) {
        console.warn('[TikTok] Hydration data extraction error:', e);
    }

    // Method 2: DOM fallback for creator, description, and metrics
    if (!result.desc) {
        const descEl = document.querySelector('[data-e2e="browse-video-desc"], [data-e2e="video-desc"], h1[class*="Title"], div[class*="DivTextContainer"]');
        if (descEl) result.desc = descEl.textContent.trim();
    }
    if (!result.handle) {
        const userEl = document.querySelector('[data-e2e="browse-username"], [data-e2e="video-author-uniqueid"], a[data-e2e="video-author-avatar"]');
        if (userEl) result.handle = userEl.textContent.trim().replace(/^@/, '');
    }
    if (!result.creator) {
        const nickEl = document.querySelector('[data-e2e="browse-nickname"], span[class*="SpanNickName"]');
        result.creator = nickEl ? nickEl.textContent.trim() : result.handle;
    }

    // Video element in DOM
    const videoEl = document.querySelector('div[data-e2e="browse-video"] video, div[class*="DivVideoContainer"] video, video');
    if (videoEl) {
        if (!result.duration && videoEl.duration && !isNaN(videoEl.duration)) {
            result.duration = Math.round(videoEl.duration);
        }
        if (!result.mediaUrl && videoEl.currentSrc && videoEl.currentSrc.startsWith('http')) {
            result.mediaUrl = videoEl.currentSrc;
        }

        // Check HTML5 textTracks on video element
        if (!result.subtitles && videoEl.textTracks && videoEl.textTracks.length > 0) {
            try {
                for (let i = 0; i < videoEl.textTracks.length; i++) {
                    const track = videoEl.textTracks[i];
                    if (track.cues && track.cues.length > 0) {
                        result.subtitles = Array.from(track.cues).map(c => {
                            const m = Math.floor(c.startTime / 60);
                            const s = Math.floor(c.startTime % 60);
                            return `[${m}:${s.toString().padStart(2, '0')}] ${c.text?.trim() || ''}`;
                        }).filter(Boolean).join('\n');
                        if (result.subtitles) break;
                    }
                }
            } catch (_) {}
        }
    }

    // DOM caption overlays
    if (!result.subtitles) {
        const captionOverlay = document.querySelector('[data-e2e="video-caption"], div[class*="DivCaptionText"], div[class*="caption-text"]');
        if (captionOverlay && captionOverlay.textContent.trim()) {
            result.subtitles = captionOverlay.textContent.trim();
        }
    }

    // Extract Comments from DOM
    const commentNodes = document.querySelectorAll(
        '[data-e2e="comment-level-1"], div[class*="DivCommentItemContainer"], div[class*="CommentItemWrapper"]'
    );
    const comments = [];
    commentNodes.forEach((node, idx) => {
        if (idx >= 20) return;
        const userEl = node.querySelector('[data-e2e="comment-username"], a[data-e2e="comment-avatar"], [class*="SpanUserName"]');
        const textEl = node.querySelector('[data-e2e="comment-level-1"] p, [data-e2e="comment-text"], p[class*="PCommentText"], div[class*="DivCommentText"]');
        const likesEl = node.querySelector('[data-e2e="comment-like-count"], span[class*="SpanCount"]');

        const author = userEl ? userEl.textContent.trim() : '@User';
        const text = textEl ? textEl.textContent.trim() : '';
        const likes = likesEl ? likesEl.textContent.trim() : '0';

        if (text && text.length > 1) {
            comments.push({ author, text, likes });
        }
    });
    result.comments = comments;

    return result;
}

// === FACEBOOK EXTRACTION ===

/**
 * Check if current page is Facebook
 */
function isFacebookPage() {
    const hostname = location.hostname;
    return hostname === 'facebook.com' ||
        hostname === 'www.facebook.com' ||
        hostname === 'm.facebook.com' ||
        hostname === 'web.facebook.com' ||
        hostname.endsWith('.facebook.com');
}

/**
 * Extract active/primary post, comments, images, and video from Facebook
 */
function extractFacebookData() {
    let result = {
        author: '',
        authorHandle: '',
        text: '',
        metrics: {
            reactions: '0',
            comments: '0',
            shares: '0'
        },
        images: [],
        video: null,
        comments: []
    };

    // Find the target post container
    const postArticles = Array.from(document.querySelectorAll('div[role="article"], div[role="feed"] > div, div[data-pagelet*="FeedUnit_"]'));
    let mainPost = null;

    if (postArticles.length > 0) {
        mainPost = postArticles.find(el => {
            const hasText = el.querySelector('div[dir="auto"]');
            const isComment = el.getAttribute('aria-label')?.toLowerCase().includes('comment') ||
                el.getAttribute('aria-label')?.includes('კომენტარი');
            return hasText && !isComment;
        }) || postArticles[0];
    }

    const container = mainPost || document.querySelector('div[role="main"]') || document.body;

    // 1. Author extraction
    const authorEl = container.querySelector(
        'h2 a, h3 a, h4 a, strong a, a[role="link"][tabindex="0"] strong, a[role="link"] > span > strong, header a'
    );
    if (authorEl) {
        result.author = authorEl.textContent.trim();
        const href = authorEl.getAttribute('href') || '';
        const match = href.match(/facebook\.com\/([^\/?#]+)/);
        if (match && !['profile.php', 'groups'].includes(match[1])) {
            result.authorHandle = `@${match[1]}`;
        }
    }
    if (!result.author) {
        const titleMatch = document.title.match(/^([^|\-]+)/);
        if (titleMatch) {
            result.author = titleMatch[1].trim();
        }
    }

    // 2. Post Message / Text extraction
    const seeMoreBtn = container.querySelector('div[role="button"]:has(span), span[role="button"]');
    if (seeMoreBtn && /see more|მეტის ნახვა|ещё/i.test(seeMoreBtn.textContent)) {
        try { seeMoreBtn.click(); } catch (_) {}
    }

    const msgSelectors = [
        'div[data-ad-preview="message"]',
        'div[data-ad-rendering-role="story_message"]',
        'div[data-ad-comet-preview="message"]',
        'div[dir="auto"][style*="text-align"]'
    ];

    let postText = '';
    for (const sel of msgSelectors) {
        const el = container.querySelector(sel);
        if (el && el.textContent.trim()) {
            postText = el.textContent.trim();
            break;
        }
    }

    if (!postText) {
        const textCandidates = Array.from(container.querySelectorAll('div[dir="auto"]'));
        for (const tc of textCandidates) {
            const txt = tc.textContent.trim();
            if (txt.length > 25 && !txt.includes(result.author) && !txt.includes('Comment') && !txt.includes('Share')) {
                postText = txt;
                break;
            }
        }
    }
    result.text = postText;

    // 3. Post Images Extraction
    const imgEls = container.querySelectorAll('img');
    const images = [];
    imgEls.forEach(img => {
        const src = img.src || img.getAttribute('data-src') || '';
        if (!src) return;
        if (src.includes('emoji.php') || src.includes('rsrc.php') || src.includes('/rsrc/') || src.startsWith('data:image/svg')) {
            return;
        }
        const w = img.naturalWidth || img.width || 0;
        const h = img.naturalHeight || img.height || 0;
        if (w > 0 && w < 80 && h > 0 && h < 80) return;
        if (img.closest('[role="toolbar"]') || img.closest('[aria-label*="reaction"]')) return;

        const alt = (img.alt && !img.alt.toLowerCase().includes('profile picture') && !img.alt.includes('პროფილის სურათი'))
            ? img.alt.trim()
            : '';

        if (!images.some(existing => (typeof existing === 'string' ? existing : existing.url) === src)) {
            images.push({ url: src, alt });
        }
    });
    result.images = images.slice(0, 6);

    // 4. Video Extraction
    const videoEl = container.querySelector('video') || document.querySelector('div[role="main"] video');
    if (videoEl) {
        const vSrc = videoEl.currentSrc || videoEl.src || '';
        const dur = Math.round(videoEl.duration || 0);
        let subtitles = '';
        if (videoEl.textTracks && videoEl.textTracks.length > 0) {
            try {
                for (let i = 0; i < videoEl.textTracks.length; i++) {
                    const track = videoEl.textTracks[i];
                    if (track.cues && track.cues.length > 0) {
                        subtitles = Array.from(track.cues).map(c => `[${Math.floor(c.startTime / 60)}:${String(Math.floor(c.startTime % 60)).padStart(2, '0')}] ${c.text || ''}`).join('\n');
                        if (subtitles) break;
                    }
                }
            } catch (_) {}
        }
        result.video = {
            hasVideo: true,
            mediaUrl: vSrc.startsWith('http') ? vSrc : null,
            duration: dur,
            subtitles: subtitles || null,
            platform: 'Facebook'
        };
    }

    // 5. Engagement Metrics Extraction
    const reactionSpan = container.querySelector(
        'span[aria-label*="reaction"], span[aria-label*="რეაქცია"], span[data-ad-rendering-role="interaction_count"], div[aria-label*="reaction"]'
    );
    if (reactionSpan) {
        result.metrics.reactions = reactionSpan.getAttribute('aria-label') || reactionSpan.textContent.trim();
    }

    const actionSpans = Array.from(container.querySelectorAll('span, div[role="button"]'));
    for (const span of actionSpans) {
        const txt = span.textContent.trim();
        if (/([\d,.]+[KkMm]?)\s*(comment|კომენტარ)/i.test(txt)) {
            result.metrics.comments = txt;
        } else if (/([\d,.]+[KkMm]?)\s*(share|გაზიარებ)/i.test(txt)) {
            result.metrics.shares = txt;
        }
    }

    // 6. Comments Extraction
    const commentNodes = container.querySelectorAll(
        'div[role="article"][aria-label*="Comment by"], div[role="article"][aria-label*="კომენტარი:"], ul div[role="article"], div[data-visualcompletion="ignore-dynamic-extra"]'
    );
    const comments = [];
    commentNodes.forEach((node, idx) => {
        if (idx >= 20) return;
        const authorEl = node.querySelector('a[role="link"] > span, a[role="link"]');
        const textEl = node.querySelector('div[dir="auto"][style*="text-align"], div[dir="auto"]');
        const likesEl = node.querySelector('span[aria-label*="Like"], span[aria-label*="მოწონება"], span[aria-label*="reaction"]');

        const author = authorEl ? authorEl.textContent.trim() : '@User';
        const text = textEl ? textEl.textContent.trim() : '';
        const likes = likesEl ? likesEl.textContent.trim() : '0';

        if (text && text.length > 1 && !comments.some(c => c.text === text)) {
            comments.push({ author, text, likes });
        }
    });

    if (comments.length === 0) {
        const listItems = container.querySelectorAll('ul > li');
        listItems.forEach((li, idx) => {
            if (idx >= 15) return;
            const aEl = li.querySelector('a[role="link"]');
            const tEl = li.querySelector('div[dir="auto"]');
            if (aEl && tEl) {
                const author = aEl.textContent.trim();
                const text = tEl.textContent.trim();
                if (text && text.length > 2 && text !== author && !comments.some(c => c.text === text)) {
                    comments.push({ author, text, likes: '0' });
                }
            }
        });
    }

    result.comments = comments;
    return result;
}

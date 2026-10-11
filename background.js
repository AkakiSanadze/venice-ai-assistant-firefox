/**
 * background.js
 * Background Script / Service Worker for Venice AI Assistant (Firefox & Cross-Browser MV3)
 */

const browserAPI = globalThis.browser || globalThis.chrome;

/**
 * Helper to open or toggle the extension sidebar across Firefox and Chrome
 */
async function openOrToggleSidebar(windowId, tabId, forceOpen = false) {
    // 1. Firefox Native sidebarAction
    if (browserAPI.sidebarAction) {
        try {
            if (forceOpen && browserAPI.sidebarAction.open) {
                await browserAPI.sidebarAction.open();
                return;
            }
            if (browserAPI.sidebarAction.toggle) {
                await browserAPI.sidebarAction.toggle();
                return;
            }
            if (browserAPI.sidebarAction.open) {
                await browserAPI.sidebarAction.open();
                return;
            }
        } catch (err) {
            console.log('[Background] sidebarAction error:', err?.message || err);
        }
    }

    // 2. Chrome sidePanel fallback
    if (browserAPI.sidePanel && browserAPI.sidePanel.open) {
        try {
            if (windowId) {
                await browserAPI.sidePanel.open({ windowId });
                return;
            }
            if (tabId) {
                await browserAPI.sidePanel.open({ tabId });
                return;
            }
        } catch (err) {
            console.log('[Background] sidePanel.open error:', err?.message || err);
        }
    }
}

// 1. Enable Side Panel / Sidebar and setup Context Menus
browserAPI.runtime.onInstalled.addListener(() => {
    if (browserAPI.sidePanel && browserAPI.sidePanel.setPanelBehavior) {
        browserAPI.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => {
            console.log('[Background] setPanelBehavior info:', err.message);
        });
    }

    // Register Right-Click Selection Context Menus
    setupContextMenus();

    // Schedule background price & new model monitoring alarm
    setupMonitoringAlarm();
});

// Register or refresh Right-Click Selection Context Menus with i18n
async function setupContextMenus() {
    if (!browserAPI.contextMenus) return;
    try {
        const data = await browserAPI.storage.local.get(['venice_settings_v3']).catch(() => ({}));
        const lang = data?.venice_settings_v3?.language || 'ka';
        const isKa = lang === 'ka';

        browserAPI.contextMenus.removeAll(() => {
            browserAPI.contextMenus.create({
                id: 'venice-summarize',
                title: isKa ? 'Venice AI: მონიშნულის შეჯამება' : 'Venice AI: Summarize selection',
                contexts: ['selection']
            });
            browserAPI.contextMenus.create({
                id: 'venice-explain',
                title: isKa ? 'Venice AI: კოდის / ცნების ახსნა' : 'Venice AI: Explain code / concept',
                contexts: ['selection']
            });
            browserAPI.contextMenus.create({
                id: 'venice-translate',
                title: isKa ? 'Venice AI: მონიშნულის თარგმნა' : 'Venice AI: Translate selection',
                contexts: ['selection']
            });
            browserAPI.contextMenus.create({
                id: 'venice-factcheck',
                title: isKa ? 'Venice AI: ფაქტების გადამოწმება' : 'Venice AI: Fact-check selection',
                contexts: ['selection']
            });
        });
    } catch (e) {
        console.warn('[Background] setupContextMenus error:', e);
    }
}

// Listen for language setting changes to update context menus dynamically
if (browserAPI.storage?.onChanged) {
    browserAPI.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.venice_settings_v3?.newValue?.language !== changes.venice_settings_v3?.oldValue?.language) {
            setupContextMenus();
        }
    });
}

// Setup monitoring alarm dynamically based on user settings
async function setupMonitoringAlarm() {
    if (!browserAPI.alarms) return;
    try {
        const data = await browserAPI.storage.local.get(['venice_settings_v3']);
        const settings = data.venice_settings_v3 || {};
        const interval = Number(settings.backgroundCheckIntervalMinutes) || 60;
        browserAPI.alarms.create('check-venice-prices', {
            periodInMinutes: interval
        });
        console.log(`[Background] Monitoring alarm scheduled every ${interval} minutes`);
    } catch (e) {
        browserAPI.alarms.create('check-venice-prices', {
            periodInMinutes: 60
        });
    }
}

// Run price & model check on browser startup
browserAPI.runtime.onStartup?.addListener(async () => {
    console.log('[Background] Browser startup: checking alarm and running price/model check');
    await setupMonitoringAlarm();
    await performBackgroundPriceCheck();
});

// Self-healing check: Ensure alarm exists whenever background worker wakes up
if (browserAPI.alarms) {
    browserAPI.alarms.get('check-venice-prices', (alarm) => {
        if (!alarm) {
            setupMonitoringAlarm();
        }
    });
}

// Handle Context Menu item clicks
browserAPI.contextMenus?.onClicked.addListener(async (info, tab) => {
    // Open sidebar
    await openOrToggleSidebar(tab?.windowId, tab?.id, true);

    const data = await browserAPI.storage.local.get(['venice_settings_v3']).catch(() => ({}));
    const lang = data?.venice_settings_v3?.language || 'ka';
    const isKa = lang === 'ka';

    let promptPrefix = '';
    if (isKa) {
        switch (info.menuItemId) {
            case 'venice-summarize':
                promptPrefix = 'გთხოვთ, გარკვევით და სტრუქტურირებულად შეაჯამოთ მონიშნული ტექსტი ქართულ ენაზე:\n\n';
                break;
            case 'venice-explain':
                promptPrefix = 'გთხოვთ, დეტალურად განმარტოთ ეს კონცეფცია/კოდი ქართულ ენაზე:\n\n';
                break;
            case 'venice-translate':
                promptPrefix = 'გთხოვთ, თარგმნოთ ეს ტექსტი ქართულ ენაზე (ან განმარტოთ, თუ უკვე ქართულადაა):\n\n';
                break;
            case 'venice-factcheck':
                promptPrefix = 'გთხოვთ, კრიტიკულად გადაამოწმოთ და შეაფასოთ შემდეგი ფაქტობრივი მტკიცებულებები ქართულ ენაზე:\n\n';
                break;
        }
    } else {
        switch (info.menuItemId) {
            case 'venice-summarize':
                promptPrefix = 'Please summarize the following selection clearly:\n\n';
                break;
            case 'venice-explain':
                promptPrefix = 'Please explain this concept/code in detail:\n\n';
                break;
            case 'venice-translate':
                promptPrefix = 'Please translate this text into English (or explain if already English):\n\n';
                break;
            case 'venice-factcheck':
                promptPrefix = 'Please critically fact-check the following claims:\n\n';
                break;
        }
    }

    const prompt = `${promptPrefix}"${info.selectionText}"`;

    await browserAPI.storage.local.set({
        pendingContextAction: {
            prompt,
            action: info.menuItemId,
            selectionText: info.selectionText,
            timestamp: Date.now()
        }
    });
});

// Action click handler (Toolbar icon click)
browserAPI.action?.onClicked.addListener(async (tab) => {
    await openOrToggleSidebar(tab?.windowId, tab?.id, false);
});

// 2. Keyboard Shortcut Listener (Ctrl+Shift+K / Cmd+Shift+K)
browserAPI.commands?.onCommand.addListener(async (command) => {
    if (command === '_execute_sidebar_action' || command === '_execute_action') {
        const [tab] = await browserAPI.tabs.query({ active: true, currentWindow: true });
        await openOrToggleSidebar(tab?.windowId, tab?.id, false);
    }
});

/**
 * Universal script executor supporting world: 'MAIN' and Firefox wrappedJSObject fallback
 */
async function executeInTargetTab(tabId, func, args = []) {
    if (!browserAPI.scripting?.executeScript) {
        throw new Error('scripting.executeScript is not available');
    }
    try {
        return await browserAPI.scripting.executeScript({
            target: { tabId },
            world: 'MAIN',
            func,
            args
        });
    } catch (err) {
        // Fallback for Firefox versions without world: 'MAIN' support
        console.warn('[Background] executeScript with world: MAIN failed, falling back without world:', err?.message || err);
        return await browserAPI.scripting.executeScript({
            target: { tabId },
            func,
            args
        });
    }
}

// 3. Handle transcript fetch requests from content scripts
browserAPI.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'fetchInPageContext' && sender.tab) {
        const tabId = sender.tab.id;
        const url = msg.url;

        // Security: only allow YouTube timedtext/youtubei endpoints - this
        // handler runs a credentialed fetch inside the page context, so an
        // arbitrary URL would turn it into an authenticated request relay.
        try {
            const parsed = new URL(url);
            const isYouTubeHost = parsed.hostname === 'www.youtube.com' ||
                parsed.hostname === 'youtube.com' ||
                parsed.hostname === 'm.youtube.com';
            if (parsed.protocol !== 'https:' || !isYouTubeHost) {
                sendResponse({ text: null, error: 'URL not allowed' });
                return true;
            }
        } catch (e) {
            sendResponse({ text: null, error: 'Invalid URL' });
            return true;
        }

        executeInTargetTab(
            tabId,
            (fetchUrl) => {
                return fetch(fetchUrl, {
                    credentials: 'include',
                    headers: {
                        'Accept': 'application/json, text/xml, */*',
                        'Accept-Language': 'en-US,en;q=0.9',
                        'Origin': 'https://www.youtube.com',
                        'Referer': location.href,
                    }
                })
                    .then(resp => {
                        const status = resp.status;
                        const ok = resp.ok;
                        const contentType = resp.headers.get('content-type') || '';
                        return resp.text().then(text => ({ 
                            text, status, ok, 
                            length: text ? text.length : 0,
                            contentType,
                            error: null 
                        }));
                    })
                    .catch(err => ({ text: null, error: err.message, status: 0, ok: false, length: 0 }));
            },
            [url]
        ).then(results => {
            if (results && results[0] && results[0].result) {
                console.log('[Background] fetchInPageContext result:', {
                    status: results[0].result.status,
                    ok: results[0].result.ok,
                    length: results[0].result.length,
                    contentType: results[0].result.contentType,
                    error: results[0].result.error,
                    textPreview: results[0].result.text ? results[0].result.text.substring(0, 200) : '(null)'
                });
                sendResponse(results[0].result);
            } else {
                console.warn('[Background] No result from executeScript:', JSON.stringify(results));
                sendResponse({ text: null, error: 'No result from executeScript' });
            }
        }).catch(err => {
            console.error('[Background] executeScript error:', err.message);
            sendResponse({ text: null, error: err.message });
        });
        
        return true; // Keep channel open for async
    }
    
    // Handler to get fresh player response from MAIN world or wrappedJSObject
    if (msg.action === 'getPlayerResponseFromMainWorld' && sender.tab) {
        const tabId = sender.tab.id;
        
        executeInTargetTab(
            tabId,
            () => {
                // Access live ytInitialPlayerResponse (direct window or Firefox wrappedJSObject)
                const win = (typeof window.wrappedJSObject !== 'undefined') ? window.wrappedJSObject : window;
                const playerResp = win.ytInitialPlayerResponse || window.ytInitialPlayerResponse;
                if (playerResp && playerResp.captions) {
                    const tracks = playerResp.captions?.playerCaptionsTracklistRenderer?.captionTracks;
                    if (tracks && tracks.length > 0) {
                        return { 
                            captionTracks: tracks.map(t => ({
                                baseUrl: t.baseUrl,
                                languageCode: t.languageCode,
                                name: t.name?.simpleText || t.name?.runs?.map(r => r.text).join('') || ''
                            })),
                            error: null
                        };
                    }
                }
                
                // Also try movie_player element
                try {
                    const ytplayer = document.querySelector('#movie_player');
                    if (ytplayer && ytplayer.getPlayerResponse) {
                        const resp = ytplayer.getPlayerResponse();
                        const tracks = resp?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
                        if (tracks && tracks.length > 0) {
                            return {
                                captionTracks: tracks.map(t => ({
                                    baseUrl: t.baseUrl,
                                    languageCode: t.languageCode,
                                    name: t.name?.simpleText || t.name?.runs?.map(r => r.text).join('') || ''
                                })),
                                error: null,
                                source: 'playerElement'
                            };
                        }
                    }
                } catch (e) {
                    // Ignore
                }
                
                return { captionTracks: null, error: 'No caption tracks found in window context' };
            }
        ).then(results => {
            if (results && results[0] && results[0].result) {
                sendResponse(results[0].result);
            } else {
                sendResponse({ captionTracks: null, error: 'No result from executeScript' });
            }
        }).catch(err => {
            sendResponse({ captionTracks: null, error: err.message });
        });
        
        return true;
    }
    
    // Handler to fetch transcript via YouTube InnerTube API (get_transcript endpoint)
    if (msg.action === 'fetchTranscriptViaInnerTube' && sender.tab) {
        const tabId = sender.tab.id;
        const videoId = msg.videoId;
        
        executeInTargetTab(
            tabId,
            async (vidId) => {
                const win = (typeof window.wrappedJSObject !== 'undefined') ? window.wrappedJSObject : window;
                const ytcfgObj = win.ytcfg || window.ytcfg;

                let apiKey = 'REDACTED_GOOGLE_API_KEY';
                let clientVersion = '2.20240101.00.00';
                let clientName = 'WEB';
                let params = null;
                let debugInfo = {};
                
                try {
                    if (ytcfgObj && ytcfgObj.get) {
                        apiKey = ytcfgObj.get('INNERTUBE_API_KEY') || apiKey;
                        const ctx = ytcfgObj.get('INNERTUBE_CONTEXT');
                        if (ctx && ctx.client) {
                            clientVersion = ctx.client.clientVersion || clientVersion;
                            clientName = ctx.client.clientName || clientName;
                        }
                    }
                } catch (e) {
                    console.warn('[Transcript] Could not read ytcfg:', e);
                }
                
                try {
                    const initialData = win.ytInitialData || window.ytInitialData;
                    debugInfo.hasInitialData = !!initialData;
                    
                    if (initialData) {
                        debugInfo.initialDataKeys = Object.keys(initialData);
                        
                        const searchForTranscriptParams = (obj, path = 'ytInitialData') => {
                            if (!obj || typeof obj !== 'object') return [];
                            
                            let results = [];
                            
                            if (obj.getTranscriptEndpoint?.params) {
                                results.push({
                                    params: obj.getTranscriptEndpoint.params,
                                    path: path + '.getTranscriptEndpoint'
                                });
                            }
                            
                            if (obj.transcriptEntity?.params) {
                                results.push({
                                    params: obj.transcriptEntity.params,
                                    path: path + '.transcriptEntity'
                                });
                            }
                            
                            const currentDepth = path.split('.').length;
                            if (currentDepth < 15) {
                                for (const [key, value] of Object.entries(obj)) {
                                    if (value && typeof value === 'object' && !Array.isArray(value)) {
                                        results = results.concat(
                                            searchForTranscriptParams(value, `${path}.${key}`)
                                        );
                                    }
                                }
                                if (Array.isArray(obj)) {
                                    obj.forEach((item, idx) => {
                                        if (item && typeof item === 'object') {
                                            results = results.concat(
                                                searchForTranscriptParams(item, `${path}[${idx}]`)
                                            );
                                        }
                                    });
                                }
                            }
                            
                            return results;
                        };
                        
                        const foundParams = searchForTranscriptParams(initialData);
                        debugInfo.foundParamsPaths = foundParams;
                        
                        if (foundParams.length > 0) {
                            params = foundParams[0].params;
                            debugInfo.paramsSource = foundParams[0].path;
                            console.log('[Transcript] Found params at:', foundParams[0].path);
                        }
                    }
                } catch (e) {
                    console.warn('[Transcript] Could not extract params from ytInitialData:', e);
                    debugInfo.extractError = e.message;
                }
                
                if (!params) {
                    console.log('[Transcript] No params found in page data, building manually');
                    debugInfo.usingManualParams = true;
                    
                    function encodeVarint(value) {
                        const bytes = [];
                        while (value > 0x7f) {
                            bytes.push((value & 0x7f) | 0x80);
                            value >>>= 7;
                        }
                        bytes.push(value & 0x7f);
                        return bytes;
                    }
                    
                    function encodeStringField(fieldNumber, str) {
                        const encoded = new TextEncoder().encode(str);
                        const tag = (fieldNumber << 3) | 2;
                        return [...encodeVarint(tag), ...encodeVarint(encoded.length), ...encoded];
                    }
                    
                    function encodeMessageField(fieldNumber, innerBytes) {
                        const tag = (fieldNumber << 3) | 2;
                        return [...encodeVarint(tag), ...encodeVarint(innerBytes.length), ...innerBytes];
                    }
                    
                    function buildTranscriptParams(videoId) {
                        const videoContext = encodeStringField(1, videoId);
                        const options = [0x08, 0x01];
                        const outer = [
                            ...encodeMessageField(1, videoContext),
                            ...encodeMessageField(2, options)
                        ];
                        return btoa(String.fromCharCode(...outer));
                    }
                    
                    params = buildTranscriptParams(vidId);
                    debugInfo.manualParams = params;
                }
                
                const visitorData = (ytcfgObj && ytcfgObj.get) ? (ytcfgObj.get('VISITOR_DATA') || '') : '';
                const hl = (ytcfgObj && ytcfgObj.get) ? (ytcfgObj.get('HL') || 'en') : 'en';
                const gl = (ytcfgObj && ytcfgObj.get) ? (ytcfgObj.get('GL') || 'US') : 'US';
                const userAgent = navigator.userAgent;
                
                let sapisidhash = '';
                const sapisid = document.cookie.split(';').map(c => c.trim()).find(c => c.startsWith('SAPISID='));
                if (sapisid) {
                    const sapisidValue = sapisid.split('=')[1];
                    if (sapisidValue) {
                        const timestamp = Math.floor(Date.now() / 1000);
                        const origin = 'https://www.youtube.com';
                        const encoder = new TextEncoder();
                        const data = encoder.encode(`${timestamp} ${sapisidValue} ${origin}`);
                        try {
                            const hashBuffer = await crypto.subtle.digest('SHA-1', data);
                            const hashArray = Array.from(new Uint8Array(hashBuffer));
                            const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
                            sapisidhash = `${timestamp}_${hashHex}`;
                        } catch (e) {
                            console.warn('[Transcript] SHA-1 computation failed:', e);
                        }
                    }
                }
                
                const url = `https://www.youtube.com/youtubei/v1/get_transcript?key=${apiKey}&prettyPrint=false`;
                debugInfo.url = url;
                debugInfo.apiKey = apiKey;
                debugInfo.clientVersion = clientVersion;
                debugInfo.hasSapisidhash = !!sapisidhash;
                debugInfo.hasVisitorData = !!visitorData;
                
                const headers = {
                    'Content-Type': 'application/json',
                    'X-Goog-Visitor-Id': visitorData,
                    'X-Youtube-Client-Name': '1',
                    'X-Youtube-Client-Version': clientVersion,
                    'Origin': 'https://www.youtube.com',
                    'Referer': `https://www.youtube.com/watch?v=${vidId}`,
                };
                if (sapisidhash) {
                    headers['Authorization'] = `SAPISIDHASH ${sapisidhash}`;
                }
                
                const contextObj = {
                    client: {
                        clientName: clientName,
                        clientVersion: clientVersion,
                        hl: hl,
                        gl: gl,
                        remoteHost: (ytcfgObj && ytcfgObj.get) ? (ytcfgObj.get('REMOTE_HOST') || '') : '',
                        visitorData: visitorData,
                        userAgent: userAgent,
                    },
                    request: {
                        sessionId: (ytcfgObj && ytcfgObj.get) ? (ytcfgObj.get('SESSION_ID') || '') : '',
                        internalExperimentFlags: [],
                    },
                    user: {
                        enableSafetyMode: false,
                    }
                };
                
                return fetch(url, {
                    method: 'POST',
                    headers: headers,
                    body: JSON.stringify({
                        context: contextObj,
                        params: params
                    }),
                    credentials: 'include'
                })
                .then(resp => {
                    debugInfo.httpStatus = resp.status;
                    debugInfo.httpOk = resp.ok;
                    
                    if (!resp.ok) {
                        return resp.text().then(text => {
                            debugInfo.errorBody = text.substring(0, 500);
                            throw new Error(`HTTP ${resp.status}: ${text.substring(0, 200)}`);
                        });
                    }
                    return resp.json();
                })
                .then(data => {
                    debugInfo.responseKeys = Object.keys(data || {});
                    
                    try {
                        const actions = data?.actions;
                        if (actions) {
                            debugInfo.actionsCount = actions.length;
                            for (const action of actions) {
                                const panel = action?.updateEngagementPanelAction?.content?.transcriptRenderer?.content?.transcriptSearchPanelRenderer;
                                const body = panel?.body?.transcriptSegmentListRenderer?.initialSegments ||
                                             action?.updateEngagementPanelAction?.content?.transcriptRenderer?.body?.transcriptBodyRenderer?.cueGroups;
                                
                                if (body && body.length > 0) {
                                    debugInfo.bodyLength = body.length;
                                    const texts = body.map(seg => {
                                        const cue = seg?.transcriptSectionHeaderRenderer?.snippet?.runs ||
                                                   seg?.transcriptSegmentRenderer?.snippet?.runs ||
                                                   seg?.transcriptCueGroupRenderer?.cues?.[0]?.transcriptCueRenderer?.cue?.runs;
                                        if (cue) {
                                            return cue.map(r => r.text).join('');
                                        }
                                        return '';
                                    }).filter(t => t.length > 0);
                                    
                                    if (texts.length > 0) {
                                        return { transcript: texts.join(' ').replace(/\s+/g, ' ').trim(), error: null, debugInfo };
                                    }
                                }
                            }
                        }
                        
                        const body = data?.body?.transcriptBodyRenderer?.cueGroups;
                        if (body && body.length > 0) {
                            const texts = body.map(group => {
                                const cue = group?.transcriptCueGroupRenderer?.cues?.[0]?.transcriptCueRenderer?.cue?.runs;
                                return cue ? cue.map(r => r.text).join('') : '';
                            }).filter(t => t.length > 0);
                            
                            if (texts.length > 0) {
                                return { transcript: texts.join(' ').replace(/\s+/g, ' ').trim(), error: null, debugInfo };
                            }
                        }
                        
                        return { transcript: null, error: 'No transcript data in InnerTube response', responseKeys: Object.keys(data || {}), debugInfo };
                    } catch (parseErr) {
                        return { transcript: null, error: 'Failed to parse InnerTube response: ' + parseErr.message, debugInfo };
                    }
                })
                .catch(err => ({ transcript: null, error: 'InnerTube fetch failed: ' + err.message, debugInfo }));
            },
            [videoId]
        ).then(results => {
            if (results && results[0] && results[0].result) {
                console.log('[Background] InnerTube transcript result:', {
                    hasTranscript: !!results[0].result.transcript,
                    length: results[0].result.transcript?.length || 0,
                    error: results[0].result.error,
                    debugInfo: results[0].result.debugInfo
                });
                sendResponse(results[0].result);
            } else {
                console.warn('[Background] No result from InnerTube executeScript');
                sendResponse({ transcript: null, error: 'No result from executeScript' });
            }
        }).catch(err => {
            console.error('[Background] InnerTube executeScript error:', err.message);
            sendResponse({ transcript: null, error: err.message });
        });
        
        return true;
    }

    // Handler for manual price check request from sidebar
    if (msg.action === 'runPriceCheckNow') {
        performBackgroundPriceCheck().then(result => {
            sendResponse({ success: true, result });
        }).catch(err => {
            sendResponse({ success: false, error: err.message });
        });
        return true;
    }

    // Handler for updating background check alarm interval
    if (msg.action === 'updateAlarmInterval') {
        setupMonitoringAlarm().then(() => {
            sendResponse({ success: true });
        }).catch(err => {
            sendResponse({ success: false, error: err.message });
        });
        return true;
    }
});

// 4. Background Alarm Listener for Model Price & New Model Monitoring
browserAPI.alarms?.onAlarm.addListener(async (alarm) => {
    if (alarm.name === 'check-venice-prices') {
        console.log('[Background] Running scheduled price & model check alarm');
        await performBackgroundPriceCheck();
    }
});

// 5. Notification Click Listener - open sidebar and select model
browserAPI.notifications?.onClicked.addListener(async (notificationId) => {
    if (!notificationId) return;

    if (notificationId.startsWith('venice-new-model-')) {
        const prefix = 'venice-new-model-';
        const rest = notificationId.slice(prefix.length);
        const lastDash = rest.lastIndexOf('-');
        const modelId = lastDash !== -1 ? rest.slice(0, lastDash) : rest;

        if (modelId) {
            await browserAPI.storage.local.get(['venice_settings_v3']).then(async data => {
                const s = data.venice_settings_v3 || {};
                s.defaultModel = modelId;
                await browserAPI.storage.local.set({ venice_settings_v3: s, pendingModelSelect: modelId });
            }).catch(() => {});
        }

        const [tab] = await browserAPI.tabs.query({ active: true, currentWindow: true });
        await openOrToggleSidebar(tab?.windowId, tab?.id, true);

        browserAPI.runtime.sendMessage({
            action: 'selectModelDirectly',
            modelId
        }).catch(() => {});
        return;
    }

    if (notificationId.startsWith('venice-price-alert')) {
        const [tab] = await browserAPI.tabs.query({ active: true, currentWindow: true });
        await openOrToggleSidebar(tab?.windowId, tab?.id, true);
    }
});

/**
 * Perform background price and new model comparison against Venice API
 */
async function performBackgroundPriceCheck() {
    try {
        const data = await browserAPI.storage.local.get(['venice_settings_v3']);
        const settings = data.venice_settings_v3 || {};
        const apiKey = settings.apiKey;
        if (!apiKey) return { changes: [], newModels: [], skipped: 'no_key' };

        const headers = {
            'Authorization': `Bearer ${apiKey}`,
            'Accept': 'application/json'
        };

        const [textResp, imageResp] = await Promise.all([
            fetch('https://api.venice.ai/api/v1/models', { headers }),
            fetch('https://api.venice.ai/api/v1/models?type=image', { headers }).catch(() => ({ ok: false }))
        ]);

        if (!textResp.ok) return { changes: [], newModels: [], error: textResp.status };

        const textJson = await textResp.json();
        const textModels = textJson.data || [];

        let imageModels = [];
        if (imageResp.ok) {
            const imgJson = await imageResp.json();
            imageModels = imgJson.data || [];
        }

        const currentPrices = {};
        for (const m of textModels) {
            if (!m.id) continue;
            const spec = m.model_spec || {};
            const pricing = spec.pricing || {};
            const inputVal = typeof pricing.input === 'number' ? pricing.input : (pricing.input?.usd ?? null);
            const outputVal = typeof pricing.output === 'number' ? pricing.output : (pricing.output?.usd ?? null);
            const cacheVal = typeof pricing.cache_input === 'number' ? pricing.cache_input : (pricing.cache_input?.usd ?? null);
            currentPrices[m.id] = {
                type: 'text',
                name: spec.name || m.name || m.id,
                input: inputVal,
                output: outputVal,
                cache_input: cacheVal,
                timestamp: Date.now()
            };
        }

        for (const m of imageModels) {
            if (!m.id) continue;
            const spec = m.model_spec || {};
            const pricing = spec.pricing || {};
            const genVal = typeof pricing.generation === 'number' ? pricing.generation : (pricing.generation?.usd ?? pricing.resolutions?.['1K']?.usd ?? null);
            currentPrices[m.id] = {
                type: 'image',
                name: spec.name || m.name || m.id,
                generation: genVal,
                timestamp: Date.now()
            };
        }

        const lastPrices = settings.lastKnownPrices || {};
        if (Object.keys(lastPrices).length === 0) {
            // First run: save baseline prices without firing notifications
            settings.lastKnownPrices = currentPrices;
            const discovered = settings.discoveredModels || {};
            if (Object.keys(discovered).length === 0) {
                for (const id of Object.keys(currentPrices)) {
                    discovered[id] = 0;
                }
                settings.discoveredModels = discovered;
                settings.discoveryBaselineInitialized = true;
            }
            await browserAPI.storage.local.set({ venice_settings_v3: settings });
            console.log('[Background] Initialized model baseline (' + Object.keys(currentPrices).length + ' models).');
            return { changes: [], newModels: [], isInitial: true };
        }

        const favSet = new Set(settings.favoriteModels || []);
        const recSet = new Set(settings.recentModels || []);
        const changes = [];
        const newModels = [];

        for (const [id, curr] of Object.entries(currentPrices)) {
            const prev = lastPrices[id];
            if (!prev) {
                // Newly added model!
                newModels.push({
                    id,
                    name: curr.name || id,
                    type: curr.type,
                    pricing: curr,
                    timestamp: Date.now(),
                    unread: true
                });
                continue;
            }

            const fieldChanges = [];
            if (curr.type === 'text') {
                const fields = [
                    { key: 'input', label: 'Input (/1M)' },
                    { key: 'output', label: 'Output (/1M)' },
                    { key: 'cache_input', label: 'Cache Read (/1M)' }
                ];
                for (const { key, label } of fields) {
                    if (typeof prev[key] === 'number' && typeof curr[key] === 'number') {
                        const diff = curr[key] - prev[key];
                        if (Math.abs(diff) >= 0.0001) {
                            const pct = prev[key] > 0 ? ((diff / prev[key]) * 100) : 0;
                            fieldChanges.push({
                                field: key,
                                label,
                                oldVal: prev[key],
                                newVal: curr[key],
                                diff,
                                pct: Math.round(pct * 10) / 10
                            });
                        }
                    }
                }
            } else if (curr.type === 'image') {
                if (typeof prev.generation === 'number' && typeof curr.generation === 'number') {
                    const diff = curr.generation - prev.generation;
                    if (Math.abs(diff) >= 0.0001) {
                        const pct = prev.generation > 0 ? ((diff / prev.generation) * 100) : 0;
                        fieldChanges.push({
                            field: 'generation',
                            label: 'Generation (/img)',
                            oldVal: prev.generation,
                            newVal: curr.generation,
                            diff,
                            pct: Math.round(pct * 10) / 10
                        });
                    }
                }
            }

            if (fieldChanges.length > 0) {
                changes.push({
                    id,
                    name: curr.name || id,
                    type: curr.type,
                    isFavorite: favSet.has(id),
                    isRecent: recSet.has(id),
                    fieldChanges,
                    timestamp: Date.now(),
                    unread: true
                });
            }
        }

        // Handle newly detected models
        if (newModels.length > 0) {
            console.log(`[Background] Detected ${newModels.length} new model(s):`, newModels);
            settings.discoveredModels = settings.discoveredModels || {};
            for (const m of newModels) {
                settings.discoveredModels[m.id] = Date.now();
            }

            const existingNewEvents = settings.newModelEvents || [];
            settings.newModelEvents = [...newModels, ...existingNewEvents].slice(0, 50);

            if (settings.newModelAlertsEnabled !== false && browserAPI.notifications) {
                if (newModels.length === 1) {
                    const single = newModels[0];
                    const typeStr = single.type === 'text' ? 'ტექსტური მოდელი' : 'გამოსახულების მოდელი';
                    let priceStr = '';
                    if (single.type === 'text') {
                        const parts = [];
                        if (single.pricing?.input != null) parts.push(`In: $${single.pricing.input}`);
                        if (single.pricing?.output != null) parts.push(`Out: $${single.pricing.output}`);
                        priceStr = parts.join(', ') + ' /1M';
                    } else if (single.pricing?.generation != null) {
                        priceStr = `$${single.pricing.generation}/img`;
                    }

                    browserAPI.notifications.create(`venice-new-model-${single.id}-${Date.now()}`, {
                        type: 'basic',
                        iconUrl: 'icons/icon-128.png',
                        title: `✨ ახალი მოდელი: ${single.name}`,
                        message: `დაემატა ახალი ${typeStr} Venice AI-ში!\n${priceStr ? 'ფასი: ' + priceStr : ''}`,
                        priority: 2
                    }, () => {});
                } else {
                    const names = newModels.slice(0, 3).map(m => m.name).join(', ');
                    const extra = newModels.length > 3 ? ` და კიდევ ${newModels.length - 3}` : '';
                    browserAPI.notifications.create(`venice-new-model-${newModels[0].id}-${Date.now()}`, {
                        type: 'basic',
                        iconUrl: 'icons/icon-128.png',
                        title: `✨ Venice AI: დაემატა ${newModels.length} ახალი მოდელი`,
                        message: `ახალი მოდელები: ${names}${extra}.\nდააკლიკეთ ასარჩევად.`,
                        priority: 2
                    }, () => {});
                }
            }

            browserAPI.runtime.sendMessage({
                action: 'newModelsDetected',
                newModels
            }).catch(() => {});
        }

        // Handle price changes
        if (changes.length > 0) {
            console.log(`[Background] Detected ${changes.length} price change(s):`, changes);
            const existingEvents = settings.priceChangeEvents || [];
            settings.priceChangeEvents = [...changes, ...existingEvents].slice(0, 50);

            if (settings.priceAlertsEnabled !== false && browserAPI.notifications) {
                const favCount = changes.filter(c => c.isFavorite).length;
                let title = 'Venice AI: მოდელების ფასების ცვლილება';
                let message = `${changes.length} მოდელის ფასი განახლდა.`;
                if (favCount > 0) {
                    message = `⭐ ${favCount} რჩეული (Favorite) მოდელის ფასი შეიცვალა! (+${changes.length - favCount} სხვა)`;
                }

                browserAPI.notifications.create(`venice-price-alert-${Date.now()}`, {
                    type: 'basic',
                    iconUrl: 'icons/icon-128.png',
                    title,
                    message,
                    priority: 2
                }, () => {});
            }

            browserAPI.runtime.sendMessage({
                action: 'priceChangesDetected',
                changes
            }).catch(() => {});
        }

        settings.lastKnownPrices = currentPrices;
        await browserAPI.storage.local.set({ venice_settings_v3: settings });
        return { changes, newModels, isInitial: false };
    } catch (err) {
        console.warn('[Background] Price/model check error:', err.message);
        return { changes: [], newModels: [], error: err.message };
    }
}


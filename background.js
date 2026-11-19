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

// 3. Handle runtime messages from sidebar UI
browserAPI.runtime.onMessage.addListener((msg, sender, sendResponse) => {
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

        // Re-read latest settings after network fetches so concurrent UI changes
        // (API key, theme, favorites, etc.) are never overwritten by a stale snapshot.
        const freshData = await browserAPI.storage.local.get(['venice_settings_v3']);
        const latestSettings = freshData.venice_settings_v3 || {};
        const isKa = (latestSettings.language || 'ka') === 'ka';

        const lastPrices = latestSettings.lastKnownPrices || {};
        if (Object.keys(lastPrices).length === 0) {
            // First run: save baseline prices without firing notifications
            latestSettings.lastKnownPrices = currentPrices;
            const discovered = { ...(latestSettings.discoveredModels || {}) };
            if (Object.keys(discovered).length === 0) {
                for (const id of Object.keys(currentPrices)) {
                    discovered[id] = 0;
                }
                latestSettings.discoveredModels = discovered;
                latestSettings.discoveryBaselineInitialized = true;
            }
            await browserAPI.storage.local.set({ venice_settings_v3: latestSettings });
            console.log('[Background] Initialized model baseline (' + Object.keys(currentPrices).length + ' models).');
            return { changes: [], newModels: [], isInitial: true };
        }

        const favSet = new Set(latestSettings.favoriteModels || []);
        const recSet = new Set(latestSettings.recentModels || []);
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
            latestSettings.discoveredModels = { ...(latestSettings.discoveredModels || {}) };
            for (const m of newModels) {
                latestSettings.discoveredModels[m.id] = Date.now();
            }

            const existingNewEvents = latestSettings.newModelEvents || [];
            const existingNewIds = new Set(existingNewEvents.map(e => e.id));
            const uniqueNewEvents = newModels.filter(m => !existingNewIds.has(m.id));
            latestSettings.newModelEvents = [...uniqueNewEvents, ...existingNewEvents].slice(0, 50);

            if (latestSettings.newModelAlertsEnabled !== false && browserAPI.notifications) {
                if (newModels.length === 1) {
                    const single = newModels[0];
                    const typeStr = isKa
                        ? (single.type === 'text' ? 'ტექსტური მოდელი' : 'გამოსახულების მოდელი')
                        : (single.type === 'text' ? 'text model' : 'image model');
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
                        title: isKa ? `✨ ახალი მოდელი: ${single.name}` : `✨ New Model: ${single.name}`,
                        message: isKa
                            ? `დაემატა ახალი ${typeStr} Venice AI-ში!\n${priceStr ? 'ფასი: ' + priceStr : ''}`
                            : `New ${typeStr} added to Venice AI!\n${priceStr ? 'Pricing: ' + priceStr : ''}`,
                        priority: 2
                    }, () => {});
                } else {
                    const names = newModels.slice(0, 3).map(m => m.name).join(', ');
                    const extra = newModels.length > 3
                        ? (isKa ? ` და კიდევ ${newModels.length - 3}` : ` and ${newModels.length - 3} more`)
                        : '';
                    browserAPI.notifications.create(`venice-new-model-${newModels[0].id}-${Date.now()}`, {
                        type: 'basic',
                        iconUrl: 'icons/icon-128.png',
                        title: isKa ? `✨ Venice AI: დაემატა ${newModels.length} ახალი მოდელი` : `✨ Venice AI: ${newModels.length} New Models Added`,
                        message: isKa
                            ? `ახალი მოდელები: ${names}${extra}.\nდააკლიკეთ ასარჩევად.`
                            : `New models: ${names}${extra}.\nClick to select.`,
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
            const existingEvents = latestSettings.priceChangeEvents || [];
            latestSettings.priceChangeEvents = [...changes, ...existingEvents].slice(0, 50);

            if (latestSettings.priceAlertsEnabled !== false && browserAPI.notifications) {
                const favCount = changes.filter(c => c.isFavorite).length;
                const title = isKa ? 'Venice AI: მოდელების ფასების ცვლილება' : 'Venice AI: Model Price Changes';
                let message = isKa
                    ? `${changes.length} მოდელის ფასი განახლდა.`
                    : `${changes.length} model(s) updated their pricing.`;
                if (favCount > 0) {
                    message = isKa
                        ? `⭐ ${favCount} რჩეული (Favorite) მოდელის ფასი შეიცვალა! (+${changes.length - favCount} სხვა)`
                        : `⭐ ${favCount} starred model(s) changed price! (+${changes.length - favCount} others)`;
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

        latestSettings.lastKnownPrices = currentPrices;
        await browserAPI.storage.local.set({ venice_settings_v3: latestSettings });
        return { changes, newModels, isInitial: false };
    } catch (err) {
        console.warn('[Background] Price/model check error:', err.message);
        return { changes: [], newModels: [], error: err.message };
    }
}


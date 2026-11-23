/**
 * src/models/price-monitor.js
 * Comprehensive Price Monitoring Engine for Venice AI Assistant.
 * Detects price reductions/increases across text and image models,
 * alerts the user via Chrome Desktop Notifications & In-Sidebar Badges,
 * and maintains a historical log of price changes.
 */

import { modelRegistry } from './registry.js';
import { Settings } from '../storage/settings.js';
import { getLanguage } from '../i18n/translations.js';

export class PriceMonitor {
    /**
     * Extract normalized price dictionary from enriched model lists
     */
    static extractPrices(models = [], imageModels = []) {
        const prices = {};

        for (const m of models) {
            if (!m.id) continue;
            prices[m.id] = {
                type: 'text',
                name: m.name || m.id,
                input: typeof m.pricing?.input === 'number' ? m.pricing.input : null,
                output: typeof m.pricing?.output === 'number' ? m.pricing.output : null,
                cache_input: typeof m.pricing?.cache_input === 'number' ? m.pricing.cache_input : null,
                timestamp: Date.now()
            };
        }

        for (const m of imageModels) {
            if (!m.id) continue;
            const priceUsd = m.priceUsd ?? m.pricing?.generation?.usd ?? m.pricing?.resolutions?.['1K']?.usd ?? null;
            prices[m.id] = {
                type: 'image',
                name: m.name || m.id,
                generation: typeof priceUsd === 'number' ? priceUsd : null,
                timestamp: Date.now()
            };
        }

        return prices;
    }

    /**
     * Compare previous and current price snapshots and detect any differences
     */
    static detectChanges(oldPrices = {}, newPrices = {}, favoriteModels = [], recentModels = []) {
        const changes = [];
        if (!oldPrices || Object.keys(oldPrices).length === 0) {
            return changes; // First run, no baseline to compare against
        }

        const favSet = new Set(favoriteModels || []);
        const recSet = new Set(recentModels || []);

        for (const [id, current] of Object.entries(newPrices)) {
            const previous = oldPrices[id];
            if (!previous) continue; // New model discovered, not a price change

            const fieldChanges = [];

            if (current.type === 'text') {
                const fields = [
                    { key: 'input', label: 'Input (/1M)' },
                    { key: 'output', label: 'Output (/1M)' },
                    { key: 'cache_input', label: 'Cache Read (/1M)' }
                ];

                for (const { key, label } of fields) {
                    const prevVal = previous[key];
                    const currVal = current[key];
                    if (typeof prevVal === 'number' && typeof currVal === 'number') {
                        const diff = currVal - prevVal;
                        if (Math.abs(diff) >= 0.0001) {
                            const pct = prevVal > 0 ? ((diff / prevVal) * 100) : 0;
                            fieldChanges.push({
                                field: key,
                                label,
                                oldVal: prevVal,
                                newVal: currVal,
                                diff,
                                pct: Math.round(pct * 10) / 10
                            });
                        }
                    }
                }
            } else if (current.type === 'image') {
                const prevVal = previous.generation;
                const currVal = current.generation;
                if (typeof prevVal === 'number' && typeof currVal === 'number') {
                    const diff = currVal - prevVal;
                    if (Math.abs(diff) >= 0.0001) {
                        const pct = prevVal > 0 ? ((diff / prevVal) * 100) : 0;
                        fieldChanges.push({
                            field: 'generation',
                            label: 'Generation (/img)',
                            oldVal: prevVal,
                            newVal: currVal,
                            diff,
                            pct: Math.round(pct * 10) / 10
                        });
                    }
                }
            }

            if (fieldChanges.length > 0) {
                changes.push({
                    id,
                    name: current.name || id,
                    type: current.type,
                    isFavorite: favSet.has(id),
                    isRecent: recSet.has(id),
                    fieldChanges,
                    timestamp: Date.now(),
                    unread: true
                });
            }
        }

        // Sort: Favorites first, then recents, then by name
        changes.sort((a, b) => {
            if (a.isFavorite && !b.isFavorite) return -1;
            if (!a.isFavorite && b.isFavorite) return 1;
            if (a.isRecent && !b.isRecent) return -1;
            if (!a.isRecent && b.isRecent) return 1;
            return a.name.localeCompare(b.name);
        });

        return changes;
    }

    /**
     * Detect genuinely newly introduced models (present in newPrices but absent in oldPrices)
     */
    static detectNewModels(oldPrices = {}, newPrices = {}) {
        const newModels = [];
        if (!oldPrices || Object.keys(oldPrices).length === 0) {
            return newModels; // First run, baseline
        }

        for (const [id, current] of Object.entries(newPrices)) {
            if (!oldPrices[id]) {
                newModels.push({
                    id,
                    name: current.name || id,
                    type: current.type,
                    pricing: current,
                    timestamp: Date.now(),
                    unread: true
                });
            }
        }

        return newModels;
    }
}

/**
 * Trigger Chrome system desktop notification if enabled
 */
export async function notifyPriceChanges(changes = [], quiet = false) {
    if (!changes || changes.length === 0) return;

    const enabled = await Settings.get('priceAlertsEnabled', true);
    if (!enabled) return;

    const isKa = getLanguage() === 'ka';
    const favChanges = changes.filter(c => c.isFavorite);
    const title = isKa ? 'Venice AI: მოდელების ფასების ცვლილება' : 'Venice AI: Model Price Changes';
    let body = '';

    if (favChanges.length > 0) {
        body += isKa
            ? `⭐ ${favChanges.length} რჩეული (Favorite) მოდელის ფასი შეიცვალა!\n`
            : `⭐ ${favChanges.length} favorite model(s) changed price!\n`;
        const favDetails = favChanges.slice(0, 2).map(c => {
            const f = c.fieldChanges[0];
            const arrow = f.diff < 0 ? '↓' : '↑';
            return `${c.name} (${f.label}): $${f.oldVal.toFixed(3)} → $${f.newVal.toFixed(3)} (${arrow}${Math.abs(f.pct)}%)`;
        }).join('\n');
        body += favDetails;
        if (changes.length > favChanges.length) {
            body += isKa
                ? `\n+ კიდევ ${changes.length - favChanges.length} სხვა მოდელი.`
                : `\n+ ${changes.length - favChanges.length} more model(s).`;
        }
    } else {
        body += isKa
            ? `${changes.length} მოდელის ფასი განახლდა.\n`
            : `${changes.length} model price(s) updated.\n`;
        const details = changes.slice(0, 2).map(c => {
            const f = c.fieldChanges[0];
            const arrow = f.diff < 0 ? '↓' : '↑';
            return `${c.name} (${f.label}): $${f.oldVal.toFixed(3)} → $${f.newVal.toFixed(3)} (${arrow}${Math.abs(f.pct)}%)`;
        }).join('\n');
        body += details;
        if (changes.length > 2) {
            body += isKa
                ? `\n+ კიდევ ${changes.length - 2} სხვა მოდელი.`
                : `\n+ ${changes.length - 2} more model(s).`;
        }
    }

    if (!quiet && typeof chrome !== 'undefined' && chrome.notifications && chrome.notifications.create) {
        chrome.notifications.create(`venice-price-alert-${Date.now()}`, {
            type: 'basic',
            iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
            title,
            message: body,
            priority: 2
        }, () => {
            if (chrome.runtime.lastError) {
                console.log('[PriceMonitor] Notification notice:', chrome.runtime.lastError.message);
            }
        });
    }
}

/**
 * Trigger Chrome system desktop notification for newly discovered models
 */
export async function notifyNewModels(newModels = [], quiet = false) {
    if (!newModels || newModels.length === 0) return;

    const enabled = await Settings.get('newModelAlertsEnabled', true);
    if (!enabled) return;

    const isKa = getLanguage() === 'ka';
    let title = '';
    let body = '';
    let notificationId = '';

    if (newModels.length === 1) {
        const m = newModels[0];
        title = isKa ? `✨ ახალი მოდელი: ${m.name}` : `✨ New Model: ${m.name}`;
        const typeStr = isKa
            ? (m.type === 'text' ? 'ტექსტური მოდელი' : 'გამოსახულების მოდელი')
            : (m.type === 'text' ? 'text model' : 'image model');
        let priceStr = '';
        if (m.type === 'text' && m.pricing) {
            const parts = [];
            if (m.pricing.input != null) parts.push(`In: $${m.pricing.input}`);
            if (m.pricing.output != null) parts.push(`Out: $${m.pricing.output}`);
            priceStr = parts.join(', ') + ' /1M';
        } else if (m.pricing?.generation != null) {
            priceStr = `$${m.pricing.generation}/img`;
        }
        body = isKa
            ? `დაემატა ახალი ${typeStr} Venice AI-ში!\n${priceStr ? 'ფასი: ' + priceStr : ''}`
            : `A new ${typeStr} was added to Venice AI!\n${priceStr ? 'Price: ' + priceStr : ''}`;
        notificationId = `venice-new-model-${m.id}-${Date.now()}`;
    } else {
        title = isKa
            ? `✨ Venice AI: დაემატა ${newModels.length} ახალი მოდელი`
            : `✨ Venice AI: ${newModels.length} New Models Added`;
        const names = newModels.slice(0, 3).map(m => m.name).join(', ');
        const extra = newModels.length > 3
            ? (isKa ? ` და კიდევ ${newModels.length - 3}` : ` and ${newModels.length - 3} more`)
            : '';
        body = isKa
            ? `ახალი მოდელები: ${names}${extra}.\nდააკლიკეთ ასარჩევად.`
            : `New models: ${names}${extra}.\nClick to select.`;
        notificationId = `venice-new-model-${newModels[0].id}-${Date.now()}`;
    }

    if (!quiet && typeof chrome !== 'undefined' && chrome.notifications && chrome.notifications.create) {
        chrome.notifications.create(notificationId, {
            type: 'basic',
            iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
            title,
            message: body,
            priority: 2
        }, () => {
            if (chrome.runtime.lastError) {
                console.log('[PriceMonitor] Notification notice:', chrome.runtime.lastError.message);
            }
        });
    }
}

/**
 * Execute a price and model check against Venice API
 * Compares against stored baseline, logs events, dispatches notifications
 */
export async function runPriceCheck({ force = false, source = 'manual', useRegistry = false } = {}) {
    try {
        const apiKey = await Settings.getApiKey();
        if (!apiKey) return { changes: [], newModels: [], isInitial: false };

        if (useRegistry && modelRegistry.models.length > 0 && modelRegistry.lastFetched) {
            const [lastPrices, favoriteModels, recentModels] = await Promise.all([
                Settings.getLastKnownPrices(),
                Settings.get('favoriteModels', []),
                Settings.get('recentModels', [])
            ]);

            const currentPrices = PriceMonitor.extractPrices(modelRegistry.models, modelRegistry.imageModels);
            if (!lastPrices || Object.keys(lastPrices).length === 0) {
                await Settings.saveLastKnownPrices(currentPrices);
                return { changes: [], newModels: [], isInitial: true };
            }

            const changes = PriceMonitor.detectChanges(lastPrices, currentPrices, favoriteModels, recentModels);
            const newModels = PriceMonitor.detectNewModels(lastPrices, currentPrices);

            if (changes.length > 0 || newModels.length > 0 || force) {
                await Settings.saveLastKnownPrices(currentPrices);
            }
            if (newModels.length > 0) {
                await Settings.addNewModelEvents(newModels);
                await notifyNewModels(newModels, false);
                if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                    chrome.runtime.sendMessage({
                        action: 'newModelsDetected',
                        newModels,
                        source
                    }).catch(() => {});
                }
            }
            if (changes.length > 0) {
                await Settings.addPriceChangeEvents(changes);
                await notifyPriceChanges(changes, false);
                if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                    chrome.runtime.sendMessage({
                        action: 'priceChangesDetected',
                        changes,
                        source
                    }).catch(() => {});
                }
            }
            return { changes, newModels, isInitial: false };
        }

        const headers = {
            'Authorization': `Bearer ${apiKey}`,
            'Accept': 'application/json'
        };

        const [textResp, imageResp] = await Promise.all([
            fetch('https://api.venice.ai/api/v1/models', { headers }),
            fetch('https://api.venice.ai/api/v1/models?type=image', { headers }).catch(() => ({ ok: false }))
        ]);

        if (!textResp.ok) return { changes: [], newModels: [], isInitial: false };

        const textJson = await textResp.json();
        const textModels = textJson.data || [];

        let imageModels = [];
        if (imageResp.ok) {
            const imgJson = await imageResp.json();
            imageModels = imgJson.data || [];
        }

        const [discoveredMap, seenNewModels, lastPrices, favoriteModels, recentModels] = await Promise.all([
            Settings.getDiscoveredModels().catch(() => ({})),
            Settings.getSeenNewModels().catch(() => ([])),
            Settings.getLastKnownPrices(),
            Settings.get('favoriteModels', []),
            Settings.get('recentModels', [])
        ]);

        modelRegistry.processModels(textModels, imageModels, discoveredMap, seenNewModels);
        const currentPrices = PriceMonitor.extractPrices(modelRegistry.models, modelRegistry.imageModels);

        // If no lastPrices recorded yet, initialize baseline without alert
        if (!lastPrices || Object.keys(lastPrices).length === 0) {
            await Settings.saveLastKnownPrices(currentPrices);
            console.log('[PriceMonitor] Initial price baseline stored (' + Object.keys(currentPrices).length + ' models).');
            return { changes: [], newModels: [], isInitial: true };
        }

        // Detect any new models and price changes
        const changes = PriceMonitor.detectChanges(lastPrices, currentPrices, favoriteModels, recentModels);
        const newModels = PriceMonitor.detectNewModels(lastPrices, currentPrices);

        if (newModels.length > 0) {
            console.log(`[PriceMonitor] Detected ${newModels.length} new model(s):`, newModels);
            await Settings.addNewModelEvents(newModels);
            await notifyNewModels(newModels);

            // Inform sidebar if open
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                chrome.runtime.sendMessage({
                    action: 'newModelsDetected',
                    newModels,
                    source
                }).catch(() => {});
            }
        }

        if (changes.length > 0) {
            console.log(`[PriceMonitor] Detected ${changes.length} price change(s):`, changes);
            await Settings.addPriceChangeEvents(changes);
            await notifyPriceChanges(changes);

            // Inform sidebar if open
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                chrome.runtime.sendMessage({
                    action: 'priceChangesDetected',
                    changes,
                    source
                }).catch(() => {});
            }
        }

        // Update stored prices to current snapshot
        await Settings.saveLastKnownPrices(currentPrices);

        return { changes, newModels, isInitial: false };
    } catch (err) {
        console.warn('[PriceMonitor] Check failed:', err.message);
        return { changes: [], newModels: [], error: err.message };
    }
}

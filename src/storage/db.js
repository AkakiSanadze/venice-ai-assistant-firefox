/**
 * src/storage/db.js
 * High-performance IndexedDB database for conversations and messages.
 * Prevents chrome.storage.local quota limits and enables fast conversation search and history loading.
 */

const DB_NAME = 'VeniceAssistantDB';
const DB_VERSION = 1;
const CONVERSATIONS_STORE = 'conversations';

class Database {
    constructor() {
        this.db = null;
        this.initPromise = null;
    }

    async init() {
        if (this.db) return this.db;
        if (this.initPromise) return this.initPromise;

        this.initPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = (event) => {
                console.error('[DB] Open error:', event.target.error);
                reject(event.target.error);
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(CONVERSATIONS_STORE)) {
                    const store = db.createObjectStore(CONVERSATIONS_STORE, { keyPath: 'id' });
                    store.createIndex('updatedAt', 'updatedAt', { unique: false });
                    store.createIndex('title', 'title', { unique: false });
                    store.createIndex('isPinned', 'isPinned', { unique: false });
                }
            };
        });

        return this.initPromise;
    }

    /**
     * Get conversation list with metadata only (no heavy message content)
     * For fast history rendering
     */
    async getConversationList(limit = 100) {
        const db = await this.init();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([CONVERSATIONS_STORE], 'readonly');
            const store = transaction.objectStore(CONVERSATIONS_STORE);
            const index = store.index('updatedAt');
            const request = index.openCursor(null, 'prev'); // Most recent first

            const list = [];
            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor && list.length < limit) {
                    const conv = cursor.value;
                    list.push({
                        id: conv.id,
                        title: conv.title || 'New Conversation',
                        createdAt: conv.createdAt,
                        updatedAt: conv.updatedAt,
                        isPinned: !!conv.isPinned,
                        modelUsed: conv.modelUsed || 'default',
                        messageCount: conv.messageCount ?? (conv.messages ? conv.messages.length : 0),
                        lastMessagePreview: conv.lastMessagePreview ?? (
                            conv.messages && conv.messages.length > 0
                                ? (conv.messages[conv.messages.length - 1].content || '').substring(0, 80)
                                : ''
                        )
                    });
                    cursor.continue();
                } else {
                    // Sort pinned to top, then by updatedAt
                    list.sort((a, b) => {
                        if (a.isPinned && !b.isPinned) return -1;
                        if (!a.isPinned && b.isPinned) return 1;
                        return b.updatedAt - a.updatedAt;
                    });
                    resolve(list);
                }
            };

            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get full conversation by ID
     */
    async getConversation(id) {
        const db = await this.init();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([CONVERSATIONS_STORE], 'readonly');
            const store = transaction.objectStore(CONVERSATIONS_STORE);
            const request = store.get(id);

            request.onsuccess = () => resolve(request.result || null);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Save or update conversation
     */
    async saveConversation(conv) {
        const db = await this.init();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([CONVERSATIONS_STORE], 'readwrite');
            const store = transaction.objectStore(CONVERSATIONS_STORE);

            const record = {
                ...conv,
                updatedAt: Date.now()
            };

            if (!record.createdAt) {
                record.createdAt = record.updatedAt;
            }

            // Maintain lightweight list-view fields so the history modal never
            // needs to deserialize full message arrays.
            const msgs = Array.isArray(record.messages) ? record.messages : [];
            record.messageCount = msgs.length;
            record.lastMessagePreview = msgs.length > 0
                ? String(msgs[msgs.length - 1].content || '').substring(0, 80)
                : '';

            const request = store.put(record);
            request.onsuccess = () => resolve(record);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Delete conversation
     */
    async deleteConversation(id) {
        const db = await this.init();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([CONVERSATIONS_STORE], 'readwrite');
            const store = transaction.objectStore(CONVERSATIONS_STORE);
            const request = store.delete(id);

            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Toggle pin status
     */
    async togglePinConversation(id) {
        const conv = await this.getConversation(id);
        if (!conv) return false;
        conv.isPinned = !conv.isPinned;
        await this.saveConversation(conv);
        return conv.isPinned;
    }

    /**
     * Clear all conversations
     */
    async clearAllConversations() {
        const db = await this.init();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([CONVERSATIONS_STORE], 'readwrite');
            const store = transaction.objectStore(CONVERSATIONS_STORE);
            const request = store.clear();

            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Search conversations by text query
     */
    async searchConversations(query) {
        const db = await this.init();
        const q = (query || '').toLowerCase().trim();
        if (!q) return this.getConversationList();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction([CONVERSATIONS_STORE], 'readonly');
            const store = transaction.objectStore(CONVERSATIONS_STORE);
            const request = store.getAll();

            request.onsuccess = () => {
                const all = request.result || [];
                const matches = all.filter(conv => {
                    const titleMatch = (conv.title || '').toLowerCase().includes(q);
                    const messageMatch = (conv.messages || []).some(m =>
                        (m.content || '').toLowerCase().includes(q)
                    );
                    return titleMatch || messageMatch;
                });

                matches.sort((a, b) => b.updatedAt - a.updatedAt);
                resolve(matches.map(conv => ({
                    id: conv.id,
                    title: conv.title,
                    createdAt: conv.createdAt,
                    updatedAt: conv.updatedAt,
                    isPinned: !!conv.isPinned,
                    modelUsed: conv.modelUsed,
                    messageCount: conv.messages ? conv.messages.length : 0
                })));
            };

            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Export all data to JSON
     */
    async exportAll() {
        const db = await this.init();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([CONVERSATIONS_STORE], 'readonly');
            const store = transaction.objectStore(CONVERSATIONS_STORE);
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Import conversations from array
     */
    async importAll(conversations) {
        if (!Array.isArray(conversations)) return 0;
        const db = await this.init();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([CONVERSATIONS_STORE], 'readwrite');
            const store = transaction.objectStore(CONVERSATIONS_STORE);
            let count = 0;

            for (const conv of conversations) {
                if (!conv || typeof conv !== 'object') continue;

                // Minimal schema validation: require a messages array with
                // valid roles; drop arbitrary junk records. An id is required
                // but very old exports without one get a generated id.
                if (!Array.isArray(conv.messages)) continue;
                if (conv.id !== undefined && typeof conv.id !== 'string') continue;
                const validMessages = conv.messages.every(m =>
                    m && typeof m === 'object' &&
                    (m.role === 'user' || m.role === 'assistant' || m.role === 'system') &&
                    (typeof m.content === 'string' || Array.isArray(m.content))
                );
                if (!validMessages) continue;

                const msgs = Array.isArray(conv.messages) ? conv.messages : [];
                const record = {
                    ...conv,
                    id: (conv.id || `conv_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`).substring(0, 128),
                    messageCount: msgs.length,
                    lastMessagePreview: msgs.length > 0
                        ? String(msgs[msgs.length - 1].content || '').substring(0, 80)
                        : '',
                    updatedAt: conv.updatedAt || Date.now(),
                    createdAt: conv.createdAt || conv.updatedAt || Date.now()
                };
                store.put(record);
                count++;
            }

            transaction.oncomplete = () => resolve(count);
            transaction.onerror = () => reject(transaction.error);
        });
    }
}

export const db = new Database();

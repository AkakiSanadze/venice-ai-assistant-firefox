# Chrome Extension Development (Manifest V3)

Use this skill when building, debugging, or modifying Chrome Extension Manifest V3 projects. Covers service workers, message passing, Chrome APIs, and extension-specific patterns.

## Manifest V3 Architecture

```json
{
  "manifest_version": 3,
  "name": "Extension Name",
  "version": "1.0.0",
  "background": {
    "service_worker": "background.js",
    "type": "module"
  },
  "content_scripts": [{
    "matches": ["<all_urls>"],
    "js": ["content-script.js"],
    "run_at": "document_idle"
  }],
  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "permissions": [
    "activeTab",
    "storage",
    "tabs",
    "scripting"
  ],
  "host_permissions": [
    "https://api.example.com/*"
  ],
  "web_accessible_resources": [{
    "resources": ["assets/*"],
    "matches": ["<all_urls>"]
  }]
}
```

## Key Differences from Manifest V2

| MV2 | MV3 |
|-----|-----|
| background pages (persistent) | service_worker (event-based) |
| `chrome.browserAction` | `chrome.action` |
| inline scripts allowed | no inline scripts |
| remote code allowed | no remote code |
| `chrome.extension.getURL()` | `chrome.runtime.getURL()` |

## Service Worker Lifecycle

Service workers in MV3 are **event-driven** and **terminate when idle**. Do not rely on global state.

### Common Patterns

**1. Install/Activate Events**
```javascript
// background.js
self.addEventListener('install', (event) => {
  console.log('Service worker installing');
  event.waitUntil(
    chrome.storage.local.set({ installedAt: Date.now() })
  );
});

self.addEventListener('activate', (event) => {
  console.log('Service worker activated');
  event.waitUntil(clients.claim());
});
```

**2. State Management** - Always persist to storage
```javascript
// BAD: Global state lost when SW terminates
let cachedData = null;

// GOOD: Persistent storage
async function getData() {
  const result = await chrome.storage.local.get(['data']);
  return result.data;
}
```

**3. Keep Worker Alive for Long Tasks**
```javascript
// Use chrome.alarms for periodic tasks
chrome.alarms.create('cleanup', { delayInMinutes: 5 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'cleanup') {
    performCleanup();
  }
});
```

## Message Passing

### Request-Response Pattern

**From content script to service worker:**
```javascript
// content-script.js
const response = await chrome.runtime.sendMessage({
  type: 'FETCH_TRANSCRIPT',
  url: window.location.href
});

// background.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'FETCH_TRANSCRIPT') {
    fetchTranscript(message.url)
      .then(data => sendResponse(data))
      .catch(err => sendResponse({ error: err.message }));
    return true; // Keep channel open for async response
  }
});
```

### Broadcast to All Tabs

```javascript
// background.js
async function broadcastToAllTabs(message) {
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    try {
      await chrome.tabs.sendMessage(tab.id, message);
    } catch (e) {
      // Tab doesn't have content script loaded
    }
  }
}
```

### Connect for Long-Running Communication

```javascript
// content-script.js
const port = chrome.runtime.connect({ name: 'streaming' });

port.postMessage({ type: 'START_STREAM', prompt: '...' });

port.onMessage.addListener((message) => {
  if (message.type === 'CHUNK') {
    appendToUI(message.content);
  }
});

port.onDisconnect.addListener(() => {
  console.log('Stream connection closed');
});

// background.js
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'streaming') {
    port.onMessage.addListener(async (message) => {
      if (message.type === 'START_STREAM') {
        const stream = await startStreaming(message.prompt);
        for await (const chunk of stream) {
          port.postMessage({ type: 'CHUNK', content: chunk });
        }
      }
    });
  }
});
```

## Chrome Storage API

### Storage Structure

```javascript
// storage.js - Wrapper pattern
const storage = {
  async get(key, defaultValue = null) {
    const result = await chrome.storage.local.get([key]);
    return result[key] ?? defaultValue;
  },

  async set(key, value) {
    await chrome.storage.local.set({ [key]: value });
  },

  async remove(key) {
    await chrome.storage.local.remove([key]);
  },

  async clear() {
    await chrome.storage.local.clear();
  },

  async getAll() {
    return await chrome.storage.local.get();
  },

  // Listen for changes
  onChange(callback) {
    chrome.storage.onChanges.addListener((changes) => {
      callback(changes);
    });
  }
};
```

### Storage with Sync

```javascript
// For user settings that should sync across devices
await chrome.storage.sync.set({
  apiKey: 'user-key',
  theme: 'dark',
  model: 'claude-sonnet-45'
});

// Quota: 100KB sync, 5MB local
```

### Change Listener

```javascript
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local') {
    for (const [key, { oldValue, newValue }] of Object.entries(changes)) {
      console.log(`Storage changed: ${key}`, { oldValue, newValue });
      // Update UI accordingly
    }
  }
});
```

## Tabs API

### Query Tabs

```javascript
// Get active tab in current window
const [activeTab] = await chrome.tabs.query({
  active: true,
  currentWindow: true
});

// Get all tabs matching URL
const matchingTabs = await chrome.tabs.query({
  url: 'https://youtube.com/*'
});

// Get specific tab by ID
const tab = await chrome.tabs.get(tabId);
```

### Execute Scripts

```javascript
// Inject content script programmatically
await chrome.scripting.executeScript({
  target: { tabId },
  files: ['content-script.js']
});

// Or run inline function
const result = await chrome.scripting.executeScript({
  target: { tabId },
  func: () => document.title
});
console.log(result[0].result);
```

### Create/Update Tabs

```javascript
// Open new tab
const newTab = await chrome.tabs.create({
  url: 'https://example.com',
  active: true
});

// Update existing tab
await chrome.tabs.update(tabId, {
  url: 'https://newurl.com',
  highlighted: true
});

// Close tab
await chrome.tabs.remove(tabId);
```

## Context Scripts Best Practices

### Isolation

```javascript
// Use unique prefix for DOM elements to avoid conflicts
const PREFIX = 'venice-ai-assistant-';

function createSidebar() {
  const container = document.createElement('div');
  container.id = `${PREFIX}sidebar`;
  container.className = `${PREFIX}container`;
  document.body.appendChild(container);
}
```

### Shadow DOM for Complete Isolation

```javascript
function attachShadowHost() {
  const host = document.createElement('div');
  host.id = 'venice-sidebar-host';
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });

  // Inject styles into shadow root
  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .sidebar { /* styles */ }
  `;
  shadow.appendChild(style);

  return shadow;
}
```

### Wait for DOM Ready

```javascript
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}
```

## Debugging Extensions

### Access Service Worker Console

1. Go to `chrome://extensions/`
2. Enable "Developer mode"
3. Click "service worker" link under your extension
4. DevTools opens with console access

### Common Debugging Commands

```javascript
// In extension console
chrome.storage.local.get().then(console.log);

// List all registered extensions
chrome.runtime.getManifest();

// Get extension ID
chrome.runtime.id;

// Reload extension
chrome.runtime.reload();
```

### Logging Best Practices

```javascript
const LOG_PREFIX = `[VeniceAI:${context}]`;

function debug(...args) {
  if (process.env.NODE_ENV !== 'production') {
    console.log(LOG_PREFIX, ...args);
  }
}
```

## Permissions Guide

### Minimal Permissions

```json
{
  "permissions": [
    "activeTab",      // Current tab only (temporary)
    "storage",        // Save data
    "tabs"            // Query/manage tabs
  ],
  "host_permissions": [
    "https://api.venice.ai/*"  // Specific API endpoints
  ],
  "optional_permissions": [
    "downloads"       // Request only when needed
  ]
}
```

### Request Optional Permissions at Runtime

```javascript
try {
  const granted = await chrome.permissions.request({
    permissions: ['downloads']
  });
  if (Granted) {
    await downloadFile(url);
  }
} catch (err) {
  console.error('Permission denied:', err);
}
```

## Common Patterns

### Keyboard Shortcut (Command)

```json
// manifest.json
{
  "commands": {
    "toggle-sidebar": {
      "suggested_key": {
        "default": "Ctrl+Shift+Y",
        "mac": "Command+Shift+Y"
      },
      "description": "Toggle sidebar"
    }
  }
}
```

```javascript
// background.js
chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-sidebar') {
    chrome.runtime.sendMessage({ type: 'TOGGLE_SIDEBAR' });
  }
});
```

### Context Menu

```javascript
// background.js
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'analyze-with-venice',
    title: 'Analyze with Venice AI',
    contexts: ['selection', 'page']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'analyze-with-venice') {
    chrome.tabs.sendMessage(tab.id, {
      type: 'ANALYZE_SELECTION',
      text: info.selectionText
    });
  }
});
```

### Badge/Icon Updates

```javascript
// Show loading state
await chrome.action.setBadgeText({ text: '...' });
await chrome.action.setBadgeBackgroundColor({ color: '#4285F4' });

// Clear badge
await chrome.action.setBadgeText({ text: '' });
```

## Error Handling

```javascript
// Handle extension-specific errors
try {
  await chrome.tabs.sendMessage(tabId, message);
} catch (error) {
  if (error.message.includes('Could not establish connection')) {
    // Content script not loaded in tab
    console.warn('Tab not injectable:', tabId);
  } else if (error.message.includes('Receiving end does not exist')) {
    // No listener on other end
    console.warn('No message handler');
  } else {
    throw error;
  }
}
```

## Testing

### Manual Testing Checklist

1. Install extension (`chrome://extensions/` → Load unpacked)
2. Reload service worker after code changes
3. Test with fresh tab (not pre-existing)
4. Verify storage persistence after browser restart
5. Test with multiple tabs/windows

### Programmatic Tests

```javascript
// Mock Chrome API for unit tests
global.chrome = {
  storage: {
    local: {
      get: jest.fn(),
      set: jest.fn()
    }
  },
  runtime: {
    sendMessage: jest.fn(),
    onMessage: {
      addListener: jest.fn()
    }
  }
};
```

## Publishing to Chrome Web Store

1. Zip extension files (excluding node_modules, .git)
2. Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
3. Pay $5 one-time fee
4. Create new item, upload ZIP
5. Add screenshots, description, privacy policy
6. Submit for review (typically 1-3 days)

## Security Best Practices

1. **No eval()** - Content Security Policy blocks it
2. **No inline scripts** - Use external JS files only
3. **No remote code** - All code must be bundled
4. **Validate all messages** - Check message structure and sender
5. **Use host_permissions sparingly** - Request minimum needed
6. **Sanitize user input** - Before DOM insertion or storage

```javascript
// Message validation
chrome.runtime.onMessage.addListener((message, sender) => {
  // Verify message structure
  if (!message || typeof message.type !== 'string') {
    return;
  }

  // Verify sender (if needed)
  if (!sender.id || sender.id !== chrome.runtime.id) {
    return;
  }

  // Handle message...
});
```

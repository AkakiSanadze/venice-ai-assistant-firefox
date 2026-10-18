# Streaming SSE (Server-Sent Events)

Use this skill when implementing real-time streaming responses from AI APIs, particularly for chat completions, token-by-token rendering, and progressive content display.

## Overview

Server-Sent Events (SSE) provide a unidirectional stream from server to client over HTTP. Ideal for AI chat where tokens arrive incrementally.

```
Client                          Server
  |                               |
  |-------- HTTP GET ------------>|
  |          (keep alive)         |
  |                               |
  |<------ data: {"token"} -------|
  |<------ data: {"token"} -------|
  |<------ data: {"done": true} --|
  |                               |
  |<------- connection close -----|
```

## SSE Format

### Standard SSE Structure

```
data: {"id":"chat-123","choices":[{"delta":{"content":"Hello"}}]}

data: {"id":"chat-123","choices":[{"delta":{"content":" world"}}]}

data: [DONE]

```

**Key points:**
- Each event starts with `data: ` prefix
- Events separated by double newline (`\n\n`)
- Single newline within JSON is OK
- `[DONE]` signals stream end

## SSE Parser Implementation

### Basic Parser

```javascript
class SSEParser {
  constructor() {
    this.buffer = '';
    this.onChunk = null;
    this.onDone = null;
    this.onError = null;
  }

  append(data) {
    this.buffer += data;

    // Process complete lines
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop(); // Keep incomplete line in buffer

    for (const line of lines) {
      this.processLine(line);
    }
  }

  processLine(line) {
    const trimmed = line.trim();

    // Skip empty lines and comments
    if (!trimmed || trimmed.startsWith(':')) {
      return;
    }

    // Parse data lines
    if (trimmed.startsWith('data: ')) {
      const content = trimmed.slice(6);

      // Check for done signal
      if (content === '[DONE]') {
        this.onDone?.();
        return;
      }

      // Parse JSON
      try {
        const data = JSON.parse(content);
        this.onChunk?.(data);
      } catch (e) {
        console.error('Failed to parse SSE data:', e, content);
      }
    }
  }

  reset() {
    this.buffer = '';
  }
}
```

### Venice AI SSE Parser (with Reasoning Tags)

```javascript
class VeniceSSEParser {
  constructor() {
    this.buffer = '';
    this.fullContent = '';
    this.reasoningContent = '';
    this.isReasoning = false;
    this.onToken = null;
    onReasoningToken = null;
    this.onDone = null;
    this.onError = null;
  }

  append(chunk) {
    this.buffer += chunk;

    const lines = this.buffer.split('\n');
    this.buffer = lines.pop();

    for (const line of lines) {
      this.processLine(line);
    }
  }

  processLine(line) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith(':')) return;

    if (trimmed.startsWith('data: ')) {
      const content = trimmed.slice(6);

      if (content === '[DONE]') {
        this.onDone?.({
          content: this.fullContent.trim(),
          reasoning: this.reasoningContent.trim()
        });
        return;
      }

      try {
        const data = JSON.parse(content);
        const delta = data.choices?.[0]?.delta;

        if (!delta) return;

        // Handle reasoning content (<think> tags)
        if (delta.content) {
          // Check for reasoning tag start
          if (delta.content.includes('<think>')) {
            this.isReasoning = true;
            // Extract content after <think>
            const afterThink = delta.content.split('<think>')[1];
            if (afterThink) {
              this.onReasoningToken?.(afterThink);
            }
          }
          // Check for reasoning tag end
          else if (delta.content.includes('</think>')) {
            // Extract content before </think>
            const beforeClose = delta.content.split('</think>')[0];
            if (beforeClose && this.isReasoning) {
              this.onReasoningToken?.(beforeClose);
            }
            this.isReasoning = false;
          }
          // Normal content
          else if (this.isReasoning) {
            this.onReasoningToken?.(delta.content);
            this.reasoningContent += delta.content;
          } else {
            this.onToken?.(delta.content);
            this.fullContent += delta.content;
          }
        }

        // Handle finish reason
        if (data.choices?.[0]?.finish_reason) {
          this.onDone?.({
            content: this.fullContent.trim(),
            reasoning: this.reasoningContent.trim(),
            finishReason: data.choices[0].finish_reason,
            usage: data.usage
          });
        }
      } catch (e) {
        console.error('SSE parse error:', e, content);
        this.onError?.(e);
      }
    }
  }

  reset() {
    this.buffer = '';
    this.fullContent = '';
    this.reasoningContent = '';
    this.isReasoning = false;
  }
}
```

## Stream Implementation

### Fetch with Streaming

```javascript
async function streamChatCompletion(messages, options = {}) {
  const {
    model = 'claude-sonnet-45',
    temperature = 0.7,
    maxTokens = 4096,
    onToken,
    onDone,
    onError,
    signal
  } = options;

  const response = await fetch('https://api.venice.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
      stream: true
    }),
    signal
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const parser = new VeniceSSEParser();
  parser.onToken = onToken;
  parser.onReasoningToken = options.onReasoningToken;
  parser.onDone = onDone;
  parser.onError = onError;

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        // Process any remaining buffer
        if (parser.buffer) {
          parser.processLine(parser.buffer);
        }
        break;
      }

      const chunk = decoder.decode(value, { stream: true });
      parser.append(chunk);
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      console.log('Stream aborted');
    } else {
      onError?.(error);
    }
  } finally {
    reader.releaseLock();
  }
}
```

### AbortController for Stream Cancellation

```javascript
// Create abort controller
const controller = new AbortController();

// Start streaming
streamChatCompletion(messages, {
  onToken: (token) => appendToUI(token),
  onDone: (result) => console.log('Complete:', result),
  signal: controller.signal
});

// Cancel stream (e.g., user clicks stop)
function stopGeneration() {
  controller.abort();
}

// Timeout with abort
function streamWithTimeout(messages, timeoutMs = 30000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  streamChatCompletion(messages, {
    signal: controller.signal,
    onDone: () => clearTimeout(timeout),
    onError: () => clearTimeout(timeout)
  });
}
```

## Stream Interruption & Resumption

### Save Stream State

```javascript
class StreamManager {
  constructor() {
    this.currentStream = null;
    this.messageHistory = [];
    this.partialResponse = '';
  }

  async startStream(messages, options = {}) {
    // Cancel any existing stream
    this.cancelStream();

    this.currentStream = {
      controller: new AbortController(),
      complete: false,
      tokens: []
    };

    const { controller } = this.currentStream;

    await streamChatCompletion(messages, {
      signal: controller.signal,
      onToken: (token) => {
        this.currentStream.tokens.push(token);
        this.partialResponse += token;
        options.onToken?.(token);
      },
      onDone: (result) => {
        this.currentStream.complete = true;
        this.partialResponse = '';

        // Save to history
        this.messageHistory.push({
          role: 'assistant',
          content: result.content
        });

        options.onDone?.(result);
      },
      onError: options.onError
    });
  }

  cancelStream() {
    if (this.currentStream?.controller) {
      this.currentStream.controller.abort();
      this.currentStream = null;
    }
  }

  // Resume from interruption
  async resumeStream(originalMessages, continuationPrompt = '') {
    const partialContent = this.partialResponse;

    // Clear partial state
    this.partialResponse = '';

    // Create continuation request
    const resumeMessages = [
      ...originalMessages,
      {
        role: 'assistant',
        content: `[Response interrupted at: "${partialContent.slice(-100)}"]`
      },
      {
        role: 'user',
        content: continuationPrompt || 'Please continue your response from where you left off.'
      }
    ];

    return this.startStream(resumeMessages);
  }

  // Get accumulated content
  getContent() {
    return this.currentStream?.tokens.join('') || '';
  }
}
```

### Auto-Reconnect on Network Failure

```javascript
async function resilientStream(messages, options = {}) {
  const {
    maxRetries = 3,
    retryDelay = 1000,
    onToken,
    onDone,
    onError
  } = options;

  let accumulatedContent = '';
  let retryCount = 0;

  while (retryCount <= maxRetries) {
    try {
      await streamChatCompletion(messages, {
        onToken: (token) => {
          accumulatedContent += token;
          onToken?.(token);
        },
        onDone: (result) => {
          onDone?.({
            ...result,
            content: accumulatedContent + result.content,
            wasRetried: retryCount > 0,
            retryCount
          });
        },
        onError: async (error) => {
          retryCount++;

          if (retryCount <= maxRetries) {
            console.log(`Retrying stream (${retryCount}/${maxRetries})...`);

            // Update messages with partial content
            messages = [
              ...messages,
              {
                role: 'assistant',
                content: accumulatedContent
              }
            ];

            // Wait before retry
            await new Promise(r => setTimeout(r, retryDelay * retryCount));
          } else {
            onError?.({
              ...error,
              message: `Stream failed after ${maxRetries} retries`,
              partialContent: accumulatedContent
            });
          }
        }
      });

      // Success - exit loop
      break;
    } catch (error) {
      if (retryCount > maxRetries) {
        throw error;
      }
    }
  }
}
```

## Buffering & Progressive Rendering

### Token Buffering for Smooth Display

```javascript
class TokenBuffer {
  constructor(options = {}) {
    this.buffer = [];
    this.flushSize = options.flushSize || 4; // Flush every N tokens
    this.flushDelay = options.flushDelay || 16; // or every N ms
    this.onFlush = options.onFlush;
    this.flushTimer = null;
  }

  add(token) {
    this.buffer.push(token);

    if (this.buffer.length >= this.flushSize) {
      this.flush();
    } else if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => this.flush(), this.flushDelay);
    }
  }

  flush() {
    if (this.buffer.length > 0 && this.onFlush) {
      this.onFlush(this.buffer.join(''));
    }
    this.buffer = [];

    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
  }

  finalize() {
    this.flush();
  }
}

// Usage with streaming
const buffer = new TokenBuffer({
  flushSize: 3,
  onFlush: (text) => updateUI(text)
});

await streamChatCompletion(messages, {
  onToken: (token) => buffer.add(token),
  onDone: () => buffer.finalize()
});
```

### Progressive Markdown Rendering

```javascript
class ProgressiveMarkdownRenderer {
  constructor(container) {
    this.container = container;
    this.content = '';
    this.debounceTimer = null;
  }

  append(token) {
    this.content += token;

    // Debounce rendering for performance
    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.render();
    }, 50);
  }

  render() {
    // Quick render for complete blocks
    const html = this.quickMarkdownParse(this.content);
    this.container.innerHTML = html;

    // Auto-scroll to bottom
    this.container.scrollTop = this.container.scrollHeight;
  }

  quickMarkdownParse(text) {
    // Simple patterns for progressive rendering
    return text
      // Code blocks (preserve formatting)
      .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>')
      // Inline code
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      // Headers
      .replace(/^### (.*$)/gm, '<h3>$1</h3>')
      .replace(/^## (.*$)/gm, '<h2>$1</h2>')
      .replace(/^# (.*$)/gm, '<h1>$1</h1>')
      // Bold/italic
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      // Links
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
      // Lists
      .replace(/^\s*[-*]\s+(.*$)/gm, '<li>$1</li>')
      // Paragraphs (fallback)
      .replace(/\n\n/g, '</p><p>');
  }

  finalize() {
    this.render();
  }
}
```

## Token Counting

### Estimate Tokens During Stream

```javascript
class TokenCounter {
  constructor() {
    this.inputTokens = 0;
    this.outputTokens = 0;
    this.tokenCache = new Map();
  }

  // Fast approximation: ~4 chars per token for English
  estimateTokens(text) {
    // Check cache first
    if (this.tokenCache.has(text)) {
      return this.tokenCache.get(text);
    }

    // Simple estimation (works well for English)
    const chars = text.length;
    const estimated = Math.ceil(chars / 4);

    // Cache result (limit cache size)
    if (this.tokenCache.size < 1000) {
      this.tokenCache.set(text, estimated);
    }

    return estimated;
  }

  // More accurate word-based estimation
  estimateTokensAdvanced(text, language = 'en') {
    const multipliers = {
      'en': 1.3,      // English: ~1.3 tokens per word
      'es': 1.4,      // Spanish
      'fr': 1.4,      // French
      'de': 1.3,      // German
      'zh': 1.5,      // Chinese (chars to tokens)
      'ja': 1.8,      // Japanese
      'ko': 1.6       // Korean
    };

    const multiplier = multipliers[language] || 1.3;
    const words = text.trim().split(/\s+/).filter(w => w.length > 0);

    return Math.ceil(words.length * multiplier);
  }

  // Count from API usage data
  updateFromUsage(usage) {
    if (usage?.prompt_tokens) {
      this.inputTokens = usage.prompt_tokens;
    }
    if (usage?.completion_tokens) {
      this.outputTokens = usage.completion_tokens;
    }
    return {
      input: this.inputTokens,
      output: this.outputTokens,
      total: this.inputTokens + this.outputTokens
    };
  }

  // Calculate cost
  calculateCost(model) {
    const pricing = MODEL_PRICING[model] || { input: 0.10, output: 0.30 };
    return {
      input: (this.inputTokens / 1000000) * pricing.input,
      output: (this.outputTokens / 1000000) * pricing.output,
      total: (this.inputTokens / 1000000) * pricing.input +
             (this.outputTokens / 1000000) * pricing.output
    };
  }
}

// Usage during streaming
const counter = new TokenCounter();

await streamChatCompletion(messages, {
  onToken: (token) => {
    counter.outputTokens = counter.estimateTokens(token);
    updateTokenDisplay(counter.outputTokens);
  },
  onDone: (result) => {
    const finalCount = counter.updateFromUsage(result.usage);
    console.log('Final token count:', finalCount);
  }
});
```

### Real-Time Token Display Component

```javascript
class TokenDisplay {
  constructor(containerId, model) {
    this.container = document.getElementById(containerId);
    this.model = model;
    this.counter = new TokenCounter();
  }

  update(token) {
    this.counter.outputTokens += this.counter.estimateTokens(token);
    this.render();
  }

  finalize(usage) {
    if (usage) {
      this.counter.updateFromUsage(usage);
    }
    this.render(true);
  }

  render(showCost = false) {
    const { input, output, total } = this.counter;

    let html = `
      <div class="token-display">
        <span class="token-count">${total.toLocaleString()} tokens</span>
    `;

    if (showCost) {
      const cost = this.counter.calculateCost(this.model);
      html += `
        <span class="token-cost">(~$${cost.total.toFixed(4)})</span>
      `;
    }

    html += `
        <span class="token-breakdown">
          (in: ${input.toLocaleString()}, out: ${output.toLocaleString()})
        </span>
      </div>
    `;

    this.container.innerHTML = html;
  }
}
```

## Error Handling

### Comprehensive Stream Error Handler

```javascript
class StreamErrorHandler {
  constructor(options = {}) {
    this.maxRetries = options.maxRetries || 3;
    this.retryDelays = [1000, 2000, 4000]; // Exponential backoff
    this.onError = options.onError;
    this.onRetry = options.onRetry;
  }

  async withRetry(fn, context = '') {
    let lastError;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;

        const errorInfo = this.classifyError(error);
        console.error(`Stream error (${context}):`, errorInfo);

        // Don't retry certain errors
        if (!errorInfo.retriable) {
          this.onError?.(errorInfo);
          throw error;
        }

        // Last attempt failed
        if (attempt >= this.maxRetries) {
          this.onError?.({
            ...errorInfo,
            message: `Failed after ${this.maxRetries} attempts`,
            attempts: attempt + 1
          });
          throw error;
        }

        // Wait before retry
        const delay = this.retryDelays[attempt] || this.retryDelays[this.retryDelays.length - 1];
        console.log(`Retrying in ${delay}ms...`);
        this.onRetry?.({ attempt: attempt + 1, maxRetries, delay, error: errorInfo });
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }

  classifyError(error) {
    const message = error?.message || String(error);
    const status = error?.status || error?.response?.status;

    // HTTP errors
    if (status) {
      switch (status) {
        case 401:
          return { type: 'AUTH_ERROR', message: 'Invalid API key', retriable: false, status };
        case 429:
          return { type: 'RATE_LIMIT', message: 'Rate limit exceeded', retriable: true, status };
        case 500:
        case 502:
        case 503:
        case 504:
          return { type: 'SERVER_ERROR', message: 'Server error', retriable: true, status };
        default:
          return { type: 'HTTP_ERROR', message: `HTTP ${status}`, retriable: status >= 500, status };
      }
    }

    // Network errors
    if (message.includes('fetch') || message.includes('network')) {
      return { type: 'NETWORK_ERROR', message: 'Network error', retriable: true };
    }

    // Abort
    if (error?.name === 'AbortError') {
      return { type: 'ABORTED', message: 'Stream cancelled', retriable: false };
    }

    // Timeout
    if (message.includes('timeout')) {
      return { type: 'TIMEOUT', message: 'Request timeout', retriable: true };
    }

    // Default
    return { type: 'UNKNOWN', message, retriable: false };
  }
}

// Usage
const errorHandler = new StreamErrorHandler({
  maxRetries: 3,
  onRetry: ({ attempt, delay }) => {
    showNotification(`Retrying... (${attempt}/3)`);
  },
  onError: (error) => {
    if (error.type === 'AUTH_ERROR') {
      showAuthRequired();
    } else if (error.type === 'RATE_LIMIT') {
      showRateLimitWarning();
    } else {
      showErrorNotification(error.message);
    }
  }
});

await errorHandler.withRetry(
  () => streamChatCompletion(messages, options),
  'chat-completion'
);
```

## Complete Streaming Component

```javascript
class StreamingChat {
  constructor(container, options = {}) {
    this.container = container;
    this.model = options.model || 'claude-sonnet-45';
    this.maxTokens = options.maxTokens || 4096;
    this.currentAbort = null;
    this.isStreaming = false;

    this.elements = {
      content: container.querySelector('.chat-content'),
      tokenCount: container.querySelector('.token-count'),
      stopButton: container.querySelector('.stop-button')
    };

    this.setupEventListeners();
  }

  setupEventListeners() {
    this.elements.stopButton?.addEventListener('click', () => this.stop());
  }

  async send(messages) {
    if (this.isStreaming) {
      this.stop();
    }

    this.isStreaming = true;
    this.currentAbort = new AbortController();
    this.elements.stopButton?.classList.remove('hidden');

    let content = '';
    const tokenCounter = new TokenCounter();

    try {
      await streamChatCompletion(messages, {
        model: this.model,
        maxTokens: this.maxTokens,
        signal: this.currentAbort.signal,

        onToken: (token) => {
          content += token;
          this.appendToken(token);
          tokenCounter.outputTokens += tokenCounter.estimateTokens(token);
          this.updateTokenCount(tokenCounter.outputTokens);
        },

        onReasoningToken: (token) => {
          // Optionally show reasoning
          console.log('Reasoning:', token);
        },

        onDone: (result) => {
          this.isStreaming = false;
          this.elements.stopButton?.classList.add('hidden');

          // Update with final token count from API
          if (result.usage) {
            const final = tokenCounter.updateFromUsage(result.usage);
            this.updateTokenCount(final.total, true);
          }

          // Save complete message
          this.onComplete?.(content, result);
        },

        onError: (error) => {
          this.isStreaming = false;
          this.elements.stopButton?.classList.add('hidden');
          this.handleError(error, content);
        }
      });
    } catch (error) {
      if (error.name !== 'AbortError') {
        this.handleError(error, content);
      }
    }

    return content;
  }

  appendToken(token) {
    // Create or get current message element
    let messageEl = this.elements.content.querySelector('.message.assistant:last-child');
    if (!messageEl) {
      messageEl = document.createElement('div');
      messageEl.className = 'message assistant';
      this.elements.content.appendChild(messageEl);
    }

    // Append token to content
    const contentEl = messageEl.querySelector('.content') || messageEl;
    contentEl.innerHTML = this.renderMarkdown(contentEl.innerHTML + token);

    // Auto-scroll
    this.elements.content.scrollTop = this.elements.content.scrollHeight;
  }

  updateTokenCount(count, isFinal = false) {
    if (this.elements.tokenCount) {
      this.elements.tokenCount.textContent = isFinal
        ? `${count.toLocaleString()} tokens (final)`
        : `${count.toLocaleString()} tokens...`;
    }
  }

  stop() {
    if (this.currentAbort) {
      this.currentAbort.abort();
      this.currentAbort = null;
    }
    this.isStreaming = false;
    this.elements.stopButton?.classList.add('hidden');
  }

  renderMarkdown(text) {
    // Use your markdown renderer here
    return text
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.*?)`/g, '<code>$1</code>');
  }

  handleError(error, partialContent) {
    if (error.name === 'AbortError') {
      this.appendToken('\n\n*[Generation stopped]*');
    } else {
      this.appendToken(`\n\n**Error:** ${error.message}`);
    }

    this.onError?.(error, partialContent);
  }
}
```

## Best Practices

1. **Always use AbortController** - Enables user cancellation
2. **Buffer tokens** - Flush every 3-4 tokens for smooth rendering
3. **Debounce markdown** - Don't re-parse on every token
4. **Handle partial content** - Save on interruption for resume
5. **Auto-scroll** - Keep viewport at content end
6. **Show token count** - Users want to see usage
7. **Graceful degradation** - Show raw text if markdown fails
8. **Connection timeout** - Abort if no data for 30+ seconds

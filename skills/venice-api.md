# Venice AI API Skill

Use this skill when working with Venice AI API for chat completion, image generation, text-to-speech, vision, or web search operations.

## API Overview

Venice AI is a privacy-focused AI platform providing access to 30+ large language models through an OpenAI-compatible API.

### Base URL
```
https://api.venice.ai/api/v1
```

### Authentication
```
Authorization: Bearer <your-api-key>
Accept-Encoding: gzip, deflate, br
```

## Endpoints

### 1. Chat Completions (Streaming)

```
POST /chat/completions
```

**Request:**
```json
{
  "model": "claude-sonnet-45",
  "messages": [
    {"role": "system", "content": "You are helpful."},
    {"role": "user", "content": "Hello!"}
  ],
  "stream": true,
  "venice_parameters": {
    "include_venice_system_prompt": false,
    "enable_web_search": "on",
    "enable_web_citations": true,
    "strip_thinking_response": false
  }
}
```

**Venice Parameters:**
| Parameter | Values | Description |
|-----------|--------|-------------|
| `include_venice_system_prompt` | `true`/`false` | Include Venice's default system prompt |
| `enable_web_search` | `"on"`/`"off"` | Enable real-time web search |
| `enable_web_citations` | `true`/`false` | Include citation sources |
| `strip_thinking_response` | `true`/`false` | Remove reasoning tags from output |

**Streaming Response:**
```
data: {"id":"chat-xxx","choices":[{"delta":{"content":"Hello"},"finish_reason":null}]}
data: [DONE]
```

### 2. Models List

```
GET /models           - Text models
GET /models?type=image - Image models
```

**Response:**
```json
{
  "data": [{
    "id": "claude-sonnet-45",
    "model_spec": {
      "name": "Claude Sonnet 4.5",
      "pricing": {
        "input": {"usd": 3.75},
        "output": {"usd": 18.75}
      },
      "availableContextTokens": 198000,
      "capabilities": {
        "supportsVision": true
      }
    }
  }]
}
```

### 3. Image Generation

```
POST /images/generations
```

```json
{
  "model": "venice-image",
  "prompt": "A sunset over mountains",
  "n": 1,
  "size": "1024x1024"
}
```

### 4. Text-to-Speech

```
POST /audio/speech
```

```json
{
  "model": "venice-tts",
  "input": "Hello world",
  "voice": "alloy"
}
```

## Model Catalog

### Premium Models (High Performance)
| Model | Input/1M | Output/1M | Context | Best For |
|-------|----------|-----------|---------|----------|
| claude-opus-4-6 | $6.00 | $30.00 | 1M | Complex reasoning, long docs |
| claude-opus-45 | $6.00 | $30.00 | 198K | Analysis, writing |
| claude-sonnet-45 | $3.75 | $18.75 | 198K | Balanced performance |
| gemini-3-pro-preview | $2.50 | $15.00 | 198K | Multimodal tasks |
| gpt-5.2 | $2.19 | $17.50 | 256K | General purpose |
| kimi-k2-5 | $0.75 | $3.75 | 256K | Long context |
| grok-41-fast | $0.50 | $1.25 | 256K | Fast responses |

### Standard Models (Balanced)
| Model | Input/1M | Output/1M | Context | Best For |
|-------|----------|-----------|---------|----------|
| qwen3-coder-480b | $0.75 | $3.00 | 256K | Code generation |
| llama-3.3-70b | $0.70 | $2.80 | 128K | General tasks |
| qwen3-thinking | $0.45 | $3.50 | 128K | Reasoning |
| mistral-31-24b | $0.50 | $2.00 | 128K | Fast, cheap |
| qwen3-235b-instruct | $0.15 | $0.75 | 128K | Budget chats |

### Budget Models (Cost Effective)
| Model | Input/1M | Output/1M | Context | Best For |
|-------|----------|-----------|---------|----------|
| qwen3-4b | $0.05 | $0.15 | 32K | Quick queries |
| gemma-3-27b | $0.12 | $0.20 | 198K | Cheap long context |
| llama-3.2-3b | $0.15 | $0.60 | 128K | Simple tasks |
| gpt-oss-120b | $0.07 | $0.30 | 128K | Open model |

## Vision API (Image Analysis)

```javascript
const messages = [{
  role: 'user',
  content: [
    { type: 'text', text: 'What is in this image?' },
    {
      type: 'image_url',
      image_url: {
        url: 'data:image/jpeg;base64,/9j/4AAQ...'  // base64
        // OR: url: 'https://example.com/image.jpg'
      }
    }
  ]
}];
```

## Web Search Integration

Enable real-time web search with citations:

```javascript
{
  "model": "claude-sonnet-45",
  "messages": [...],
  "venice_parameters": {
    "enable_web_search": "on",
    "enable_web_citations": true
  }
}
```

**Response includes:**
```json
{
  "web_search_metadata": {
    "sources": [
      {"title": "...", "url": "...", "snippet": "..."}
    ]
  }
}
```

## Reasoning Tag Patterns

Models emit reasoning in various tag formats. Parse ALL of these:

| Pattern | Start | End | Models |
|---------|-------|-----|--------|
| Think | `<think>` | `</think>` | Qwen, DeepSeek |
| Thought | `<|begin_of_thought|>` | `<|end_of_thought|>` | Some open models |
| Reasoning | `<reasoning>` | `</reasoning>` | Various |
| Thinking | `<thinking>` | `</thinking>` | Various |
| Kimi | `<kimthink>` | `</kimthink>` | Kimi models |
| Qwen Analysis | `<｜startofanalysis｜>` | `<｜endofanalysis｜>` | Qwen |
| Qwen Tags | `<｜...｜>` | N/A | Qwen family |
| Output | `<output>` | `</output>` | Kimi, others |

**Parser:**
```javascript
function parseReasoning(content) {
  const patterns = [
    { start: '<think', end: '</think' },
    { start: '<|begin_of_thought|>', end: '<|end_of_thought|>' },
    { start: '<reasoning>', end: '</reasoning>' },
    { start: '<thinking>', end: '</thinking>' },
    { start: '<kimthink>', end: '</kimthink>' },
    { start: '<｜startofanalysis｜>', end: '<｜endofanalysis｜>' }
  ];

  let thinkingText = '';
  let visibleText = content;

  for (const p of patterns) {
    const regex = new RegExp(`${p.start}[\\s\\S]*?${p.end}`, 'gi');
    const matches = content.match(regex) || [];
    thinkingText += matches.map(m =>
      m.replace(p.start, '').replace(p.end, '').trim()
    ).join(' ');
    visibleText = visibleText.replace(regex, '');
  }

  return {
    reasoning: thinkingText.trim(),
    content: visibleText.trim()
  };
}
```

## Streaming Implementation

```javascript
async function streamChat(messages, options, onChunk, onDone, onError) {
  const controller = new AbortController();

  const response = await fetch('https://api.venice.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      'Accept-Encoding': 'gzip, deflate, br'
    },
    body: JSON.stringify({
      model: options.model,
      messages,
      stream: true,
      venice_parameters: {
        include_venice_system_prompt: false,
        enable_web_search: options.webSearch ? 'on' : 'off',
        enable_web_citations: options.webSearch || false,
        strip_thinking_response: false
      }
    }),
    signal: controller.signal
  });

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let thinkingText = '';
  let isThinking = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;

      const jsonStr = trimmed.slice(6);
      if (jsonStr === '[DONE]') continue;

      const data = JSON.parse(jsonStr);
      const content = data.choices?.[0]?.delta?.content || '';
      const reasoningContent = data.choices?.[0]?.delta?.reasoning_content || '';

      // Handle reasoning_content field (DeepSeek, GLM)
      if (reasoningContent) {
        thinkingText += reasoningContent;
        onChunk(fullText, thinkingText, false);
      }

      if (content) {
        // Detect thinking tags
        if (content.includes('<think') || content.includes('<|begin_of_thought')) {
          isThinking = true;
        }
        if (content.includes('</think>') || content.includes('<|end_of_thought')) {
          isThinking = false;
        }

        if (isThinking) {
          thinkingText += content;
        } else {
          fullText += content;
        }

        // Strip all thinking tags for display
        const cleanText = fullText
          .replace(/<think[\s\S]*?<\/think>/gi, '')
          .replace(/<\|begin_of_thought\|>[\s\S]*?<\|end_of_thought\|>/gi, '')
          .trim();

        onChunk(cleanText, thinkingText, isThinking);
      }

      // Check for usage
      if (data.usage) {
        onChunk(fullText, thinkingText, false, data.usage);
      }
    }
  }
}
```

## Model Caching Strategy

```javascript
const MODEL_CACHE_KEY = 'venice_models_cache';
const MODEL_CACHE_TTL = 30 * 60 * 1000; // 30 minutes

async function fetchModels(apiKey) {
  // Check memory cache first
  if (memoryCache) return memoryCache;

  // Check localStorage
  const cached = localStorage.getItem(MODEL_CACHE_KEY);
  if (cached) {
    const { data, timestamp, pricing, contextLimits } = JSON.parse(cached);
    if (Date.now() - timestamp < MODEL_CACHE_TTL) {
      return data;
    }
    localStorage.removeItem(MODEL_CACHE_KEY);
  }

  // Fetch from API (parallel)
  const [textResp, imageResp] = await Promise.all([
    fetch('https://api.venice.ai/api/v1/models', {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    }),
    fetch('https://api.venice.ai/api/v1/models?type=image', {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    })
  ]);

  const textData = (await textResp.json()).data || [];
  const imageData = (await imageResp.json()).data || [];

  // Cache to localStorage
  localStorage.setItem(MODEL_CACHE_KEY, JSON.stringify({
    data: { textModels: textData, imageModels: imageData },
    pricing: dynamicPricing,
    contextLimits: dynamicContextLimits,
    timestamp: Date.now()
  }));

  return { textModels: textData, imageModels: imageData };
}
```

## Cost Calculation

```javascript
function calculateCost(model, inputTokens, outputTokens) {
  const pricing = MODEL_PRICING[model] || estimatePricing(model);
  return {
    input: (inputTokens / 1000000) * pricing.input,
    output: (outputTokens / 1000000) * pricing.output,
    total: (inputTokens / 1000000) * pricing.input +
           (outputTokens / 1000000) * pricing.output
  };
}

// Smart estimation for unknown models
function estimatePricing(modelId) {
  const id = modelId.toLowerCase();

  if (id.includes('claude-opus') || id.includes('gpt-5')) {
    return { input: 3.00, output: 15.00 };
  }
  if (id.includes('coder') || id.includes('code')) {
    return { input: 0.75, output: 3.00 };
  }
  if (id.includes('thinking') || id.includes('reasoning')) {
    return { input: 0.50, output: 3.00 };
  }
  if (id.includes('qwen3-4b') || id.includes('gemma')) {
    return { input: 0.10, output: 0.30 };
  }

  // Default
  return { input: 0.20, output: 1.00 };
}
```

## Context Limit Tracking

```javascript
function getContextLimit(model) {
  return MODEL_CONTEXT_LIMITS[model] ||
         estimateContextLimit(model) ||
         128000; // Default 128K
}

function calculateContextUsage(messages, model) {
  const limit = getContextLimit(model);
  const used = messages.reduce((sum, m) =>
    sum + estimateTokens(m.content || ''), 0);

  const percentage = (used / limit) * 100;

  return {
    used,
    limit,
    percentage,
    remaining: limit - used,
    warningLevel: percentage >= 90 ? 'critical' :
                  percentage >= 80 ? 'warning' :
                  percentage >= 60 ? 'caution' : 'normal'
  };
}
```

## Error Handling

| Code | Meaning | Action |
|------|---------|--------|
| 401 | Invalid API key | Prompt user to re-enter key |
| 429 | Rate limit | Exponential backoff retry |
| 500 | Server error | Retry with delay |
| 503 | Model unavailable | Switch to alternative model |

```javascript
async function withRetry(fn, maxRetries = 3) {
  const delays = [1000, 2000, 4000];

  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (error.status === 429 && i < maxRetries) {
        await new Promise(r => setTimeout(r, delays[i]));
        continue;
      }
      throw error;
    }
  }
}
```

## Model Selection Guide

| Task | Recommended Models |
|------|-------------------|
| Code generation | qwen3-coder-480b, grok-code-fast-1 |
| Complex reasoning | claude-opus-4-6, claude-opus-45 |
| Long documents | claude-opus-4-6 (1M), kimi-k2-5 (256K) |
| Vision analysis | gemini-3-pro-preview, claude-sonnet-45 |
| Web research | Any model with `enable_web_search: "on"` |
| Quick queries | qwen3-4b, gemma-3-27b |
| Balanced | claude-sonnet-45, llama-3.3-70b |
| Budget | qwen3-4b, openai-gpt-oss-120b |

## TTS Chunking

For text over 4096 characters, split at natural boundaries:

```javascript
function chunkForTTS(text, maxChunk = 4000) {
  if (text.length <= maxChunk) return [text];

  const chunks = [];
  let remaining = text;

  while (remaining.length > maxChunk) {
    // Priority: paragraph > sentence > clause > word
    const splitPoint =
      remaining.lastIndexOf('\n\n', maxChunk) ||
      remaining.lastIndexOf('. ', maxChunk) ||
      remaining.lastIndexOf(', ', maxChunk) ||
      remaining.lastIndexOf(' ', maxChunk) ||
      maxChunk;

    chunks.push(remaining.slice(0, splitPoint).trim());
    remaining = remaining.slice(splitPoint).trim();
  }

  if (remaining.length > 0) chunks.push(remaining);
  return chunks;
}
```

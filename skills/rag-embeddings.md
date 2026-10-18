# RAG & Embeddings

Use this skill when implementing Retrieval-Augmented Generation (RAG), vector embeddings, semantic search, or knowledge base features.

## Overview

RAG enables AI to access external knowledge by:
1. **Indexing**: Convert documents to embeddings (vectors)
2. **Retrieval**: Find relevant documents via semantic search
3. **Augmentation**: Inject retrieved context into prompts

## Embedding Basics

### What Are Embeddings?

Embeddings are dense vector representations of text that capture semantic meaning. Similar texts have similar vectors (smaller distance).

```
"I love dogs" → [0.12, -0.45, 0.89, ...]  // 768-1024 dimensions
"I hate cats" → [0.15, -0.42, 0.85, ...]  // Similar (both sentiment)
"Dogs are great pets" → [0.10, -0.48, 0.92, ...]  // Very similar to first
```

### Distance Metrics

**Cosine Similarity** (most common for RAG):
```javascript
function cosineSimilarity(a, b) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
// Returns: -1 (opposite) to 1 (identical), 0 = orthogonal
```

**Euclidean Distance**:
```javascript
function euclideanDistance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}
// Returns: 0 (identical) to ∞ (different)
```

**Dot Product** (fast, used by some APIs):
```javascript
function dotProduct(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}
```

## Document Chunking

### Why Chunk?

- Embedding models have token limits (512-8192 tokens)
- Smaller chunks = more precise retrieval
- Balance: too small loses context, too large reduces precision

### Chunking Strategies

**1. Fixed Size with Overlap**
```javascript
function chunkByTokens(text, maxTokens = 500, overlap = 50) {
  const tokens = text.split(/\s+/); // Simplified tokenization
  const chunks = [];

  for (let i = 0; i < tokens.length; i += maxTokens - overlap) {
    const chunk = tokens.slice(i, i + maxTokens).join(' ');
    chunks.push(chunk);
  }

  return chunks;
}
```

**2. Semantic Chunking (by headers/sections)**
```javascript
function chunkBySections(text) {
  const sections = text.split(/\n#{1,6}\s+/); // Markdown headers
  return sections
    .filter(s => s.trim().length > 0)
    .map(section => ({
      content: section.trim(),
      type: 'section'
    }));
}
```

**3. Paragraph-Based**
```javascript
function chunkByParagraphs(text, minChars = 100, maxChars = 2000) {
  const paragraphs = text.split(/\n\s*\n/);
  const chunks = [];
  let currentChunk = '';

  for (const para of paragraphs) {
    if (currentChunk.length + para.length > maxChars) {
      chunks.push(currentChunk.trim());
      currentChunk = para;
    } else {
      currentChunk += '\n\n' + para;
    }
  }

  if (currentChunk.trim().length >= minChars) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}
```

**4. Recursive Character Splitting**
```javascript
function recursiveChunk(text, separators = ['\n\n', '\n', '. ', ' ', '']) {
  if (text.length <= 500) {
    return [text];
  }

  const [separator, ...rest] = separators;

  if (!separator) {
    // Force split at 500 chars
    return [text.slice(0, 500), text.slice(500)];
  }

  const parts = text.split(separator);

  // If split gives reasonable chunks, use them
  if (parts.every(p => p.length <= 500) && parts.length > 1) {
    return parts.filter(p => p.trim().length > 0);
  }

  // Otherwise recurse with next separator
  return recursiveChunk(text, rest);
}
```

## Embedding Generation

### Using Venice AI API

```javascript
async function generateEmbedding(text, model = 'text-embedding-3-small') {
  const response = await fetch('https://api.venice.ai/api/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: model,
      input: text,
      encoding_format: 'float'
    })
  });

  const data = await response.json();
  return data.data[0].embedding; // 768 or 1536 dim vector
}

// Batch embeddings
async function generateEmbeddings(texts, batchSize = 10) {
  const results = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);

    const response = await fetch('https://api.venice.ai/api/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer `Bearer ${API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: batch
      })
    });

    const data = await response.json();
    results.push(...data.data.map(d => d.embedding));
  }

  return results;
}
```

### Popular Embedding Models

| Model | Dimensions | Max Tokens | Use Case |
|-------|------------|------------|----------|
| text-embedding-3-small | 1536 | 8192 | General purpose |
| text-embedding-3-large | 3072 | 8192 | Higher accuracy |
| all-MiniLM-L6-v2 | 384 | 512 | Fast, local |
| mxbai-embed-large | 1024 | 512 | Multilingual |

## Storage Options

### 1. In-Memory (Simple, Fast for Small Datasets)

```javascript
class InMemoryVectorStore {
  constructor() {
    this.vectors = []; // [{ id, embedding, metadata }]
  }

  add(id, embedding, metadata = {}) {
    this.vectors.push({ id, embedding, metadata });
  }

  search(queryEmbedding, topK = 5) {
    const scored = this.vectors.map(item => ({
      ...item,
      score: cosineSimilarity(queryEmbedding, item.embedding)
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}
```

### 2. Chrome Storage (Persistent, Limited)

```javascript
class StorageVectorStore {
  constructor(storageKey = 'venice_rag_store') {
    this.storageKey = storageKey;
  }

  async add(id, embedding, metadata) {
    const store = await this.getAll();
    store.push({ id, embedding, metadata });
    await chrome.storage.local.set({ [this.storageKey]: store });
  }

  async getAll() {
    const result = await chrome.storage.local.get([this.storageKey]);
    return result[this.storageKey] || [];
  }

  async search(queryEmbedding, topK = 5) {
    const store = await this.getAll();

    const scored = store.map(item => ({
      ...item,
      score: cosineSimilarity(queryEmbedding, item.embedding)
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  async clear() {
    await chrome.storage.local.remove([this.storageKey]);
  }
}
```

### 3. External Vector Databases (Production Scale)

**Pinecone:**
```javascript
import { Pinecone } from '@pinecone-database/pinecone';

const pc = new Pinecone({ apiKey: PINECONE_API_KEY });
const index = pc.index('my-index');

// Upsert vectors
await index.upert([{
  id: 'doc-1',
  values: embedding,
  metadata: { title: 'Document Title', url: '...' }
}]);

// Query
const results = await index.query({
  vector: queryEmbedding,
  topK: 5,
  includeMetadata: true
});
```

**ChromaDB (Local):**
```javascript
import { ChromaClient } from 'chromadb';

const client = new ChromaClient({ path: 'http://localhost:8000' });
const collection = await client.getCollection('my-collection');

// Add
await collection.add({
  ids: ['doc-1'],
  embeddings: [embedding],
  metadatas: [{ title: 'Doc' }],
  documents: ['Original text']
});

// Query
const results = await collection.query({
  queryEmbeddings: [queryEmbedding],
  nResults: 5
});
```

## RAG Pipeline

### Complete Implementation

```javascript
class RAGSystem {
  constructor(options = {}) {
    this.apiKey = options.apiKey;
    this.chunkSize = options.chunkSize || 500;
    this.chunkOverlap = options.chunkOverlap || 50;
    this.topK = options.topK || 5;
    this.store = new InMemoryVectorStore();
    this.documents = new Map(); // id -> original doc
  }

  // Index a document
  async indexDocument(id, text, metadata = {}) {
    const chunks = this.chunkText(text);
    const embeddings = await this.generateEmbeddings(chunks);

    for (let i = 0; i < chunks.length; i++) {
      this.store.add(`${id}-chunk-${i}`, embeddings[i], {
        ...metadata,
        chunkIndex: i,
        totalChunks: chunks.length,
        content: chunks[i]
      });
    }

    this.documents.set(id, { text, metadata, indexedAt: Date.now() });

    return { chunks: chunks.length, embeddings: embeddings.length };
  }

  // Search and retrieve context
  async search(query, topK = 5) {
    const queryEmbedding = await this.generateEmbedding(query);
    const results = this.store.search(queryEmbedding, topK);

    return results.map(r => ({
      id: r.id,
      content: r.metadata.content,
      score: r.score,
      metadata: r.metadata
    }));
  }

  // Generate augmented response
  async generateResponse(query, model = 'claude-sonnet-45') {
    const results = await this.search(query, this.topK);

    const context = results
      .map(r => `<document score="${r.score.toFixed(3)}">\n${r.content}\n</document>`)
      .join('\n\n');

    const prompt = `You are a helpful assistant. Use the following context to answer the question.

<context>
${context}
</context>

Question: ${query}

Answer:`;

    const response = await fetch('https://api.venice.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: model,
        messages: [{ role: 'user', content: prompt }],
        stream: true
      })
    });

    return this.parseSSE(response);
  }

  // Utilities
  chunkText(text) {
    const chunks = [];
    const tokens = text.split(/\s+/);

    for (let i = 0; i < tokens.length; i += this.chunkSize - this.chunkOverlap) {
      const chunk = tokens.slice(i, i + this.chunkSize).join(' ');
      chunks.push(chunk);
    }

    return chunks;
  }

  async generateEmbedding(text) {
    const response = await fetch('https://api.venice.ai/api/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: text.slice(0, 8000) // Respect token limit
      })
    });

    const data = await response.json();
    return data.data[0].embedding;
  }

  async generateEmbeddings(texts) {
    const embeddings = [];
    const batchSize = 10;

    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const batchEmbeds = await Promise.all(
        batch.map(t => this.generateEmbedding(t))
      );
      embeddings.push(...batchEmbeds);
    }

    return embeddings;
  }

  async parseSSE(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const chunks = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const text = decoder.decode(value);
      const lines = text.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = JSON.parse(line.slice(6));
          const content = data.choices[0]?.delta?.content;
          if (content) chunks.push(content);
        }
      }
    }

    return chunks.join('');
  }
}
```

## Advanced Techniques

### Hybrid Search (Semantic + Keyword)

```javascript
function hybridSearch(query, vectorResults, keywordResults, alpha = 0.7) {
  // alpha = weight for semantic (0.7 = 70% semantic, 30% keyword)

  const scoreMap = new Map();

  // Normalize and combine vector scores
  for (const result of vectorResults) {
    scoreMap.set(result.id, {
      ...result,
      combinedScore: result.score * alpha
    });
  }

  // Add keyword match scores (BM25-style)
  const queryTerms = query.toLowerCase().split(/\s+/);
  for (const result of keywordResults) {
    const termMatches = queryTerms.filter(t =>
      result.content.toLowerCase().includes(t)
    ).length;
    const keywordScore = termMatches / queryTerms.length;

    const existing = scoreMap.get(result.id) || { ...result, combinedScore: 0 };
    existing.combinedScore += (1 - alpha) * keywordScore;
    scoreMap.set(result.id, existing);
  }

  return Array.from(scoreMap.values())
    .sort((a, b) => b.combinedScore - a.combinedScore);
}
```

### Query Expansion

```javascript
async function expandQuery(query) {
  // Generate related queries for better retrieval
  const prompt = `Generate 3 alternative ways to ask this question. Return only the questions, one per line.

Original: ${query}

Alternatives:`;

  const response = await fetch('https://api.venice.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'qwen3-4b',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7
    })
  });

  const data = await response.json();
  const alternatives = data.choices[0].message.content.split('\n').filter(l => l.trim());

  return [query, ...alternatives.slice(0, 3)];
}

// Use expanded queries for retrieval
async function searchWithExpansion(query) {
  const expandedQueries = await expandQuery(query);
  const allResults = await Promise.all(
    expandedQueries.map(q => rag.search(q, 5))
  );

  // Deduplicate and re-rank
  const uniqueResults = new Map();
  for (const results of allResults) {
    for (const result of results) {
      if (!uniqueResults.has(result.id)) {
        uniqueResults.set(result.id, result);
      }
    }
  }

  return Array.from(uniqueResults.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}
```

### Re-Ranking

```javascript
async function reRank(query, results, model = 'cross-encoder') {
  // Use a cross-encoder for more accurate re-ranking
  const pairs = results.map(r => [query, r.content]);

  const response = await fetch('https://api.venice.ai/api/v1/rerank', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: model,
      query: query,
      documents: results.map(r => r.content)
    })
  });

  const data = await response.json();

  // Map scores back to results
  return data.results
    .map((r, i) => ({ ...results[r.index], rerankScore: r.score }))
    .sort((a, b) => b.rerankScore - a.rerankScore);
}
```

### Metadata Filtering

```javascript
class FilterableVectorStore extends InMemoryVectorStore {
  search(queryEmbedding, topK = 5, filter = null) {
    let items = this.vectors;

    // Apply metadata filter
    if (filter) {
      items = items.filter(item => {
        for (const [key, value] of Object.entries(filter)) {
          if (item.metadata[key] !== value) {
            return false;
          }
        }
        return true;
      });
    }

    const scored = items.map(item => ({
      ...item,
      score: cosineSimilarity(queryEmbedding, item.embedding)
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}

// Usage
const results = await store.search(queryEmbedding, 5, {
  source: 'youtube',
  minDate: '2024-01-01'
});
```

## Best Practices

### 1. Chunk Size Selection
- **Technical docs**: 300-500 tokens (precise)
- **Articles**: 500-800 tokens (balanced)
- **Books/Long-form**: 800-1500 tokens (context-rich)

### 2. Similarity Thresholds
```javascript
const HIGH_RELEVANCE = 0.8;
const MEDIUM_RELEVANCE = 0.6;
const LOW_RELEVANCE = 0.4;

function filterByRelevance(results, threshold = MEDIUM_RELEVANCE) {
  return results.filter(r => r.score >= threshold);
}
```

### 3. Context Window Management
```javascript
function buildContext(results, maxTokens = 4000) {
  const selected = [];
  let tokenCount = 0;

  for (const result of results) {
    const tokens = estimateTokens(result.content);
    if (tokenCount + tokens > maxTokens) break;

    selected.push(result.content);
    tokenCount += tokens;
  }

  return selected.join('\n\n---\n\n');
}

function estimateTokens(text) {
  return Math.ceil(text.split(/\s+/).length * 1.3); // Rough estimate
}
```

### 4. Caching Embeddings
```javascript
const embeddingCache = new Map();

async function cachedEmbedding(text) {
  const hash = await sha256(text);

  if (embeddingCache.has(hash)) {
    return embeddingCache.get(hash);
  }

  const embedding = await generateEmbedding(text);
  embeddingCache.set(hash, embedding);

  return embedding;
}
```

### 5. Progressive Retrieval
```javascript
async function progressiveRetrieval(query, initialK = 3) {
  // Start with small retrieval
  let results = await rag.search(query, initialK);

  // If low confidence, retrieve more
  if (results[0]?.score < 0.6) {
    const more = await rag.search(query, 10);
    results = more;
  }

  return results;
}
```

## Debugging

### Visualize Similarity
```javascript
function logSimilarityMatrix(vectors, labels) {
  console.log('Similarity Matrix:');
  console.log('\t' + labels.join('\t'));

  for (let i = 0; i < vectors.length; i++) {
    const row = [labels[i]];
    for (let j = 0; j < vectors.length; j++) {
      const sim = cosineSimilarity(vectors[i], vectors[j]).toFixed(3);
      row.push(sim);
    }
    console.log(row.join('\t'));
  }
}
```

### Quality Evaluation
```javascript
async function evaluateRAG(query, expectedDocIds) {
  const results = await rag.search(query, 10);
  const retrievedIds = results.map(r => r.id.split('-chunk-')[0]);

  const hits = retrievedIds.filter(id => expectedDocIds.includes(id));
  const precision = hits.length / retrievedIds.length;
  const recall = hits.length / expectedDocIds.length;

  return { precision, recall, f1: 2 * (precision * recall) / (precision + recall) };
}
```

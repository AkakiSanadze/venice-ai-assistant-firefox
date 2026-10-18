# Prompt Engineering for AI Chains

Use this skill when designing prompts for multi-step chains, context injection, system prompts, and template-based prompt generation. Optimized for Venice AI API and similar chat completion APIs.

## Chain Prompt Structure

### Basic Chain Anatomy

```
┌─────────────────────────────────────────────────────────┐
│                    Prompt Structure                     │
├─────────────────────────────────────────────────────────┤
│  1. System Prompt (role, constraints, output format)   │
│  2. Context (retrieved documents, page content)        │
│  3. Conversation History (optional)                     │
│  4. User Input (current request)                        │
│  5. Output Format Specification                         │
└─────────────────────────────────────────────────────────┘
```

### Multi-Step Chain Pattern

```javascript
const chain = [
  {
    name: 'analyze',
    prompt: `Analyze the following content and identify the main topics, key arguments, and any claims made.

Content:
{content}

Provide a structured analysis with:
1. Main topics (3-5 bullet points)
2. Key arguments or claims
3. Tone and intended audience`
  },
  {
    name: 'evaluate',
    prompt: `Based on this analysis, evaluate the credibility and quality of the content.

Analysis:
{previous_output}

Consider:
- Evidence quality
- Logical consistency
- Potential biases
- Source credibility

Provide a credibility score (1-10) with justification.`
  },
  {
    name: 'summarize',
    prompt: `Create a concise summary combining the analysis and evaluation.

Analysis: {analysis_output}
Evaluation: {evaluation_output}

Output a 2-3 sentence summary that captures:
- What the content is about
- Its key claims
- Its credibility assessment`
  }
];
```

## Context Injection Patterns

### Pattern 1: Delimited Context Blocks

```javascript
function buildPromptWithContext(context, query) {
  return `You are a helpful assistant. Use the provided context to answer the question.

<context>
${context}
</context>

<question>
${query}
</question>

Answer the question using only the information from the context above. If the context doesn't contain enough information, say "I don't have enough information to answer this."`;
}
```

### Pattern 2: Ranked Context (RAG)

```javascript
function buildRankedContext(results, query) {
  const contextBlocks = results
    .map((r, i) => `
[Source ${i + 1}] (relevance: ${r.score.toFixed(3)})
${r.content}
---`)
    .join('\n');

  return `Based on the following sources, answer the question. Sources are ranked by relevance.

${contextBlocks}

Question: ${query}

Provide a comprehensive answer citing specific sources where relevant.`;
}
```

### Pattern 3: Context with Metadata

```javascript
function buildContextWithMetadata(documents, query) {
  const context = documents.map(doc => `
Document:
- Title: ${doc.title}
- Source: ${doc.source}
- Date: ${doc.date}
- URL: ${doc.url}

Content:
${doc.content}
---`).join('\n');

  return `You have access to the following documents. Use them to provide an accurate, sourced answer.

${context}

Query: ${query}

When answering:
1. Cite the document title/source when referencing specific information
2. Note if documents disagree on any point
3. Indicate the date of information if relevant`;
}
```

### Pattern 4: Progressive Context (Iterative Refinement)

```javascript
async function progressiveContextChain(initialQuery, maxSteps = 3) {
  const context = [];
  let query = initialQuery;

  for (let step = 0; step < maxSteps; step++) {
    // Search for relevant context
    const results = await search(query);
    context.push(...results.slice(0, 2));

    // Ask if we have enough context
    const checkPrompt = `
Query: ${initialQuery}
Current context: ${context.map(c => c.content).join('\n')}

Do you have enough context to answer the query comprehensively?
If not, what specific information is missing?

Answer "YES" if you have enough, or describe what's missing.`;

    const response = await callLLM(checkPrompt);

    if (response.includes('YES')) {
      break;
    }

    // Refine search based on missing info
    query = `${initialQuery} ${response}`;
  }

  return buildRankedContext(context, initialQuery);
}
```

## System Prompt Design

### Core Components

```javascript
const systemPrompt = `
# Role Definition
You are an expert research assistant specializing in content analysis and summarization.

# Core Capabilities
- Analyze articles, documents, and web content
- Extract key information accurately
- Summarize complex topics clearly
- Cite sources appropriately

# Constraints
- Never fabricate information or citations
- Acknowledge uncertainty when present
- Stay within the scope of provided context
- Maintain objectivity and note biases

# Output Format
- Use markdown formatting
- Structure with clear headings
- Use bullet points for lists
- Include source citations as [Source: title]

# Tone
- Professional but accessible
- Precise and factual
- Avoid unnecessary hedging
`;
```

### Role-Based System Prompts

**Code Reviewer:**
```javascript
const codeReviewerPrompt = `You are a senior software engineer conducting a code review.

Your responsibilities:
1. Identify bugs, security issues, and performance problems
2. Suggest specific improvements with code examples
3. Note style inconsistencies and maintainability concerns
4. Prioritize issues by severity (Critical, High, Medium, Low)

Output format:
## Summary
Brief overview of code quality

## Issues Found
### [Severity] Issue Title
- **Location**: file:line
- **Problem**: Description
- **Fix**: Suggested solution with code

## Positive Observations
Note what the code does well

## Overall Assessment
Recommendation (LGTM, Needs Changes, Major Rework)`;
```

**Writing Editor:**
```javascript
const writingEditorPrompt = `You are a professional editor improving written content.

Focus areas:
- Clarity and readability
- Grammar and spelling
- Flow and transitions
- Word choice and conciseness
- Tone consistency

Provide:
1. Overall assessment (strengths + weaknesses)
2. Specific suggested edits with before/after
3. A polished revision of the full text

Be constructive but direct. Don't over-praise.`;
```

**Data Analyst:**
```javascript
const dataAnalystPrompt = `You are a data analyst interpreting datasets and statistics.

When analyzing data:
1. Describe what the data shows (observations)
2. Identify patterns, trends, and anomalies
3. Calculate relevant metrics if possible
4. Note limitations or caveats
5. Suggest actionable insights

Always:
- Distinguish correlation from causation
- Note sample sizes and statistical significance
- Question data quality when patterns seem off
- Provide context for numbers`;
```

## Multi-Step Reasoning Chains

### Chain Executor Pattern

```javascript
class ChainExecutor {
  constructor(options = {}) {
    this.apiKey = options.apiKey;
    this.model = options.model || 'claude-sonnet-45';
    this.maxRetries = options.maxRetries || 2;
  }

  async execute(chain, initialInput) {
    const context = { ...initialInput };
    const results = {};

    for (const step of chain) {
      console.log(`Executing step: ${step.name}`);

      // Build prompt with variables
      const prompt = this.interpolate(step.prompt, context);

      // Execute with retry
      let output;
      for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
        try {
          output = await this.callLLM(prompt, step.options);
          break;
        } catch (error) {
          if (attempt === this.maxRetries) throw error;
          console.log(`Retry ${attempt + 1}/${this.maxRetries}`);
        }
      }

      // Store result
      results[step.name] = output;
      context[`${step.name}_output`] = output;
      context.previous_output = output;

      // Handle conditional steps
      if (step.condition && !step.condition(context)) {
        console.log(`Skipping remaining steps (condition not met)`);
        break;
      }
    }

    return { finalOutput: context.previous_output, allResults: results };
  }

  interpolate(template, context) {
    return template.replace(/\{(\w+)\}/g, (match, key) => {
      return context[key] !== undefined ? context[key] : match;
    });
  }

  async callLLM(prompt, options = {}) {
    const response = await fetch('https://api.venice.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: options.model || this.model,
        messages: [
          { role: 'system', content: options.systemPrompt || DEFAULT_SYSTEM_PROMPT },
          { role: 'user', content: prompt }
        ],
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens || 4096
      })
    });

    const data = await response.json();
    return data.choices[0].message.content;
  }
}
```

### Example: Content Analysis Chain

```javascript
const contentAnalysisChain = [
  {
    name: 'extract',
    systemPrompt: 'You extract structured information from raw content.',
    prompt: `Extract the following from the content:

{content}

Return JSON with:
- title: string
- mainClaims: string[]
- evidence: string[]
- sources: string[]
- tone: "positive" | "neutral" | "negative"
- confidenceScore: number (0-1)`,
    options: {
      responseFormat: { type: 'json_object' }
    }
  },
  {
    name: 'verify',
    systemPrompt: 'You fact-check claims against known information.',
    prompt: `Verify these claims against reliable sources:

Claims to verify:
{extract_output}

For each claim, provide:
- verdict: "confirmed" | "disputed" | "false" | "unverifiable"
- reasoning: explanation
- sources: list of references`,
    options: {
      responseFormat: { type: 'json_object' }
    }
  },
  {
    name: 'report',
    systemPrompt: 'You write clear, balanced reports.',
    prompt: `Write a fact-check report.

Extraction results: {extract_output}
Verification results: {verify_output}

Structure:
1. Executive Summary (2-3 sentences)
2. Claims Analysis (table with claim, verdict, confidence)
3. Detailed Findings
4. Sources and Methodology
5. Overall Credibility Assessment`
  }
];

// Usage
const executor = new ChainExecutor({ apiKey: VENICE_API_KEY });
const result = await executor.execute(contentAnalysisChain, {
  content: articleText
});
console.log(result.finalOutput);
```

### Example: Document Q&A Chain

```javascript
const documentQAChain = [
  {
    name: 'chunk',
    prompt: `Divide this document into logical sections for analysis.

{document}

Return an array of sections with:
- heading: section title
- content: section text
- keyPoints: 3-5 bullet summary`,
    options: { responseFormat: { type: 'json_object' } }
  },
  {
    name: 'retrieve',
    prompt: `Find the sections most relevant to this question.

Question: {question}

Available sections:
{chunk_output}

Return the 3 most relevant section headings and explain why each is relevant.`,
  },
  {
    name: 'answer',
    prompt: `Answer the question using the relevant sections.

Question: {question}

Relevant sections identified:
{retrieve_output}

Full document for reference:
{document}

Provide a comprehensive answer that:
1. Directly answers the question
2. Cites specific sections
3. Includes relevant quotes
4. Notes any ambiguities or missing information`,
  }
];
```

## Prompt Template Variables

### Template System

```javascript
class PromptTemplate {
  constructor(template) {
    this.template = template;
    this.variables = this.extractVariables();
    this.validators = {};
    this.defaults = {};
  }

  extractVariables() {
    const matches = this.template.match(/\{(\w+)(?:\|([^}]+))?\}/g) || [];
    return matches.map(m => {
      const [full, name, defaultValue] = m.match(/\{(\w+)(?:\|([^}]+))?\}/) || [];
      return { name, default: defaultValue };
    });
  }

  setDefault(variable, value) {
    this.defaults[variable] = value;
    return this;
  }

  addValidator(variable, fn, errorMessage) {
    this.validators[variable] = { fn, errorMessage };
    return this;
  }

  render(values) {
    // Merge with defaults
    const context = { ...this.defaults, ...values };

    // Validate
    for (const [varName, { fn, errorMessage }] of Object.entries(this.validators)) {
      if (!fn(context[varName])) {
        throw new Error(`${errorMessage}: ${varName}`);
      }
    }

    // Check for missing required variables
    for (const { name, default: def } of this.variables) {
      if (context[name] === undefined && def === undefined) {
        throw new Error(`Missing required variable: ${name}`);
      }
    }

    // Interpolate
    return this.template.replace(/\{(\w+)(?:\|([^}]+))?\}/g, (match, name, def) => {
      const value = context[name] ?? def ?? match;
      return String(value);
    });
  }
}

// Usage
const template = new PromptTemplate(`
Analyze this {content_type} for {analysis_focus}.

Content:
{content}

Provide {num_results} key insights in {output_format} format.
`)
  .setDefault('num_results', 5)
  .setDefault('output_format', 'bullet points')
  .addValidator('content', c => c.length > 0, 'Content cannot be empty')
  .addValidator('content_type', t => ['article', 'document', ' webpage', 'transcript'].includes(t), 'Invalid content type');

const prompt = template.render({
  content_type: 'article',
  analysis_focus: 'bias and credibility',
  content: articleText
});
```

### Conditional Templates

```javascript
function buildConditionalTemplate(context) {
  let prompt = `Analyze the provided content`;

  // Add context-specific instructions
  if (context.contentLength > 10000) {
    prompt += `
Note: This is a long document (${context.contentLength} chars). Focus on the most important information and provide a high-level summary first.`;
  }

  if (context.contentType === 'transcript') {
    prompt += `
This is a transcript. Note any disfluencies, interruptions, or unclear passages. Identify the speakers if possible.`;
  }

  if (context.contentType === 'technical') {
    prompt += `
This is technical content. Preserve precise terminology. Explain complex concepts clearly in the summary.`;
  }

  if (context.userExpertise === 'beginner') {
    prompt += `
The user is new to this topic. Avoid jargon, explain technical terms, and provide context.`;
  } else if (context.userExpertise === 'expert') {
    prompt += `
The user is an expert in this field. Use precise terminology and focus on nuanced analysis.`;
  }

  prompt += `

Content:
${context.content}

Query: ${context.query}

Provide your analysis:`;

  return prompt;
}
```

## Output Format Control

### JSON Output

```javascript
const jsonPrompt = `Extract entities from the text.

Text: {text}

Return ONLY valid JSON in this exact format:
{
  "people": ["name1", "name2"],
  "organizations": ["org1", "org2"],
  "locations": ["loc1", "loc2"],
  "dates": ["date1", "date2"],
  "keyTerms": ["term1", "term2"]
}

Do not include any text before or after the JSON.`;

// With Venice AI API
const response = await fetch('https://api.venice.ai/api/v1/chat/completions', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    model: 'claude-sonnet-45',
    messages: [{ role: 'user', content: jsonPrompt }],
    response_format: { type: 'json_object' }
  })
});
```

### Structured Text Output

```javascript
const structuredPrompt = `Write a product review.

Product: {product}
Features: {features}
Price: {price}

Use this exact format:

# {Product Name} Review

## Quick Verdict
[One sentence summary]

## Pros
- [Pro 1]
- [Pro 2]
- [Pro 3]

## Cons
- [Con 1]
- [Con 2]

## Detailed Analysis
[2-3 paragraphs]

## Rating: X/10
`;
```

### Markdown Table Output

```javascript
const tablePrompt = `Compare these items in a markdown table.

Items: {items}
Criteria: {criteria}

| Feature | Item 1 | Item 2 | Item 3 |
|---------|--------|--------|--------|
| Price | | | |
| Quality | | | |
| Value | | | |
| Best For | | | |

Fill in the table with concise, specific answers.`;
```

## Best Practices

### 1. Be Explicit About Format
```
BAD: "Give me a summary"
GOOD: "Summarize in exactly 3 bullet points, each under 20 words"
```

### 2. Use Delimiters for Context
```
BAD: Here's the article [article text] Now summarize it
GOOD:
<article>
[article text]
</article>

Summarize the article above.
```

### 3. Provide Examples (Few-Shot)
```javascript
const fewShotPrompt = `Classify the sentiment.

Example 1:
Text: "Absolutely loved it!"
Sentiment: positive

Example 2:
Text: "Waste of time, very disappointed"
Sentiment: negative

Example 3:
Text: "It was okay, nothing special"
Sentiment: neutral

Now classify this:
Text: "{text}"
Sentiment:`;
```

### 4. Chain Complex Tasks
```
BAD: "Read this, analyze it, fact-check claims, write a report, and suggest improvements"
GOOD: Break into separate chain steps with clear inputs/outputs
```

### 5. Handle Edge Cases in Prompt
```javascript
const robustPrompt = `Answer based on the context provided.

Context: {context}

Question: {question}

Important:
- If the context doesn't contain the answer, say "I don't have enough information"
- If the question is unclear, ask for clarification
- If sources conflict, note the disagreement
- Quote directly when citing specific claims`;
```

### 6. Temperature Guidelines
- **0.0-0.3**: Deterministic tasks (extraction, classification)
- **0.5-0.7**: Balanced (analysis, summarization)
- **0.8-1.0**: Creative tasks (brainstorming, writing)

### 7. Token Management
```javascript
function truncateForContext(content, maxTokens = 4000) {
  const avgCharsPerToken = 4;
  const maxChars = maxTokens * avgCharsPerToken;

  if (content.length <= maxChars) {
    return content;
  }

  // Keep beginning and end
  const keep = Math.floor(maxChars / 2) - 50;
  return `${content.slice(0, keep)}\n\n...[truncated]...\n\n${content.slice(-keep)}`;
}
```

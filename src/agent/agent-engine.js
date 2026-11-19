/**
 * src/agent/agent-engine.js
 * Venice-Optimized Autonomous ReAct (Reasoning + Acting) Agent Engine.
 * Supports native browser tab inspection, URL scraping, safe math,
 * live Venice web search, and Venice Image Studio generation.
 */

import { PageReader } from '../context/page-reader.js';
import { veniceAPI } from '../api/venice.js';

export const AGENT_SYSTEM_PROMPT = `You are an elite, autonomous AI Browser Agent powered by Venice AI.
You have direct access to browser tools to investigate, research, browse tabs, scrape URLs, perform calculations, and search the live web to solve the user's request with 100% precision.

Available Tools:
1. read_active_tab(): Reads the title, URL, user selection, and full clean page content (including YouTube transcripts or PDF if applicable) of the currently active webpage.
2. search_web(query: string): Searches the live internet for recent news, facts, documentation, prices, or counterarguments requiring live web verification.
3. list_open_tabs(): Returns a list of all open browser tabs (titles, URLs, IDs).
4. read_tab_by_id(tabId: number): Reads the content of a specific tab from list_open_tabs().
5. scrape_url(url: string): Fetches and extracts readable text from any specific web URL directly.
6. calculate(expression: string): Evaluates mathematical formulas and calculations with 100% precision.
7. generate_image(prompt: string, style?: string, aspectRatio?: string): Generates an AI image via Venice Image Studio.

STRICT REAC PROTOCOL RULES:
On EVERY turn, you MUST strictly choose ONE of the following two formats. DO NOT output conversational preamble or promises before taking actions!

--- FORMAT 1: CALLING A TOOL (When you need to search, read tabs, or investigate) ---
Thought: <Concise reasoning on what you know and what specific tool action you need next>
Action: tool_name({"parameter": "value"})

(Your output for this turn MUST end immediately after Action: ... so the system can execute the tool and return the Observation.)

--- FORMAT 2: FINAL ANSWER (ONLY when ALL research, analysis, and searches are complete) ---
Thought: <I have all necessary information and am ready to present the final answer>
Final Answer: <Your comprehensive, beautifully formatted response in the user's language>

CRITICAL RULES FOR MULTI-PART & RESEARCH REQUESTS:
1. If the user asks to "extract theses AND find counterarguments / search internet":
   - NEVER output a partial answer saying "Now I will search...". That is an invalid format.
   - If you have the context (e.g. YouTube transcript), identify the main claims in your Thought and immediately execute:
     Action: search_web({"query": "<specific counterarguments keywords>"})
   - Wait for the Observation with search results, and ONLY THEN output Final Answer containing BOTH the theses AND the counterarguments!
2. Never output conversational promises like "ახლა მოვიძიებ..." or "I will now search the web" without the exact Action: search_web(...) command.
3. If no external tools are needed (e.g., general concept questions), you may respond directly with Final Answer: <response>.
4. Always formulate your Final Answer in the same language as the user's prompt (e.g., Georgian if the user prompted in Georgian).

FEW-SHOT EXAMPLES:

Example 1 (Video / Article Analysis + Finding Counterarguments / Fact-Checking):
Context provided: [Transcript of video discussing geopolitical economic policies, 'diesel deal', and EU crisis]
User: "ამომიღე მთავარი თეზისები და მომიძიე ინტერნეტში რა კონტრარგუმენტები არსებობს მათ წინააღმდეგ."
Step 1:
Thought: The user wants me to extract the main theses from the video and find counterarguments against them on the live internet. From the transcript, the key claims are that the 'diesel deal' was election PR and caused European economic damage. Before providing the final answer, I must first search the live web for counterarguments, economic criticisms, and opposing analyses regarding these specific claims.
Action: search_web({"query": "diesel deal Trump EU energy crisis criticism counterarguments"})

Step 2 (After system returns Observation with search results):
Thought: I have the video claims from the transcript and verified counterarguments with sources from web search. I am ready to synthesize the complete final response.
Final Answer: ### 📌 ვიდეოს მთავარი თეზისები
1. ...
### 🔍 ინტერნეტში მოძიებული კონტრარგუმენტები და ფაქტები
1. ...
### ⚖️ შეჯამება და ანალიზი
...

Example 2 (Direct Question requiring no tools):
User: "რა არის ReAct არქიტექტურა?"
Step 1:
Thought: This is a conceptual knowledge question that requires no external browsing or web verification.
Final Answer: ReAct (Reasoning + Acting) არის...`;

/**
 * Tool Registry definition
 */
export const BROWSER_TOOLS = {
    read_active_tab: async () => {
        try {
            const res = await PageReader.extractContext({ autoOpenTranscript: true });
            if (!res || !res.available || !res.content) {
                return 'No readable text content extracted from the active page.';
            }
            return JSON.stringify({
                title: res.title || 'Untitled',
                url: res.url || '',
                type: res.type || 'webpage',
                hasTranscript: Boolean(res.hasTranscript),
                content: (res.content || '').slice(0, 32000)
            });
        } catch (err) {
            return `Error reading active tab: ${err.message}`;
        }
    },

    search_web: async ({ query }) => {
        if (!query) return 'Error: query is required for search_web.';
        try {
            // First attempt: Venice API chat with live web citations
            const veniceSearchRes = await veniceAPI.chatCompletion({
                model: 'deepseek-v4-flash',
                messages: [{ role: 'user', content: `Please search and summarize findings with sources for: ${query}` }],
                webSearch: true,
                temperature: 0.1
            }).catch(() => null);

            if (veniceSearchRes && (veniceSearchRes.content || (veniceSearchRes.citations && veniceSearchRes.citations.length > 0))) {
                return JSON.stringify({
                    summary: veniceSearchRes.content.slice(0, 3000),
                    sources: (veniceSearchRes.citations || []).slice(0, 5).map(c => ({
                        title: c.title,
                        url: c.url,
                        snippet: c.content
                    }))
                });
            }

            // Fallback: DuckDuckGo instant search
            const endpoint = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
            const resp = await fetch(endpoint);
            if (!resp.ok) return `Search HTTP error: ${resp.status}`;
            const data = await resp.json();
            const results = [];
            if (data.AbstractText) {
                results.push({ title: data.Heading || query, snippet: data.AbstractText, url: data.AbstractURL });
            }
            if (Array.isArray(data.RelatedTopics)) {
                data.RelatedTopics.slice(0, 4).forEach(t => {
                    if (t.Text && t.FirstURL) {
                        results.push({ title: t.Text.slice(0, 60), snippet: t.Text, url: t.FirstURL });
                    }
                });
            }
            return results.length > 0 ? JSON.stringify(results) : `No direct results found for "${query}".`;
        } catch (err) {
            return `Search error: ${err.message}`;
        }
    },

    list_open_tabs: async () => {
        try {
            const tabs = await PageReader.getOpenTabs();
            if (!Array.isArray(tabs) || tabs.length === 0) {
                return 'No accessible open tabs found.';
            }
            return JSON.stringify(tabs.map(t => ({ id: t.id, title: t.title, url: t.url })));
        } catch (err) {
            return `Error listing tabs: ${err.message}`;
        }
    },

    read_tab_by_id: async ({ tabId }) => {
        if (!tabId) return 'Error: tabId is required.';
        try {
            const numericId = Number(tabId);
            if (!Number.isFinite(numericId)) return `Invalid tabId: ${tabId}`;
            const tab = await chrome.tabs.get(numericId);
            if (!tab) return `Tab ${tabId} not found.`;
            const res = await PageReader.extractTabContent(tab, { autoOpenTranscript: true });
            if (!res || !res.content) {
                return `Tab ${tabId} returned no readable text or is inaccessible.`;
            }
            return JSON.stringify({
                title: res.title || tab.title || 'Untitled',
                url: res.url || tab.url || '',
                type: res.type || 'webpage',
                content: (res.content || '').slice(0, 32000)
            });
        } catch (err) {
            return `Error reading tab ${tabId}: ${err.message}`;
        }
    },

    scrape_url: async ({ url }) => {
        if (!url) return 'Error: url is required.';
        let parsedUrl;
        try {
            parsedUrl = new URL(url);
        } catch {
            return 'Error: Invalid URL format.';
        }
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
            return `Error: Unsupported URL protocol "${parsedUrl.protocol}". Only http and https are allowed.`;
        }
        try {
            const resp = await fetch(parsedUrl.toString());
            if (!resp.ok) return `HTTP error fetching URL: ${resp.status}`;
            const html = await resp.text();
            const clean = html
                .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
            return clean.slice(0, 6000) || 'No readable text content extracted from URL.';
        } catch (err) {
            return `Failed to scrape URL: ${err.message}`;
        }
    },

    calculate: async ({ expression }) => {
        if (!expression) return 'Error: expression is required.';
        try {
            const val = safeEvaluateMath(expression);
            return `Calculation Result: ${val}`;
        } catch (err) {
            return `Calculation error: ${err.message}`;
        }
    },

    generate_image: async ({ prompt, style = 'Photographic', aspectRatio = '1:1' }) => {
        if (!prompt) return 'Error: prompt is required for generate_image.';
        try {
            const imageUrl = await veniceAPI.generateImage({
                prompt,
                style,
                aspectRatio,
                model: 'flux-2-pro'
            });
            if (!imageUrl) {
                return 'Image generation completed without an image URL.';
            }
            return JSON.stringify({
                status: 'success',
                prompt,
                imageUrl,
                message: 'Image successfully generated via Venice Image Studio.'
            });
        } catch (err) {
            return `Image generation failed: ${err.message}`;
        }
    }
};

/**
 * Execute tool dynamically by name and parsed arguments
 */
export async function executeTool(toolName, args = {}) {
    const fn = BROWSER_TOOLS[toolName];
    if (typeof fn !== 'function') {
        return {
            success: false,
            output: `Error: Unknown tool "${toolName}". Available: ${Object.keys(BROWSER_TOOLS).join(', ')}`
        };
    }

    try {
        const output = await fn(args);
        return { success: true, output };
    } catch (err) {
        return { success: false, output: `Tool execution failed: ${err.message}` };
    }
}

/**
 * Parse Thought from model output
 */
export function parseThought(text = '') {
    const match = text.match(/(?:^|\n)(?:Thought|ფიქრი):\s*([\s\S]*?)(?=\n(?:Action|მოქმედება|ხელსაწყო|Final Answer|საბოლოო პასუხი):|$)/i);
    return match ? match[1].trim() : null;
}

const MATH_CONSTANTS = {
    PI: Math.PI,
    E: Math.E
};

const MATH_FUNCTIONS = {
    sqrt: Math.sqrt,
    pow: Math.pow,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    abs: Math.abs,
    round: Math.round,
    floor: Math.floor,
    ceil: Math.ceil,
    min: Math.min,
    max: Math.max,
    log: Math.log
};

/**
 * CSP-safe recursive-descent math expression evaluator (no eval/new Function)
 */
export function safeEvaluateMath(expression) {
    if (typeof expression !== 'string' || !expression.trim()) {
        throw new Error('Empty expression');
    }

    const tokens = [];
    let i = 0;
    const len = expression.length;

    while (i < len) {
        const ch = expression[i];
        if (/\s/.test(ch)) {
            i++;
            continue;
        }
        if (/[0-9.]/.test(ch)) {
            const numMatch = expression.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
            if (!numMatch) throw new Error(`Invalid number at position ${i}`);
            tokens.push({ type: 'num', value: parseFloat(numMatch[0]) });
            i += numMatch[0].length;
            continue;
        }
        if (/[a-zA-Z_]/.test(ch)) {
            const idMatch = expression.slice(i).match(/^[a-zA-Z_][a-zA-Z0-9_.]*/);
            let name = idMatch[0];
            if (name.startsWith('Math.')) {
                name = name.slice(5);
            }
            tokens.push({ type: 'id', value: name });
            i += idMatch[0].length;
            continue;
        }
        if (expression.slice(i, i + 2) === '**') {
            tokens.push({ type: 'op', value: '^' });
            i += 2;
            continue;
        }
        if ('+-*/%^(),'.includes(ch)) {
            tokens.push({ type: ch === '(' || ch === ')' || ch === ',' ? ch : 'op', value: ch });
            i++;
            continue;
        }
        throw new Error(`Unsupported character "${ch}"`);
    }

    let pos = 0;
    const peek = () => tokens[pos] || null;
    const consume = () => tokens[pos++];

    function parseExpr() {
        let left = parseTerm();
        while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
            const op = consume().value;
            const right = parseTerm();
            left = op === '+' ? left + right : left - right;
        }
        return left;
    }

    function parseTerm() {
        let left = parsePower();
        while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
            const op = consume().value;
            const right = parsePower();
            if (op === '*') left *= right;
            else if (op === '/') {
                if (right === 0) throw new Error('Division by zero');
                left /= right;
            } else {
                left %= right;
            }
        }
        return left;
    }

    function parsePower() {
        const base = parseUnary();
        if (peek()?.type === 'op' && peek().value === '^') {
            consume();
            const exp = parsePower();
            return Math.pow(base, exp);
        }
        return base;
    }

    function parseUnary() {
        if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
            const op = consume().value;
            const val = parseUnary();
            return op === '-' ? -val : val;
        }
        return parsePrimary();
    }

    function parsePrimary() {
        const tok = peek();
        if (!tok) throw new Error('Unexpected end of expression');
        if (tok.type === 'num') {
            consume();
            return tok.value;
        }
        if (tok.type === '(') {
            consume();
            const val = parseExpr();
            if (peek()?.type !== ')') throw new Error('Missing closing parenthesis');
            consume();
            return val;
        }
        if (tok.type === 'id') {
            consume();
            if (peek()?.type === '(') {
                const fn = MATH_FUNCTIONS[tok.value];
                if (!fn) throw new Error(`Unknown function: ${tok.value}`);
                consume(); // '('
                const args = [];
                if (peek()?.type !== ')') {
                    args.push(parseExpr());
                    while (peek()?.type === ',') {
                        consume();
                        args.push(parseExpr());
                    }
                }
                if (peek()?.type !== ')') throw new Error('Missing closing parenthesis in function call');
                consume();
                return fn(...args);
            }
            if (Object.prototype.hasOwnProperty.call(MATH_CONSTANTS, tok.value)) {
                return MATH_CONSTANTS[tok.value];
            }
            throw new Error(`Unknown identifier: ${tok.value}`);
        }
        throw new Error(`Unexpected token: ${tok.value}`);
    }

    const result = parseExpr();
    if (pos < tokens.length) {
        throw new Error(`Unexpected trailing token: ${tokens[pos].value}`);
    }
    if (!Number.isFinite(result)) {
        throw new Error('Result is not finite');
    }
    return result;
}

/**
 * Extract balanced outer (...) content starting at openIdx, respecting strings and escapes.
 */
function extractBalancedParens(text, openIdx) {
    let depth = 0;
    let inQuote = null;
    let escaped = false;

    for (let i = openIdx; i < text.length; i++) {
        const ch = text[i];
        if (escaped) {
            escaped = false;
            continue;
        }
        if (inQuote) {
            if (ch === '\\') {
                escaped = true;
            } else if (ch === inQuote) {
                inQuote = null;
            }
            continue;
        }
        if (ch === '"' || ch === "'") {
            inQuote = ch;
            continue;
        }
        if (ch === '(') {
            depth++;
        } else if (ch === ')') {
            depth--;
            if (depth === 0) {
                return text.slice(openIdx + 1, i);
            }
        }
    }
    return text.slice(openIdx + 1);
}

/**
 * Parse Action line from model output: e.g., Action: search_web({"query": "bitcoin price"})
 */
export function parseToolAction(text = '') {
    const actionMatch = text.match(/(?:Action|მოქმედება|ხელსაწყო):\s*`?([a-zA-Z0-9_]+)`?/i);
    if (!actionMatch) return null;

    const tool = actionMatch[1].trim();
    let rawArgs = '';
    let cursor = actionMatch.index + actionMatch[0].length;
    while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
    if (text[cursor] === '(') {
        rawArgs = extractBalancedParens(text, cursor).trim();
    }
    let args = {};

    if (rawArgs) {
        const mapSingleArg = (singleStr) => {
            if (tool === 'search_web') return { query: singleStr };
            if (tool === 'scrape_url') return { url: singleStr };
            if (tool === 'calculate') return { expression: singleStr };
            if (tool === 'generate_image') return { prompt: singleStr };
            return { arg: singleStr };
        };

        try {
            const parsed = JSON.parse(rawArgs);
            args = (typeof parsed === 'string') ? mapSingleArg(parsed) : (parsed || {});
        } catch (err) {
            // Handle single quotes e.g. {'query': 'abc'}
            try {
                const jsonized = rawArgs.replace(/'/g, '"');
                const parsed = JSON.parse(jsonized);
                args = (typeof parsed === 'string') ? mapSingleArg(parsed) : (parsed || {});
            } catch (_) {
                // Fallback: handle single string arguments like Action: search_web("news") or ('news')
                const strMatch = rawArgs.match(/^['"]([\s\S]*?)['"]$/);
                if (strMatch) {
                    args = mapSingleArg(strMatch[1]);
                } else {
                    // Fallback: key=value or key="value"
                    const kwMatch = rawArgs.match(/^([a-zA-Z0-9_]+)\s*=\s*['"]?([\s\S]*?)['"]?$/);
                    if (kwMatch) {
                        args = { [kwMatch[1]]: kwMatch[2] };
                    }
                }
            }
        }
    }

    return { tool, args };
}

/**
 * Parse Final Answer from model output
 */
export function parseFinalAnswer(text = '') {
    const match = text.match(/(?:Final Answer|საბოლოო პასუხი):\s*([\s\S]*)$/i);
    return match ? match[1].trim() : null;
}

/**
 * Run Autonomous Agent Task
 * Orchestrates multi-step ReAct loop with step update notifications.
 *
 * @param {Object} params
 * @param {string} params.model - Venice model ID
 * @param {string} params.userPrompt - User prompt or task
 * @param {Array} [params.conversationHistory=[]]
 * @param {string} [params.initialContext=''] - Preloaded page context or file content
 * @param {Function} [params.onStepUpdate] - async (stepEvent) => void
 * @param {AbortSignal} [params.signal] - Abort signal
 * @param {number} [params.maxSteps=5]
 * @param {number} [params.budgetCap=0.05]
 * @returns {Promise<{success: boolean, finalAnswer: string, steps: Array, error?: string}>}
 */
export async function runAgentTask({
    model = 'deepseek-v4-flash',
    userPrompt,
    conversationHistory = [],
    initialContext = '',
    onStepUpdate = async () => {},
    signal = null,
    maxSteps = 5,
    budgetCap = 0.05
}) {
    if (!userPrompt) {
        return { success: false, error: 'userPrompt is required.' };
    }

    const effectiveModel = (!model || model === 'default') ? 'deepseek-v4-flash' : model;

    const steps = [];
    const messages = [
        { role: 'system', content: AGENT_SYSTEM_PROMPT }
    ];

    if (initialContext && initialContext.trim()) {
        messages.push({
            role: 'system',
            content: `The following is the active browser page context / attached files already loaded in the user's workspace:\n\n${initialContext.trim()}\n\nYou can use this context immediately to analyze the content, extract theses, or answer the user's request. You do NOT need to call read_active_tab() if this context already contains what is needed, though you may still use search_web() or other tools for verification, external sources, or counterarguments.`
        });
    }

    // Include recent non-system conversation history for context
    if (Array.isArray(conversationHistory)) {
        conversationHistory.slice(-4).forEach(m => {
            if (m.role === 'user' || m.role === 'assistant') {
                messages.push({ role: m.role, content: m.content });
            }
        });
    }

    messages.push({ role: 'user', content: userPrompt });

    let finalAnswer = null;
    let budgetCapReached = false;
    const startTime = Date.now();
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalCost = 0;
    let searchCount = 0;

    for (let stepIndex = 0; stepIndex < maxSteps; stepIndex++) {
        if (signal?.aborted) {
            return {
                success: false,
                error: 'Agent execution stopped by user.',
                steps,
                metrics: {
                    promptTokens: totalPromptTokens,
                    completionTokens: totalCompletionTokens,
                    totalTokens: totalPromptTokens + totalCompletionTokens,
                    durationMs: Date.now() - startTime,
                    cost: totalCost,
                    searchCount
                }
            };
        }

        await onStepUpdate({
            type: 'thinking',
            stepIndex: stepIndex + 1,
            maxSteps
        });

        let llmResult;
        try {
            llmResult = await veniceAPI.chatCompletion({
                model: effectiveModel,
                messages,
                temperature: 0.1,
                signal
            });
        } catch (err) {
            return {
                success: false,
                error: `Model call failed at step ${stepIndex + 1}: ${err.message}`,
                steps,
                metrics: {
                    promptTokens: totalPromptTokens,
                    completionTokens: totalCompletionTokens,
                    totalTokens: totalPromptTokens + totalCompletionTokens,
                    durationMs: Date.now() - startTime,
                    cost: totalCost,
                    searchCount
                }
            };
        }

        if (llmResult.usage) {
            totalPromptTokens += llmResult.usage.prompt_tokens || 0;
            totalCompletionTokens += llmResult.usage.completion_tokens || 0;
        }
        if (llmResult.cost) {
            const costVal = typeof llmResult.cost === 'number' ? llmResult.cost : (llmResult.cost?.usd || 0);
            totalCost += costVal;
        }

        const modelOutput = llmResult.content || '';
        const thought = parseThought(modelOutput);
        const action = parseToolAction(modelOutput);
        const directFinal = parseFinalAnswer(modelOutput);

        if (thought) {
            await onStepUpdate({
                type: 'thought',
                stepIndex: stepIndex + 1,
                thought
            });
        }

        // Check if model emitted Final Answer directly
        if (directFinal !== null) {
            finalAnswer = directFinal;
            steps.push({
                stepIndex: stepIndex + 1,
                thought,
                action: null,
                observation: null,
                finalAnswer
            });
            break;
        }

        // If no tool action was requested:
        if (!action) {
            const hasPendingSearchIntent = /ახლა\s+მოვიძიებ|შემდეგ\s+მოვიძიებ|მოვიძიებ\s+ინტერნეტში|დავძებნი|გადავამოწმებ|now\s+I\s+will\s+search|I\s+will\s+now\s+search|let\s+me\s+search|next,\s*I\s+will\s+search|searching\s+the\s+web/i.test(modelOutput);
            const userWantedSearch = /ინტერნეტში|მოიძიე|კონტრარგუმენტ|გადაამოწმე|search|counterargument|factcheck/i.test(userPrompt);

            // Self-Correction: If the model indicated it needs to search or user requested research,
            // and we still have steps available, don't exit prematurely! Prompt the agent to call the tool.
            if ((hasPendingSearchIntent || (userWantedSearch && searchCount === 0)) && stepIndex < maxSteps - 1) {
                messages.push({ role: 'assistant', content: modelOutput });
                messages.push({
                    role: 'user',
                    content: 'System: You provided initial analysis and stated you need to search the web for counterarguments/verification, but you did not output the Action command. Please immediately execute the search tool now:\nAction: search_web({"query": "<specific search keywords in English or Georgian>"})'
                });
                steps.push({
                    stepIndex: stepIndex + 1,
                    thought: thought || 'Extracted initial theses from context; proceeding to search web for counterarguments.',
                    action: null,
                    observation: 'Prompted agent to execute pending web search action.'
                });
                continue;
            }

            finalAnswer = modelOutput.replace(/^(?:Thought|ფიქრი):.*$/gim, '').trim() || modelOutput;
            steps.push({
                stepIndex: stepIndex + 1,
                thought,
                action: null,
                observation: null,
                finalAnswer
            });
            break;
        }

        // Tool Action identified
        // Budget Cap Check: Stop calling further tools if budget ceiling is reached
        const estimatedSearchFee = action.tool === 'search_web' ? 0.01 : 0;
        const currentEffectiveCost = totalCost + (searchCount * 0.01);
        if (budgetCap > 0 && (currentEffectiveCost + estimatedSearchFee >= budgetCap)) {
            budgetCapReached = true;
            await onStepUpdate({
                type: 'budget_limit',
                message: `Budget ceiling of $${budgetCap.toFixed(3)} reached. Synthesizing answer with current findings...`,
                currentCost: currentEffectiveCost,
                budgetCap
            });
            break;
        }

        await onStepUpdate({
            type: 'action',
            stepIndex: stepIndex + 1,
            tool: action.tool,
            args: action.args,
            thought
        });

        // Execute Tool
        if (action.tool === 'search_web') {
            searchCount++;
        }
        const toolResult = await executeTool(action.tool, action.args);
        const observationText = toolResult.output;

        await onStepUpdate({
            type: 'observation',
            stepIndex: stepIndex + 1,
            tool: action.tool,
            output: observationText
        });

        steps.push({
            stepIndex: stepIndex + 1,
            thought,
            action,
            observation: observationText
        });

        // Feed back into conversation history
        messages.push({ role: 'assistant', content: modelOutput });
        messages.push({ role: 'user', content: `Observation: ${observationText}` });
    }

    // Synthesize final response if max steps or budget cap reached
    if (!finalAnswer) {
        if (signal?.aborted) {
            return {
                success: false,
                error: 'Agent execution stopped by user.',
                steps,
                metrics: {
                    promptTokens: totalPromptTokens,
                    completionTokens: totalCompletionTokens,
                    totalTokens: totalPromptTokens + totalCompletionTokens,
                    durationMs: Date.now() - startTime,
                    cost: totalCost,
                    searchCount,
                    budgetCapReached
                }
            };
        }

        await onStepUpdate({
            type: 'synthesizing',
            message: budgetCapReached
                ? 'Synthesizing answer within configured budget ceiling...'
                : 'Synthesizing final answer from gathered observations...'
        });

        const synthInstruction = budgetCapReached
            ? 'The budget limit has been reached. Please synthesize a comprehensive, high-quality final answer based strictly on the observations gathered so far.'
            : 'You have gathered all needed observations. Now provide your Final Answer in clean Markdown.';

        messages.push({
            role: 'user',
            content: synthInstruction
        });

        try {
            const synthResult = await veniceAPI.chatCompletion({
                model: effectiveModel,
                messages,
                temperature: 0.2,
                signal
            });
            if (synthResult.usage) {
                totalPromptTokens += synthResult.usage.prompt_tokens || 0;
                totalCompletionTokens += synthResult.usage.completion_tokens || 0;
            }
            if (synthResult.cost) {
                const costVal = typeof synthResult.cost === 'number' ? synthResult.cost : (synthResult.cost?.usd || 0);
                totalCost += costVal;
            }
            const raw = synthResult.content || '';
            finalAnswer = parseFinalAnswer(raw) || raw.replace(/^Thought:.*$/gim, '').trim();
        } catch (err) {
            finalAnswer = 'Completed tool analysis, but encountered an issue generating final summary.';
        }
    }

    await onStepUpdate({
        type: 'final_answer',
        finalAnswer,
        steps,
        budgetCapReached
    });

    return {
        success: true,
        finalAnswer,
        steps,
        budgetCapReached,
        metrics: {
            promptTokens: totalPromptTokens,
            completionTokens: totalCompletionTokens,
            totalTokens: totalPromptTokens + totalCompletionTokens,
            durationMs: Date.now() - startTime,
            cost: totalCost,
            searchCount,
            budgetCapReached
        }
    };
}

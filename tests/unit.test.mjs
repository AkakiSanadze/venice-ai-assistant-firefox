import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// Minimal Chrome MV3 & DOM shims for importing extension modules in Node
globalThis.chrome = {
    storage: {
        local: {
            get: (_, cb) => cb?.({}),
            set: (_, cb) => cb?.()
        },
        session: {
            get: (_, cb) => cb?.({}),
            set: (_, cb) => cb?.()
        },
        onChanged: { addListener: () => {} }
    },
    runtime: {
        id: 'test-extension-id',
        getURL: (p) => `chrome-extension://test/${p}`,
        getManifest: () => ({ version: '5.7.4' }),
        onMessage: { addListener: () => {} },
        sendMessage: () => {}
    },
    tabs: {
        query: async () => [],
        get: async () => null
    }
};

const { safeEvaluateMath, parseToolAction } = await import('../src/agent/agent-engine.js');
const { Markdown } = await import('../src/ui/markdown.js');
const { splitIntoSentences } = await import('../src/ui/tts-player.js');
const { estimateTokens, calculateCostBreakdown } = await import('../src/utils/tokens.js');
const { TRANSLATIONS } = await import('../src/i18n/translations.js');
const { modelRegistry } = await import('../src/models/registry.js');
const { PriceMonitor } = await import('../src/models/price-monitor.js');

function loadContentScriptExports() {
    const code = fs.readFileSync(path.join(ROOT, 'content-script.js'), 'utf8');
    const sandbox = {
        chrome: globalThis.chrome,
        location: { href: 'https://example.com', hostname: 'example.com', pathname: '/', search: '' },
        document: { title: 'Test', body: { cloneNode: () => ({ innerText: '' }) }, querySelectorAll: () => [] },
        console,
        setTimeout,
        clearTimeout,
        URL
    };
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox);
    return sandbox;
}

test('Agent safeEvaluateMath evaluates valid expressions without eval/Function', () => {
    assert.equal(safeEvaluateMath('2 + 3 * 4'), 14);
    assert.equal(safeEvaluateMath('(2 + 3) * 4'), 20);
    assert.equal(safeEvaluateMath('2 ^ 3 ^ 2'), 512); // right-associative
    assert.equal(safeEvaluateMath('2 ** 10'), 1024);
    assert.equal(safeEvaluateMath('-5 + +3'), -2);
    assert.equal(safeEvaluateMath('Math.sqrt(144) + pow(2, 5)'), 44);
    assert.equal(Math.round(safeEvaluateMath('Math.PI * 2') * 1000) / 1000, 6.283);
    assert.equal(safeEvaluateMath('min(10, 3, 7) + max(1, 9)'), 12);

    assert.throws(() => safeEvaluateMath('1 / 0'), /Division by zero/);
    assert.throws(() => safeEvaluateMath('process.exit(1)'), /Unknown/);
    assert.throws(() => safeEvaluateMath(''), /Empty expression/);
    assert.throws(() => safeEvaluateMath('alert(1)'), /Unknown function/);
});

test('Agent parseToolAction handles nested parens and strings accurately', () => {
    const nested = parseToolAction('Thought: compute\nAction: calculate({"expression": "Math.pow(2, (3 + 1))"})');
    assert.deepEqual(nested, { tool: 'calculate', args: { expression: 'Math.pow(2, (3 + 1))' } });

    const withParensInsideText = parseToolAction('Action: search_web("Venice AI (MV3) pricing")');
    assert.deepEqual(withParensInsideText, { tool: 'search_web', args: { query: 'Venice AI (MV3) pricing' } });

    const noArgs = parseToolAction('Action: read_active_tab()');
    assert.deepEqual(noArgs, { tool: 'read_active_tab', args: {} });

    const missing = parseToolAction('Just regular prose without tool calls');
    assert.equal(missing, null);
});

test('Markdown blocks raw <details>/HTML injection and unsafe javascript: citations', () => {
    const xssPayload = '<details open ontoggle="alert(1)"><summary>x</summary><img src=x onerror="alert(2)"></details>';
    const rendered = Markdown.render(xssPayload);
    assert.equal(rendered.includes('<details'), false);
    assert.equal(rendered.includes('<img'), false);
    assert.equal(rendered.includes('&lt;details'), true);

    const safeCitRendered = Markdown.render('Claim ^1^ and [^2]', [
        { url: 'javascript:alert(1)', title: 'Evil' },
        { url: 'https://venice.ai/docs', title: 'Venice Docs' }
    ]);
    assert.equal(safeCitRendered.includes('javascript:'), false);
    assert.equal(safeCitRendered.includes('href="https://venice.ai/docs"'), true);

    const sourcesHtml = Markdown.renderSourcesBlock([
        { url: 'data:text/html,<script>alert(1)</script>', title: 'Bad' },
        { url: 'https://example.com/article', title: 'Good' }
    ]);
    assert.equal(sourcesHtml.includes('data:text/html'), false);
    assert.equal(sourcesHtml.includes('https://example.com/article'), true);
});

test('Markdown highlightCode does not corrupt &#39; HTML entities into comments', () => {
    const highlighted = Markdown.highlightCode("const msg = 'Hello #world';\n# python comment");
    assert.equal(highlighted.includes('&#39;'), true);
    // The escaped quote entity inside string must stay a string token, not break on '#'
    assert.equal(highlighted.includes('&<span class="token-comment">#39;'), false);
    assert.equal(highlighted.includes('<span class="token-comment"># python comment</span>'), true);
});

test('TTS splitIntoSentences preserves URLs, decimals, and abbreviations', () => {
    const input = 'Visit https://venice.ai/docs today. Version 5.7.2 costs $3.14 e.g. for pro users! მუშაობს კარგად.';
    const sentences = splitIntoSentences(input);
    assert.equal(sentences.length, 3);
    assert.ok(sentences[0].includes('https://venice.ai/docs'));
    assert.ok(sentences[1].includes('5.7.2'));
    assert.ok(sentences[1].includes('3.14'));
    assert.ok(sentences[2].includes('მუშაობს კარგად'));
});

test('Tokens estimateTokens handles Latin vs Georgian scripts and cost breakdown adds web search fee', () => {
    assert.equal(estimateTokens(''), 0);
    const enTokens = estimateTokens('Hello world this is a test string.');
    const kaTokens = estimateTokens('გამარჯობა მსოფლიო ეს არის სატესტო ტექსტი.');
    assert.ok(enTokens > 0);
    assert.ok(kaTokens > enTokens * 0.5);

    const breakdown = calculateCostBreakdown('deepseek-v4-flash', 1000, 500, 0.002, 0, { hasWebSearch: true });
    assert.equal(breakdown.tokenCost, 0.002);
    assert.equal(breakdown.searchCost, 0.01);
    assert.ok(Math.abs(breakdown.totalCost - 0.012) < 1e-9);
});

test('i18n TRANSLATIONS has 100% key parity and zero Georgian characters leaking into EN', () => {
    function flatten(obj, prefix = '', out = {}) {
        for (const [k, v] of Object.entries(obj)) {
            const fullKey = prefix ? `${prefix}.${k}` : k;
            if (v && typeof v === 'object' && !Array.isArray(v)) {
                flatten(v, fullKey, out);
            } else {
                out[fullKey] = v;
            }
        }
        return out;
    }

    const kaFlat = flatten(TRANSLATIONS.ka);
    const enFlat = flatten(TRANSLATIONS.en);

    const kaKeys = Object.keys(kaFlat).sort();
    const enKeys = Object.keys(enFlat).sort();
    assert.deepEqual(enKeys, kaKeys);

    // Explicitly allowed language switcher/sample labels in EN dictionary
    const allowGeorgianKeys = new Set(['header.langSwitch', 'settings.langGeorgian', 'settings.previewKa']);
    for (const key of enKeys) {
        if (allowGeorgianKeys.has(key)) continue;
        const val = String(enFlat[key]);
        assert.equal(
            /[\u10A0-\u10FF]/.test(val),
            false,
            `Unexpected Georgian characters in EN translation "${key}": ${val}`
        );
    }
});

test('Content script parseMetricCount parses US, European, and Georgian formats accurately', () => {
    const cs = loadContentScriptExports();
    assert.equal(cs.parseMetricCount('1.2K'), 1200);
    assert.equal(cs.parseMetricCount('5M'), 5000000);
    assert.equal(cs.parseMetricCount('1.5 ათასი'), 1500);
    assert.equal(cs.parseMetricCount('2 მილიონი'), 2000000);
    assert.equal(cs.parseMetricCount('1.234,56'), 1235);
    assert.equal(cs.parseMetricCount('1,234.56'), 1235);
});

test('ModelRegistry handles both dynamic API models and fallbacks without ReferenceError', () => {
    // 1. Initial fallback specs
    modelRegistry.models = [];
    modelRegistry.imageModels = [];
    modelRegistry.lastFetched = 0;

    const fallbackModels = modelRegistry.processModels([], []);
    assert.equal(fallbackModels.length, 26, 'Fallback catalog should contain exactly 26 baseline models');
    assert.equal(modelRegistry.imageModels.length, 12, 'Fallback catalog should contain 12 image models');
    assert.equal(modelRegistry.lastFetched, 0, 'Fallback initialization should not set lastFetched');

    // 2. Dynamic API models enrichment
    const mockTextModels = [
        {
            id: 'zai-org-glm-5-2',
            model_spec: {
                name: 'GLM 5.2',
                availableContextTokens: 1000000,
                pricing: { input: 1.4, output: 4.4, cache_input: 0.26 }
            }
        },
        {
            id: 'qwen3-coder-480b-a35b-instruct',
            model_spec: {
                name: 'Qwen 3 Coder (480B)',
                availableContextTokens: 256000,
                pricing: { input: 0.75, output: 3.0 }
            }
        },
        {
            id: 'custom-new-model',
            model_spec: {
                name: 'Custom New Model',
                availableContextTokens: 128000,
                pricing: { input: 0.2, output: 0.8 }
            }
        }
    ];
    const mockImageModels = [
        {
            id: 'flux-2-pro',
            model_spec: {
                name: 'Flux 2 Pro',
                pricing: { generation: { usd: 0.03 } }
            }
        }
    ];

    const dynamicRes = modelRegistry.processModels(mockTextModels, mockImageModels);
    assert.equal(dynamicRes.length, 3, 'Dynamic models should enrich all input API models');
    assert.equal(modelRegistry.imageModels.length, 1);
    assert.ok(modelRegistry.lastFetched > 0, 'lastFetched should be updated with timestamp on API model fetch');

    // 3. Robustness: passing empty arrays subsequently does not wipe loaded models
    const preserved = modelRegistry.processModels([], []);
    assert.equal(preserved.length, 3, 'Loaded models should be preserved rather than wiped by empty fallback call');
    assert.equal(modelRegistry.imageModels.length, 1);
});

test('PriceMonitor detectChanges and detectNewModels accurately identify modifications and additions', () => {
    const oldPrices = {
        'deepseek-v4-flash': {
            type: 'text',
            name: 'DeepSeek V4 Flash',
            input: 0.138,
            output: 0.275,
            cache_input: 0.069
        },
        'flux-2-pro': {
            type: 'image',
            name: 'Flux 2 Pro',
            generation: 0.03
        }
    };

    const newPrices = {
        'deepseek-v4-flash': {
            type: 'text',
            name: 'DeepSeek V4 Flash',
            input: 0.100, // price dropped!
            output: 0.275,
            cache_input: 0.050
        },
        'flux-2-pro': {
            type: 'image',
            name: 'Flux 2 Pro',
            generation: 0.03
        },
        'brand-new-model': {
            type: 'text',
            name: 'Brand New Model',
            input: 0.50,
            output: 2.00
        }
    };

    const changes = PriceMonitor.detectChanges(oldPrices, newPrices, ['deepseek-v4-flash']);
    assert.equal(changes.length, 1);
    assert.equal(changes[0].id, 'deepseek-v4-flash');
    assert.equal(changes[0].isFavorite, true);
    assert.equal(changes[0].fieldChanges.length, 2); // input and cache_input changed

    const newModels = PriceMonitor.detectNewModels(oldPrices, newPrices);
    assert.equal(newModels.length, 1);
    assert.equal(newModels[0].id, 'brand-new-model');
});

test('Markdown highlightCode emits well-formed, non-nested token spans', () => {
    const samples = [
        'def hello():\n    return 42',
        'class Foo { x = 1.5e3; }',
        'const s = "a // b"; // trailing',
        "x = 0x1F # note\nprint('it is')",
        'if (true) { return null; }'
    ];
    for (const code of samples) {
        const html = Markdown.highlightCode(code);
        assert.equal(html.includes('<span <span'), false, `broken nested tag for: ${code}`);
        const opens = (html.match(/<span /g) || []).length;
        const closes = (html.match(/<\/span>/g) || []).length;
        assert.equal(opens, closes, `unbalanced spans for: ${code}`);
        assert.equal(html.replace(/<\/?span[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&'), code);
    }
    assert.ok(Markdown.highlightCode('return 42').includes('<span class="token-number">42</span>'));
});

test('ModelRegistry uses API capability flags and handles deprecation', () => {
    modelRegistry.models = [];
    modelRegistry.imageModels = [];
    const day = 24 * 60 * 60 * 1000;
    const res = modelRegistry.processModels([
        { id: 'plain-model', model_spec: { name: 'Plain', description: 'Great at code review prose', capabilities: { optimizedForCode: false, supportsReasoning: false } } },
        { id: 'coder-flagged', model_spec: { name: 'Flagged', capabilities: { optimizedForCode: true, supportsReasoning: true } } },
        { id: 'expired-model', model_spec: { name: 'Expired', deprecation: { removesAt: new Date(Date.now() - day).toISOString() } } },
        { id: 'soon-removed', model_spec: { name: 'Soon', deprecation: { removesAt: new Date(Date.now() + 5 * day).toISOString(), replacementModelId: 'plain-model' } } },
        { id: 'kimi-test', model_spec: { name: 'Kimi Test' } }
    ], []);
    const byId = Object.fromEntries(res.map(m => [m.id, m]));
    assert.equal(byId['expired-model'], undefined, 'expired deprecated model must be hidden');
    assert.equal(byId['soon-removed'].isDeprecated, true);
    assert.equal(byId['plain-model'].isCoding, false);
    assert.equal(byId['plain-model'].isReasoning, false);
    assert.equal(byId['coder-flagged'].isCoding, true);
    assert.equal(byId['coder-flagged'].isReasoning, true);
    assert.equal(modelRegistry.filterModels({ category: 'coding' }).some(m => m.id === 'plain-model'), false);
    assert.equal(modelRegistry.filterModels({ category: 'reasoning' }).some(m => m.id === 'plain-model'), false);
    assert.equal(modelRegistry.filterModels({ category: 'kimi' }).some(m => m.id === 'kimi-test'), true);
});

test('ModelRegistry filterModels handles recent, favorites, brands, capabilities, and search ranking', () => {
    modelRegistry.models = [];
    modelRegistry.imageModels = [];
    modelRegistry.processModels([], []);

    // Recent models preserves order, deduplicates, ignores invalid IDs
    const recents = modelRegistry.filterModels({
        category: 'recent',
        recentModels: ['claude-sonnet-45', 'undefined', 'deepseek-v4-flash', 'claude-sonnet-45', 'nonexistent-model', 'flux-2-pro']
    });
    assert.deepEqual(
        recents.map(m => m.id),
        ['claude-sonnet-45', 'deepseek-v4-flash', 'flux-2-pro'],
        'Recent filter must preserve order, skip duplicates/invalid IDs, and resolve both text & image models'
    );

    // Favorites filter preserves order & ignores invalid IDs
    const favs = modelRegistry.filterModels({
        category: 'favorites',
        favorites: ['grok-41-fast', 'null', 'deepseek-v4-flash']
    });
    assert.deepEqual(favs.map(m => m.id), ['grok-41-fast', 'deepseek-v4-flash']);

    // Coding filter matches models tagged with 'code' as well as 'coding'
    const codingIds = modelRegistry.filterModels({ category: 'coding' }).map(m => m.id);
    assert.ok(codingIds.includes('qwen3-coder-480b-a35b-instruct'));
    assert.ok(codingIds.includes('grok-code-fast-1'));
    assert.ok(codingIds.includes('openai-gpt-52-codex'));

    // Fast filter includes flash models like e2ee-glm-5-3-flash without flagging heavy flagships
    const fastIds = modelRegistry.filterModels({ category: 'fast' }).map(m => m.id);
    assert.ok(fastIds.includes('e2ee-glm-5-3-flash'), 'Flash variant e2ee-glm-5-3-flash should be included in fast');
    assert.ok(fastIds.includes('deepseek-v4-flash'));
    assert.equal(fastIds.includes('claude-opus-4-6'), false);

    // Brand filters catch Mistral/Gemma/OpenAI/Anthropic correctly
    const googleIds = modelRegistry.filterModels({ category: 'google' }).map(m => m.id);
    assert.ok(googleIds.includes('google-gemma-3-27b-it'));
    assert.ok(googleIds.includes('gemini-3-flash-preview'));

    // Search query ranks direct name/ID matches ahead of description-only matches
    const searchRes = modelRegistry.filterModels({ category: 'all', query: 'flash' });
    assert.ok(searchRes.length > 0);
    assert.ok(
        searchRes[0].name.toLowerCase().includes('flash') || searchRes[0].id.toLowerCase().includes('flash'),
        'Top search result should match query in name/id'
    );
});

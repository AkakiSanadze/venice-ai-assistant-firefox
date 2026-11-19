/**
 * src/ui/markdown.js
 * Clean, non-blocking Markdown parser with code syntax blocks, copy buttons, and reasoning accordion.
 */

import { createIcon } from './icons.js';
import { t, getLanguage } from '../i18n/translations.js';

export const Markdown = {
    /**
     * Escape raw HTML
     */
    escape(str = '') {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    /**
     * Allow only http(s) URLs in rendered anchors to block javascript:/data: XSS
     */
    isSafeHttpUrl(url = '') {
        if (!url || typeof url !== 'string') return false;
        try {
            const parsed = new URL(url.trim());
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
            return false;
        }
    },

    /**
     * Lightweight zero-dependency syntax highlighter for code blocks
     */
    highlightCode(code = '', lang = '') {
        if (!code) return '';
        let escaped = this.escape(code);

        // Comments: // ... or /* ... */ or # ... or -- ...
        // Note: negative lookbehind includes '&' so HTML entities like &#39; are never treated as '#' comments
        const comments = [];
        escaped = escaped.replace(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/|(?<![&\w])#[^\n]*|--[^\n]*)/g, (m) => {
            const ph = `__COMMENT_${comments.length}__`;
            comments.push(`<span class="token-comment">${m}</span>`);
            return ph;
        });

        // Strings: "...", '...', `...`
        const strings = [];
        escaped = escaped.replace(/(&quot;[\s\S]*?&quot;|&#39;[\s\S]*?&#39;|`[\s\S]*?`)/g, (m) => {
            const ph = `__STRING_${strings.length}__`;
            strings.push(`<span class="token-string">${m}</span>`);
            return ph;
        });

        // Numbers
        escaped = escaped.replace(/\b(\d+(?:\.\d+)?(?:e[+-]?\d+)?|0x[0-9a-fA-F]+)\b/g, '<span class="token-number">$1</span>');

        // Keywords
        const keywordsRegex = /\b(abstract|as|async|await|boolean|break|byte|case|catch|class|const|continue|debugger|default|delete|do|else|enum|export|extends|false|final|finally|for|from|function|get|goto|if|implements|import|in|instanceof|interface|let|new|null|of|package|private|protected|public|return|set|static|super|switch|symbol|this|throw|true|try|typeof|undefined|var|void|while|with|yield|def|elif|lambda|pass|raise|None|True|False|self|select|from|where|insert|into|update|delete|group|by|order|limit|join|left|right|inner|outer|union|table|drop|create|alter|echo|exit|fn|pub|mut|struct|impl|trait|match)\b/g;
        escaped = escaped.replace(keywordsRegex, '<span class="token-keyword">$1</span>');

        // Booleans & Special Values
        escaped = escaped.replace(/\b(true|false|null|undefined|None|True|False)\b/g, '<span class="token-boolean">$1</span>');

        // Functions: foo()
        escaped = escaped.replace(/\b([a-zA-Z_$][a-zA-Z0-9_$]*)\s*(?=\()/g, '<span class="token-function">$1</span>');

        // Restore Strings & Comments
        strings.forEach((str, i) => {
            escaped = escaped.replace(`__STRING_${i}__`, str);
        });
        comments.forEach((comm, i) => {
            escaped = escaped.replace(`__COMMENT_${i}__`, comm);
        });

        return escaped;
    },

    /**
     * Parse timestamp string into seconds
     */
    timeToSeconds(timeStr = '') {
        if (!timeStr) return 0;
        const parts = timeStr.trim().split(':').map(p => parseInt(p, 10));
        if (parts.some(isNaN)) return 0;
        if (parts.length === 2) {
            return parts[0] * 60 + parts[1];
        }
        if (parts.length === 3) {
            return parts[0] * 3600 + parts[1] * 60 + parts[2];
        }
        return 0;
    },

    /**
     * Render [MM:SS] or [HH:MM:SS] timestamps as interactive buttons
     */
    renderTimestamps(text = '') {
        if (!text) return '';
        return text.replace(/\[(\d{1,2}:\d{2}(?::\d{2})?)\](?!\()/g, (match, timeStr) => {
            const sec = this.timeToSeconds(timeStr);
            return `<button type="button" class="yt-timestamp-btn" data-time="${sec}" title="ვიდეოს გადახვევა ${timeStr}-ზე">⏱ ${timeStr}</button>`;
        });
    },

    /**
     * Render Venice web search citations (^1^, ^1,2^, [^1]) as interactive badges
     */
    renderCitations(text = '', citations = []) {
        if (!text) return '';

        // Venice caret citation syntax: ^1^ or ^1,2^ or ^1, 2, 3^
        let processed = text.replace(/\^(\d+(?:\s*,\s*\d+)*)\^/g, (match, inner) => {
            const numbers = inner.split(',').map(s => parseInt(s.trim(), 10)).filter(n => !isNaN(n));
            if (numbers.length === 0) return match;

            const badges = numbers.map(num => {
                const cit = (citations && citations[num - 1]) ? citations[num - 1] : null;
                if (cit && this.isSafeHttpUrl(cit.url)) {
                    let domain = '';
                    try {
                        domain = new URL(cit.url).hostname.replace(/^www\./, '');
                    } catch (e) {
                        domain = '';
                    }
                    const titleText = cit.title ? `${cit.title}${domain ? ` (${domain})` : ''}` : (domain || cit.url);
                    return `<a href="${this.escape(cit.url)}" target="_blank" rel="noopener noreferrer" class="citation-ref-badge" title="${this.escape(titleText)}"><sup>[${num}]</sup></a>`;
                }
                return `<sup class="citation-ref-fallback">[${num}]</sup>`;
            });

            return `<span class="citation-refs">${badges.join('')}</span>`;
        });

        // Also support bracket footnote syntax: [^1] or [^1^]
        processed = processed.replace(/\[\^(\d+)\^?\]/g, (match, numStr) => {
            const num = parseInt(numStr, 10);
            if (isNaN(num)) return match;
            const cit = (citations && citations[num - 1]) ? citations[num - 1] : null;
            if (cit && this.isSafeHttpUrl(cit.url)) {
                let domain = '';
                try {
                    domain = new URL(cit.url).hostname.replace(/^www\./, '');
                } catch (e) {
                    domain = '';
                }
                const titleText = cit.title ? `${cit.title}${domain ? ` (${domain})` : ''}` : (domain || cit.url);
                return `<span class="citation-refs"><a href="${this.escape(cit.url)}" target="_blank" rel="noopener noreferrer" class="citation-ref-badge" title="${this.escape(titleText)}"><sup>[${num}]</sup></a></span>`;
            }
            return `<sup class="citation-ref-fallback">[${num}]</sup>`;
        });

        return processed;
    },

    /**
     * Render inline markdown (bold, italic, code, links, timestamps, citations)
     */
    renderInline(text = '', citations = []) {
        if (!text) return '';
        let escaped = this.escape(text);

        // 1. YouTube Timestamps
        escaped = this.renderTimestamps(escaped);

        // 1.5. Venice Web Search Citations
        escaped = this.renderCitations(escaped, citations);

        // 2. Bold & Italic
        escaped = escaped.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
        escaped = escaped.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        escaped = escaped.replace(/\*(.*?)\*/g, '<em>$1</em>');

        // 3. Inline code
        escaped = escaped.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');

        // 4. Markdown Links [text](url)
        escaped = escaped.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

        return escaped;
    },

    /**
     * Parse Markdown table block into safe responsive HTML with inline markdown formatting
     */
    parseTable(tableBlock = '', citations = []) {
        const lines = tableBlock.trim().split('\n').map(l => l.trim());
        if (lines.length < 2) return tableBlock;

        const headerLine = lines[0];
        const alignLine = lines[1];
        if (!alignLine.includes('---')) return tableBlock;

        const parseRow = (line) => line.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
        const headers = parseRow(headerLine);
        const aligns = parseRow(alignLine).map(a => {
            if (a.startsWith(':') && a.endsWith(':')) return 'center';
            if (a.endsWith(':')) return 'right';
            return 'left';
        });

        let html = '<div class="table-container"><table class="markdown-table"><thead><tr>';
        headers.forEach((h, i) => {
            const align = aligns[i] ? ` style="text-align:${aligns[i]}"` : '';
            html += `<th${align}>${this.renderInline(h, citations)}</th>`;
        });
        html += '</tr></thead><tbody>';

        for (const line of lines.slice(2)) {
            if (!line.includes('|')) continue;
            html += '<tr>';
            parseRow(line).forEach((cell, i) => {
                const align = aligns[i] ? ` style="text-align:${aligns[i]}"` : '';
                html += `<td${align}>${this.renderInline(cell, citations)}</td>`;
            });
            html += '</tr>';
        }
        html += '</tbody></table></div>';
        return html;
    },

    /**
     * Render full markdown to safe HTML
     */
    render(text = '', citations = []) {
        if (!text) return '';

        let content = text;

        // 1. Process Code Blocks first (preserve content from other formatting)
        const codeBlocks = [];
        content = content.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (match, lang, code) => {
            const index = codeBlocks.length;
            const cleanLang = lang ? lang.trim().toLowerCase() : 'text';

            const blockHtml = `
                <div class="code-block" data-lang="${cleanLang}">
                    <div class="code-header">
                        <span class="code-lang">${cleanLang}</span>
                        <button class="copy-code-btn" title="Copy code" data-code="${this.escape(code.trim())}">
                            ${createIcon('copy', 14)}
                            <span>Copy</span>
                        </button>
                    </div>
                    <pre><code class="language-${cleanLang}">${this.highlightCode(code.trim(), cleanLang)}</code></pre>
                </div>
            `;
            codeBlocks.push(blockHtml);
            return `__CODE_BLOCK_${index}__`;
        });

        // 2. Math Blocks ($$...$$ display math and $...$ inline math)
        const mathBlocks = [];
        content = content.replace(/\$\$([\s\S]*?)\$\$/g, (match, math) => {
            const index = mathBlocks.length;
            const blockHtml = `<div class="math-block"><span class="math-display">${this.escape(math.trim())}</span></div>`;
            mathBlocks.push(blockHtml);
            return `\n__MATH_BLOCK_${index}__\n`;
        });

        content = content.replace(/\$([^\$\n]+)\$/g, (match, math) => {
            const index = mathBlocks.length;
            const inlineHtml = `<span class="math-inline">${this.escape(math.trim())}</span>`;
            mathBlocks.push(inlineHtml);
            return `__MATH_BLOCK_${index}__`;
        });

        // 3. Process Markdown Tables before escaping
        const tableBlocks = [];
        content = content.replace(/(?:^|\n)(\|[^\n]+\|[ \t]*\n\|[ \t]*[:\-\s|]+[ \t]*\n(?:\|[^\n]+\|[ \t]*(?:\n|$))+)/g, (match, table) => {
            const index = tableBlocks.length;
            tableBlocks.push(this.parseTable(table, citations));
            return `\n__TABLE_BLOCK_${index}__\n`;
        });

        // 4. Escape remaining text (including any raw HTML tags such as <details>/<script>)
        content = this.escape(content);

        // 4.5. Render YouTube Timestamps
        content = this.renderTimestamps(content);

        // 4.6. Render Venice Web Search Citations
        content = this.renderCitations(content, citations);

        // 5. Headers (# -> h1..h4)
        content = content.replace(/^#### (.*$)/gim, '<h4>$1</h4>');
        content = content.replace(/^### (.*$)/gim, '<h3>$1</h3>');
        content = content.replace(/^## (.*$)/gim, '<h2>$1</h2>');
        content = content.replace(/^# (.*$)/gim, '<h1>$1</h1>');

        // 6. Blockquotes
        content = content.replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>');

        // 7. Horizontal rule
        content = content.replace(/^---$/gim, '<hr>');

        // 8. Bold & Italic
        content = content.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
        content = content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        content = content.replace(/\*(.*?)\*/g, '<em>$1</em>');

        // 9. Inline code
        content = content.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');

        // 10. Markdown Links [text](url)
        content = content.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

        // 11. Lists (Contiguous group matching prevents separate lists from swallowing text)
        // Unordered lists
        content = content.replace(/^\s*[-*+]\s+(.*)$/gim, '<li>$1</li>');
        content = content.replace(/(?:^|\n)(<li>[\s\S]*?<\/li>(?:\n<li>[\s\S]*?<\/li>)*)/g, (match, listContent) => {
            return `\n\n<ul>\n${listContent}\n</ul>\n\n`;
        });

        // Ordered lists
        content = content.replace(/^\s*\d+\.\s+(.*)$/gim, '<oli>$1</oli>');
        content = content.replace(/(?:^|\n)(<oli>[\s\S]*?<\/oli>(?:\n<oli>[\s\S]*?<\/oli>)*)/g, (match, listContent) => {
            return `\n\n<ol>\n${listContent.replace(/<oli>/g, '<li>').replace(/<\/oli>/g, '</li>')}\n</ol>\n\n`;
        });

        // 12. Paragraphs & Line Breaks
        const paragraphs = content.split(/\n\n+/);
        content = paragraphs.map(p => {
            p = p.trim();
            if (!p) return '';
            if (p.startsWith('<h') || p.startsWith('<ul>') || p.startsWith('<ol>') ||
                p.startsWith('<blockquote>') || p.startsWith('<hr>') ||
                p.startsWith('__CODE_BLOCK_') || p.startsWith('__TABLE_BLOCK_') || p.startsWith('__MATH_BLOCK_')) {
                return p;
            }
            return `<p>${p.replace(/\n/g, '<br>')}</p>`;
        }).join('\n');

        // 13. Restore Table, Math, and Code Blocks
        content = content.replace(/__TABLE_BLOCK_(\d+)__/g, (match, index) => {
            return tableBlocks[Number(index)] || '';
        });

        content = content.replace(/__MATH_BLOCK_(\d+)__/g, (match, index) => {
            return mathBlocks[Number(index)] || '';
        });

        content = content.replace(/__CODE_BLOCK_(\d+)__/g, (match, index) => {
            return codeBlocks[Number(index)] || '';
        });

        return content;
    },

    /**
     * Render thinking trace accordion
     */
    renderThinking(thinkingText = '', isStreaming = false) {
        if (!thinkingText || !thinkingText.trim()) return '';

        const formatted = this.escape(thinkingText.trim());
        const openAttr = isStreaming ? 'open' : '';
        const statusLabel = isStreaming ? 'Thinking...' : 'Reasoning Process';

        return `
            <details class="thinking-accordion" ${openAttr}>
                <summary class="thinking-summary">
                    <span class="thinking-icon">${createIcon('brain', 15)}</span>
                    <span class="thinking-title">${statusLabel}</span>
                    <span class="thinking-chevron">${createIcon('chevronDown', 14)}</span>
                </summary>
                <div class="thinking-content">
                    <pre>${formatted}</pre>
                </div>
            </details>
        `;
    },

    /**
     * Render rich verified sources block for messages with webSearch citations
     */
    renderSourcesBlock(citations = []) {
        if (!citations || !Array.isArray(citations) || citations.length === 0) {
            return '';
        }

        const isKa = getLanguage() === 'ka';
        const headerTitle = t('chat.verifiedSources') || (isKa ? 'გადამოწმებული პირველწყაროები და მტკიცებულებები' : 'Verified Web Sources & Citations');
        const countBadge = `${citations.length}`;

        let itemsHtml = '';
        citations.forEach((cit, index) => {
            if (!cit || !cit.url) return;
            if (!this.isSafeHttpUrl(cit?.url)) return;
            const num = index + 1;
            let domain = '';
            try {
                domain = new URL(cit.url).hostname.replace(/^www\./, '');
            } catch (e) {
                domain = cit.url;
            }

            const title = cit.title ? this.escape(cit.title) : this.escape(domain || cit.url);
            const snippet = cit.content ? `<div class="citation-source-snippet">${this.escape(cit.content.slice(0, 180))}${cit.content.length > 180 ? '...' : ''}</div>` : '';
            const dateHtml = cit.date ? `<span class="citation-source-date">${this.escape(cit.date)}</span>` : '';

            itemsHtml += `
                <a href="${this.escape(cit.url)}" target="_blank" rel="noopener noreferrer" class="citation-source-item" title="${this.escape(cit.url)}">
                    <span class="citation-source-index">${num}</span>
                    <div class="citation-source-content">
                        <div class="citation-source-top">
                            <span class="citation-source-headline">${title}</span>
                            <span class="citation-source-external">${createIcon('externalLink', 12)}</span>
                        </div>
                        <div class="citation-source-meta">
                            <span class="citation-source-domain">${this.escape(domain)}</span>
                            ${dateHtml ? `<span class="citation-source-dot">•</span>${dateHtml}` : ''}
                        </div>
                        ${snippet}
                    </div>
                </a>
            `;
        });

        if (!itemsHtml) return '';

        return `
            <div class="citation-sources-box">
                <div class="citation-sources-header">
                    <span class="citation-sources-icon">${createIcon('globe', 14)}</span>
                    <span class="citation-sources-title">${headerTitle}</span>
                    <span class="citation-sources-count">${countBadge}</span>
                </div>
                <div class="citation-sources-list">
                    ${itemsHtml}
                </div>
            </div>
        `;
    }
};

/**
 * src/ui/markdown.js
 * Clean, non-blocking Markdown parser with code syntax blocks, copy buttons, and reasoning accordion.
 */

import { createIcon } from './icons.js';

export const Markdown = {
    /**
     * Escape raw HTML
     */
    escape(str = '') {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    /**
     * Parse Markdown table block into safe responsive HTML
     */
    parseTable(tableBlock = '') {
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
            html += `<th${align}>${this.escape(h)}</th>`;
        });
        html += '</tr></thead><tbody>';

        for (const line of lines.slice(2)) {
            if (!line.includes('|')) continue;
            html += '<tr>';
            parseRow(line).forEach((cell, i) => {
                const align = aligns[i] ? ` style="text-align:${aligns[i]}"` : '';
                html += `<td${align}>${this.escape(cell)}</td>`;
            });
            html += '</tr>';
        }
        html += '</tbody></table></div>';
        return html;
    },

    /**
     * Render full markdown to safe HTML
     */
    render(text = '') {
        if (!text) return '';

        let content = text;

        // 1. Process Code Blocks first (preserve content from other formatting)
        const codeBlocks = [];
        content = content.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (match, lang, code) => {
            const index = codeBlocks.length;
            const cleanLang = lang ? lang.trim().toLowerCase() : 'text';
            const escapedCode = this.escape(code.trim());

            const blockHtml = `
                <div class="code-block" data-lang="${cleanLang}">
                    <div class="code-header">
                        <span class="code-lang">${cleanLang}</span>
                        <button class="copy-code-btn" title="Copy code" data-code="${this.escape(code.trim())}">
                            ${createIcon('copy', 14)}
                            <span>Copy</span>
                        </button>
                    </div>
                    <pre><code class="language-${cleanLang}">${escapedCode}</code></pre>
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
            tableBlocks.push(this.parseTable(table));
            return `\n__TABLE_BLOCK_${index}__\n`;
        });

        // 4. Escape remaining text
        content = this.escape(content);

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
    }
};

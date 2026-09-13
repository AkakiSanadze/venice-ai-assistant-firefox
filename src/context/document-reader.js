/**
 * src/context/document-reader.js
 * Extracts raw text from uploaded files (PDF, DOCX, TXT, MD, Code, Images)
 * for instant inclusion into LLM context window.
 */

import { getDocument, GlobalWorkerOptions } from '../../libs/pdf.min.mjs';

// Setup PDF worker
if (typeof GlobalWorkerOptions !== 'undefined') {
    GlobalWorkerOptions.workerSrc = (typeof chrome !== 'undefined' && chrome.runtime?.getURL)
        ? chrome.runtime.getURL('libs/pdf.worker.min.mjs')
        : 'libs/pdf.worker.min.mjs';
}

export const DocumentReader = {
    /**
     * Read an uploaded file and return structured content
     */
    async readFile(file) {
        if (!file) throw new Error('No file provided');

        const fileName = file.name;
        const extension = fileName.split('.').pop()?.toLowerCase() || '';

        // 1. PDF Documents
        if (extension === 'pdf') {
            return this.readPDF(file);
        }

        // 2. Word (.docx) Documents
        if (extension === 'docx') {
            return this.readDOCX(file);
        }

        // 3. Images (for Vision models)
        if (file.type.startsWith('image/')) {
            return this.readImage(file);
        }

        // 4. Plain Text, Markdown, Code, CSV, JSON
        return this.readTextFile(file);
    },

    /**
     * Read text from PDF directly via pdfjs
     */
    async readPDF(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const loadingTask = getDocument({ data: arrayBuffer });
            const pdf = await loadingTask.promise;
            const pagesText = [];

            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const content = await page.getTextContent();
                const str = content.items.map(it => it.str).join(' ');
                pagesText.push(str.replace(/\s+/g, ' ').trim());
            }

            const text = pagesText.join('\n\n');
            const tokenEstimate = Math.ceil(text.length / 4);

            return {
                type: 'pdf',
                name: file.name,
                pages: pdf.numPages,
                text,
                tokenEstimate,
                summary: `📄 ${file.name} (${pdf.numPages} pgs, ~${this.formatTokens(tokenEstimate)})`
            };
        } catch (err) {
            console.error('[DocumentReader] PDF parse error:', err);
            throw new Error(`Failed to read PDF: ${err.message}`);
        }
    },

    /**
     * Read text from Word DOCX using Mammoth.js
     */
    async readDOCX(file) {
        const arrayBuffer = await file.arrayBuffer();

        if (typeof window.mammoth !== 'undefined') {
            const result = await window.mammoth.extractRawText({ arrayBuffer });
            const text = result.value || '';
            const tokenEstimate = Math.ceil(text.length / 4);

            return {
                type: 'docx',
                name: file.name,
                text,
                tokenEstimate,
                summary: `📝 ${file.name} (~${this.formatTokens(tokenEstimate)})`
            };
        }

        throw new Error('DOCX Parser (Mammoth) is not available');
    },

    /**
     * Read standard plain text, markdown, or code file
     */
    async readTextFile(file) {
        const text = await file.text();
        const tokenEstimate = Math.ceil(text.length / 4);

        return {
            type: 'text',
            name: file.name,
            text,
            tokenEstimate,
            summary: `📄 ${file.name} (~${this.formatTokens(tokenEstimate)})`
        };
    },

    /**
     * Read image as base64 data URL
     */
    async readImage(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                resolve({
                    type: 'image',
                    name: file.name,
                    dataUrl: reader.result,
                    summary: `🖼️ ${file.name}`
                });
            };
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
        });
    },

    formatTokens(count) {
        if (count >= 1000) return `${(count / 1000).toFixed(1)}k tokens`;
        return `${count} tokens`;
    }
};

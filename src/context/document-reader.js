/**
 * src/context/document-reader.js
 * Extracts raw text from uploaded files (PDF, DOCX, TXT, MD, Code, Images)
 * for instant inclusion into LLM context window.
 */

import { getDocument, GlobalWorkerOptions } from '../../libs/pdf.min.mjs';
import { estimateTokens } from '../utils/tokens.js';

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
     * Read text from PDF directly via pdfjs.
     * Supports File, Blob, ArrayBuffer, or Uint8Array.
     */
    async readPDF(source, fallbackName = 'document.pdf') {
        let pdf = null;
        try {
            let data;
            let name = fallbackName;

            if (source instanceof ArrayBuffer) {
                data = source;
            } else if (source instanceof Uint8Array) {
                data = source.slice();
            } else if (source && typeof source.arrayBuffer === 'function') {
                data = await source.arrayBuffer();
                if (source.name) name = source.name;
            } else {
                throw new Error('Unsupported PDF source: expected File, Blob, or ArrayBuffer');
            }

            const loadingTask = getDocument({ data });
            pdf = await loadingTask.promise;
            const pagesText = [];

            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const content = await page.getTextContent();
                const str = content.items.map(it => it.str).join(' ');
                pagesText.push(str.replace(/\s+/g, ' ').trim());
            }

            const text = pagesText.join('\n\n').trim();
            const isScanned = !text || text.length === 0;
            const tokenEstimate = isScanned ? 25 : estimateTokens(text);

            return {
                type: 'pdf',
                name,
                pages: pdf.numPages,
                text: isScanned 
                    ? '[Notice: This PDF contains no extractable text layer. It appears to be a scanned document or image. Please upload it as an image or use a Vision model.]' 
                    : text,
                tokenEstimate,
                isScanned,
                summary: isScanned
                    ? `📄 ${name} (${pdf.numPages} pgs, scanned image)`
                    : `📄 ${name} (${pdf.numPages} pgs, ~${this.formatTokens(tokenEstimate)})`
            };
        } catch (err) {
            console.error('[DocumentReader] PDF parse error:', err);
            throw new Error(`Failed to read PDF: ${err.message}`);
        } finally {
            if (pdf) {
                await pdf.destroy().catch(() => {});
            }
        }
    },

    /**
     * Fetch PDF from a web URL or file:// URL and parse it
     */
    async readPDFFromUrl(url, fallbackName = 'document.pdf') {
        try {
            let name = fallbackName;
            try {
                const pathname = new URL(url).pathname;
                const base = pathname.split('/').filter(Boolean).pop();
                if (base && base.toLowerCase().includes('.pdf')) {
                    name = decodeURIComponent(base);
                }
            } catch (_) {}

            const response = await fetch(url, { credentials: 'include' });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status} ${response.statusText}`);
            }

            const arrayBuffer = await response.arrayBuffer();
            return await this.readPDF(arrayBuffer, name);
        } catch (err) {
            console.error('[DocumentReader] PDF URL fetch error:', err);
            throw err;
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
            const tokenEstimate = estimateTokens(text);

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
        const tokenEstimate = estimateTokens(text);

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

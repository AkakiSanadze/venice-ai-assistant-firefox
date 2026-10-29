/**
 * src/ui/icons.js
 * Clean, lightweight Lucide SVG icons helper for Venice AI Assistant.
 */

const SVGS = {
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    stop: '<rect width="16" height="16" x="4" y="4" rx="2"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    volumeX: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    pin: '<line x1="12" x2="12" y1="17" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    brain: '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M12 5v13"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    arrowUp: '<path d="m18 15-6-6-6 6"/>',
    arrowDown: '<path d="m6 9 6 6 6-6"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    pause: '<rect width="4" height="16" x="6" y="4"/><rect width="4" height="16" x="14" y="4"/>',
    rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    rotateCw: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.85.99 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    skipBack: '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/>',
    skipForward: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
    volume1: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
    externalLink: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/>',
    keyboard: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01"/><path d="M10 8h.01"/><path d="M14 8h.01"/><path d="M18 8h.01"/><path d="M6 12h.01"/><path d="M10 12h.01"/><path d="M14 12h.01"/><path d="M18 12h.01"/><path d="M8 16h8"/>',
    bot: '<rect width="18" height="12" x="3" y="6" rx="2"/><path d="M9 10h.01"/><path d="M15 10h.01"/><path d="M12 2v4"/><path d="M2 12h1"/><path d="M21 12h1"/><path d="M7 18v2"/><path d="M17 18v2"/>',
    terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
    command: '<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>'
};

export function createIcon(name, size = 18, className = '') {
    const path = SVGS[name] || SVGS.sparkles;
    const cls = className ? `class="${className}"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${cls}>${path}</svg>`;
}

export const BRAND_SVGS = {
    openai: (size = 16, cls = '') => `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" class="brand-svg brand-openai ${cls}">
            <path d="M22.28 10.37a5.95 5.95 0 0 0-.52-4.91 6.04 6.04 0 0 0-6.51-2.9 6.07 6.07 0 0 0-4.9-2.56 6.03 6.03 0 0 0-5.74 4.16 6 6 0 0 0-4.04 2.93 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.52 2.9 5.98 5.98 0 0 0 4.89 2.56 6.04 6.04 0 0 0 5.75-4.16 6.01 6.01 0 0 0 4.04-2.93 6.05 6.05 0 0 0-.74-7.1zm-8.8 10.97a4.52 4.52 0 0 1-3.34-1.48l.14-.08 5.53-3.19a.78.78 0 0 0 .39-.68v-7.8l2.35 1.36a.07.07 0 0 1 .04.06v6.33a4.55 4.55 0 0 1-5.11 5.48zm-8.5-4.2a4.52 4.52 0 0 1-.61-3.61l.14.09 5.53 3.19a.78.78 0 0 0 .78 0l6.76-3.9v2.72a.08.08 0 0 1-.03.07l-5.48 3.17a4.54 4.54 0 0 1-7.09-1.73zm-2.02-9.4a4.52 4.52 0 0 1 2.73-2.13v6.55a.77.77 0 0 0 .39.68l6.76 3.9-2.35 1.36a.08.08 0 0 1-.07 0L4.43 13.9a4.54 4.54 0 0 1-1.47-6.16zm15.42 4.96-6.76-3.9 2.35-1.36a.08.08 0 0 1 .07 0l5.48 3.16a4.54 4.54 0 0 1-.36 8.17v-6.55a.78.78 0 0 0-.39-.68l-.39.16zm2.74-3.1a4.52 4.52 0 0 1 .61 3.61l-.14-.09-5.53-3.19a.78.78 0 0 0-.78 0l-6.76 3.9V7.4a.08.08 0 0 1 .03-.07l5.48-3.17a4.54 4.54 0 0 1 7.09 1.74zm-10.74 5.34-2.7-1.56 2.7-1.56 2.7 1.56z" fill="#10A37F"/>
        </svg>
    `,
    claude: (size = 16, cls = '') => `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" class="brand-svg brand-claude ${cls}">
            <path d="M13.2 2.5a1.2 1.2 0 0 0-2.4 0v3.1a6.3 6.3 0 0 1-4.2 4.2H3.5a1.2 1.2 0 0 0 0 2.4h3.1a6.3 6.3 0 0 1 4.2 4.2v3.1a1.2 1.2 0 0 0 2.4 0v-3.1a6.3 6.3 0 0 1 4.2-4.2h3.1a1.2 1.2 0 0 0 0-2.4h-3.1a6.3 6.3 0 0 1-4.2-4.2V2.5z" fill="#D97757"/>
            <circle cx="12" cy="12" r="2.2" fill="#D97757"/>
        </svg>
    `,
    llama: (size = 16, cls = '') => `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" class="brand-svg brand-llama ${cls}">
            <path d="M6.88 5.05c-3.1 0-5.38 2.37-5.38 5.67 0 3.73 2.76 7.43 5.56 10.23a22.2 22.2 0 0 0 4.94-4.54 22.2 22.2 0 0 0 4.94 4.54c2.8-2.8 5.56-6.5 5.56-10.23 0-3.3-2.28-5.67-5.38-5.67-2.3 0-4.2 1.4-5.12 3.48A5.7 5.7 0 0 0 6.88 5.05zm0 2.2c1.9 0 3.4 1.7 4.14 4.25-.92 1.24-1.98 2.38-3.1 3.37-1.85-2-3.44-4.7-3.44-7.62 0-1.7 1.05-2.7 2.4-2.7zm10.24 0c1.35 0 2.4 1 2.4 2.7 0 2.92-1.59 5.62-3.44 7.62-1.12-1-2.18-2.13-3.1-3.37.74-2.55 2.24-4.25 4.14-4.25z" fill="#0668E1"/>
        </svg>
    `,
    google: (size = 16, cls = '') => `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" class="brand-svg brand-google ${cls}">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
        </svg>
    `,
    grok: (size = 16, cls = '') => `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" class="brand-svg brand-grok ${cls}">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" fill="currentColor"/>
        </svg>
    `,
    deepseek: (size = 16, cls = '') => `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" class="brand-svg brand-deepseek ${cls}">
            <path d="M4 13.5C4 8.25 8.25 4 13.5 4c3.5 0 6.56 1.89 8.2 4.7-.6-.35-1.3-.55-2.05-.55-2.3 0-4.15 1.85-4.15 4.15 0 .7.18 1.37.5 1.95A6.5 6.5 0 0 1 10 18.5c-3.3 0-6-2.7-6-5z" fill="#0066FF"/>
            <circle cx="8" cy="11.5" r="1.5" fill="#FFFFFF"/>
            <path d="M16 12.25c0-1.24 1.01-2.25 2.25-2.25s2.25 1.01 2.25 2.25-1.01 2.25-2.25 2.25A2.25 2.25 0 0 1 16 12.25z" fill="#4D94FF"/>
        </svg>
    `,
    qwen: (size = 16, cls = '') => `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" class="brand-svg brand-qwen ${cls}">
            <path d="M12 2L3 7.5v9L12 22l9-5.5v-9L12 2zm0 3.2l6.2 3.8-6.2 3.8-6.2-3.8L12 5.2zm-7 4.9l6 3.7v6.8l-6-3.7V10.1zm8 10.5v-6.8l6-3.7v6.8l-6 3.7z" fill="#615CED"/>
        </svg>
    `,
    mistral: (size = 16, cls = '') => `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" class="brand-svg brand-mistral ${cls}">
            <rect x="3" y="4" width="4" height="4" rx="0.5" fill="#FF7000"/>
            <rect x="17" y="4" width="4" height="4" rx="0.5" fill="#FF7000"/>
            <rect x="3" y="8" width="8" height="4" rx="0.5" fill="#FF7000"/>
            <rect x="13" y="8" width="8" height="4" rx="0.5" fill="#FF7000"/>
            <rect x="3" y="12" width="18" height="4" rx="0.5" fill="#FF7000"/>
            <rect x="3" y="16" width="6" height="4" rx="0.5" fill="#FF7000"/>
            <rect x="15" y="16" width="6" height="4" rx="0.5" fill="#FF7000"/>
        </svg>
    `,
    glm: (size = 16, cls = '') => `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" class="brand-svg brand-glm ${cls}">
            <path d="M12 2L3 7v10l9 5 9-5V7l-9-5zm0 2.24L18.8 8 12 11.76 5.2 8 12 4.24zM5 9.24l6 3.33v6.79l-6-3.33V9.24zm8 10.12v-6.79l6-3.33v6.79l-6 3.33z" fill="#2563EB"/>
        </svg>
    `
};

export function getBrandLogo(brandId, size = 16, className = '') {
    if (!brandId) return null;
    const key = brandId.toLowerCase().trim();
    const generator = BRAND_SVGS[key] || 
        (key === 'meta' ? BRAND_SVGS.llama : null) ||
        (key === 'anthropic' ? BRAND_SVGS.claude : null) ||
        (key === 'xai' ? BRAND_SVGS.grok : null) ||
        (key === 'alibaba' ? BRAND_SVGS.qwen : null) ||
        (key === 'zhipu' || key === 'zai' || key === 'zhipu ai' ? BRAND_SVGS.glm : null);

    return generator ? generator(size, className) : null;
}


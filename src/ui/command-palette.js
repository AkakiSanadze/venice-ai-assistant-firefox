/**
 * src/ui/command-palette.js
 * Command Palette Controller (ES Module)
 * Provides Cmd+K / Ctrl+K keyboard shortcut launcher for Venice AI actions,
 * models, agent modes, workflows, and tools.
 */

import { getLanguage } from '../i18n/translations.js';

export class CommandPalette {
    constructor({
        onToggleAgent,
        onToggleWebSearch,
        onToggleIncognito,
        onNewChat,
        onOpenModels,
        onOpenWorkflows,
        onOpenImageStudio,
        onOpenHistory,
        onOpenPrompts,
        onOpenSettings,
        onExportChat,
        onSummarizePage,
        onFactCheckPage,
        onSwitchMode
    }) {
        this.callbacks = {
            onToggleAgent,
            onToggleWebSearch,
            onToggleIncognito,
            onNewChat,
            onOpenModels,
            onOpenWorkflows,
            onOpenImageStudio,
            onOpenHistory,
            onOpenPrompts,
            onOpenSettings,
            onExportChat,
            onSummarizePage,
            onFactCheckPage,
            onSwitchMode
        };

        this.isOpen = false;
        this.selectedIndex = 0;
        this.filteredCommands = [];
        this.dom = {};

        this.init();
    }

    init() {
        this.createDOM();
        this.bindEvents();
    }

    createDOM() {
        if (document.getElementById('command-palette-backdrop')) return;

        const backdrop = document.createElement('div');
        backdrop.id = 'command-palette-backdrop';
        backdrop.className = 'command-palette-backdrop hidden';
        backdrop.innerHTML = `
            <div class="command-palette-modal" role="dialog" aria-modal="true" aria-label="Command Palette">
                <div class="command-palette-input-wrap">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input type="text" class="command-palette-input" placeholder="Type a command or search actions... (Esc to close)" />
                    <span class="command-palette-esc-badge">Esc</span>
                </div>
                <div class="command-palette-results" role="listbox"></div>
                <div class="command-palette-footer">
                    <span>↑↓ to navigate</span>
                    <span>↵ to select</span>
                    <span>esc to dismiss</span>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);

        this.dom.backdrop = backdrop;
        this.dom.input = backdrop.querySelector('.command-palette-input');
        this.dom.results = backdrop.querySelector('.command-palette-results');
    }

    getCommands() {
        const isKa = getLanguage() === 'ka';
        return [
            {
                id: 'toggle_agent',
                icon: '🤖',
                title: isKa ? 'ავტონომიური აგენტი (Agent Mode)' : 'Autonomous Agent Mode',
                desc: isKa ? 'მრავალეტაპიანი ამოცანების გადაჭრა ბრაუზერის ხელსაწყოებით' : 'Multi-step problem solving with browser & Venice tools',
                badge: 'Agent',
                action: () => this.callbacks.onToggleAgent?.()
            },
            {
                id: 'toggle_search',
                icon: '🌐',
                title: isKa ? 'ლაივ ვებ-ძიება (Web Search)' : 'Live Web Search',
                desc: isKa ? 'ინტერნეტში რეალური მონაცემების მოძიება და ციტირება' : 'Ground responses in live web sources & citations',
                badge: 'Search',
                action: () => this.callbacks.onToggleWebSearch?.()
            },
            {
                id: 'mode_council',
                icon: '🏛️',
                title: isKa ? 'კონსილიუმის რეჟიმი (AI Council)' : 'AI Council Mode',
                desc: isKa ? 'მრავალი ექსპერტის პარალელური განხილვა და თავმჯდომარის სინთეზი' : 'Multi-expert parallel deliberation & Chairman synthesis',
                badge: 'Council',
                action: () => this.callbacks.onSwitchMode?.('council')
            },
            {
                id: 'mode_debate',
                icon: '⚔️',
                title: isKa ? 'დებატების რეჟიმი (AI Debate)' : 'AI Debate Mode',
                desc: isKa ? 'მომხრისა და ოპონენტის ცოცხალი არგუმენტირებული დაპირისპირება' : 'Live adversarial debate with Pro & Con rounds',
                badge: 'Debate',
                action: () => this.callbacks.onSwitchMode?.('debate')
            },
            {
                id: 'new_chat',
                icon: '➕',
                title: isKa ? 'ახალი ჩატი' : 'New Chat',
                desc: isKa ? 'სუფთა საუბრის დაწყება (Alt+N)' : 'Start fresh conversation (Alt+N)',
                badge: 'Chat',
                action: () => this.callbacks.onNewChat?.()
            },
            {
                id: 'open_models',
                icon: '🧠',
                title: isKa ? 'მოდელების არჩევა' : 'Switch AI Model',
                desc: isKa ? 'Venice-ს ტექსტური და რეზონინგ მოდელების კატალოგი' : 'Browse and select Venice text & reasoning models',
                badge: 'Models',
                action: () => this.callbacks.onOpenModels?.()
            },
            {
                id: 'open_workflows',
                icon: '🔬',
                title: isKa ? 'კვლევითი ჩეინები & ფაქტჩეკინგი' : 'Reasoning Workflows & Fact-Check',
                desc: isKa ? 'სიღრმისეული ანალიზისა და კოდის რევიზიის მრავალეტაპიანი მილსადენები' : 'Deep research, YouTube fact-checking, and code audit chains',
                badge: 'Chains',
                action: () => this.callbacks.onOpenWorkflows?.()
            },
            {
                id: 'open_image_studio',
                icon: '🎨',
                title: isKa ? 'სურათების სტუდია (Image Studio)' : 'Image Studio',
                desc: isKa ? 'ხელოვნური ინტელექტით სურათების გენერაცია (Venice Image Studio)' : 'Generate AI imagery with Venice Studio',
                badge: 'Image',
                action: () => this.callbacks.onOpenImageStudio?.()
            },
            {
                id: 'summarize_page',
                icon: '📄',
                title: isKa ? 'მიმდინარე გვერდის შეჯამება' : 'Summarize Active Page',
                desc: isKa ? 'აქტიური ტაბის შიგთავსის ან YouTube ვიდეოს ამოღება და შეჯამება' : 'Extract and summarize active tab or YouTube transcript',
                badge: 'Context',
                action: () => this.callbacks.onSummarizePage?.()
            },
            {
                id: 'factcheck_page',
                icon: '🔍',
                title: isKa ? 'გვერდის / ვიდეოს ფაქტჩეკინგი' : 'Fact-Check Page / Video',
                desc: isKa ? 'მტკიცებულებების ამოღება და ლაივ ვებ-გადამოწმება' : 'Extract claims and verify against live web sources',
                badge: 'Research',
                action: () => this.callbacks.onFactCheckPage?.()
            },
            {
                id: 'toggle_incognito',
                icon: '🕶️',
                title: isKa ? 'ინკოგნიტო ჩატი' : 'Incognito Chat',
                desc: isKa ? 'დროებითი მეხსიერება ისტორიაში შენახვის გარეშე' : 'Ephemeral zero-trace session without history saving',
                badge: 'Privacy',
                action: () => this.callbacks.onToggleIncognito?.()
            },
            {
                id: 'open_history',
                icon: '🕒',
                title: isKa ? 'ჩატების ისტორია' : 'Chat History',
                desc: isKa ? 'წინა საუბრების დათვალიერება და ძიება' : 'Browse and search past conversations',
                badge: 'History',
                action: () => this.callbacks.onOpenHistory?.()
            },
            {
                id: 'open_prompts',
                icon: '⭐',
                title: isKa ? 'პრომპტების მართვა' : 'Prompt Manager',
                desc: isKa ? 'სისტემური პერსონები და სწრაფი შაბლონები' : 'Curate custom prompts & personas',
                badge: 'Prompts',
                action: () => this.callbacks.onOpenPrompts?.()
            },
            {
                id: 'export_md',
                icon: '📥',
                title: isKa ? 'ჩატის ექსპორტი (Markdown .md)' : 'Export Chat as Markdown (.md)',
                desc: isKa ? 'ჩამოტვირთეთ საუბარი წყაროებითა და კოდის ბლოკებით' : 'Download conversation transcript with sources & math',
                badge: 'Export',
                action: () => this.callbacks.onExportChat?.('download-md')
            },
            {
                id: 'open_settings',
                icon: '⚙️',
                title: isKa ? 'პარამეტრები' : 'Settings',
                desc: isKa ? 'API გასაღებები, დიზაინის თემები და შრიფტები' : 'Configure API keys, typography, and themes',
                badge: 'Settings',
                action: () => this.callbacks.onOpenSettings?.()
            }
        ];
    }

    bindEvents() {
        // Global keyboard shortcut: Cmd+K (Mac) or Ctrl+K (Windows/Linux)
        window.addEventListener('keydown', (e) => {
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                this.toggle();
            }
        });

        if (!this.dom.backdrop || !this.dom.input) return;

        this.dom.input.addEventListener('input', () => this.filter());

        this.dom.input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.selectedIndex = (this.selectedIndex + 1) % Math.max(1, this.filteredCommands.length);
                this.renderResults();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.selectedIndex = (this.selectedIndex - 1 + this.filteredCommands.length) % Math.max(1, this.filteredCommands.length);
                this.renderResults();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                this.executeSelected();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.close();
            }
        });

        this.dom.backdrop.addEventListener('click', (e) => {
            if (e.target === this.dom.backdrop) {
                this.close();
            }
        });
    }

    filter() {
        const query = (this.dom.input?.value || '').trim().toLowerCase();
        const all = this.getCommands();

        if (!query) {
            this.filteredCommands = all;
        } else {
            this.filteredCommands = all.filter(c => {
                return c.title.toLowerCase().includes(query) ||
                    c.desc.toLowerCase().includes(query) ||
                    c.badge.toLowerCase().includes(query);
            });
        }

        this.selectedIndex = 0;
        this.renderResults();
    }

    renderResults() {
        if (!this.dom.results) return;

        if (this.filteredCommands.length === 0) {
            const isKa = getLanguage() === 'ka';
            this.dom.results.innerHTML = `
                <div class="command-palette-empty">
                    <span>${isKa ? 'შესაბამისი ბრძანება ვერ მოიძებნა' : 'No commands matching your search'}</span>
                </div>
            `;
            return;
        }

        this.dom.results.innerHTML = this.filteredCommands.map((cmd, idx) => `
            <div class="command-palette-item ${idx === this.selectedIndex ? 'selected' : ''}" data-index="${idx}" role="option">
                <span class="command-palette-icon">${cmd.icon}</span>
                <div class="command-palette-info">
                    <div class="command-palette-title-row">
                        <span class="command-palette-title">${cmd.title}</span>
                        <span class="command-palette-badge">${cmd.badge}</span>
                    </div>
                    <span class="command-palette-desc">${cmd.desc}</span>
                </div>
            </div>
        `).join('');

        this.dom.results.querySelectorAll('.command-palette-item').forEach(el => {
            el.addEventListener('click', () => {
                const idx = Number(el.dataset.index);
                if (this.filteredCommands[idx]) {
                    this.selectedIndex = idx;
                    this.executeSelected();
                }
            });
        });

        // Ensure active item is visible
        const selectedEl = this.dom.results.querySelector('.command-palette-item.selected');
        if (selectedEl) {
            selectedEl.scrollIntoView({ block: 'nearest' });
        }
    }

    executeSelected() {
        const cmd = this.filteredCommands[this.selectedIndex];
        if (cmd && typeof cmd.action === 'function') {
            this.close();
            cmd.action();
        }
    }

    open() {
        if (!this.dom.backdrop || !this.dom.input) return;
        this.dom.backdrop.classList.remove('hidden');
        this.isOpen = true;
        this.dom.input.value = '';
        this.filter();
        setTimeout(() => this.dom.input.focus(), 50);
    }

    close() {
        if (!this.dom.backdrop) return;
        this.dom.backdrop.classList.add('hidden');
        this.isOpen = false;
    }

    toggle() {
        if (this.isOpen) this.close();
        else this.open();
    }
}

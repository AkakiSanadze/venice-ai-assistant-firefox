/**
 * src/storage/prompts.js
 * Prompt Storage and Management for Venice AI Assistant.
 * Persists quick prompt buttons, provides CRUD, import/export, and defaults.
 */

export const DEFAULT_PROMPTS = [
  {
    "id": "prompt_summarize",
    "name": "Summarize",
    "text": "Summarize the provided content into a clear, high-level overview followed by 3-5 key takeaways with bullet points. Keep it concise, engaging, and easy to skim."
  },
  {
    "id": "prompt_key_points",
    "name": "Key Points",
    "text": "Extract the most crucial points, findings, and arguments from this text. Present them as bullet points with bold headers highlighting the core theme of each point."
  },
  {
    "id": "prompt_exec_brief",
    "name": "Brief",
    "text": "Synthesize this content into an executive briefing: 1) Executive Summary (2-3 sentences), 2) Critical Findings & Metrics, 3) Strategic Implications, and 4) Recommended Action Steps."
  },
  {
    "id": "prompt_mindmap",
    "name": "Mindmap",
    "text": "Create a structured, hierarchical text-based mindmap or outline of this content. Organize concepts logically from central themes to subtopics and actionable details."
  },
  {
    "id": "prompt_eli5",
    "name": "ELI5",
    "text": "Explain the core concepts of this content in plain, simple English as if to a smart beginner. Use relatable real-world analogies and eliminate technical jargon without sacrificing core accuracy."
  },
  {
    "id": "prompt_deep_dive",
    "name": "Deep Dive",
    "text": "Provide an in-depth analytical breakdown of this text. Identify underlying assumptions, evaluate the strength of arguments and evidence, and highlight nuanced insights."
  },
  {
    "id": "prompt_action_items",
    "name": "Action Items",
    "text": "Identify and extract all actionable items, to-dos, decisions, and recommendations mentioned in this text. Organize them by priority (High / Medium / Low) with clear next steps."
  },
  {
    "id": "prompt_qa_breakdown",
    "name": "Q&A",
    "text": "Identify the top 10 most insightful questions this content answers. Format them as clear Q&A pairs with thorough, direct answers grounded strictly in the provided text."
  },
  {
    "id": "prompt_critique",
    "name": "Critique",
    "text": "Critically analyze this content: 1) Logical coherence and strength of reasoning, 2) Potential biases or unverified claims, 3) Missing perspectives or counter-evidence, 4) Overall credibility assessment."
  },
  {
    "id": "prompt_factcheck",
    "name": "Fact Check",
    "text": "გადაამოწმე მოწოდებული მასალის (ან YouTube ვიდეოს) ძირითადი ფაქტობრივი მტკიცებულებები ინტერნეტში. შეაფასე თითოეული პუნქტი (✅ დადასტურდა, ❌ მცდარია, ⚠️ კონტექსტი აკლია) და დაურთე წყაროები."
  },
  {
    "id": "prompt_tutorial",
    "name": "Tutorial",
    "text": "Transform this content into a clean, step-by-step instructional tutorial or practical guide. Structure with clear numbered steps, prerequisites, and actionable advice."
  },
  {
    "id": "prompt_compress",
    "name": "Compress",
    "text": "Distill this entire text into its most concentrated form. Remove fluff, conversational filler, and repetition while retaining 100% of facts, metrics, and unique insights. Format as a dense knowledge base."
  },
  {
    "id": "prompt_code_review",
    "name": "Code Review",
    "text": "Review any code, architecture, or technical logic in this content. Identify bugs, security risks, performance bottlenecks, and style inconsistencies, and provide optimized code snippets."
  },
  {
    "id": "prompt_interview_notes",
    "name": "Interview Notes",
    "text": "Structure this interview/conversation: 1) Core themes discussed, 2) Key perspectives and notable quotes by each speaker, 3) Major conclusions and consensus reached."
  },
  {
    "id": "prompt_counterpoint",
    "name": "Counterpoint",
    "text": "Analyze the core thesis or perspective presented here and develop strong, well-reasoned counterarguments and alternative viewpoints that challenge its conclusions."
  },
  {
    "id": "prompt_social_post",
    "name": "Social Post",
    "text": "Write a compelling, high-impact social media post (or multi-part Twitter/X thread and LinkedIn post) summarizing the most surprising and valuable takeaways from this content with relevant hashtags."
  },
  {
    "id": "prompt_polish",
    "name": "Polish",
    "text": "Proofread, edit, and elevate this text. Enhance clarity, flow, vocabulary, and professional tone while strictly preserving the author's original voice and intent."
  }
];

const STORAGE_KEY = 'prompts';

function generateId() {
    return '_' + Math.random().toString(36).substring(2, 11);
}

let _memoryStorage = null;

export const PromptStorage = {
    /**
     * Get all saved prompts, initializing with defaults only if storage has never been initialized.
     * @returns {Promise<Array<{id: string, name: string, text: string}>>}
     */
    async getAll() {
        return new Promise((resolve) => {
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
                // Fallback for non-extension environments (e.g. testing)
                if (Array.isArray(_memoryStorage)) {
                    return resolve(_memoryStorage.map(p => ({ ...p })));
                }
                try {
                    if (typeof localStorage !== 'undefined') {
                        const localData = localStorage.getItem(STORAGE_KEY);
                        if (localData !== null) {
                            const parsed = JSON.parse(localData);
                            if (Array.isArray(parsed)) {
                                _memoryStorage = parsed;
                                return resolve(_memoryStorage.map(p => ({ ...p })));
                            }
                        }
                    }
                } catch (e) {}
                _memoryStorage = DEFAULT_PROMPTS.map(p => ({ ...p }));
                return resolve(_memoryStorage.map(p => ({ ...p })));
            }

            chrome.storage.local.get([STORAGE_KEY], (result) => {
                let prompts = result[STORAGE_KEY];
                if (!Array.isArray(prompts)) {
                    prompts = DEFAULT_PROMPTS.map(p => ({ ...p }));
                    chrome.storage.local.set({ [STORAGE_KEY]: prompts });
                }
                resolve(prompts);
            });
        });
    },

    /**
     * Overwrite all prompts
     * @param {Array<{id: string, name: string, text: string}>} prompts 
     */
    async saveAll(prompts) {
        return new Promise((resolve) => {
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
                _memoryStorage = [...prompts];
                try {
                    if (typeof localStorage !== 'undefined') {
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(prompts));
                    }
                } catch (e) {}
                return resolve(prompts);
            }

            chrome.storage.local.set({ [STORAGE_KEY]: prompts }, () => {
                resolve(prompts);
            });
        });
    },

    /**
     * Add a new prompt
     * @param {{name: string, text: string}} promptData 
     */
    async add({ name, text }) {
        const prompts = await this.getAll();
        const newPrompt = {
            id: generateId(),
            name: (name || 'Prompt').trim(),
            text: (text || '').trim()
        };
        prompts.push(newPrompt);
        await this.saveAll(prompts);
        return newPrompt;
    },

    /**
     * Update an existing prompt
     * @param {string} id 
     * @param {{name: string, text: string}} updatedData 
     */
    async update(id, { name, text }) {
        const prompts = await this.getAll();
        const index = prompts.findIndex(p => p.id === id);
        if (index === -1) return null;

        prompts[index] = {
            ...prompts[index],
            name: (name !== undefined ? name : prompts[index].name).trim(),
            text: (text !== undefined ? text : prompts[index].text).trim()
        };
        await this.saveAll(prompts);
        return prompts[index];
    },

    /**
     * Duplicate a prompt
     * @param {string} id 
     */
    async duplicate(id) {
        const prompts = await this.getAll();
        const target = prompts.find(p => p.id === id);
        if (!target) return null;

        const copy = {
            id: generateId(),
            name: `${target.name} (Copy)`,
            text: target.text
        };
        const index = prompts.indexOf(target);
        prompts.splice(index + 1, 0, copy);
        await this.saveAll(prompts);
        return copy;
    },

    /**
     * Delete a prompt by id
     * @param {string} id 
     */
    async delete(id) {
        const prompts = await this.getAll();
        const filtered = prompts.filter(p => p.id !== id);
        await this.saveAll(filtered);
        return filtered;
    },

    /**
     * Delete all saved prompts without restoring defaults
     * @returns {Promise<Array>}
     */
    async deleteAll() {
        await this.saveAll([]);
        return [];
    },

    /**
     * Move prompt up or down in list
     * @param {string} id 
     * @param {'up'|'down'} direction 
     */
    async move(id, direction) {
        const prompts = await this.getAll();
        const index = prompts.findIndex(p => p.id === id);
        if (index === -1) return prompts;

        if (direction === 'up' && index > 0) {
            const temp = prompts[index];
            prompts[index] = prompts[index - 1];
            prompts[index - 1] = temp;
        } else if (direction === 'down' && index < prompts.length - 1) {
            const temp = prompts[index];
            prompts[index] = prompts[index + 1];
            prompts[index + 1] = temp;
        }

        await this.saveAll(prompts);
        return prompts;
    },

    /**
     * Reset to the default curated prompts
     */
    async resetDefaults() {
        const defaults = JSON.parse(JSON.stringify(DEFAULT_PROMPTS));
        await this.saveAll(defaults);
        return defaults;
    },

    /**
     * Export prompts as formatted JSON
     */
    async exportJSON() {
        const prompts = await this.getAll();
        return JSON.stringify(prompts, null, 2);
    },

    /**
     * Import prompts from JSON string
     * @param {string} jsonString 
     * @param {boolean} merge - If true merges with existing, if false replaces all
     */
    async importJSON(jsonString, merge = false) {
        const parsed = JSON.parse(jsonString);
        if (!Array.isArray(parsed)) {
            throw new Error('Invalid format: JSON must be an array of prompt objects.');
        }

        const validPrompts = parsed.filter(item => item && typeof item === 'object' && item.name && item.text).map(item => ({
            id: item.id || generateId(),
            name: String(item.name).trim(),
            text: String(item.text).trim()
        }));

        if (validPrompts.length === 0) {
            throw new Error('No valid prompts found in JSON file.');
        }

        if (merge) {
            const existing = await this.getAll();
            const combined = [...existing];
            for (const p of validPrompts) {
                const alreadyExists = combined.some(e => 
                    e.id === p.id || e.name.toLowerCase() === p.name.toLowerCase()
                );
                if (!alreadyExists) {
                    combined.push(p);
                }
            }
            await this.saveAll(combined);
            return combined;
        } else {
            await this.saveAll(validPrompts);
            return validPrompts;
        }
    }
};

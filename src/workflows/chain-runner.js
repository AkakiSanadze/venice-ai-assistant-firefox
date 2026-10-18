/**
 * src/workflows/chain-runner.js
 * Multi-step prompt chaining and sequential AI reasoning execution.
 */

import { getLanguage } from '../i18n/translations.js';

export function getWorkflows(lang = getLanguage()) {
    const isKa = lang === 'ka';
    if (isKa) {
        return [
            {
                id: 'deep-research',
                name: 'სიღრმისეული კვლევა & ფაქტების გადამოწმება',
                icon: '🔬',
                description: '3-ეტაპიანი აგენტური გადამოწმება: ტაიმკოდიანი მტკიცებულებების ამოღება, ლაივ ვებ-გადამოწმება წყაროებით და ინტერაქტიული ვერდიქტი.',
                steps: [
                    {
                        id: 'extract-claims',
                        title: 'ეტაპი 1: მტკიცებულებებისა და საძიებო კითხვების ამოღება',
                        webSearch: false,
                        systemPrompt: 'თქვენ ხართ ობიექტური კვლევითი ანალიტიკოსი და ფაქტების დეკომპოზიციის ექსპერტი. თქვენი ამოცანაა მოწოდებული მასალიდან (ტექსტი, სტატია ან YouTube ტრანსკრიპტი) ამოიღოთ 5-8 ყველაზე მნიშვნელოვანი, კონკრეტული და ობიექტურად გადამოწმებადი ფაქტობრივი მტკიცებულება (რიცხვები, სტატისტიკა, თარიღები, ისტორიული მოვლენები, სამეცნიერო თეზისები, ციტატები).\nთუ მასალა შეიცავს YouTube ტაიმკოდებს (მაგ. [04:15] ან [12:30]), აუცილებლად შეუნარჩუნეთ ზუსტი ტაიმკოდი თითოეულ მტკიცებულებას.\nთითოეული მტკიცებულებისთვის ჩამოაყალიბეთ მიზნობრივი საძიებო კითხვა (Search Query) ინგლისურ და ქართულ ენაზე, რომელიც ინტერნეტში ფაქტის გადამოწმებას უზრუნველყოფს.\nპასუხი დაალაგეთ სტრუქტურირებულად და მკაფიოდ პუნქტებად სრულად ქართულ ენაზე.',
                        userPromptTemplate: (input) => `გააანალიზეთ და ამოიღეთ ძირითადი გადამოწმებადი მტკიცებულებები (ტაიმკოდებით, თუ არსებობს) და საძიებო კითხვები შემდეგი მასალიდან:\n\n${input}\n\nპასუხი მოამზადეთ სრულად ქართულ ენაზე.`
                    },
                    {
                        id: 'counter-check',
                        title: 'ეტაპი 2: ლაივ ვებ-გადამოწმება & წყაროების მოძიება',
                        webSearch: true,
                        systemPrompt: 'თქვენ ხართ მიუკერძოებელი, მკაცრი ფაქტჩეკერი. თქვენ გაქვთ წვდომა ინტერნეტში პირდაპირ ვებ-ძიებაზე.\nთქვენი ამოცანაა დეტალურად გადაამოწმოთ მოწოდებული მტკიცებულებები და საძიებო კითხვები ლაივ ინტერნეტ-წყაროების გამოყენებით.\nმოიძიეთ სანდო პირველწყაროები, სამეცნიერო კვლევები, ოფიციალური სტატისტიკა, საერთაშორისო პრესა და საექსპერტო დასკვნები.\nაუცილებლად მიუთითეთ რეალური წყაროს ბმულები მარკდაუნის ფორმატით: [წყაროს სახელი](URL).\nთითოეულ მტკიცებულებაზე მკაფიოდ აღნიშნეთ: დასტურდება, მცდარია თუ კონტექსტიდანაა ამოგლეჯილი. პასუხი მოამზადეთ სრულად ქართულ ენაზე.',
                        userPromptTemplate: (input, previousStepResult) => `გადაამოწმეთ ინტერნეტში პირდაპირი ვებ-ძიებით წინა ეტაპზე გამოყოფილი მტკიცებულებები და საძიებო კითხვები:\n\n${previousStepResult}\n\nთითოეულ პუნქტზე მოიძიეთ ავტორიტეტული წყაროები, მიუთითეთ მათი ბმულები [სახელი](URL) და შეაფასეთ ფაქტების სიზუსტე ქართულ ენაზე.`
                    },
                    {
                        id: 'executive-synthesis',
                        title: 'ეტაპი 3: საბოლოო ინტერაქტიული ვერდიქტი & ანგარიში',
                        webSearch: false,
                        systemPrompt: `თქვენ ხართ კვლევითი მიმართულების ხელმძღვანელი. გააერთიანეთ ეტაპი 1-ის ამოღებული მტკიცებულებები (ტაიმკოდებით) და ეტაპი 2-ის ლაივ ვებ-გადამოწმების შედეგები (წყაროებითა და ბმულებით) საბოლოო, მაღალი დონის ინტერაქტიულ შემაჯამებელ ანგარიშში.
მნიშვნელოვანი მოთხოვნა: ანალიზი და ყველა დასკვნა დაწერეთ აუცილებლად და სრულად ქართულ ენაზე.

ანგარიშის სავალდებულო სტრუქტურა:
1. 📊 **სანდოობის ინდექსი:** მიანიჭეთ საერთო ქულა 1-დან 10-მდე და მოკლე შემაჯამებელი რეზიუმე (1-2 წინადადება).
2. 📋 **მტკიცებულებების ვერდიქტების რეესტრი:**
თითოეულ ფაქტზე გამოიყენეთ შემდეგი სტატუსის ბეიჯები:
- ✅ **დადასტურდა** — ფაქტი ზუსტია და შეესაბამება წყაროებს
- ⚠️ **ნაწილობრივ სიმართლე / კონტექსტი აკლია** — შეიცავს სიმართლეს, მაგრამ დამახინჯებულია ან კონტექსტი აკლია
- ❌ **მცდარი / დეზინფორმაცია** — ფაქტი არ შეესაბამება რეალობას
- ❓ **გადაუმოწმებელი** — არ მოიპოვება საკმარისი სანდო მონაცემი
თითოეულ პუნქტს აუცილებლად შეუნარჩუნეთ YouTube ტაიმკოდი (მაგ. [02:45] ან [12:30]), მოკლედ ახსენით არსი და მიუთითეთ კლიკაბელური ვებ-წყარო [წყაროს სახელი](URL).
3. 🎯 **მიკერძოებისა და რიტორიკის შეფასება:** აღნიშნეთ ემოციური მანიპულაცია, ლოგიკური ცდომილებები ან შერჩევითი ფაქტები.
4. 💡 **საბოლოო დასკვნა და რეკომენდაცია მკითხველს/მაყურებელს.**`,
                        userPromptTemplate: (input, previousStepResult, stepResults) => {
                            const claimsStep = stepResults && stepResults[0] ? stepResults[0].content : '';
                            return `გააერთიანეთ პირველი ეტაპის ამოღებული მტკიცებულებები და მეორე ეტაპის ლაივ ვებ-გადამოწმება:\n\n### ეტაპი 1 (მტკიცებულებები და ტაიმკოდები):\n${claimsStep}\n\n### ეტაპი 2 (ვებ-გადამოწმება და წყაროები):\n${previousStepResult}\n\nმოამზადეთ საბოლოო ინტერაქტიული ვერდიქტის ანგარიში მოთხოვნილი სტრუქტურის მიხედვით სრულად ქართულ ენაზე.`;
                        }
                    }
                ]
            },
            {
                id: 'code-audit-refactor',
                name: 'კოდის რევიზია & სუფთა რეფაქტორინგი',
                icon: '💻',
                description: '3-ეტაპიანი ინჟინრული პროცესი: უსაფრთხოების აუდიტი, მოდერნიზებული რეფაქტორინგი და ტესტები.',
                steps: [
                    {
                        id: 'audit',
                        title: 'ეტაპი 1: უსაფრთხოების, ხარვეზების და წარმადობის აუდიტი',
                        webSearch: false,
                        systemPrompt: 'თქვენ ხართ წამყვანი პროგრამული ინჟინერი და უსაფრთხოების აუდიტორი. შეაფასეთ მოწოდებული კოდი: იპოვეთ სინტაქსური და ლოგიკური ხარვეზები, უსაფრთხოების სისუსტეები და წარმადობის პრობლემები. პასუხი დაწერეთ ქართულ ენაზე.',
                        userPromptTemplate: (input) => `ჩაატარეთ შემდეგი კოდის აუდიტი ხარვეზებზე, უსაფრთხოებასა და წარმადობაზე:\n\n\`\`\`\n${input}\n\`\`\`\n\nპასუხი მოამზადეთ ქართულ ენაზე.`
                    },
                    {
                        id: 'refactor',
                        title: 'ეტაპი 2: მოდერნიზებული რეფაქტორინგი და ოპტიმიზაცია',
                        webSearch: false,
                        systemPrompt: 'თქვენ ხართ პროგრამული არქიტექტორი. გადაწერეთ და გააუმჯობესეთ კოდი პირველი ეტაპის აუდიტზე დაყრდნობით. ახსნა-განმარტება დაწერეთ ქართულ ენაზე.',
                        userPromptTemplate: (input, previousStepResult) => `მოახდინეთ კოდის რეფაქტორინგი ამ აუდიტის შესაბამისად:\n\n${previousStepResult}\n\nორიგინალი კოდი:\n\`\`\`\n${input}\n\`\`\`\n\nწარმოადგინეთ სრული, გასუფთავებული რეფაქტორირებული კოდი ძირითადი გაუმჯობესებების ახსნით ქართულ ენაზე.`
                    },
                    {
                        id: 'unit-tests',
                        title: 'ეტაპი 3: სრულყოფილი ტესტების ნაკრები',
                        webSearch: false,
                        systemPrompt: 'თქვენ ხართ ტესტირების ავტომატიზაციის ინჟინერი. შექმენით მყარი იუნიტ ტესტების ნაკრები ქართული კომენტარებითა და აღწერებით.',
                        userPromptTemplate: (input, previousStepResult) => `რეფაქტორირებული კოდის საფუძველზე:\n\n${previousStepResult}\n\nდაწერეთ სრულყოფილი იუნიტ ტესტების ნაკრები ზღვრული შემთხვევების (edge cases) გათვალისწინებით ქართულ ენაზე.`
                    }
                ]
            },
            {
                id: 'translation-localization',
                name: 'თარგმანი & კულტურული ლოკალიზაცია',
                icon: '🌐',
                description: '3-საფეხურიანი ლინგვისტური პროცესი: ნიუანსების ანალიზი, ადაპტირებული თარგმანი და ტერმინების ლექსიკონი.',
                steps: [
                    {
                        id: 'tone-analysis',
                        title: 'ეტაპი 1: სემანტიკური და კულტურული ნიუანსების ანალიზი',
                        webSearch: false,
                        systemPrompt: 'თქვენ ხართ ლინგვისტი და ლოკალიზაციის ექსპერტი. გააანალიზეთ ტექსტის ტონი, ქვეტექსტი, კულტურული იდიომები და ფორმალობა ქართულ ენაზე.',
                        userPromptTemplate: (input) => `გააანალიზეთ ამ ტექსტის ტონი, ქვეტექსტი, იდიომები და ნიუანსები ქართულ ენაზე:\n\n"${input}"`
                    },
                    {
                        id: 'adaptation',
                        title: 'ეტაპი 2: იდიომატური ლოკალიზაცია და თარგმანი',
                        webSearch: false,
                        systemPrompt: 'თქვენ ხართ მთარგმნელი. თარგმნეთ ტექსტი ბუნებრივ, გამართულ ქართულ ენაზე, შეინარჩუნეთ ავტორის სტილი და ადაპტირება გაუკეთეთ იდიომებს.',
                        userPromptTemplate: (input, previousStepResult) => `კონტექსტისა და ტონის ანალიზი:\n${previousStepResult}\n\nთარგმნეთ და მოახდინეთ ორიგინალი ტექსტის იდიომატური ლოკალიზაცია ქართულ ენაზე:\n"${input}"`
                    },
                    {
                        id: 'glossary',
                        title: 'ეტაპი 3: ტერმინოლოგიური ლექსიკონი და არგუმენტაცია',
                        webSearch: false,
                        systemPrompt: 'თქვენ ხართ რედაქტორი. წარმოადგინეთ ძირითადი ტერმინების ლექსიკონი და ახსენით ფრაზების შერჩევის ლოგიკა ქართულ ენაზე.',
                        userPromptTemplate: (input, previousStepResult) => `ამ თარგმანის საფუძველზე:\n\n${previousStepResult}\n\nმოამზადეთ ტერმინოლოგიური ლექსიკონი და განმარტეთ საკვანძო ფრაზების არჩევანი ქართულ ენაზე.`
                    }
                ]
            }
        ];
    }

    return [
        {
            id: 'deep-research',
            name: 'Deep Research & Fact-Check',
            icon: '🔬',
            description: '3-stage agentic verification: Extract claims with timestamps, perform live web verification with citations, and synthesize an interactive verdict report.',
            steps: [
                {
                    id: 'extract-claims',
                    title: 'Phase 1: Claim & Search Query Extraction',
                    webSearch: false,
                    systemPrompt: 'You are an objective research analyst and claim decomposition specialist. Extract the 5-8 most critical, verifiable factual claims (statistics, dates, quotes, historical assertions, scientific facts) from the provided material.\nIf YouTube timestamps ([MM:SS]) are present in the transcript, preserve them strictly for each claim.\nFor each claim, formulate a targeted web search query in both English and the source language.\nFormat clearly with structured bullet points.',
                    userPromptTemplate: (input) => `Analyze and extract the key verifiable claims (with timestamps if present) and targeted search queries from the following:\n\n${input}`
                },
                {
                    id: 'counter-check',
                    title: 'Phase 2: Live Web Search & Evidence Verification',
                    webSearch: true,
                    systemPrompt: 'You are a rigorous, unbiased fact-checker equipped with live web browsing.\nThoroughly cross-reference and verify the extracted claims and search queries using authoritative web sources, primary documents, scientific literature, and official statistics.\nYou MUST provide clickable markdown source citations: [Source Name](URL).\nClearly evaluate whether each claim is confirmed, false, or missing key context.',
                    userPromptTemplate: (input, previousStepResult) => `Verify the following extracted claims and search queries using live web search:\n\n${previousStepResult}\n\nFind authoritative sources, cite them with markdown links [Source Name](URL), and evaluate the factual accuracy of each claim.`
                },
                {
                    id: 'executive-synthesis',
                    title: 'Phase 3: Executive Verdict & Interactive Synthesis',
                    webSearch: false,
                    systemPrompt: `You are an executive research director. Synthesize the extracted claims from Phase 1 and the live web verification results from Phase 2 into a definitive, high-impact interactive report.

Mandatory Report Structure:
1. 📊 **Credibility Score:** Overall score from 1 to 10 with a concise 1-2 sentence summary.
2. 📋 **Claim Verdict Matrix:**
For each claim, assign one of these verdict badges:
- ✅ **Verified / True** — Fully supported by authoritative sources
- ⚠️ **Misleading / Missing Context** — Contains elements of truth but distorted or lacking crucial nuance
- ❌ **False / Debunked** — Contradicted by facts and reputable sources
- ❓ **Unverifiable** — Inconclusive or lacking sufficient independent data
Preserve any YouTube timestamps ([MM:SS]), explain the core findings concisely, and include clickable source links [Source Name](URL).
3. 🎯 **Bias & Framing Analysis:** Identify logical fallacies, emotional manipulation, or selective omissions.
4. 💡 **Final Takeaway & Guidance for the Audience.**`,
                    userPromptTemplate: (input, previousStepResult, stepResults) => {
                        const claimsStep = stepResults && stepResults[0] ? stepResults[0].content : '';
                        return `Synthesize Phase 1 extracted claims and Phase 2 live web verification:\n\n### Phase 1 (Extracted Claims & Timestamps):\n${claimsStep}\n\n### Phase 2 (Live Web Verification & Citations):\n${previousStepResult}\n\nDeliver the final interactive verdict report following the required structure.`;
                    }
                }
            ]
        },
        {
            id: 'code-audit-refactor',
            name: 'Code Review & Clean Refactor',
            icon: '💻',
            description: 'Comprehensive 3-stage engineering pipeline: Security & bug audit, modern idiomatic refactoring, and edge-case unit tests.',
            steps: [
                {
                    id: 'audit',
                    title: 'Phase 1: Security, Bugs & Performance Audit',
                    webSearch: false,
                    systemPrompt: 'You are a Principal Software Engineer and security auditor. Conduct a thorough audit of the code provided. Identify syntax or logic bugs, security vulnerabilities (XSS, injections, memory leaks), and performance anti-patterns.',
                    userPromptTemplate: (input) => `Audit the following code for bugs, security vulnerabilities, and performance bottlenecks:\n\n\`\`\`\n${input}\n\`\`\``
                },
                {
                    id: 'refactor',
                    title: 'Phase 2: Modern Idiomatic Refactoring',
                    webSearch: false,
                    systemPrompt: 'You are a Staff Software Architect specializing in clean code, modular architecture, and modern best practices. Rewrite and optimize the code based on the Phase 1 audit.',
                    userPromptTemplate: (input, previousStepResult) => `Refactor the code according to this audit:\n\n${previousStepResult}\n\nOriginal Code:\n\`\`\`\n${input}\n\`\`\`\n\nProvide the complete, modernized, clean refactored code with clear explanations of key improvements.`
                },
                {
                    id: 'unit-tests',
                    title: 'Phase 3: Comprehensive Test Suite',
                    webSearch: false,
                    systemPrompt: 'You are a Senior Quality & Test Automation Engineer. Generate a comprehensive unit test suite covering happy paths, tricky edge cases, and failure modes.',
                    userPromptTemplate: (input, previousStepResult) => `Based on this refactored code:\n\n${previousStepResult}\n\nWrite a robust unit test suite covering edge cases, invalid inputs, and boundary conditions.`
                }
            ]
        },
        {
            id: 'translation-localization',
            name: 'Translation & Cultural Localization',
            icon: '🌐',
            description: 'Linguistic 3-step pipeline: Semantic & nuance analysis, culturally adapted translation, and bilingual glossary.',
            steps: [
                {
                    id: 'tone-analysis',
                    title: 'Phase 1: Semantic & Cultural Nuance Analysis',
                    webSearch: false,
                    systemPrompt: 'You are an expert computational linguist. Analyze the source text for tone, subtext, cultural idioms, humor, formality, and implied meanings.',
                    userPromptTemplate: (input) => `Analyze the tone, subtext, idioms, and nuances of this text:\n\n"${input}"`
                },
                {
                    id: 'adaptation',
                    title: 'Phase 2: Idiomatic Localization & Translation',
                    webSearch: false,
                    systemPrompt: 'You are a master literary and technical translator. Translate the text naturally into the target language (or English if not specified), adapting idioms and preserving voice.',
                    userPromptTemplate: (input, previousStepResult) => `Context and tone analysis:\n${previousStepResult}\n\nTranslate and culturally localize the original text:\n"${input}"`
                },
                {
                    id: 'glossary',
                    title: 'Phase 3: Translation Glossary & Rationale',
                    webSearch: false,
                    systemPrompt: 'You are a translation editor. Provide a side-by-side glossary of key terms and explain why specific phrases were adapted.',
                    userPromptTemplate: (input, previousStepResult) => `Based on this translation:\n\n${previousStepResult}\n\nProvide a Translation Glossary and explain the reasoning behind key phrasing choices.`
                }
            ]
        }
    ];
}

export const DEFAULT_WORKFLOWS = getWorkflows('ka');

export class ChainRunner {
    constructor(veniceApi) {
        this.api = veniceApi;
        this.isCancelled = false;
    }

    cancel() {
        this.isCancelled = true;
        if (this.api) {
            this.api.stopStream();
        }
    }

    /**
     * Execute a workflow step by step
     * @param {Object} workflow
     * @param {string} initialInput
     * @param {string} modelId
     * @param {Object} callbacks
     */
    async run(workflow, initialInput, modelId = 'deepseek-v4-flash', callbacks = {}) {
        this.isCancelled = false;
        let previousResult = '';
        const stepResults = [];

        for (let i = 0; i < workflow.steps.length; i++) {
            if (this.isCancelled) {
                if (callbacks.onError) callbacks.onError(new Error('Workflow cancelled by user'));
                return { cancelled: true, stepResults };
            }

            const step = workflow.steps[i];
            const stepPrompt = step.userPromptTemplate(initialInput, previousResult, stepResults);

            if (callbacks.onStepStart) {
                callbacks.onStepStart({
                    stepIndex: i,
                    totalSteps: workflow.steps.length,
                    step
                });
            }

            let stepContent = '';
            let stepThinking = '';

            let stepCitations = [];
            let stepUsage = null;
            let stepCost = 0;
            let stepDurationMs = 0;
            try {
                await new Promise((resolve, reject) => {
                    this.api.streamChat({
                        model: modelId,
                        systemPrompt: step.systemPrompt,
                        webSearch: Boolean(step.webSearch),
                        messages: [
                            { role: 'user', content: stepPrompt }
                        ],
                        onChunk: (chunk) => {
                            if (this.isCancelled) return;
                            stepContent += chunk;
                            if (callbacks.onStepToken) {
                                callbacks.onStepToken({
                                    stepIndex: i,
                                    chunk,
                                    fullContent: stepContent,
                                    step
                                });
                            }
                        },
                        onThinking: (thinkingChunk) => {
                            if (this.isCancelled) return;
                            stepThinking += thinkingChunk;
                        },
                        onDone: ({ citations, usage, cost, durationMs } = {}) => {
                            if (citations && Array.isArray(citations) && citations.length > 0) {
                                stepCitations = citations;
                            }
                            if (usage) stepUsage = usage;
                            if (cost) stepCost = cost;
                            if (durationMs) stepDurationMs = durationMs;
                            resolve();
                        },
                        onError: (err) => {
                            reject(err);
                        }
                    });
                });

                previousResult = stepContent;
                stepResults.push({
                    stepId: step.id,
                    title: step.title,
                    content: stepContent,
                    thinking: stepThinking,
                    citations: stepCitations,
                    usage: stepUsage,
                    cost: stepCost,
                    durationMs: stepDurationMs,
                    webSearch: Boolean(step.webSearch)
                });

                if (callbacks.onStepDone) {
                    callbacks.onStepDone({
                        stepIndex: i,
                        totalSteps: workflow.steps.length,
                        step,
                        content: stepContent,
                        thinking: stepThinking,
                        citations: stepCitations
                    });
                }
            } catch (err) {
                if (callbacks.onError) callbacks.onError(err);
                throw err;
            }
        }

        if (callbacks.onWorkflowDone) {
            callbacks.onWorkflowDone({
                workflow,
                stepResults
            });
        }

        return { cancelled: false, stepResults };
    }
}

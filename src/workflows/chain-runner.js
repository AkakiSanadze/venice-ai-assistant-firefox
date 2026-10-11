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
                description: '3-ეტაპიანი სიღრმისეული გადამოწმება: მთავარი მტკიცებულებების ამოღება, კრიტიკული ფაქტჩეკინგი და შემაჯამებელი ანგარიში.',
                steps: [
                    {
                        id: 'extract-claims',
                        title: 'ეტაპი 1: მტკიცებულებების ამოღება და სტრუქტურული ანალიზი',
                        systemPrompt: 'თქვენ ხართ ობიექტური კვლევითი ანალიტიკოსი. ამოიღეთ მოწოდებული მასალიდან ძირითადი მტკიცებულებები, თეზისები, არგუმენტები და ფაქტები. დაალაგეთ სტრუქტურირებულად და მკაფიოდ პუნქტებად. მნიშვნელოვანი მოთხოვნა: პასუხი, ანალიზი და ყველა დასკვნა დაწერეთ აუცილებლად და სრულად ქართულ ენაზე (მიუხედავად იმისა, რა ენაზეა თავად მასალა).',
                        userPromptTemplate: (input) => `გააანალიზეთ და ამოიღეთ ძირითადი მტკიცებულებები, არგუმენტების სტრუქტურა და ფაქტები შემდეგი მასალიდან:\n\n${input}\n\nპასუხი მოამზადეთ სრულად ქართულ ენაზე.`
                    },
                    {
                        id: 'counter-check',
                        title: 'ეტაპი 2: სკეპტიკური ფაქტჩეკი და ალტერნატიული პერსპექტივა',
                        systemPrompt: 'თქვენ ხართ მკაცრი, მიუკერძოებელი ფაქტჩეკერი და ანალიტიკოსი. კრიტიკულად შეაფასეთ გამოყოფილი მტკიცებულებები. გამოავლინეთ ლოგიკური შეცდომები, დაუდასტურებელი ვარაუდები, შესაძლო მიკერძოება და ნაკლოვანებები. მნიშვნელოვანი მოთხოვნა: პასუხი, ანალიზი და ყველა დასკვნა დაწერეთ აუცილებლად და სრულად ქართულ ენაზე (მიუხედავად იმისა, რა ენაზეა თავად მასალა).',
                        userPromptTemplate: (input, previousStepResult) => `წინა ეტაპზე გამოყოფილი მტკიცებულებების საფუძველზე:\n\n${previousStepResult}\n\nჩაატარეთ სიღრმისეული, კრიტიკული ფაქტჩეკი და ანალიზი: რა არის სუსტი მხარეები, კონტრარგუმენტები და პოტენციური უზუსტობები? პასუხი დაწერეთ სრულად ქართულ ენაზე.`
                    },
                    {
                        id: 'executive-synthesis',
                        title: 'ეტაპი 3: შემაჯამებელი ანალიზი და საბოლოო დასკვნა',
                        systemPrompt: 'თქვენ ხართ კვლევითი მიმართულების ხელმძღვანელი. გააერთიანეთ ეტაპი 1-ისა (მტკიცებულებები) და ეტაპი 2-ის (კრიტიკული ფაქტჩეკი) შედეგები საბოლოო შემაჯამებელ ანგარიშში. მნიშვნელოვანი მოთხოვნა: პასუხი, ანალიზი და ყველა დასკვნა დაწერეთ აუცილებლად და სრულად ქართულ ენაზე (მიუხედავად იმისა, რა ენაზეა თავად მასალა).',
                        userPromptTemplate: (input, previousStepResult) => `კრიტიკული ფაქტჩეკის ანალიზის საფუძველზე:\n\n${previousStepResult}\n\nმოამზადეთ საბოლოო შემაჯამებელი ანგარიში: სანდოობის საერთო შეფასება (ქულა 1-10), გადამოწმებული ძირითადი მიგნებები, ნიუანსები და სტრატეგიული რეკომენდაციები ქართულ ენაზე.`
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
                        systemPrompt: 'თქვენ ხართ წამყვანი პროგრამული ინჟინერი და უსაფრთხოების აუდიტორი. შეაფასეთ მოწოდებული კოდი: იპოვეთ სინტაქსური და ლოგიკური ხარვეზები, უსაფრთხოების სისუსტეები და წარმადობის პრობლემები. პასუხი დაწერეთ ქართულ ენაზე.',
                        userPromptTemplate: (input) => `ჩაატარეთ შემდეგი კოდის აუდიტი ხარვეზებზე, უსაფრთხოებასა და წარმადობაზე:\n\n\`\`\`\n${input}\n\`\`\`\n\nპასუხი მოამზადეთ ქართულ ენაზე.`
                    },
                    {
                        id: 'refactor',
                        title: 'ეტაპი 2: მოდერნიზებული რეფაქტორინგი და ოპტიმიზაცია',
                        systemPrompt: 'თქვენ ხართ პროგრამული არქიტექტორი. გადაწერეთ და გააუმჯობესეთ კოდი პირველი ეტაპის აუდიტზე დაყრდნობით. ახსნა-განმარტება დაწერეთ ქართულ ენაზე.',
                        userPromptTemplate: (input, previousStepResult) => `მოახდინეთ კოდის რეფაქტორინგი ამ აუდიტის შესაბამისად:\n\n${previousStepResult}\n\nორიგინალი კოდი:\n\`\`\`\n${input}\n\`\`\`\n\nწარმოადგინეთ სრული, გასუფთავებული რეფაქტორირებული კოდი ძირითადი გაუმჯობესებების ახსნით ქართულ ენაზე.`
                    },
                    {
                        id: 'unit-tests',
                        title: 'ეტაპი 3: სრულყოფილი ტესტების ნაკრები',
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
                        systemPrompt: 'თქვენ ხართ ლინგვისტი და ლოკალიზაციის ექსპერტი. გააანალიზეთ ტექსტის ტონი, ქვეტექსტი, კულტურული იდიომები და ფორმალობა ქართულ ენაზე.',
                        userPromptTemplate: (input) => `გააანალიზეთ ამ ტექსტის ტონი, ქვეტექსტი, იდიომები და ნიუანსები ქართულ ენაზე:\n\n"${input}"`
                    },
                    {
                        id: 'adaptation',
                        title: 'ეტაპი 2: იდიომატური ლოკალიზაცია და თარგმანი',
                        systemPrompt: 'თქვენ ხართ მთარგმნელი. თარგმნეთ ტექსტი ბუნებრივ, გამართულ ქართულ ენაზე, შეინარჩუნეთ ავტორის სტილი და ადაპტირება გაუკეთეთ იდიომებს.',
                        userPromptTemplate: (input, previousStepResult) => `კონტექსტისა და ტონის ანალიზი:\n${previousStepResult}\n\nთარგმნეთ და მოახდინეთ ორიგინალი ტექსტის იდიომატური ლოკალიზაცია ქართულ ენაზე:\n"${input}"`
                    },
                    {
                        id: 'glossary',
                        title: 'ეტაპი 3: ტერმინოლოგიური ლექსიკონი და არგუმენტაცია',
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
            description: '3-stage deep verification: Extract core arguments, perform skeptical counter-fact-checking, and synthesize an executive report.',
            steps: [
                {
                    id: 'extract-claims',
                    title: 'Phase 1: Claim Extraction & Structure Analysis',
                    systemPrompt: 'You are an objective research analyst. Extract the primary claims, thesis, core arguments, evidence cited, and underlying assumptions in the provided material. Format clearly with structured bullet points and cite specific assertions.',
                    userPromptTemplate: (input) => `Analyze and extract the key claims, argument structure, and evidence from the following:\n\n${input}`
                },
                {
                    id: 'counter-check',
                    title: 'Phase 2: Skeptical Fact-Check & Counter-Perspective',
                    systemPrompt: 'You are a rigorous, unbiased fact-checker and red-team evaluator. Critically analyze the extracted claims. Identify logical fallacies, unverified assumptions, potential biases, missing counter-arguments, and cross-reference validity.',
                    userPromptTemplate: (input, previousStepResult) => `Based on the following extracted claims:\n\n${previousStepResult}\n\nPerform a deep, critical fact-check and counter-analysis. What are the weaknesses, counter-arguments, and potential inaccuracies?`
                },
                {
                    id: 'executive-synthesis',
                    title: 'Phase 3: Executive Synthesis & Verdict',
                    systemPrompt: 'You are an executive research director. Synthesize the findings from Phase 1 (claims) and Phase 2 (counter-critique) into a definitive, high-impact executive report with clear confidence ratings and key takeaways.',
                    userPromptTemplate: (input, previousStepResult) => `Based on the critical fact-check analysis:\n\n${previousStepResult}\n\nDeliver the final Executive Synthesis report: include an overall Credibility Score (1-10), Key Verified Insights, Nuances/Caveats, and Strategic Recommendations.`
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
                    systemPrompt: 'You are a Principal Software Engineer and security auditor. Conduct a thorough audit of the code provided. Identify syntax or logic bugs, security vulnerabilities (XSS, injections, memory leaks), and performance anti-patterns.',
                    userPromptTemplate: (input) => `Audit the following code for bugs, security vulnerabilities, and performance bottlenecks:\n\n\`\`\`\n${input}\n\`\`\``
                },
                {
                    id: 'refactor',
                    title: 'Phase 2: Modern Idiomatic Refactoring',
                    systemPrompt: 'You are a Staff Software Architect specializing in clean code, modular architecture, and modern best practices. Rewrite and optimize the code based on the Phase 1 audit.',
                    userPromptTemplate: (input, previousStepResult) => `Refactor the code according to this audit:\n\n${previousStepResult}\n\nOriginal Code:\n\`\`\`\n${input}\n\`\`\`\n\nProvide the complete, modernized, clean refactored code with clear explanations of key improvements.`
                },
                {
                    id: 'unit-tests',
                    title: 'Phase 3: Comprehensive Test Suite',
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
                    systemPrompt: 'You are an expert computational linguist. Analyze the source text for tone, subtext, cultural idioms, humor, formality, and implied meanings.',
                    userPromptTemplate: (input) => `Analyze the tone, subtext, idioms, and nuances of this text:\n\n"${input}"`
                },
                {
                    id: 'adaptation',
                    title: 'Phase 2: Idiomatic Localization & Translation',
                    systemPrompt: 'You are a master literary and technical translator. Translate the text naturally into the target language (or English if not specified), adapting idioms and preserving voice.',
                    userPromptTemplate: (input, previousStepResult) => `Context and tone analysis:\n${previousStepResult}\n\nTranslate and culturally localize the original text:\n"${input}"`
                },
                {
                    id: 'glossary',
                    title: 'Phase 3: Translation Glossary & Rationale',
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
            const stepPrompt = step.userPromptTemplate(initialInput, previousResult);

            if (callbacks.onStepStart) {
                callbacks.onStepStart({
                    stepIndex: i,
                    totalSteps: workflow.steps.length,
                    step
                });
            }

            let stepContent = '';
            let stepThinking = '';

            try {
                await new Promise((resolve, reject) => {
                    this.api.streamChat({
                        model: modelId,
                        systemPrompt: step.systemPrompt,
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
                        onDone: () => {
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
                    thinking: stepThinking
                });

                if (callbacks.onStepDone) {
                    callbacks.onStepDone({
                        stepIndex: i,
                        totalSteps: workflow.steps.length,
                        step,
                        content: stepContent,
                        thinking: stepThinking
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

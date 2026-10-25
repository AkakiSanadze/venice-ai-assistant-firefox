/**
 * src/modes/presets.js
 * Smart, pre-configured expert teams for AI Council and AI Debate.
 * Optimized for Venice AI models with role specialization and bilingual labels.
 */

import { Settings } from '../storage/settings.js';

export const COUNCIL_PRESETS = [
    {
        id: 'executive-board',
        nameKa: '🏛️ სტრატეგიული კონსილიუმი',
        nameEn: '🏛️ Strategic Executive Board',
        descKa: 'დაბალანსებული სტრატეგიული საბჭო: ლოგიკა, სისტემური მართვა და რისკების ანალიზი.',
        descEn: 'High-level strategic board balancing deep logic, organizational strategy, and risk assessment.',
        chairman: {
            modelId: 'deepseek-v3.2',
            roleKa: 'კონსილიუმის თავმჯდომარე & მთავარი სინთეზატორი',
            roleEn: 'Board Chairman & Chief Synthesizer'
        },
        members: [
            {
                modelId: 'deepseek-v4-flash',
                roleKa: 'მთავარი ანალიტიკოსი & ლოგიკოსი',
                roleEn: 'Chief Logic & Quantitative Analyst'
            },
            {
                modelId: 'llama-3.3-70b',
                roleKa: 'სტრატეგი & ორგანიზაციული ლიდერი',
                roleEn: 'Strategic & Organizational Director'
            },
            {
                modelId: 'kimi-k2-thinking',
                roleKa: 'კრიტიკოსი & რისკების შემფასებელი',
                roleEn: 'Risk Assessor & Devil’s Advocate'
            }
        ]
    },
    {
        id: 'code-audit-council',
        nameKa: '💻 პროგრამული აუდიტის კონსილიუმი',
        nameEn: '💻 Software Architecture & Code Council',
        descKa: 'სპეციალიზებული ინჟინერიის გუნდი: არქიტექტურა, წარმადობა და უსაფრთხოების აუდიტი.',
        descEn: 'Elite engineering council focusing on architectural soundness, algorithms, and security.',
        chairman: {
            modelId: 'deepseek-v3.2',
            roleKa: 'მთავარი პროგრამული არქიტექტორი',
            roleEn: 'Chief Software Architect'
        },
        members: [
            {
                modelId: 'qwen3-coder-480b-a35b-instruct',
                roleKa: 'წამყვანი სისტემური ინჟინერი',
                roleEn: 'Lead Systems & Code Engineer'
            },
            {
                modelId: 'deepseek-v4-flash',
                roleKa: 'ალგორითმებისა და წარმადობის ექსპერტი',
                roleEn: 'Algorithm & Performance Auditor'
            },
            {
                modelId: 'kimi-k2-thinking',
                roleKa: 'უსაფრთხოებისა და საზღვრული შემთხვევების აუდიტორი',
                roleEn: 'Security & Edge-Case Specialist'
            }
        ]
    },
    {
        id: 'scientific-research',
        nameKa: '🔬 სამეცნიერო და კვლევითი კონსილიუმი',
        nameEn: '🔬 Scientific & Empirical Research Council',
        descKa: 'მკაცრი აკადემიური კვლევა: თეორიული მოდელირება, ემპირიული ფაქტები და მეთოდოლოგიური ვალიდაცია.',
        descEn: 'Rigorous scientific deliberation: theoretical modeling, empirical evidence, and validity.',
        chairman: {
            modelId: 'deepseek-v3.2',
            roleKa: 'სამეცნიერო საბჭოს ხელმძღვანელი',
            roleEn: 'Scientific Director'
        },
        members: [
            {
                modelId: 'llama-3.3-70b',
                roleKa: 'ემპირიული ფაქტებისა და ლიტერატურის მკვლევარი',
                roleEn: 'Empirical Evidence & Literature Reviewer'
            },
            {
                modelId: 'deepseek-v4-flash',
                roleKa: 'თეორიული და მათემატიკური მოდელირების ექსპერტი',
                roleEn: 'Theoretical & Mathematical Modeler'
            },
            {
                modelId: 'kimi-k2-thinking',
                roleKa: 'მეთოდოლოგიისა და ჰიპოთეზების ვალიდატორი',
                roleEn: 'Methodology & Hypothesis Validator'
            }
        ]
    },
    {
        id: 'private-tee-council',
        nameKa: '🛡️ TEE აპარატურულად დაცული საბჭო',
        nameEn: '🛡️ Hardware-Isolated TEE Council',
        descKa: 'მაქსიმალური კონფიდენციალურობა: გაშვებული აპარატურულად იზოლირებულ უსაფრთხო ანკლავებში (E2EE/TEE).',
        descEn: 'Maximum privacy and confidential computing running inside verified hardware enclaves.',
        chairman: {
            modelId: 'e2ee-deepseek-v4-flash',
            roleKa: 'TEE კრიპტოგრაფიული თავმჯდომარე',
            roleEn: 'TEE Cryptographic Chairman'
        },
        members: [
            {
                modelId: 'e2ee-glm-5-3-flash',
                roleKa: 'TEE უსაფრთხოების & სისტემური აუდიტორი',
                roleEn: 'TEE Security & Systems Auditor'
            },
            {
                modelId: 'deepseek-v4-flash',
                roleKa: 'კონფიდენციალური ანალიტიკოსი',
                roleEn: 'Confidential Data Analyst'
            }
        ]
    }
];

export const DEBATE_PRESETS = [
    {
        id: 'titans-clash',
        nameKa: '⚔️ ტიტანების დებატები',
        nameEn: '⚔️ Clash of Titans',
        descKa: 'ფუნდამენტური დაპირისპირება: მკაცრი ლოგიკა და ფაქტები ფართო ჰუმანიტარული და სტრატეგიული ხედვის წინააღმდეგ.',
        descEn: 'Fundamental intellectual clash: rigorous analytical logic vs. strategic humanitarian perspective.',
        rounds: 2,
        host: {
            modelId: 'deepseek-v4-flash',
            roleKa: 'მიუკერძოებელი მოდერატორი & მასპინძელი',
            roleEn: 'Impartial Moderator & Host'
        },
        pro: {
            modelId: 'deepseek-v3.2',
            position: 'PRO',
            roleKa: 'მომხრე / დამცველი (მათემატიკური ლოგიკა & ფაქტები)',
            roleEn: 'Pro / Affirmative (Analytical Logic & Hard Data)'
        },
        con: {
            modelId: 'llama-3.3-70b',
            position: 'CON',
            roleKa: 'ოპონენტი / კრიტიკოსი (კრიტიკული რევიზია & კონტრარგუმენტები)',
            roleEn: 'Con / Opposition (Critical Scrutiny & Counter-Arguments)'
        }
    },
    {
        id: 'tech-philosophical',
        nameKa: '🤖 ტექნოლოგიური მომავალი & ეთიკა',
        nameEn: '🤖 AI, Future of Tech & Ethics',
        descKa: 'დებატები ტექნო-ოპტიმიზმსა და ეთიკურ/საზოგადოებრივ რისკებს შორის.',
        descEn: 'Clash between techno-optimistic acceleration and ethical precautionary skepticism.',
        rounds: 2,
        host: {
            modelId: 'llama-3.3-70b',
            roleKa: 'ეთიკისა და დისკუსიის მოდერატორი',
            roleEn: 'Ethics & Debate Moderator'
        },
        pro: {
            modelId: 'deepseek-v4-flash',
            position: 'PRO',
            roleKa: 'ტექნო-ოპტიმისტი (პროგრესი, მასშტაბირება და ინოვაცია)',
            roleEn: 'Techno-Optimist (Acceleration & Innovation)'
        },
        con: {
            modelId: 'kimi-k2-thinking',
            position: 'CON',
            roleKa: 'ტექნო-სკეპტიკოსი (უსაფრთხოება, ეთიკა და რისკები)',
            roleEn: 'Techno-Skeptic (Safety, Alignment & Systemic Risks)'
        }
    },
    {
        id: 'code-philosophy',
        nameKa: '💻 არქიტექტურული დაპირისპირება',
        nameEn: '💻 Architectural & Engineering Clash',
        descKa: 'ინოვაცია, სისწრაფე და თანამედროვე ტრენდები სტაბილურობის, სიმარტივისა და საიმედოობის წინააღმდეგ.',
        descEn: 'Cutting-edge innovation and performance vs. rock-solid simplicity and maintainability.',
        rounds: 2,
        host: {
            modelId: 'deepseek-v3.2',
            roleKa: 'მთავარი ტექნოლოგიური მოდერატორი',
            roleEn: 'Chief Technology Moderator'
        },
        pro: {
            modelId: 'qwen3-coder-480b-a35b-instruct',
            position: 'PRO',
            roleKa: 'ინოვაციის მომხრე (მოდერნიზაცია და სისწრაფე)',
            roleEn: 'Pro-Innovation (Modernization & Speed)'
        },
        con: {
            modelId: 'llama-3.3-70b',
            position: 'CON',
            roleKa: 'კონსერვატიული ინჟინერი (სიმარტივე & სტაბილურობა)',
            roleEn: 'Pragmatic Engineer (Simplicity & Reliability)'
        }
    }
];

/**
 * Resolves council configuration by preset ID, falling back to custom settings if selected.
 */
export function getCouncilPreset(id, customSettings = null) {
    let s = customSettings;
    if (!s || typeof s.then === 'function' || Object.keys(s).length === 0) {
        s = Settings?.getCached ? Settings.getCached() : {};
    }

    if (id === 'custom') {
        return {
            id: 'custom',
            nameKa: '⚙️ საკუთარი გუნდი (Custom)',
            nameEn: '⚙️ Custom Council Team',
            descKa: 'მომხმარებლის მიერ პარამეტრებში შერჩეული მოდელები და როლები.',
            descEn: 'User-configured models and custom roles from Settings.',
            chairman: {
                modelId: s.councilChairman || 'deepseek-v3.2',
                roleKa: s.councilChairmanRole || 'კონსილიუმის თავმჯდომარე & მთავარი სინთეზატორი',
                roleEn: s.councilChairmanRole || 'Council Chairman & Lead Synthesizer'
            },
            members: [
                {
                    modelId: s.councilMember1 || 'deepseek-v4-flash',
                    roleKa: s.councilMember1Role || 'მთავარი ანალიტიკოსი & ლოგიკოსი',
                    roleEn: s.councilMember1Role || 'Lead Analyst'
                },
                {
                    modelId: s.councilMember2 || 'llama-3.3-70b',
                    roleKa: s.councilMember2Role || 'სტრატეგი & ორგანიზაციული ლიდერი',
                    roleEn: s.councilMember2Role || 'Strategist'
                },
                {
                    modelId: s.councilMember3 || 'kimi-k2-thinking',
                    roleKa: s.councilMember3Role || 'კრიტიკოსი & რისკების შემფასებელი',
                    roleEn: s.councilMember3Role || 'Critical Reviewer'
                }
            ]
        };
    }
    return COUNCIL_PRESETS.find(p => p.id === id) || COUNCIL_PRESETS[0];
}

/**
 * Resolves debate configuration by preset ID, falling back to custom settings if selected.
 */
export function getDebatePreset(id, customSettings = null) {
    let s = customSettings;
    if (!s || typeof s.then === 'function' || Object.keys(s).length === 0) {
        s = Settings?.getCached ? Settings.getCached() : {};
    }

    if (id === 'custom') {
        return {
            id: 'custom',
            nameKa: '⚙️ საკუთარი გუნდი (Custom)',
            nameEn: '⚙️ Custom Debate Setup',
            descKa: 'მომხმარებლის მიერ პარამეტრებში შერჩეული მოდერატორი და მოპაექრეები.',
            descEn: 'User-configured host and debaters from Settings.',
            rounds: parseInt(s.debateDefaultRounds, 10) || 2,
            host: {
                modelId: s.debateHost || 'deepseek-v4-flash',
                roleKa: s.debateHostRole || 'მიუკერძოებელი მოდერატორი & მასპინძელი',
                roleEn: s.debateHostRole || 'Impartial Host & Moderator'
            },
            pro: {
                modelId: s.debatePro || 'deepseek-v3.2',
                position: 'PRO',
                roleKa: s.debateProRole || 'მომხრე / დამცველი (PRO)',
                roleEn: s.debateProRole || 'Proponent (PRO)'
            },
            con: {
                modelId: s.debateCon || 'llama-3.3-70b',
                position: 'CON',
                roleKa: s.debateConRole || 'ოპონენტი / კრიტიკოსი (CON)',
                roleEn: s.debateConRole || 'Opponent (CON)'
            }
        };
    }
    return DEBATE_PRESETS.find(p => p.id === id) || DEBATE_PRESETS[0];
}

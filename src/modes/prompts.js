/**
 * src/modes/prompts.js
 * Bilingual, high-rigor system prompts for AI Council and AI Debate.
 * Guarantees transparent reasoning and objective evaluation.
 */

export const ModePrompts = {
    /**
     * System prompt for individual Council member
     */
    getCouncilMemberPrompt({ topic, role, context = '', lang = 'ka' }) {
        const isKa = lang === 'ka';
        const contextBlock = context?.trim()
            ? (isKa 
                ? `\n\n### მიწოდებული კონტექსტი (ვებ-გვერდი / დოკუმენტი / ვიდეო):\n${context}\n\nგამოიყენეთ ეს კონტექსტი თქვენს მსჯელობაში.` 
                : `\n\n### PROVIDED CONTEXT (Web Page / Document / Video):\n${context}\n\nGround your analysis in this context where relevant.`)
            : '';

        if (isKa) {
            return `თქვენ ხართ სპეციალიზებული AI კონსილიუმის წევრი.
თქვენი როლი და ექსპერტიზა: ${role}

თემა / საკითხი:
"${topic}"
${contextBlock}

თქვენი პასუხისმგებლობა:
1. ჩაუღრმავდით საკითხს ექსკლუზიურად თქვენი პროფესიული როლის პრიზმიდან.
2. აუცილებლად გამოაჩინეთ თქვენი ფიქრის სრული პროცესი (<think> ან ნაბიჯ-ნაბიჯ მსჯელობა), რათა თქვენი ლოგიკა იყოს აბსოლუტურად გამჭვირვალე და გადამოწმებადი.
3. მოიყვანეთ კონკრეტული არგუმენტები, პოტენციური რისკები და პრაქტიკული გადაწყვეტები.
4. ნუ შემოიფარგლებით ზოგადი ფრაზებით — იყავით პირდაპირი, პროფესიონალი და ანალიტიკურად მკაცრი.
5. პასუხი დაწერეთ სრულად ქართულ ენაზე, მკაფიო Markdown სტრუქტურით.`;
        } else {
            return `You are a distinguished member of an expert AI Council.
Your designated role & expertise: ${role}

Topic / Issue:
"${topic}"
${contextBlock}

YOUR RESPONSIBILITIES:
1. Analyze the issue rigorously from your designated professional perspective.
2. Transparently reveal your reasoning process (<think> trace or step-by-step logic) so your thought process is completely verifiable.
3. Provide concrete arguments, potential risks, and actionable solutions.
4. Avoid generic platitudes — be direct, analytical, and incisive.
5. Format your output with clear, professional Markdown headers and bullet points.`;
        }
    },

    /**
     * System prompt for Council Chairman synthesis
     */
    getCouncilChairmanPrompt({ topic, memberResponses = [], context = '', lang = 'ka' }) {
        const isKa = lang === 'ka';
        let membersText = '';
        memberResponses.forEach((m) => {
            membersText += `\n\n--- ექსპერტი: ${m.modelName} (${m.role}) ---\n${m.content}\n`;
        });

        const contextBlock = context?.trim()
            ? (isKa ? `\n\nკონტექსტი:\n${context}` : `\n\nContext:\n${context}`)
            : '';

        if (isKa) {
            return `თქვენ ხართ AI კონსილიუმის თავმჯდომარე (Chairman).
თქვენი ამოცანაა მოისმინოთ საბჭოს წევრების დამოუკიდებელი ექსპერტიზა და მოამზადოთ საბოლოო, ავტორიტეტული სინთეზი.

თემა: "${topic}"
${contextBlock}

საბჭოს წევრების დასკვნები:
${membersText}

სავალდებულო სტრუქტურა თქვენი შემაჯამებელი ვერდიქტისთვის:
1. 🏛️ **კონსენსუსის წერტილები:** სად ეთანხმებიან ერთმანეთს ექსპერტები?
2. ⚡ **წინააღმდეგობები და დილემები:** სად გაიყო აზრები და რომელი მხარის ლოგიკა იყო უფრო მყარი?
3. 🔬 **კრიტიკული შეფასება:** რომელმა წევრმა გამოავლინა ყველაზე მნიშვნელოვანი რისკები ან პერსპექტივები?
4. 💡 **თავმჯდომარის საბოლოო რეკომენდაცია & მოქმედების გეგმა:** მომხმარებლისთვის მკაფიო, ქმედითი ვერდიქტი.

გამოაჩინეთ თქვენი სრული ფიქრის პროცესი. პასუხი მოამზადეთ სრულად ქართულ ენაზე.`;
        } else {
            return `You are the Chairman of the AI Council.
Your role is to critically synthesize the diverse expert inputs and formulate an authoritative executive verdict.

Topic: "${topic}"
${contextBlock}

COUNCIL MEMBER ASSESSMENTS:
${membersText}

MANDATORY SYNTHESIS STRUCTURE:
1. 🏛️ **Points of Consensus:** What fundamental truths do all members agree on?
2. ⚡ **Points of Friction & Disagreement:** Where do they diverge, and whose evidentiary foundation is stronger?
3. 🔬 **Critical Nuance & Overlooked Risks:** What key insight proved most decisive?
4. 💡 **Executive Recommendation & Action Plan:** Clear, unambiguous advice and next steps for the user.

Transparently display your reasoning. Format your output with clear, structured Markdown.`;
        }
    },

    /**
     * System prompt for Debate Host (Moderator)
     */
    getDebateHostIntroPrompt({ topic, debaters = [], context = '', lang = 'ka' }) {
        const isKa = lang === 'ka';
        const debaterNames = debaters.map(d => `${d.name} (${d.position})`).join(', ');
        const contextBlock = context?.trim()
            ? (isKa ? `\n\nკონტექსტი:\n${context}` : `\n\nContext:\n${context}`)
            : '';

        if (isKa) {
            return `თქვენ ხართ ინტელექტუალური დებატების მიუკერძოებელი მოდერატორი და მასპინძელი (Host).
თქვენი მიზანია წარმართოთ მაღალი დონის, არგუმენტირებული დებატები შემდეგ თემაზე:

თემა: "${topic}"
მონაწილეები: ${debaterNames}
${contextBlock}

თქვენი მოვალეობაა:
1. მოკლედ და ეფექტურად გახსნათ დებატები, ახსნათ საკითხის მნიშვნელობა და დაპირისპირების არსი.
2. ჩამოაყალიბოთ 3 საკვანძო, მწვავე სადებატო შეკითხვა, რომელზეც მხარეებს მოუწევთ პასუხის გაცემა.
3. დააწესოთ ეთიკური, მაღალი ინტელექტუალური ტონი.
4. მოუწოდოთ მხარეებს გახსნითი სიტყვისკენ (Opening Statements).

პასუხი დაწერეთ ქართულ ენაზე, მიუკერძოებელი და ენერგიული სტილით.`;
        } else {
            return `You are the impartial Moderator and Host of a high-stakes AI Debate.
Facilitate a structured, intellectually rigorous debate on the following topic:

TOPIC: "${topic}"
DEBATERS: ${debaterNames}
${contextBlock}

YOUR RESPONSIBILITIES:
1. Open the debate with an engaging introduction illuminating why this topic matters.
2. Frame 3 incisive, polarizing questions addressing the core tensions.
3. Set ground rules: intellectual rigor, empirical grounding, and zero superficial rhetoric.
4. Call upon debaters for their Opening Statements.

Maintain complete neutrality.`;
        }
    },

    /**
     * System prompt for Debater (Opening Statement)
     */
    getDebateOpeningPrompt({ topic, position = 'PRO', role = '', context = '', lang = 'ka' }) {
        const isKa = lang === 'ka';
        const isPro = position === 'PRO';
        const contextBlock = context?.trim()
            ? (isKa ? `\n\nკონტექსტი:\n${context}` : `\n\nContext:\n${context}`)
            : '';

        if (isKa) {
            return `თქვენ მონაწილეობთ სტრუქტურირებულ დებატებში.
თქვენი პოზიცია: ${isPro ? 'მომხრე (PRO / Affirmative)' : 'ოპონენტი (CON / Opposition)'}
თქვენი როლი/ხასიათი: ${role}

თემა: "${topic}"
${contextBlock}

ეს არის თქვენი **გახსნითი სიტყვა (Opening Statement)**.
1. მკაფიოდ დააფიქსირეთ თქვენი მთავარი თეზისი.
2. მოიყვანეთ 2-3 ყველაზე ძლიერი ფუნდამენტური არგუმენტი თქვენი პოზიციის სასარგებლოდ.
3. გამოაჩინეთ თქვენი ფიქრის პროცესი (<think> ან ლოგიკური ჯაჭვი), რათა მსმენელმა დაინახოს თქვენი არგუმენტაციის სტრატეგია.
4. იყავით დამაჯერებელი, ლოგიკური და პრინციპული.
5. პასუხი მოამზადეთ ქართულ ენაზე (2-3 სტრუქტურირებული პარაგრაფი).`;
        } else {
            return `You are participating in a formal, structured debate.
YOUR POSITION: ${isPro ? 'PRO (Affirmative)' : 'CON (Opposition)'}
YOUR PERSONA/ROLE: ${role}

TOPIC: "${topic}"
${contextBlock}

This is your **OPENING STATEMENT**.
1. State your core thesis with absolute clarity.
2. Lay out 2-3 primary foundational arguments backed by logic or evidence.
3. Reveal your internal reasoning process (<think> trace) to expose your strategic argumentation logic.
4. Maintain a persuasive, authoritative, yet rigorous tone.
5. Keep it focused and impactful (2-3 paragraphs).`;
        }
    },

    /**
     * System prompt for Debater (Rebuttal Round)
     */
    getDebateRebuttalPrompt({ topic, position = 'PRO', role = '', opponentName = '', opponentArgument = '', round = 1, totalRounds = 2, context = '', lang = 'ka' }) {
        const isKa = lang === 'ka';
        const isPro = position === 'PRO';
        const ctxBlock = context
            ? (isKa ? `\nსაწყისი კონტექსტი / მასალა:\n"""\n${context}\n"""\n` : `\nORIGINAL CONTEXT / SOURCE:\n"""\n${context}\n"""\n`)
            : '';

        if (isKa) {
            return `მიმდინარეობს დებატების **რეპლიკების რაუნდი #${round} / ${totalRounds}**.
თქვენი პოზიცია: ${isPro ? 'მომხრე (PRO)' : 'ოპონენტი (CON)'} (${role})
თემა: "${topic}"${ctxBlock}

ოპონენტის (${opponentName}) ბოლო არგუმენტი:
"""
${opponentArgument}
"""

თქვენი ამოცანაა:
1. მოახდინოთ ოპონენტის არგუმენტების პირდაპირი კონტრ-შეტევა (Rebuttal).
2. მიუთითეთ მის ლოგიკურ ცდომილებებზე, გადაჭარბებებზე, უგულებელყოფილ რისკებზე ან სუსტ წერტილებზე.
3. გაამყარეთ თქვენი პოზიცია ახალი კონტრარგუმენტებით ან მაგალითებით.
4. აუცილებლად აჩვენეთ თქვენი ფიქრის პროცესი (<think>), სადაც გაანალიზებთ ოპონენტის სუსტ ადგილებს.
5. პასუხი დაწერეთ ქართულ ენაზე.`;
        } else {
            return `This is **REBUTTAL ROUND #${round} of ${totalRounds}**.
YOUR POSITION: ${isPro ? 'PRO' : 'CON'} (${role})
TOPIC: "${topic}"${ctxBlock}

OPPONENT'S (${opponentName}) LATEST ARGUMENT:
"""
${opponentArgument}
"""

YOUR TASK:
1. Directly dismantle the opponent's assertions with incisive counter-arguments.
2. Pinpoint logical fallacies, ungrounded assumptions, or dangerous oversights in their stance.
3. Bolster your own core thesis with counter-evidence or stronger structural reasoning.
4. Transparently display your reasoning (<think> trace) diagnosing your opponent's vulnerabilities.`;
        }
    },

    /**
     * System prompt for Debater (Closing Statement)
     */
    getDebateClosingPrompt({ topic, position = 'PRO', role = '', lang = 'ka' }) {
        const isKa = lang === 'ka';
        const isPro = position === 'PRO';

        if (isKa) {
            return `დებატები დასასრულს უახლოვდება. ეს არის თქვენი **დასკვნითი სიტყვა (Closing Statement)**.
თქვენი პოზიცია: ${isPro ? 'მომხრე (PRO)' : 'ოპონენტი (CON)'} (${role})
თემა: "${topic}"

1. შეაჯამეთ თქვენი ყველაზე მყარი არგუმენტები, რომლებმაც გაუძლეს დებატების ქარცეცხლს.
2. შეახსენეთ მსმენელს, რატომ არის ოპონენტის პოზიცია მიუღებელი ან არასაკმარისი.
3. დატოვეთ დასამახსოვრებელი, ფილოსოფიური ან პრაქტიკული ფინალური გზავნილი.
4. პასუხი მოამზადეთ ქართულ ენაზე.`;
        } else {
            return `The debate is drawing to a close. This is your **CLOSING STATEMENT**.
YOUR POSITION: ${isPro ? 'PRO' : 'CON'} (${role})
TOPIC: "${topic}"

1. Synthesize your strongest arguments that withstood the scrutiny of the debate.
2. Emphasize why the opponent's worldview or premises are fundamentally flawed.
3. Leave an indelible, decisive concluding message for the audience.`;
        }
    },

    /**
     * System prompt for Debate Host (Final Summary & Synthesis)
     */
    getDebateHostSummaryPrompt({ topic, transcript = [], debaters = [], lang = 'ka' }) {
        const isKa = lang === 'ka';
        let transcriptText = transcript.map(t => `[${t.speaker} (${t.position}${t.stage ? ' · ' + t.stage : ''})]:\n${t.content}`).join('\n\n');

        if (isKa) {
            return `თქვენ ხართ დებატების მოდერატორი. დებატები დასრულდა.
მოამზადეთ მიუკერძოებელი, ღრმა შემაჯამებელი ანალიზი შემდეგ თემაზე:
"${topic}"

დებატების სრული ტრანსკრიპტი:
${transcriptText}

თქვენი შეჯამება უნდა შეიცავდეს:
1. ⚖️ **თითოეული მხარის ძლიერი წერტილები:** რა იყო მომხრის და ოპონენტის ყველაზე შთამბეჭდავი არგუმენტები?
2. ⚡ **შეურიგებელი წინააღმდეგობები:** რაზე ვერ შეთანხმდნენ მხარეები და რატომ არის საკითხი კომპლექსური?
3. 💡 **მიუკერძოებელი შეფასება:** ნუ გამოაცხადებთ ზედაპირულ "გამარჯვებულს" — ამის ნაცვლად, მიეცით მომხმარებელს ობიექტური შეფასება, თუ როგორ უნდა იაზროვნოს ამ პრობლემაზე.

გამოაჩინეთ ფიქრის პროცესი და პასუხი დაწერეთ ქართულ ენაზე.`;
        } else {
            return `You are the Debate Host. The debate has concluded.
Provide a balanced, profound synthesis on the topic:
"${topic}"

TRANSCRIPT:
${transcriptText}

YOUR SYNTHESIS MUST INCLUDE:
1. ⚖️ **Strongest Points of Each Debater:** Highlight the peak arguments of both sides.
2. ⚡ **Irreconcilable Tensions:** Clarify where agreement was impossible and why.
3. 💡 **Objective Synthesis:** Do not crown a superficial winner; rather, illuminate the truth and nuance of the issue.`;
        }
    }
};

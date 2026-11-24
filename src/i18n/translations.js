/**
 * src/i18n/translations.js
 * Comprehensive Bilingual Internationalization (i18n) Engine
 * Supports Georgian (ka) and English (en).
 */

import { Settings } from '../storage/settings.js';

export const TRANSLATIONS = {
    ka: {
        header: {
            modelPillTitle: 'დააჭირეთ ან გამოიყენეთ Alt+M მოდელის შესაცვლელად',
            webSearchOn: 'ვებ-ძიება: ჩართულია',
            webSearchOff: 'ვებ-ძიება: გამორთულია',
            agentToggleOn: 'ავტონომიური აგენტი: ჩართულია',
            agentToggleOff: 'ავტონომიური აგენტი: გამორთულია',
            newChat: 'ახალი ჩათი (Alt+N)',
            incognitoNewChat: 'ახალი ინკოგნიტო ჩატი',
            exitIncognito: 'ინკოგნიტოდან გამოსვლა',
            incognitoActiveTitle: 'ინკოგნიტო რეჟიმი აქტიურია — დააჭირეთ ჩვეულებრივ რეჟიმში დასაბრუნებლად',
            history: 'ჩათის ისტორია',
            export: 'ჩათის ექსპორტი & გაზიარება',
            settings: 'პარამეტრები',
            langSwitch: 'ენის შეცვლა (Switch to English)'
        },
        export: {
            copyMarkdown: 'Markdown-ის კოპირება',
            copyMarkdownSub: 'მთელი საუბრის კოპირება ბუფერში',
            exportMd: 'Markdown (.md) ექსპორტი',
            exportMdSub: 'დაფორმატებული ფაილი პრომპტებითა და მსჯელობით',
            exportTxt: 'ტექსტური (.txt) ექსპორტი',
            exportTxtSub: 'სუფთა ტექსტი მარკირების გარეშე',
            exportJson: 'JSON (.json) ექსპორტი',
            exportJsonSub: 'სტრუქტურირებული არქივი მეტრიკებით',
            saveToHistory: '💾 ისტორიაში შენახვა',
            saveToHistorySub: 'ინკოგნიტო ჩატის გადატანა ჩვეულებრივ ისტორიაში',
            savedToast: 'ჩატი წარმატებით შეინახა ისტორიაში!'
        },
        priceAlert: {
            bannerText: 'მოდელების ფასები შეიცვალა',
            viewBtn: 'ნახვა',
            closeBtn: 'დახურვა',
            modalTitle: 'მოდელების განახლებები და ფასები (მონიტორინგი)',
            modalDesc: 'Venice AI-ის ახალი მოდელების აღმოჩენა და ფასების ცვლილებების ისტორია.',
            tabAll: 'ყველა ცვლილება',
            tabNewModels: '✨ ახალი მოდელები',
            tabFavorites: '⭐ რჩეულები',
            tabDecreased: '📉 გაიაფდა',
            tabIncreased: '📈 გაძვირდა',
            markAllRead: 'ყველას მონიშვნა წაკითხულად',
            clearHistory: 'ისტორიის გასუფთავება',
            doneBtn: 'დახურვა',
            noChanges: 'ფასების ცვლილება ჯერ არ დაფიქსირებულა',
            noNewModels: 'ახალი მოდელები ჯერ არ დამატებულა',
            prompt: 'პრომპტი',
            completion: 'გენერაცია',
            perMillion: '/ 1M tok',
            free: 'უფასო',
            clearConfirm: 'ნამდვილად გსურთ ისტორიის წაშლა?',
            selectModel: 'არჩევა',
            imageType: '🎨 სურათი',
            textType: '💬 ტექსტი',
            starredBadge: '⭐ რჩეული',
            noChangesSub: 'ბოლო შემოწმებისას მოდელების ფასები უცვლელია.',
            noNewModelsSub: 'Venice AI-ის კატალოგში ბოლო შემოწმებისას ახალი მოდელი არ დამატებულა.',
            noFilterResults: 'შერჩეული ფილტრით ცვლილებები ვერ მოიძებნა.'
        },
        setupBanner: {
            text: '🔑 <strong>საჭიროა API გასაღები</strong> — დაამატეთ თქვენი Venice AI გასაღები საუბრის დასაწყებად.',
            btn: 'გამართვა'
        },
        emptyState: {
            subtitle: 'კონფიდენციალური, შეუზღუდავი ინტელექტი პირდაპირ თქვენს ბრაუზერში.',
            summarize: 'გვერდის / ვიდეოს შეჯამება',
            factcheck: 'ფაქტების გადამოწმება',
            code: 'კოდის & არქიტექტურის ახსნა',
            image: 'სურათის გენერაცია (/image)',
            council: 'AI კონსილიუმი (/council)',
            debate: 'AI დებატები (/debate)',
            incognitoTitle: 'ინკოგნიტო ჩატი',
            incognitoSubtitle: 'შეტყობინებები არ ინახება ისტორიაში. დროებითი, სუფთა და უსაფრთხო სესია.'
        },
        modes: {
            standard: 'სტანდარტული',
            council: 'კონსილიუმი',
            debate: 'დებატები',
            preset: 'პრესეტი:',
            rounds: 'რაუნდები:',
            configure: '⚙️ მორგება',
            configureTitle: 'მოდელებისა და როლების მორგება',
            customTeam: '⚙️ საკუთარი გუნდი (Custom Models)',
            councilExecutive: '🏛️ სტრატეგიული კონსილიუმი',
            councilCodeAudit: '💻 პროგრამული აუდიტი',
            councilScientific: '🔬 სამეცნიერო საბჭო',
            councilTee: '🛡️ TEE დაცული საბჭო',
            debateTitans: '⚔️ ტიტანების დებატები',
            debateTech: '🤖 ტექნოლოგიური მომავალი',
            debateCode: '💻 არქიტექტურული დაპირისპირება',
            pause: 'პაუზა ⏸️',
            resume: 'გაგრძელება ▶️',
            next: 'შემდეგი ⏭️',
            stop: 'შეჩერება ⏹️',
            intervene: 'ჩარევა დებატებში',
            intervenePlaceholder: 'ჩაწერეთ თქვენი შეკითხვა ან რეპლიკა...',
            sendIntervention: 'გაგზავნა',
            memberReasoning: 'ექსპერტის ფიქრის პროცესი (Reasoning Trace)',
            chairmanSynthesis: 'თავმჯდომარის სინთეზი & ვერდიქტი (Chairman Synthesis)',
            chairmanReasoning: 'თავმჯდომარის ანალიტიკური მსჯელობა',
            hostIntro: 'მოდერატორის შესავალი & სადებატო კითხვები',
            openingStatement: 'გახსნითი სიტყვა (Opening Statement)',
            rebuttalRound: 'რეპლიკების რაუნდი (Rebuttal Round)',
            closingStatement: 'დასკვნითი სიტყვა (Closing Statement)',
            hostSynthesis: 'მოდერატორის საბოლოო სინთეზი (Host Synthesis)',
            debaterReasoning: 'დებატიორის ფიქრის პროცესი & სტრატეგია',
            councilPlaceholder: '🏛️ [კონსილიუმი] დასვით კომპლექსური საკითხი მრავალმხრივი ექსპერტიზისთვის...',
            debatePlaceholder: '⚔️ [დებატები] ჩამოაყალიბეთ სადებატო თეზისი ან დაპირისპირების თემა...'
        },
        contextMeter: {
            label: 'კონტექსტი:',
            title: 'დააკლიკეთ კონტექსტის დეტალების სანახავად',
            detailsTitle: 'კონტექსტის ფანჯრის დეტალები',
            close: 'დახურვა',
            chatMessages: '💬 ჩათის შეტყობინებები',
            webPage: '🌐 ვებ-გვერდის კონტექსტი',
            attachedFiles: '📎 მიმაგრებული ფაილები',
            systemPrompt: '⚙️ სისტემური ინსტრუქცია',
            activeInput: '✍️ შეყვანილი ტექსტი',
            totalContext: 'სულ აქტიური კონტექსტი',
            remaining: 'დარჩენილი სივრცე'
        },
        multiTab: {
            title: 'ღია ჩანართების მიმაგრება',
            attachBtn: 'არჩეული ჩანართების მიმაგრება',
            loading: 'იტვირთება ღია ჩანართები...',
            empty: 'სხვა ღია ვებ-ჩანართები არ მოიძებნა.'
        },
        slashMenu: {
            title: 'ბრძანებები',
            close: 'დახურვა (Esc)',
            councilDesc: 'AI კონსილიუმი: მრავალი ექსპერტის პარალელური განხილვა და სინთეზი',
            debateDesc: 'AI დებატები: მომხრისა და ოპონენტის ცოცხალი ინტელექტუალური დაპირისპირება',
            agentDesc: 'ავტონომიური აგენტი: მრავალეტაპიანი ამოცანები და ხელსაწყოები',
            summaryDesc: 'აქტიური ვებ-გვერდის ან YouTube ვიდეოს შეჯამება',
            imageDesc: 'AI ნახატის გენერაცია (მოდელი, პროპორცია, სტილი)',
            factcheckDesc: 'ფაქტების გადამოწმება და მიკერძოების ანალიზი',
            codeDesc: 'მიმდინარე გვერდის კოდის ანალიზი და დებაგი',
            chainDesc: 'მრავალსაფეხურიანი ლოგიკური აზროვნების ჯაჭვები',
            clearDesc: 'მიმდინარე საუბრის გასუფთავება',
            incognitoDesc: 'ახალი ინკოგნიტო ჩატის დაწყება (არ ინახება ისტორიაში)'
        },
        promptsToolbar: {
            manageTitle: 'პრომპტების მართვა (დამატება, რედაქტირება, ექსპორტი)',
            addPrompt: 'პრომპტის დამატება',
            addPromptTitle: 'ახალი სწრაფი პრომპტის შექმნა'
        },
        input: {
            attachFile: 'ფაილის მიმაგრება (PDF, DOCX, TXT, სურათები)',
            screenshot: 'ეკრანის ანაბეჭდის გადაღება (Alt+S)',
            imageStudio: 'Venice სურათების სტუდია (მოდელი, პროპორცია, სტილი)',
            voiceTyping: 'ხმოვანი აკრეფა (მარჯვენა კლიკი ენის ასარჩევად)',
            voiceLangTitle: 'ხმოვანი აკრეფის ენა',
            autoTTSOn: 'ავტომატური გახმოვანება (Auto-Read TTS) — ჩართულია',
            autoTTSOff: 'ავტომატური გახმოვანება (Auto-Read TTS) — გამორთულია',
            placeholder: 'იკითხეთ რაც გსურთ, აკრიფეთ / ბრძანებებისთვის ან ჩააგდეთ ფაილები...',
            agentPlaceholder: '🤖 აგენტი: დამავალეთ რთული კვლევა, შედარება ან ამოცანა... (ან ჩაწერეთ /)',
            incognitoPlaceholder: '🕶️ [ინკოგნიტო ჩატი] დასვით კითხვა (არ ინახება ისტორიაში)...',
            send: 'შეტყობინების გაგზავნა (Enter)',
            stop: 'გენერირების შეჩერება'
        },
        chat: {
            copyPrompt: 'პრომპტის კოპირება',
            editPrompt: 'პრომპტის რედაქტირება',
            copyResponse: 'პასუხის კოპირება',
            listenTTS: 'მოსმენა (TTS)',
            regenerate: 'თავიდან გენერაცია',
            downloadImage: 'ჩამოტვირთვა',
            openStudio: 'სტუდია',
            suggestedQuestions: 'შემოთავაზებული შეკითხვები',
            clickToSend: 'დააკლიკეთ გასაგზავნად',
            generating: 'გენერირება...',
            thinking: 'ფიქრობს...',
            imageGenerating: 'სურათი გენერირდება...',
            copied: 'დაკოპირდა!',
            copy: 'კოპირება',
            toastCopied: 'დაკოპირდა გაცვლის ბუფერში!',
            toastChatCleared: 'საუბარი გასუფთავდა',
            toastModelSwitched: 'არჩეულია მოდელი: ',
            toastTranscriptLoaded: '✅ ტრანსკრიპტი წარმატებით ჩაიტვირთა!',
            toastTranscriptRefreshed: '✅ ტრანსკრიპტი წარმატებით განახლდა!',
            toastNoTranscript: 'ℹ️ ამ ვიდეოს სუბტიტრები არ აქვს — მიმაგრებულია სათაური და აღწერა',
            toastPageRefreshed: '✅ გვერდის კონტექსტი განახლდა!',
            toastContextRefreshFailed: 'კონტექსტის განახლება ვერ მოხერხდა',
            refreshPageContext: 'გვერდის კონტექსტის განახლება',
            openTranscript: 'სუბტიტრების გახსნა',
            openTranscriptLoading: 'სუბტიტრების გახსნა...',
            error: 'შეცდომა',
            freeNeuralTTS: 'Free Neural TTS (100% უფასო - 0 ტოკენი)',
            verifiedSources: 'გადამოწმებული პირველწყაროები და მტკიცებულებები',
            sources: 'პირველწყაროები'
        },
        settings: {
            title: 'პარამეტრები',
            language: 'ინტერფეისის ენა (Interface Language)',
            langGeorgian: '🇬🇪 ქართული',
            langEnglish: '🇺🇸 English',
            apiKeyLabel: 'Venice AI API გასაღები (Inference / მთავარი)',
            apiKeyPlaceholder: 'შეიყვანეთ თქვენი Venice API გასაღები (vapi_...)',
            apiKeySave: 'შენახვა',
            apiKeyHint: 'მიიღეთ API გასაღები <a href="https://venice.ai/settings/api" target="_blank" rel="noopener">venice.ai</a>-დან. ინახება უსაფრთხოდ თქვენს მოწყობილობაზე.',
            adminApiKeyLabel: 'Admin API Key (არჩევითი — ანგარიშის დეპოზიტისთვის)',
            adminApiKeyPlaceholder: 'vapi_admin_...',
            adminApiKeySave: 'შენახვა',
            adminApiKeySaved: 'Admin API გასაღები წარმატებით შეინახა!',
            adminApiKeyHint: 'თუ მთავარი გასაღები Inference ტიპისაა, მიუთითეთ Admin გასაღები ანგარიშის სრული დეპოზიტის ($) სანახავად.',
            appearanceTheme: 'გაფორმების თემა',
            dark: 'მუქი',
            light: 'ნათელი',
            systemTheme: 'სისტემური',
            sepia: 'სეპია (თბილი)',
            oled: 'Midnight OLED',
            nord: 'Nord Ice',
            forest: 'Forest Sage',
            themeChangedToast: 'თემა შეიცვალა:',
            themeHint: 'სწრაფი გადართვა: Alt/Option + T',
            fontFamily: 'შრიფტი (Font Family)',
            resetTypography: 'საწყისი (Reset)',
            customFontPlaceholder: 'შეიყვანეთ შრიფტის სახელი (მაგ. BPG Nino Mtavruli, FiraGO, Cascadia Code)',
            fontSize: 'ტექსტის ზომა (Font Size)',
            livePreview: 'გადახედვა (Live Preview)',
            previewKa: '🇬🇪 ვენისი AI ასისტენტი: უსაფრთხო, სწრაფი და შეუზღუდავი ინტელექტი.',
            previewEn: '🇺🇸 Venice AI Assistant: Private intelligence directly in Firefox.',
            shortcutsTitle: 'ცხელი კლავიშები (Keyboard Shortcuts)',
            sidebarShortcutLabel: 'საიდბარის გახსნა / დახურვა',
            sidebarShortcutHint: 'გლობალური კომბინაცია ნებისმიერ ჩანართზე საიდბარის გამოსაძახებად',
            changeShortcutBtn: 'შორთქათის შეცვლა (Firefox)',
            inAppShortcutsTitle: 'საიდბარის შიდა შორთქათები',
            inAppNewChat: 'ახალი საუბარი (New Chat)',
            inAppIncognitoChat: 'ინკოგნიტო საუბარი (Zero-trace)',
            inAppModelSelect: 'მოდელის არჩევა (Model Switcher)',
            inAppScreenshot: 'ეკრანის ანაბეჭდის გადაღება',
            inAppCopy: 'ბოლო პასუხის კოპირება',
            inAppTheme: 'თემის გადართვა (Cycle Theme)',
            quickFavs: 'რჩეული მოდელების პანელი',
            quickFavsHint: '1-კლიკით მოდელების გადამრთველი ზოლი ჰედერის ქვემოთ',
            quickPrompts: 'სწრაფი პრომპტების ღილაკები',
            quickPromptsHint: '1-კლიკით პრომპტების ღილაკების პანელი ტექსტის ველის ზემოთ',
            managePromptsBtn: 'პრომპტების მართვა',
            suggestedQuestions: 'შემოთავაზებული შეკითხვები (Suggested Questions)',
            suggestedQuestionsHint: 'ასისტენტის პასუხის ბოლოს 3 ჭკვიანი გაგრძელების კითხვის ჩვენება',
            priceAlerts: 'ფასების მონიტორინგი (Price Alerts)',
            priceAlertsHint: 'შეტყობინება Venice AI-ის მოდელების ფასების ცვლილებისას (გაიაფება / გაძვირება)',
            newModelAlerts: 'ახალი მოდელების შეტყობინება (New Model Alerts)',
            newModelAlertsHint: 'შეტყობინება Venice AI-ის კატალოგში ახალი მოდელის დამატებისას',
            checkInterval: 'შემოწმების ინტერვალი (Check Interval)',
            checkInterval1h: 'ყოველ 1 საათში (ნაგულისხმევი)',
            checkInterval3h: 'ყოველ 3 საათში',
            checkInterval6h: 'ყოველ 6 საათში',
            checkInterval12h: 'ყოველ 12 საათში',
            checkIntervalHint: 'ფონური შემოწმება მუშაობს საიდბარის გახსნის გარეშეც.',
            ttsEngine: 'გახმოვანების ძრავი (TTS Engine)',
            ttsEngineHint: '🆓 Free Neural AI უზრუნველყოფს ქართულ და მრავალენოვან სტუდიურ გახმოვანებას ტოკენების ხარჯვის გარეშე.',
            ttsPrivacyNote: '🔒 კონფიდენციალურობა: Free Neural AI რეჟიმი ტექსტს გასახმოვანებლად აგზავნის მითითებულ Edge TTS პროქსი სერვერზე (Venice AI-ის გარეთ). სრულად კონფიდენციალური სინთეზისთვის აირჩიეთ Venice Cloud TTS (Kokoro) ან საკუთარი ლოკალური სერვერი.',
            ttsEndpointLabel: 'Free TTS სერვერის მისამართი (Endpoint URL)',
            ttsEndpointHint: 'ნაგულისხმევი: https://smart-reader-pro.vercel.app (ან საკუთარი http://localhost:8080 სერვერი)',
            ttsVoice: 'ნაგულისხმევი ხმა (Default Voice)',
            testVoice: 'ხმის ტესტი',
            testingVoice: 'იკვრება...',
            autoReadTTS: 'ავტომატური გახმოვანება (Auto-Read Responses)',
            autoReadTTSHint: 'ასისტენტის პასუხის დასრულებისთანავე ტექსტი ავტომატურად გაჟღერდება TTS ხმით',
            voiceLang: 'მიკროფონის ენა (Voice Dictation Language)',
            voiceLangHint: 'ხმოვანი აკრეფის ამოცნობის ენა მიკროფონით საუბრისას.',
            persona: 'AI როლი / პერსონა (AI Persona)',
            personaHint: 'განსაზღვრავს ასისტენტის ძირითად ხასიათსა და ექსპერტიზას.',
            systemPrompt: 'საკუთარი სისტემური ინსტრუქცია (არასავალდებულო)',
            systemPromptPlaceholder: 'დამატებითი ინსტრუქციები, თუ როგორ გსურთ ასისტენტის პასუხები...',
            imageDefaults: 'სურათების გენერაციის პარამეტრები',
            defaultImageModel: 'ნაგულისხმევი სურათის მოდელი',
            aspectRatio: 'ასპექტის თანაფარდობა',
            defaultStyle: 'ნაგულისხმევი სტილი',
            safeMode: 'Venice უსაფრთხო რეჟიმი',
            safeModeHint: 'უფროსებისთვის განკუთვნილი ან მგრძნობიარე სურათების დაბინდვა',
            incognitoShortcutLabel: 'ინკოგნიტო ჩატის შორთქათი',
            incognitoShortcutHint: 'რეკომენდებულია Alt/Option+Shift+N (Firefox-ის პირადი ფანჯრის კონფლიქტის თავიდან ასაცილებლად)',
            shortcutSaved: 'შორთქათი შენახულია',
            dataManagement: 'მონაცემების მართვა',
            exportData: 'მონაცემების ექსპორტი (JSON)',
            importData: 'მონაცემების იმპორტი',
            apiKeySaved: 'API გასაღები წარმატებით შეინახა!',
            costCurrencyLabel: 'ხარჯის ვალუტა (DIEM / USD)',
            costCurrencyAuto: '🔄 ავტომატური (თუ DIEM > 0: DIEM, სხვაგვარად USD)',
            costCurrencyDiem: '💎 DIEM (დადებული VVV-ს დღიური ბალანსი)',
            costCurrencyUsd: '💵 USD ($ დოლარი / წინასწარ შევსებული დეპოზიტი)',
            costCurrencyHint: 'აირჩიეთ, როგორ გამოისახოს შეტყობინებების, ვებ-ძიებისა (0.01) და სურათების ხარჯი. ავტომატურ რეჟიმში Venice-ის პრიორიტეტის მიხედვით ჯერ იხარჯება DIEM.',
            visionSectionTitle: 'Vision მოდელი (სურათების ანალიზი)',
            visionModelLabel: 'სურათების ანალიზის მოდელი',
            visionModelHint: 'გამოიყენება სოციალური ქსელების (X, Facebook) პოსტების სურათების გასაანალიზებლად, ან როდესაც თქვენს ჩათის მოდელს არ აქვს სურათების მხარდაჭერა.',
            agentSectionTitle: 'ავტონომიური აგენტი (Autonomous Agent)',
            agentModelLabel: 'აგენტის მთავარი მოდელი',
            agentModelHint: 'მოდელი, რომელიც გამოიყენება ხელსაწყოების (Web Search, Tab Reader, Image Studio) გამოსაძახებლად და ამოცანების გადასაწყვეტად.',
            agentMaxStepsLabel: 'მაქსიმალური ნაბიჯები (Steps)',
            agentBudgetCapLabel: 'ბიუჯეტის ჭერი ($ USD)',
            agentBudgetCapHint: 'მაქსიმალური დასაშვები თანხა ერთ გაშვებაზე. მიღწევისას აგენტი შეაჩერებს ახალ მოქმედებებს და არსებული მონაცემებით შეაჯამებს პასუხს.',
            agentConfirmBudget: 'ბიუჯეტისა და მოდელის წინასწარი დადასტურება',
            agentConfirmBudgetHint: 'აგენტის გაშვებამდე გაჩვენებთ შერჩეულ მოდელს, ტარიფებს და საორიენტაციო ბიუჯეტს ზედმეტი ხარჯის თავიდან ასაცილებლად.',

            // AI Council Settings
            councilSectionTitle: '🏛️ AI კონსილიუმის მოდელები (Council Setup)',
            councilSectionDesc: 'აირჩიეთ კონსილიუმის თავმჯდომარე (Chairman), მონაწილე ექსპერტი მოდელები და მათი პროფესიული როლები.',
            councilChairmanLabel: 'კონსილიუმის თავმჯდომარე (Chairman & Synthesis)',
            councilMembersLabel: 'კონსილიუმის წევრები & როლები',
            councilRolePlaceholder: 'როლის აღწერა (მაგ. მთავარი ლოგიკოსი)',

            // AI Debate Settings
            debateSectionTitle: '⚔️ AI დებატების მოდელები (Debate Setup)',
            debateSectionDesc: 'აირჩიეთ მიუკერძოებელი მოდერატორი (Host), მომხრე (PRO) და ოპონენტი (CON) მოდელები.',
            debateHostLabel: 'დებატების მოდერატორი & მასპინძელი (Host)',
            debateProLabel: 'მომხრე / დამცველი (PRO Debater)',
            debateConLabel: 'ოპონენტი / კრიტიკოსი (CON Debater)',
            debateRoundsLabel: 'ნაგულისხმევი რაუნდების რაოდენობა'
        },
        modelModal: {
            searchPlaceholder: 'მოძებნეთ 30+ Venice მოდელი (მაგ. reasoning, coder, grok)...',
            footerTip: '<strong>Alt+M</strong> (Option+M) მოდელების სწრაფი არჩევა',
            modelsAvailable: '{n} მოდელი ხელმისაწვდომია',
            starred: 'რჩეულები',
            recent: 'ბოლო',
            all: 'ყველა მოდელი',
            new: 'ახალი',
            private: 'პრივატული',
            tee: 'TEE / E2EE',
            privateBannerTitle: 'პრივატული მოდელები (Zero-Log):',
            privateBannerDesc: 'ინფერენსი სრულდება Venice-ის საკუთარ GPU-ებზე მონაცემთა შენახვის გარეშე (Zero Data Retention). პრომპტები არ იწერება, არ ლოგირდება და არ გამოიყენება დასატრენინგებლად.',
            teeBannerTitle: 'TEE / E2EE Enclave მოდელები:',
            teeBannerDesc: 'აპარატურულად იზოლირებული Enclave გარემო (Trusted Execution Environment). კრიპტოგრაფიულად დამოწმებული აპარატურული იზოლაცია, სადაც Venice-ის ოპერატორებსაც კი არ აქვთ წვდომა პრომპტის შიგთავსზე.',
            mistral: 'Mistral',
            reasoning: 'აზროვნება',
            coding: 'კოდირება',
            fast: 'სწრაფი & მსუბუქი',
            vision: 'ხედვა',
            images: 'სურათები',
            uncensored: 'შეუზღუდავი',
            activeBarLabel: 'არჩეული:',
            locateInList: 'სიაში ჩვენება',
            currentBadge: 'აქტიური',
            clearSearch: 'ძიების გასუფთავება',
            searchAllFallback: 'მოძებნე ყველა მოდელში ({n})',
            noStarredMsg: '⭐ რჩეული მოდელები ჯერ არ გაქვთ. დააჭირეთ ვარსკვლავს მოდელის ბარათზე, რათა დაამატოთ Quick Favorites ზოლში.',
            noRecentMsg: '🕒 ბოლოს გამოყენებული მოდელების ისტორია ჯერ ცარიელია.',
            noFilterResults: 'შერჩეულ კატეგორიაში მოდელები ვერ მოიძებნა.',
            noSearchMatch: 'საძიებო სიტყვით "{query}" მოდელები ვერ მოიძებნა.'
        },
        privacy: {
            teeBadge: '🛡️ TEE / E2EE',
            privateBadge: '🔒 Private',
            anonBadge: '🎭 Anonymized',
            teeTooltip: 'Hardware Enclave (TEE / E2EE) — კრიპტოგრაფიულად დამოწმებული აპარატურული იზოლაცია (Zero-Knowledge)',
            privateTooltip: 'Venice Private Cloud — Zero Data Retention (ლოგების გარეშე)',
            anonTooltip: 'ანონიმური პროქსი — იდენტობა დაფარულია პროვაიდერისგან'
        },
        historyModal: {
            title: 'ჩათის ისტორია',
            searchPlaceholder: 'წინა საუბრების ძიება...',
            startNewChat: 'ახალი საუბრის დაწყება',
            clearAllHistory: 'მთელი ისტორიის გასუფთავება',
            clearConfirm: 'ნამდვილად გსურთ მთელი ისტორიის წაშლა?',
            deleteConfirm: 'წაიშალოს ეს საუბარი?',
            empty: 'საუბრების ისტორია ცარიელია',
            noResults: 'საუბარი ვერ მოიძებნა'
        },
        promptModal: {
            title: 'პრომპტების მენეჯერი',
            searchPlaceholder: 'პრომპტების ძიება სახელით ან შინაარსით...',
            newPrompt: 'ახალი პრომპტი',
            createTitle: 'ახალი პრომპტის შექმნა',
            editTitle: 'პრომპტის რედაქტირება',
            labelName: 'ღილაკის სახელი / მოკლე სახელი',
            labelNamePlaceholder: 'მაგ. შეჯამება, კოდი, ესსე, გაანალიზე...',
            labelNameHint: 'გამოჩნდება 1-კლიკიან ღილაკზე ჩათის ველის ზემოთ.',
            labelText: 'პრომპტის ინსტრუქცია',
            labelTextPlaceholder: 'შეიყვანეთ ინსტრუქცია. YouTube-ზე ყოფნისას სუბტიტრები ავტომატურად მიემაგრება...',
            cancel: 'გაუქმება',
            savePrompt: 'პრომპტის შენახვა',
            resetDefaults: 'საწყისი პრომპტების დაბრუნება',
            resetConfirm: 'ნამდვილად გსურთ საწყისი პრომპტების დაბრუნება?',
            deleteConfirm: 'წაიშალოს პრომპტი "{name}"?',
            empty: 'პრომპტები არ მოიძებნა',
            exportJson: 'JSON ექსპორტი',
            importJson: 'JSON იმპორტი',
            chars: 'სიმბოლო',
            moveUp: 'ზემოთ ატანა',
            moveDown: 'ქვემოთ ჩამოტანა',
            duplicate: 'დუბლირება',
            delete: 'წაშლა',
            deleteAll: 'ყველას წაშლა',
            deleteAllConfirm: 'ნამდვილად გსურთ ყველა ({n}) სწრაფი პრომპტის წაშლა?',
            noSearchMatch: 'პრომპტები ვერ მოიძებნა.',
            validationEmpty: 'ღილაკის სახელი და ტექსტი არ შეიძლება იყოს ცარიელი.',
            importedSuccess: 'პრომპტები წარმატებით ჩაიტვირთა! სულ: {n}'
        },
        imageModal: {
            title: 'Venice AI სურათების სტუდია',
            promptLabel: 'სურათის აღწერა (პრომპტი)',
            promptPlaceholder: 'აღწერეთ სურათი დეტალურად (მაგ. futuristic city at sunset, cyberpunk style, 8k)...',
            modelLabel: 'AI მოდელი',
            aspectLabel: 'ასპექტის თანაფარდობა',
            resolutionLabel: 'რეზოლუცია',
            styleLabel: 'მხატვრული სტილი',
            negativeLabel: 'უარყოფითი პრომპტი (რისი თავიდან არიდება გსურთ)',
            safeMode: 'უსაფრთხო რეჟიმი',
            generate: 'სურათის გენერაცია',
            generating: 'სურათი გენერირდება...',
            addStyle: 'სტილის დამატება:',
            advanced: 'დამატებითი პარამეტრები (Negative Prompt, Safe Mode)',
            safeModeHint: 'უფროსებისთვის განკუთვნილი ან მგრძნობიარე სურათების დაბინდვა',
            previewEmptyTitle: 'თქვენი AI ნახატი აქ გამოჩნდება',
            previewEmptySub: 'აირჩიეთ მოდელი, პროპორცია და დააჭირეთ გენერაციას',
            previewPrivacySub: 'კონფიდენციალური გენერაცია Venice AI-ის მეშვეობით',
            download: 'ჩამოტვირთვა',
            sendToChat: 'ჩათში გაგზავნა',
            totalCost: 'ღირებულება:',
            close: 'დახურვა',
            groupPopular: '⭐ პოპულარული & დაბალანსებული ($0.03 - $0.04)',
            groupBudget: '⚡ ბიუჯეტური & სწრაფი ($0.01)',
            groupHigh: '👑 უმაღლესი ხარისხი & Pro ($0.05 - $0.18)'
        },
        workflowModal: {
            title: 'AI აზროვნების ჯაჭვები',
            chainsCount: '{n} ჯაჭვი',
            subtitle: 'მრავალსაფეხურიანი თანმიმდევრული პრომპტების ჯაჭვი, სადაც ყოველი ნაბიჯი ეფუძნება და აუმჯობესებს წინა მსჯელობას.',
            inputLabel: 'საწყისი ტექსტი / კონტექსტი',
            activePage: 'აქტიური გვერდი',
            clipboard: 'ბუფერი',
            inputPlaceholder: 'ჩაწერეთ ტექსტი, კოდი ან კითხვა ან დააჭირეთ "აქტიური გვერდი"...',
            runWorkflow: 'ჯაჭვის გაშვება',
            running: 'ჯაჭვი მიმდინარეობს...',
            cancel: 'გაუქმება',
            reading: 'კითხვა...'
        },
        ttsPlayer: {
            ready: 'მზადაა',
            synthesizing: 'ხმის სინთეზი...',
            cancel: 'გაუქმება',
            play: 'დაკვრა',
            pause: 'დაპაუზება',
            rewind10: '10 წმ უკან',
            forward10: '10 წმ წინ',
            speed: 'სიჩქარე',
            download: 'ჩამოტვირთვა (MP3)',
            close: 'დახურვა',
            playing: 'იკვრება...',
            failed: 'დაკვრის შეცდომა',
            finished: 'დასრულდა',
            mute: 'ხმის გათიშვა / ჩართვა',
            volume: 'ხმა',
            seekTitle: 'დააკლიკეთ აქედან მოსასმენად'
        },
        prompts: {
            summarize: 'გთხოვთ, მოკლედ და სტრუქტურირებულად შეაჯამოთ ამ მასალის (ვიდეოს/გვერდის/პოსტის) მთავარი იდეები, ძირითადი მიგნებები და საკვანძო დასკვნები.\n\nთუ მასალას ახლავს კომენტარები ან აუდიტორიის გამოხმაურებები (მაგ. YouTube, X/Twitter, TikTok ან Facebook), აუცილებლად დაამატეთ ცალკე გამოყოფილი სექცია „კომენტარებისა და აუდიტორიის რეაქციის ანალიზი“, სადაც მიმოიხილავთ საზოგადოების ძირითად განწყობას, ყველაზე პოპულარულ მოსაზრებებს, სადავო საკითხებსა და საინტერესო კითხვებს.\n\nპასუხი აუცილებლად და სრულად ქართულ ენაზე მომაწოდეთ (მიუხედავად იმისა, რა ენაზეა თავად მასალა).',
            factcheck: 'გააანალიზეთ ამ გვერდზე / ვიდეოში გაჟღერებული ძირითადი მტკიცებულებები და არგუმენტები. რამდენად არის ისინი ფაქტობრივად გამყარებული? გამოავლინეთ დაუსაბუთებელი მოსაზრებები ან შესაძლო მიკერძოება. პასუხი სრულად ქართულ ენაზე მომაწოდეთ.',
            code: 'გააანალიზეთ ამ გვერდზე მოცემული კოდი: ახსენით მისი არქიტექტურა, იპოვეთ შესაძლო ხარვეზები (ბაგები) ან ოპტიმიზაციის შესაძლებლობები და განმარტეთ მისი მუშაობის პრინციპი ქართულ ენაზე.',
            slashSummary: 'მოამზადეთ თანდართული შინაარსის სტრუქტურირებული შეჯამება მთავარი მიგნებებითა და დასკვნებით. თუ მასალას ახლავს კომენტარები (მაგ. YouTube, X/Twitter, TikTok ან Facebook), ცალკე გამოყავით აუდიტორიის რეაქციისა და კომენტარების ანალიზი. პასუხი სრულად ქართულ ენაზე წარმოადგინეთ.',
            slashFactcheck: 'გადაამოწმეთ და კრიტიკულად შეაფასეთ ამ შინაარსში მოყვანილი არგუმენტები და ფაქტები. გამოავლინეთ მიკერძოება და დაუდასტურებელი განცხადებები ქართულ ენაზე.',
            slashCode: 'გააანალიზეთ კოდი: ახსენით არქიტექტურა, დააფიქსირეთ პოტენციური ხარვეზები და შემოგვთავაზეთ სუფთა რეფაქტორინგი ქართულ ენაზე.',
            contextSummarize: 'გთხოვთ, გარკვევით და სტრუქტურირებულად შეაჯამოთ მონიშნული ტექსტი ქართულ ენაზე:\n\n',
            contextExplain: 'გთხოვთ, დეტალურად განმარტოთ ეს კონცეფცია/კოდი ქართულ ენაზე:\n\n',
            contextTranslate: 'გთხოვთ, თარგმნოთ ეს ტექსტი ქართულ ენაზე (ან განმარტოთ, თუ უკვე ქართულადაა):\n\n',
            contextFactcheck: 'გთხოვთ, კრიტიკულად გადაამოწმოთ და შეაფასოთ შემდეგი ფაქტობრივი მტკიცებულებები ქართულ ენაზე:\n\n',
            defaultAnalyzeContext: 'გააანალიზეთ და შეაჯამეთ თანდართული მასალა ქართულ ენაზე.',
            council: 'გთხოვთ, AI კონსილიუმის წევრებმა მრავალმხრივად და სიღრმისეულად გააანალიზოთ ამ მასალის/გვერდის შინაარსი: სტრატეგიული, პრაქტიკული და კრიტიკული კუთხით. გამოავლინოთ ძლიერი და სუსტი მხარეები, ფარული რისკები და თავმჯდომარემ წარმოადგინოს შეჯერებული ვერდიქტი და მოქმედების კონკრეტული გეგმა ქართულ ენაზე.',
            debate: 'გთხოვთ, გამართოთ მწვავე და არგუმენტირებული დებატები ამ მასალაში/გვერდზე წამოჭრილ მთავარ თეზისებსა და საკამათო იდეებზე. მომხრე (PRO) და მოწინააღმდეგე (CON) მხარეებმა წარმოადგინონ მკაფიო არგუმენტები და კონტრარგუმენტები, ხოლო მოდერატორმა შეაფასოს პოზიციების სიმყარე და შეაჯამოს დებატები ქართულ ენაზე.'
        },
        status: {
            analyzingVideo: '📺 ვიდეოს ანალიზი & ტრანსკრიპტის ამოღება...',
            analyzingTwitter: '📱 X/Twitter პოსტისა და კომენტარების ანალიზი...',
            analyzingTikTok: '🎵 TikTok ვიდეოსა და კომენტარების ანალიზი...',
            analyzingFacebook: '📘 Facebook პოსტისა და კომენტარების ანალიზი...',
            analyzingImages: '👁️ სურათების ანალიზი Vision მოდელით...',
            transcribingVideo: '🎙️ ვიდეოს ტრანსკრიბირება (Whisper Large v3)...',
            analyzingPage: 'გვერდის შინაარსის ანალიზი...',
            thinking: 'ფიქრობს...',
            agentRunning: '🤖 ავტონომიური აგენტი მუშაობს...',
            agentCompleted: '✓ აგენტის დავალება დასრულდა',
            agentStopped: '⏹️ აგენტის მუშაობა შეჩერებულია მომხმარებლის მიერ',
            newChatTitle: 'ახალი საუბარი'
        },
        videoTranscription: {
            confirmTitle: '🎬 ვიდეოს ტრანსკრიფციის დადასტურება',
            confirmSubtitle: 'ამ ვიდეოსთვის მზა სუბტიტრები არ მოიძებნა. გსურთ Venice AI-ს აუდიო ტრანსკრიფცია?',
            duration: 'ვიდეოს ხანგრძლივობა',
            model: 'ტრანსკრიფციის მოდელი',
            languages: 'მხარდაჭერილი ენები',
            estCost: 'საორიენტაციო ღირებულება',
            confirmBtn: '✓ ტრანსკრიფცია & ანალიზი',
            skipBtn: '✕ გამოტოვება (მხოლოდ პოსტი და კომენტარები)'
        },
        agent: {
            thought: 'ფიქრი',
            toolCall: 'ხელსაწყოს გამოძახება',
            observation: 'დაკვირვება',
            step: 'ნაბიჯი',
            stopBtn: 'შეჩერება',
            completed: 'აგენტის ანალიზი დასრულდა',
            confirmTitle: '🤖 ავტონომიური აგენტის დადასტურება',
            confirmSubtitle: 'შეამოწმეთ შერჩეული მოდელი და საორიენტაციო ბიუჯეტი გაშვებამდე',
            confirmPrompt: 'ამოცანის აღწერა',
            confirmModel: 'აგენტის მოდელი',
            confirmBudget: 'საორიენტაციო ბიუჯეტი',
            confirmMaxSteps: 'მაქს. ნაბიჯები',
            confirmDontAskAgain: 'აღარ მკითხო (დაიმახსოვრე ჩემი არჩევანი)',
            confirmBtn: '🚀 დადასტურება & გაშვება',
            cancelBtn: 'გაუქმება',
            controlBarBadge: '🤖 აგენტი',
            estBudget: '💰 სავარაუდო: ~$0.005 - $0.02',
            confirmBudgetShort: 'დადასტურება'
        },
        contextMenus: {
            summarize: 'Venice AI: მონიშნულის შეჯამება',
            explain: 'Venice AI: კოდის / ცნების ახსნა',
            translate: 'Venice AI: მონიშნულის თარგმნა',
            factcheck: 'Venice AI: ფაქტების გადამოწმება'
        },
        balance: {
            pillTitle: 'DIEM და ანგარიშის ბალანსი — დააჭირეთ დეტალებისთვის',
            popoverTitle: 'Venice AI ბალანსი',
            close: 'დახურვა',
            diemLabel: '💎 DIEM ბალანსი',
            accountDepositLabel: '🏦 ანგარიშის დეპოზიტი',
            keyLimitLabel: '🔑 გასაღების ლიმიტი',
            addAdminKey: '+ Admin Key',
            addAdminKeyHint: 'საჭიროა Admin გასაღები დეპოზიტის სანახავად',
            usdLabel: '💵 USD ბალანსი',
            bundledLabel: '🎁 ბონუს კრედიტები',
            epochResetLabel: '⏳ დღიური განახლება',
            resetsIn: 'განახლდება {time}-ში',
            refreshBtn: 'განახლება',
            refreshing: 'მოწმდება...',
            manageBtn: 'Venice Dashboard ↗',
            lowWarning: '⚠️ DIEM ბალანსი იწურება (< 1 DIEM)',
            depletedWarning: '⚠️ DIEM ამოწურულია — გამოიყენება USD ან ბონუსები',
            noApiKey: 'საჭიროა API გასაღები',
            errorFetching: 'ბალანსის წამოღება ვერ მოხერხდა',
            statusConnected: 'დაკავშირებულია',
            loading: 'იტვირთება...'
        }
    },
    en: {
        header: {
            modelPillTitle: 'Click or press Alt+M to switch model',
            webSearchOn: 'Web Search: On',
            webSearchOff: 'Web Search: Off',
            agentToggleOn: 'Autonomous Agent: On',
            agentToggleOff: 'Autonomous Agent: Off',
            newChat: 'New Chat (Alt+N)',
            incognitoNewChat: 'New Incognito Chat',
            exitIncognito: 'Exit Incognito',
            incognitoActiveTitle: 'Incognito Mode Active — Click to return to normal chat',
            history: 'Chat History',
            export: 'Export & Share Chat',
            settings: 'Settings',
            langSwitch: 'Switch Language (ქართულზე გადართვა)'
        },
        export: {
            copyMarkdown: 'Copy as Markdown',
            copyMarkdownSub: 'Copy entire conversation to clipboard',
            exportMd: 'Export as Markdown (.md)',
            exportMdSub: 'Formatted file with prompts and reasoning',
            exportTxt: 'Export as Plain Text (.txt)',
            exportTxtSub: 'Clean transcript without markup',
            exportJson: 'Export as JSON (.json)',
            exportJsonSub: 'Structured archive with metrics',
            saveToHistory: '💾 Save to History',
            saveToHistorySub: 'Permanently save this incognito conversation to history',
            savedToast: 'Conversation saved to history successfully!'
        },
        priceAlert: {
            bannerText: 'Model prices have changed',
            viewBtn: 'View',
            closeBtn: 'Close',
            modalTitle: 'Model Updates & Pricing (Monitoring)',
            modalDesc: 'Venice AI new models discovery and price change history.',
            tabAll: 'All Changes',
            tabNewModels: '✨ New Models',
            tabFavorites: '⭐ Starred',
            tabDecreased: '📉 Price Drops',
            tabIncreased: '📈 Price Increases',
            markAllRead: 'Mark all as read',
            clearHistory: 'Clear History',
            doneBtn: 'Close',
            noChanges: 'No price changes recorded yet',
            noNewModels: 'No new models added yet',
            prompt: 'Prompt',
            completion: 'Completion',
            perMillion: '/ 1M tok',
            free: 'Free',
            clearConfirm: 'Are you sure you want to clear price and model history?',
            selectModel: 'Select',
            imageType: '🎨 Image',
            textType: '💬 Text',
            starredBadge: '⭐ Starred',
            noChangesSub: 'Model prices have remained unchanged since last check.',
            noNewModelsSub: 'No new models have been added to Venice catalog recently.',
            noFilterResults: 'No changes found for the selected filter.'
        },
        setupBanner: {
            text: '🔑 <strong>API Key Needed</strong> — Add your Venice AI key to start chatting.',
            btn: 'Setup'
        },
        emptyState: {
            subtitle: 'Private, uncensored intelligence directly in your browser.',
            summarize: 'Summarize Page / Video',
            factcheck: 'Fact-Check Claims',
            code: 'Explain Code & Architecture',
            image: 'Generate Image (/image)',
            council: 'AI Council (/council)',
            debate: 'AI Debate (/debate)',
            incognitoTitle: 'Incognito Chat',
            incognitoSubtitle: 'Messages are not saved to history. Ephemeral, zero-trace session.'
        },
        modes: {
            standard: 'Standard',
            council: 'Council',
            debate: 'Debate',
            preset: 'Preset:',
            rounds: 'Rounds:',
            configure: '⚙️ Configure',
            configureTitle: 'Customize models & roles',
            customTeam: '⚙️ Custom Team (Custom Models)',
            councilExecutive: '🏛️ Executive Strategy Council',
            councilCodeAudit: '💻 Code Audit Council',
            councilScientific: '🔬 Scientific Research Board',
            councilTee: '🛡️ Private TEE Council',
            debateTitans: '⚔️ Clash of Titans',
            debateTech: '🤖 Tech & Future Philosophy',
            debateCode: '💻 Architecture Showdown',
            pause: 'Pause ⏸️',
            resume: 'Resume ▶️',
            next: 'Next ⏭️',
            stop: 'Stop ⏹️',
            intervene: 'Intervene in Debate',
            intervenePlaceholder: 'Type your question or objection...',
            sendIntervention: 'Send',
            memberReasoning: 'Expert Reasoning Trace',
            chairmanSynthesis: 'Chairman Synthesis & Final Verdict',
            chairmanReasoning: 'Chairman Analytical Reasoning',
            hostIntro: 'Host Introduction & Debate Questions',
            openingStatement: 'Opening Statement',
            rebuttalRound: 'Rebuttal Round',
            closingStatement: 'Closing Statement',
            hostSynthesis: 'Host Final Synthesis',
            debaterReasoning: 'Debater Reasoning & Strategy',
            councilPlaceholder: '🏛️ [AI Council] Present a complex issue for multi-expert deliberation...',
            debatePlaceholder: '⚔️ [AI Debate] State a proposition or topic for adversarial debate...'
        },
        contextMeter: {
            label: 'Context:',
            title: 'Click to view context usage breakdown',
            detailsTitle: 'Context Window Details',
            close: 'Close',
            chatMessages: '💬 Chat Messages',
            webPage: '🌐 Web Page Context',
            attachedFiles: '📎 Attached Files',
            systemPrompt: '⚙️ System Prompt',
            activeInput: '✍️ Active Input Draft',
            totalContext: 'Total Active Context',
            remaining: 'Remaining Space'
        },
        multiTab: {
            title: 'Attach Open Tabs',
            attachBtn: 'Attach Selected Tabs',
            loading: 'Loading open tabs...',
            empty: 'No other web tabs open to attach.'
        },
        slashMenu: {
            title: 'Commands',
            close: 'Close (Esc)',
            councilDesc: 'AI Council: Multi-expert parallel deliberation and Chairman synthesis',
            debateDesc: 'AI Debate: Live adversarial intellectual clash between Pro & Con',
            agentDesc: 'Autonomous Agent: Multi-step browser & Venice tools',
            summaryDesc: 'Summarize active webpage or YouTube video',
            imageDesc: 'Generate AI artwork (Choose model, ratio, style)',
            factcheckDesc: 'Fact-check claims and identify biases',
            codeDesc: 'Analyze and debug current page code',
            chainDesc: 'Execute multi-step AI reasoning workflows',
            clearDesc: 'Clear current conversation',
            incognitoDesc: 'Start ephemeral incognito chat (zero-trace)'
        },
        promptsToolbar: {
            manageTitle: 'Manage Prompts (Add, Edit, Reorder, Import/Export)',
            addPrompt: 'Add Prompt',
            addPromptTitle: 'Create a new quick prompt'
        },
        input: {
            attachFile: 'Attach file (PDF, DOCX, TXT, Images)',
            screenshot: 'Capture Tab Screenshot (Alt+S)',
            imageStudio: 'Venice Image Studio (Choose model, ratio, style)',
            voiceTyping: 'Voice typing (Right-click to select language)',
            voiceLangTitle: 'Voice Dictation Language',
            autoTTSOn: 'Auto-Read TTS — Enabled',
            autoTTSOff: 'Auto-Read TTS — Disabled',
            placeholder: 'Ask anything, type / for commands, or drop files...',
            agentPlaceholder: '🤖 Agent Mode: Ask me to research, compare tabs, or solve goals... (type /)',
            incognitoPlaceholder: '🕶️ [Incognito Mode] Ask anything (not saved to history)...',
            send: 'Send message (Enter)',
            stop: 'Stop generating'
        },
        chat: {
            copyPrompt: 'Copy prompt',
            editPrompt: 'Edit prompt',
            copyResponse: 'Copy response',
            listenTTS: 'Listen aloud (TTS)',
            regenerate: 'Regenerate',
            downloadImage: 'Download',
            openStudio: 'Studio',
            suggestedQuestions: 'Suggested Questions',
            clickToSend: 'Click to send',
            generating: 'Generating...',
            thinking: 'Thinking...',
            imageGenerating: 'Generating image...',
            copied: 'Copied!',
            copy: 'Copy',
            toastCopied: 'Copied to clipboard!',
            toastChatCleared: 'Conversation cleared',
            toastModelSwitched: 'Switched model to: ',
            toastTranscriptLoaded: '✅ Transcript loaded successfully!',
            toastTranscriptRefreshed: '✅ Transcript refreshed successfully!',
            toastNoTranscript: 'ℹ️ This video has no captions — attached title & description',
            toastPageRefreshed: '✅ Page context refreshed!',
            toastContextRefreshFailed: 'Failed to refresh page context',
            refreshPageContext: 'Refresh page context',
            openTranscript: 'Open Transcript',
            openTranscriptLoading: 'Opening transcript...',
            error: 'Error',
            freeNeuralTTS: 'Free Neural TTS (100% Free - 0 tokens)',
            verifiedSources: 'Verified Web Sources & Citations',
            sources: 'Verified Sources'
        },
        settings: {
            title: 'Settings',
            language: 'Interface Language',
            langGeorgian: '🇬🇪 ქართული',
            langEnglish: '🇺🇸 English',
            apiKeyLabel: 'Venice AI API Key (Inference / Primary)',
            apiKeyPlaceholder: 'Enter your Venice API Key (vapi_...)',
            apiKeySave: 'Save',
            apiKeyHint: 'Get an API key from <a href="https://venice.ai/settings/api" target="_blank" rel="noopener">venice.ai</a>. Stored securely on your device.',
            adminApiKeyLabel: 'Admin API Key (Optional — for Account Deposit)',
            adminApiKeyPlaceholder: 'vapi_admin_...',
            adminApiKeySave: 'Save',
            adminApiKeySaved: 'Admin API key saved successfully!',
            adminApiKeyHint: 'If your primary key is Inference-only, provide an Admin key to display total account deposit ($).',
            appearanceTheme: 'Appearance Theme',
            dark: 'Dark',
            light: 'Light',
            systemTheme: 'System',
            sepia: 'Sepia (Warm)',
            oled: 'Midnight OLED',
            nord: 'Nord Ice',
            forest: 'Forest Sage',
            themeChangedToast: 'Theme changed to:',
            themeHint: 'Quick switch: Alt/Option + T',
            fontFamily: 'Font Family',
            resetTypography: 'Reset',
            customFontPlaceholder: 'Enter font name (e.g. BPG Nino Mtavruli, Cascadia Code, Arial)',
            fontSize: 'Font Size',
            livePreview: 'Live Preview',
            previewKa: '🇬🇪 ვენისი AI ასისტენტი: უსაფრთხო, სწრაფი და შეუზღუდავი ინტელექტი.',
            previewEn: '🇺🇸 Venice AI Assistant: Private intelligence directly in Firefox.',
            shortcutsTitle: 'Keyboard Shortcuts',
            sidebarShortcutLabel: 'Toggle Assistant Sidebar',
            sidebarShortcutHint: 'Global browser shortcut to open/close Venice AI on any tab',
            changeShortcutBtn: 'Change in Firefox',
            inAppShortcutsTitle: 'In-App Shortcuts',
            inAppNewChat: 'New Chat',
            inAppIncognitoChat: 'Incognito Chat (Zero-trace)',
            inAppModelSelect: 'Model Selector',
            inAppScreenshot: 'Capture Screenshot',
            inAppCopy: 'Copy Last Response',
            inAppTheme: 'Cycle Appearance Theme',
            quickFavs: 'Quick Favorites Bar',
            quickFavsHint: 'Show 1-click model switch bar below header',
            quickPrompts: 'Quick Prompt Buttons',
            quickPromptsHint: 'Show 1-click prompt buttons toolbar above input box',
            managePromptsBtn: 'Manage Custom Prompts',
            suggestedQuestions: 'Suggested Questions',
            suggestedQuestionsHint: 'Show 3 smart follow-up questions at the end of assistant responses',
            priceAlerts: 'Model Price Alerts',
            priceAlertsHint: 'Notify when Venice AI model prices change (drops / increases)',
            newModelAlerts: 'New Model Alerts',
            newModelAlertsHint: 'Notify when new models are discovered in Venice catalog',
            checkInterval: 'Background Check Interval',
            checkInterval1h: 'Every 1 hour (Default)',
            checkInterval3h: 'Every 3 hours',
            checkInterval6h: 'Every 6 hours',
            checkInterval12h: 'Every 12 hours',
            checkIntervalHint: 'Background check operates even when the sidebar is closed.',
            ttsEngine: 'TTS Engine',
            ttsEngineHint: '🆓 Free Neural AI provides Georgian and multilingual studio TTS without consuming API tokens.',
            ttsPrivacyNote: '🔒 Privacy Note: Free Neural AI sends read-aloud text to the configured Edge TTS proxy endpoint outside Venice AI. For strict Venice-only privacy, choose Venice Cloud TTS (Kokoro) or point this to your own self-hosted server.',
            ttsEndpointLabel: 'Free TTS Endpoint URL',
            ttsEndpointHint: 'Default: https://smart-reader-pro.vercel.app (or your self-hosted server e.g. http://localhost:8080)',
            ttsVoice: 'Default Voice',
            testVoice: 'Test Voice',
            testingVoice: 'Playing...',
            autoReadTTS: 'Auto-Read Responses',
            autoReadTTSHint: 'Automatically read aloud assistant responses via TTS when completed',
            voiceLang: 'Voice Dictation Language',
            voiceLangHint: 'Speech recognition language used when dictating via microphone.',
            persona: 'AI Persona / System Role',
            personaHint: 'Shapes the assistant\'s core personality and expertise.',
            systemPrompt: 'Custom System Prompt (Optional)',
            systemPromptPlaceholder: 'Optional instructions for how the assistant should respond...',
            imageDefaults: 'Image Generation Defaults',
            defaultImageModel: 'Default Image Model',
            aspectRatio: 'Aspect Ratio',
            defaultStyle: 'Default Style',
            safeMode: 'Safe Venice Mode',
            safeModeHint: 'Blur sensitive or adult generated imagery',
            incognitoShortcutLabel: 'Incognito Chat Shortcut',
            incognitoShortcutHint: 'Recommended Alt/Option+Shift+N (avoids native Firefox private window conflict)',
            shortcutSaved: 'Shortcut saved',
            dataManagement: 'Data Management',
            exportData: 'Export Data (JSON)',
            importData: 'Import Data',
            apiKeySaved: 'API Key saved successfully!',
            costCurrencyLabel: 'Cost Display Currency (DIEM / USD)',
            costCurrencyAuto: '🔄 Auto-Detect (DIEM if balance > 0, else USD)',
            costCurrencyDiem: '💎 DIEM (Staked VVV Daily Allocation)',
            costCurrencyUsd: '💵 USD ($ Dollar / Prepaid Deposit)',
            costCurrencyHint: 'Choose how message tokens, web search ($0.01/0.01 DIEM), and image generation costs are displayed. In Auto mode, DIEM is displayed when available.',
            visionSectionTitle: 'Vision Model (Image Analysis)',
            visionModelLabel: 'Dedicated Vision Model',
            visionModelHint: 'Automatically used to analyze images in social media posts (X, Facebook) or when your active chat model does not support image input.',
            agentSectionTitle: 'Autonomous Agent Settings',
            agentModelLabel: 'Autonomous Agent Model',
            agentModelHint: 'Dedicated model used for browser tool-calling, tab research, and multi-step reasoning.',
            agentMaxStepsLabel: 'Maximum Reasoning Steps',
            agentBudgetCapLabel: 'Max Budget Cap ($ USD)',
            agentBudgetCapHint: 'Maximum cost ceiling per run. The agent gracefully halts new tool actions and synthesizes findings when this limit is reached.',
            agentConfirmBudget: 'Confirm Model & Budget Before Execution',
            agentConfirmBudgetHint: 'Display an interactive confirmation with cost estimation and model switcher before running agent tasks to prevent budget overruns.',

            // AI Council Settings
            councilSectionTitle: '🏛️ AI Council Models (Custom Setup)',
            councilSectionDesc: 'Configure the Council Chairman, participating expert models, and their specialized roles.',
            councilChairmanLabel: 'Council Chairman (Synthesis & Verdict)',
            councilMembersLabel: 'Council Members & Specialized Roles',
            councilRolePlaceholder: 'Role description (e.g., Chief Logician)',

            // AI Debate Settings
            debateSectionTitle: '⚔️ AI Debate Models (Custom Setup)',
            debateSectionDesc: 'Configure the impartial Debate Host, Affirmative (PRO), and Opposition (CON) models.',
            debateHostLabel: 'Debate Host / Moderator',
            debateProLabel: 'Affirmative / Pro Debater',
            debateConLabel: 'Opposition / Con Debater',
            debateRoundsLabel: 'Default Rebuttal Rounds'
        },
        modelModal: {
            searchPlaceholder: 'Search 30+ Venice models (e.g. reasoning, coder, opus)...',
            footerTip: '<strong>Alt+M</strong> (Option+M) quick switcher',
            modelsAvailable: '{n} models available',
            starred: 'Starred',
            recent: 'Recent',
            all: 'All Models',
            new: 'New',
            private: 'Private',
            tee: 'TEE / E2EE',
            privateBannerTitle: 'Private Models (Zero-Log):',
            privateBannerDesc: 'Inference runs on Venice-controlled GPUs with zero data retention. Prompts are never stored, logged, or used for model training.',
            teeBannerTitle: 'TEE / E2EE Enclave Models:',
            teeBannerDesc: 'Hardware-isolated Trusted Execution Environments. Cryptographically attested so even Venice operators cannot access prompt data.',
            mistral: 'Mistral',
            reasoning: 'Reasoning',
            coding: 'Coding',
            fast: 'Fast & Light',
            vision: 'Vision',
            images: 'Images',
            uncensored: 'Uncensored',
            activeBarLabel: 'Selected:',
            locateInList: 'Locate',
            currentBadge: 'Current',
            clearSearch: 'Clear search',
            searchAllFallback: 'Search in All Models ({n})',
            noStarredMsg: '⭐ No starred models yet. Click the star icon on any model card to pin it to Quick Favorites.',
            noRecentMsg: '🕒 No recently used models yet.',
            noFilterResults: 'No models found in this category.',
            noSearchMatch: 'No models match your search "{query}".'
        },
        privacy: {
            teeBadge: '🛡️ TEE / E2EE',
            privateBadge: '🔒 Private',
            anonBadge: '🎭 Anonymized',
            teeTooltip: 'Hardware Enclave (TEE / E2EE) — Cryptographically verified zero-knowledge hardware isolation',
            privateTooltip: 'Venice Private Cloud — Zero Data Retention & No Logging',
            anonTooltip: 'Anonymized Proxy — Identity masked from provider'
        },
        historyModal: {
            title: 'Chat History',
            searchPlaceholder: 'Search past conversations...',
            startNewChat: 'Start New Chat',
            clearAllHistory: 'Clear All History',
            clearConfirm: 'Are you sure you want to delete all chat history?',
            deleteConfirm: 'Delete this conversation?',
            empty: 'No conversations yet',
            noResults: 'No conversations match your search'
        },
        promptModal: {
            title: 'Prompt Manager',
            searchPlaceholder: 'Search prompts by name or content...',
            newPrompt: 'New Prompt',
            createTitle: 'Create New Prompt',
            editTitle: 'Edit Prompt',
            labelName: 'Button Label / Short Name',
            labelNamePlaceholder: 'e.g. Summary, Code, Essay, Analyze...',
            labelNameHint: 'Displayed on the 1-click button in the chat interface.',
            labelText: 'Prompt Instructions',
            labelTextPlaceholder: 'Enter instructions. When on YouTube, transcript will be attached automatically...',
            cancel: 'Cancel',
            savePrompt: 'Save Prompt',
            resetDefaults: 'Reset Default Prompts',
            resetConfirm: 'Reset prompts to default preset?',
            deleteConfirm: 'Delete prompt "{name}"?',
            empty: 'No custom prompts found',
            exportJson: 'Export JSON',
            importJson: 'Import JSON',
            chars: 'chars',
            moveUp: 'Move Up',
            moveDown: 'Move Down',
            duplicate: 'Duplicate Prompt',
            delete: 'Delete Prompt',
            deleteAll: 'Delete All',
            deleteAllConfirm: 'Delete all {n} quick prompts?',
            noSearchMatch: 'No prompts matching your search.',
            validationEmpty: 'Prompt button label and text cannot be empty.',
            importedSuccess: 'Successfully imported prompts! Total active prompts: {n}'
        },
        imageModal: {
            title: 'Venice AI Image Studio',
            promptLabel: 'Image Description (Prompt)',
            promptPlaceholder: 'Describe what you want to generate in detail (e.g. futuristic city at sunset, cyberpunk style, 8k)...',
            modelLabel: 'AI Model',
            aspectLabel: 'Aspect Ratio',
            resolutionLabel: 'Resolution',
            styleLabel: 'Artistic Style',
            negativeLabel: 'Negative Prompt (What to avoid)',
            safeMode: 'Safe Venice Mode',
            generate: 'Generate Artwork',
            generating: 'Generating Artwork...',
            addStyle: 'Add style:',
            advanced: 'Advanced Options (Negative Prompt, Safe Mode)',
            safeModeHint: 'Automatically blur sensitive or adult generated imagery',
            previewEmptyTitle: 'Your artwork will appear here',
            previewEmptySub: 'Select your model, ratio, and hit Generate',
            previewPrivacySub: 'Privacy-preserving inference via Venice AI',
            download: 'Download',
            sendToChat: 'Send to Chat',
            totalCost: 'Total Cost:',
            close: 'Close',
            groupPopular: '⭐ Popular & Balanced ($0.03 - $0.04)',
            groupBudget: '⚡ Budget & Fast ($0.01)',
            groupHigh: '👑 High Quality & Pro ($0.05 - $0.18)'
        },
        workflowModal: {
            title: 'AI Reasoning Chains',
            chainsCount: '{n} Chains',
            subtitle: 'Execute multi-step sequential prompt chains where each step builds upon and refines the previous reasoning.',
            inputLabel: 'Initial Input / Context',
            activePage: 'Active Page',
            clipboard: 'Clipboard',
            inputPlaceholder: 'Paste code, text, or research topic, or click "Active Page"...',
            runWorkflow: 'Run Workflow Chain',
            running: 'Running Workflow...',
            cancel: 'Cancel',
            reading: 'Reading...'
        },
        ttsPlayer: {
            ready: 'Ready',
            synthesizing: 'Synthesizing audio...',
            cancel: 'Cancel',
            play: 'Play',
            pause: 'Pause',
            rewind10: 'Rewind 10 seconds',
            forward10: 'Forward 10 seconds',
            speed: 'Playback Speed',
            download: 'Download Audio (MP3)',
            close: 'Close Audio Player',
            playing: 'Playing response',
            failed: 'Playback failed',
            finished: 'Finished',
            mute: 'Mute / Unmute',
            volume: 'Volume',
            seekTitle: 'Click to listen from here'
        },
        prompts: {
            summarize: 'Please provide a clear and structured summary of the main ideas, key insights, and takeaways of this content (video/page/post).\n\nIf comments or audience reactions are included (such as on YouTube, X/Twitter, TikTok, or Facebook), explicitly provide a dedicated section titled "Audience Reaction & Comments Analysis", summarizing overall sentiment, top opinions, controversies, and notable questions.\n\nDeliver your response in the user\'s language (defaulting to English if unspecified).',
            factcheck: 'Analyze the claims made on this page. Are they factually supported? Flag any unsupported assertions or biases.',
            code: 'Explain the code on this page, identify any bugs or optimizations, and explain how it works.',
            slashSummary: 'Provide a structured summary of the attached content with key takeaways and conclusions. If comments are present (such as on YouTube, X/Twitter, TikTok, or Facebook), include a dedicated section analyzing audience reaction and top comments.',
            slashFactcheck: 'Fact-check and critically evaluate the arguments and claims in this content.',
            slashCode: 'Analyze the code: explain architecture, catch potential edge cases, and propose clean refactorings.',
            contextSummarize: 'Please summarize the following selection clearly:\n\n',
            contextExplain: 'Please explain this concept/code in detail:\n\n',
            contextTranslate: 'Please translate this text into English (or explain if already English):\n\n',
            contextFactcheck: 'Please critically fact-check the following claims:\n\n',
            defaultAnalyzeContext: 'Analyze and summarize the attached content.',
            council: 'Please have the AI Council conduct a comprehensive, multi-perspective strategic analysis of this content: assess key takeaways, strategic value, hidden risks, and practical implications, concluding with a synthesized verdict and actionable roadmap.',
            debate: 'Please hold a rigorous adversarial debate on the central propositions, controversial claims, and core ideas presented in this content. The PRO and CON sides should present sharp arguments and rebuttals, followed by an objective synthesis and evaluation by the moderator.'
        },
        status: {
            analyzingVideo: '📺 Analyzing video & fetching transcript...',
            analyzingTwitter: '📱 Analyzing X/Twitter post & comments...',
            analyzingTikTok: '🎵 Analyzing TikTok video & comments...',
            analyzingFacebook: '📘 Analyzing Facebook post & comments...',
            analyzingImages: '👁️ Analyzing images via Vision model...',
            transcribingVideo: '🎙️ Transcribing video (Whisper Large v3)...',
            analyzingPage: 'Analyzing page content...',
            thinking: 'Thinking...',
            agentRunning: '🤖 Autonomous Agent running...',
            agentCompleted: '✓ Agent task completed',
            agentStopped: '⏹️ Agent execution stopped by user',
            newChatTitle: 'Conversation'
        },
        videoTranscription: {
            confirmTitle: '🎬 Confirm Video Transcription',
            confirmSubtitle: 'No closed captions found on this video. Transcribe using Venice AI?',
            duration: 'Video Duration',
            model: 'Transcription Model',
            languages: 'Supported Languages',
            estCost: 'Estimated Cost',
            confirmBtn: '✓ Transcribe & Analyze',
            skipBtn: '✕ Skip Video (Post & Comments Only)'
        },
        agent: {
            thought: 'Thought',
            toolCall: 'Tool Call',
            observation: 'Observation',
            step: 'Step',
            stopBtn: 'Stop Agent',
            completed: 'Agent Analysis Completed',
            confirmTitle: '🤖 Confirm Autonomous Agent Task',
            confirmSubtitle: 'Verify selected model and estimated budget before execution',
            confirmPrompt: 'Task Description',
            confirmModel: 'Agent Model',
            confirmBudget: 'Estimated Budget Cap',
            confirmMaxSteps: 'Max Steps',
            confirmDontAskAgain: "Don't ask again (remember my preference)",
            confirmBtn: '🚀 Confirm & Run Agent',
            cancelBtn: 'Cancel',
            controlBarBadge: '🤖 AGENT',
            estBudget: '💰 Est: ~$0.005 - $0.02',
            confirmBudgetShort: 'Confirm'
        },
        contextMenus: {
            summarize: 'Venice AI: Summarize selection',
            explain: 'Venice AI: Explain code / concept',
            translate: 'Venice AI: Translate selection',
            factcheck: 'Venice AI: Fact-check selection'
        },
        balance: {
            pillTitle: 'DIEM & Account Balance — Click for details',
            popoverTitle: 'Venice AI Balance',
            close: 'Close',
            diemLabel: '💎 DIEM Balance',
            accountDepositLabel: '🏦 Account Deposit',
            keyLimitLabel: '🔑 Key Quota',
            addAdminKey: '+ Admin Key',
            addAdminKeyHint: 'Admin key required to view account deposit',
            usdLabel: '💵 USD Balance',
            bundledLabel: '🎁 Bundled Credits',
            epochResetLabel: '⏳ Daily Reset',
            resetsIn: 'Resets in {time}',
            refreshBtn: 'Refresh',
            refreshing: 'Checking...',
            manageBtn: 'Venice Dashboard ↗',
            lowWarning: '⚠️ Low DIEM balance (< 1 DIEM)',
            depletedWarning: '⚠️ DIEM depleted — using USD or bundled credits',
            noApiKey: 'API Key Required',
            errorFetching: 'Failed to fetch balance',
            statusConnected: 'Connected',
            loading: 'Loading...'
        }
    }
};

let currentLanguage = 'ka';
const subscribers = new Set();

/**
 * Resolve a dot-notated key in translation dictionaries
 */
function resolveKey(obj, path) {
    if (!obj || !path) return undefined;
    const parts = path.split('.');
    let curr = obj;
    for (const part of parts) {
        if (curr && typeof curr === 'object' && part in curr) {
            curr = curr[part];
        } else {
            return undefined;
        }
    }
    return curr;
}

/**
 * Get translated text for a key with parameter interpolation
 */
export function t(key, params = {}) {
    let text = resolveKey(TRANSLATIONS[currentLanguage], key);
    if (text === undefined) {
        // Fallback to English
        text = resolveKey(TRANSLATIONS.en, key);
    }
    if (text === undefined) {
        return key;
    }
    if (typeof text === 'string' && Object.keys(params).length > 0) {
        return text.replace(/\{(\w+)\}/g, (match, p1) => {
            return params[p1] !== undefined ? params[p1] : match;
        });
    }
    return text;
}

/**
 * Get active language ('ka' | 'en')
 */
export function getLanguage() {
    return currentLanguage;
}

/**
 * Subscribe to language change events
 */
export function subscribeLanguage(callback) {
    subscribers.add(callback);
    return () => subscribers.delete(callback);
}

/**
 * Set active language, update document language, re-translate DOM, and notify subscribers
 */
export async function setLanguage(lang, { persist = true } = {}) {
    if (lang !== 'ka' && lang !== 'en') {
        lang = 'ka';
    }
    currentLanguage = lang;

    if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = lang;
        document.documentElement.setAttribute('data-lang', lang);
    }

    if (persist) {
        await Settings.update({ language: lang }).catch(() => {});
    }

    updateDOMTranslations();

    for (const cb of subscribers) {
        try {
            cb(lang);
        } catch (err) {
            console.error('[i18n] Subscriber error:', err);
        }
    }

    return lang;
}

/**
 * Translate all DOM elements containing data-i18n, data-i18n-title, or data-i18n-placeholder
 */
export function updateDOMTranslations(container = (typeof document !== 'undefined' ? document : null)) {
    if (!container || !container.querySelectorAll) return;

    // Inner text / HTML
    container.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key) {
            const val = t(key);
            if (el.getAttribute('data-i18n-html') === 'true') {
                el.innerHTML = val;
            } else {
                el.textContent = val;
            }
        }
    });

    // Titles / Tooltips
    container.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        if (key) {
            el.setAttribute('title', t(key));
        }
    });

    // Placeholders
    container.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (key) {
            el.setAttribute('placeholder', t(key));
        }
    });

    // ARIA labels
    container.querySelectorAll('[data-i18n-aria]').forEach(el => {
        const key = el.getAttribute('data-i18n-aria');
        if (key) {
            el.setAttribute('aria-label', t(key));
        }
    });
}

/**
 * Initialize i18n subsystem
 */
export async function initI18n() {
    let saved = await Settings.get('language', null);
    if (!saved) {
        // Auto-detect browser language; default to Georgian 'ka'
        const navLang = typeof navigator !== 'undefined' ? (navigator.language || '') : '';
        saved = navLang.toLowerCase().startsWith('en') ? 'en' : 'ka';
    }
    await setLanguage(saved, { persist: false });
    return saved;
}

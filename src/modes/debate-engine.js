/**
 * src/modes/debate-engine.js
 * Turn-by-turn interactive orchestrator for AI Debate (დებატები).
 * Supports Auto-Flow, live Pause/Resume, step-by-step advance, user interventions,
 * and transparent thinking capture.
 */

import { VeniceAPI } from '../api/venice.js';
import { ModePrompts } from './prompts.js';
import { modelRegistry } from '../models/registry.js';
import { getLanguage } from '../i18n/translations.js';
import { estimateTokens, calculateCostBreakdown } from '../utils/tokens.js';

export class DebateEngine {
    constructor() {
        this.activeApi = null;
        this.isPaused = false;
        this.isCancelled = false;
        this.pauseResolver = null;
        this.stepResolver = null;
        this.userInjections = [];
        this.transcript = [];
        this.state = {
            phase: 'idle',
            currentRound: 0,
            totalRounds: 2,
            totalTokens: 0,
            totalCostUsd: 0
        };
    }

    pause() {
        this.isPaused = true;
    }

    resume() {
        this.isPaused = false;
        if (this.pauseResolver) {
            this.pauseResolver();
            this.pauseResolver = null;
        }
    }

    step() {
        if (this.stepResolver) {
            this.stepResolver();
            this.stepResolver = null;
        } else if (this.pauseResolver) {
            this.pauseResolver();
            this.pauseResolver = null;
        }
    }

    cancel() {
        this.isCancelled = true;
        this.resume();
        if (this.activeApi) {
            try {
                this.activeApi.stopStream();
            } catch (e) {
                // ignore
            }
        }
    }

    injectUserComment(text) {
        if (!text || !text.trim()) return;
        this.userInjections.push(text.trim());
    }

    async _checkPause() {
        if (this.isCancelled) return;
        if (this.isPaused) {
            await new Promise((resolve) => {
                this.pauseResolver = resolve;
            });
        }
    }

    /**
     * Run a single speaker's turn via streaming Venice API
     */
    async _executeTurn({
        modelId,
        speakerName,
        position,
        role,
        prompt,
        userPrompt,
        webSearch = false,
        onTurnStart,
        onTurnChunk,
        onTurnThinking,
        onTurnDone
    }) {
        await this._checkPause();
        if (this.isCancelled) return null;

        onTurnStart({
            speaker: speakerName,
            position,
            role,
            modelId
        });

        const api = new VeniceAPI();
        this.activeApi = api;

        return new Promise((resolve) => {
            let turnContent = '';
            let turnThinking = '';
            let turnUsage = null;
            let turnCost = null;

            api.streamChat({
                model: modelId,
                messages: [
                    { role: 'user', content: userPrompt }
                ],
                systemPrompt: prompt,
                webSearch,
                onChunk: (delta, full) => {
                    turnContent = full;
                    onTurnChunk(delta, full);
                },
                onThinking: (thinking) => {
                    turnThinking = thinking;
                    onTurnThinking(thinking);
                },
                onDone: (data) => {
                    turnUsage = data.usage;
                    turnCost = data.cost;

                    const promptTokens = data.usage?.prompt_tokens || estimateTokens(prompt + userPrompt);
                    const completionTokens = data.usage?.completion_tokens || estimateTokens(turnContent + turnThinking);
                    const breakdown = calculateCostBreakdown(
                        modelId,
                        promptTokens,
                        completionTokens,
                        turnCost,
                        0,
                        { hasWebSearch: webSearch }
                    );

                    const result = {
                        speaker: speakerName,
                        position,
                        role,
                        modelId,
                        content: turnContent,
                        thinking: turnThinking,
                        citations: data.citations || [],
                        tokens: promptTokens + completionTokens,
                        costUsd: breakdown.totalCost,
                        durationMs: data.durationMs || 0
                    };

                    this.transcript.push(result);
                    this.state.totalTokens += result.tokens;
                    this.state.totalCostUsd += result.costUsd;

                    onTurnDone(result);
                    this.activeApi = null;
                    resolve(result);
                },
                onError: (err) => {
                    console.error(`[DebateEngine] Error during turn for ${speakerName}:`, err);
                    const errResult = {
                        speaker: speakerName,
                        position,
                        role,
                        modelId,
                        content: `⚠️ Error during speaker turn: ${err.message}`,
                        thinking: '',
                        tokens: 0,
                        costUsd: 0,
                        error: err.message
                    };
                    this.transcript.push(errResult);
                    onTurnDone(errResult);
                    this.activeApi = null;
                    resolve(errResult);
                }
            });
        });
    }

    /**
     * Run full multi-stage debate lifecycle
     */
    async runDebate({
        topic = '',
        host = null,
        pro = null,
        con = null,
        rounds = 2,
        context = '',
        webSearch = false,
        lang = getLanguage(),
        onPhaseChange = () => {},
        onTurnStart = () => {},
        onTurnChunk = () => {},
        onTurnThinking = () => {},
        onTurnDone = () => {},
        onComplete = () => {},
        onError = () => {}
    }) {
        this.isCancelled = false;
        this.isPaused = false;
        this.userInjections = [];
        this.transcript = [];
        this.state = {
            phase: 'setup',
            currentRound: 0,
            totalRounds: rounds,
            totalTokens: 0,
            totalCostUsd: 0
        };

        const isKa = lang === 'ka';
        const startTime = Date.now();

        if (!topic || !topic.trim()) {
            throw new Error(isKa ? 'გთხოვთ მიუთითოთ დებატების თემა.' : 'Please provide a debate topic.');
        }

        const effectiveHost = host || {
            modelId: 'deepseek-v4-flash',
            roleKa: 'მიუკერძოებელი მოდერატორი',
            roleEn: 'Impartial Moderator'
        };
        const hostModel = modelRegistry.getModel(effectiveHost.modelId) || { name: effectiveHost.modelId };
        const hostName = effectiveHost.name || hostModel.name || effectiveHost.modelId;
        const hostRole = isKa ? (effectiveHost.roleKa || effectiveHost.role) : (effectiveHost.roleEn || effectiveHost.role);

        const effectivePro = pro || {
            modelId: 'deepseek-v3.2',
            position: 'PRO',
            roleKa: 'მომხრე / Affirmative',
            roleEn: 'Pro / Affirmative'
        };
        const proModel = modelRegistry.getModel(effectivePro.modelId) || { name: effectivePro.modelId };
        const proName = effectivePro.name || proModel.name || effectivePro.modelId;
        const proRole = isKa ? (effectivePro.roleKa || effectivePro.role) : (effectivePro.roleEn || effectivePro.role);

        const effectiveCon = con || {
            modelId: 'llama-3.3-70b',
            position: 'CON',
            roleKa: 'ოპონენტი / Opposition',
            roleEn: 'Con / Opposition'
        };
        const conModel = modelRegistry.getModel(effectiveCon.modelId) || { name: effectiveCon.modelId };
        const conName = effectiveCon.name || conModel.name || effectiveCon.modelId;
        const conRole = isKa ? (effectiveCon.roleKa || effectiveCon.role) : (effectiveCon.roleEn || effectiveCon.role);

        try {
            // ==========================================
            // PHASE 1: HOST INTRODUCTION
            // ==========================================
            this.state.phase = 'intro';
            onPhaseChange({
                phase: 'intro',
                statusText: isKa ? 'ფაზა 1: მოდერატორის შესავალი და სადებატო კითხვები...' : 'Phase 1: Host Introduction & Core Questions...'
            });

            const introPrompt = ModePrompts.getDebateHostIntroPrompt({
                topic,
                debaters: [
                    { name: proName, position: 'PRO' },
                    { name: conName, position: 'CON' }
                ],
                context,
                lang
            });

            const hostIntro = await this._executeTurn({
                modelId: effectiveHost.modelId,
                speakerName: hostName,
                position: 'HOST',
                role: hostRole,
                prompt: introPrompt,
                userPrompt: isKa 
                    ? `გახსენით დებატები თემაზე: "${topic}". ჩამოაყალიბეთ 3 საკვანძო კითხვა და მოუწოდეთ მხარეებს სიტყვისკენ.` 
                    : `Open the debate on topic: "${topic}". Frame 3 core questions and invite opening statements.`,
                webSearch,
                onTurnStart,
                onTurnChunk,
                onTurnThinking,
                onTurnDone
            });

            if (this.isCancelled) return null;

            // ==========================================
            // PHASE 2..N: ADVERSARIAL DEBATE ROUNDS
            // ==========================================
            let lastProText = '';
            let lastConText = '';

            for (let round = 1; round <= rounds; round++) {
                if (this.isCancelled) return null;
                this.state.currentRound = round;

                const isFirstRound = round === 1;
                const isFinalRound = round === rounds;

                let roundLabelKa = `რაუნდი ${round} / ${rounds}: პოზიციების დაცვა და პირველი დაპირისპირება...`;
                let roundLabelEn = `Round ${round} of ${rounds}: Opening Clash & Arguments...`;
                if (!isFirstRound) {
                    roundLabelKa = isFinalRound 
                        ? `რაუნდი ${round} / ${rounds}: შემაჯამებელი რეპლიკები და დასკვნითი პაექრობა...` 
                        : `რაუნდი ${round} / ${rounds}: მწვავე რეპლიკები და კონტრარგუმენტები...`;
                    roundLabelEn = isFinalRound 
                        ? `Round ${round} of ${rounds}: Final Rebuttals & Closing Clash...` 
                        : `Round ${round} of ${rounds}: Rebuttals & Counter-arguments...`;
                }

                this.state.phase = `round_${round}`;
                onPhaseChange({
                    phase: `round_${round}`,
                    statusText: isKa ? roundLabelKa : roundLabelEn
                });

                // Check for user intervention before PRO turn
                let proInterventionContext = '';
                if (this.userInjections.length > 0) {
                    const latest = this.userInjections.shift();
                    proInterventionContext = isKa 
                        ? `\n\n[მაყურებლის / მომხმარებლის კითხვა-ჩარევა]: "${latest}"\n(აუცილებლად უპასუხეთ ამ კითხვასაც თქვენი პოზიციიდან გამომდინარე!)` 
                        : `\n\n[Audience / User Question]: "${latest}"\n(Directly address this question from your stance!)`;
                }

                // PRO Turn
                let proPrompt;
                let proUserPrompt;

                if (isFirstRound) {
                    proPrompt = ModePrompts.getDebateOpeningPrompt({
                        topic,
                        position: 'PRO',
                        role: proRole,
                        context,
                        lang
                    });
                    proUserPrompt = (isKa 
                        ? `წარმოადგინეთ თქვენი მთავარი პოზიცია და უძლიერესი არგუმენტები თემაზე: "${topic}".` 
                        : `Deliver your core affirmative thesis and strongest arguments on: "${topic}".`) + proInterventionContext;
                } else {
                    proPrompt = ModePrompts.getDebateRebuttalPrompt({
                        topic,
                        position: 'PRO',
                        role: proRole,
                        opponentName: conName,
                        opponentArgument: lastConText,
                        round,
                        totalRounds: rounds,
                        context,
                        lang
                    });
                    proUserPrompt = (isKa 
                        ? `უპასუხეთ ოპონენტის (${conName}) არგუმენტს და გაამყარეთ თქვენი პოზიცია.` 
                        : `Dismantle the opponent's (${conName}) argument and defend your thesis.`) + proInterventionContext;
                }

                const proTurn = await this._executeTurn({
                    modelId: effectivePro.modelId,
                    speakerName: proName,
                    position: 'PRO',
                    role: proRole,
                    prompt: proPrompt,
                    userPrompt: proUserPrompt,
                    webSearch,
                    onTurnStart,
                    onTurnChunk,
                    onTurnThinking,
                    onTurnDone
                });

                if (this.isCancelled) return null;
                lastProText = proTurn?.content || lastProText;

                // Check for user intervention before CON turn
                let conInterventionContext = '';
                if (this.userInjections.length > 0) {
                    const latest = this.userInjections.shift();
                    conInterventionContext = isKa 
                        ? `\n\n[მაყურებლის / მომხმარებლის კითხვა-ჩარევა]: "${latest}"\n(აუცილებლად უპასუხეთ ამ კითხვასაც თქვენი პოზიციიდან გამომდინარე!)` 
                        : `\n\n[Audience / User Question]: "${latest}"\n(Directly address this question from your stance!)`;
                }

                // CON Turn
                let conPrompt;
                let conUserPrompt;

                if (isFirstRound) {
                    conPrompt = ModePrompts.getDebateOpeningPrompt({
                        topic,
                        position: 'CON',
                        role: conRole,
                        context,
                        lang
                    });
                    conUserPrompt = isKa 
                        ? `უპასუხეთ მომხრის (${proName}) მიერ ახლახან გაჟღერებულ არგუმენტებს და დაიცავით ოპოზიციის პოზიცია:\n"${lastProText.substring(0, 1200)}"` 
                        : `Directly counter Pro's (${proName}) opening arguments and establish the opposition stance:\n"${lastProText.substring(0, 1200)}"`;
                    conUserPrompt += conInterventionContext;
                } else {
                    conPrompt = ModePrompts.getDebateRebuttalPrompt({
                        topic,
                        position: 'CON',
                        role: conRole,
                        opponentName: proName,
                        opponentArgument: lastProText,
                        round,
                        totalRounds: rounds,
                        context,
                        lang
                    });
                    conUserPrompt = (isKa 
                        ? `უპასუხეთ მომხრის (${proName}) ბოლო რეპლიკას და მიუთითეთ მის სუსტ წერტილებზე.` 
                        : `Counter Pro's (${proName}) latest rebuttal and expose their weaknesses.`) + conInterventionContext;
                }

                const conTurn = await this._executeTurn({
                    modelId: effectiveCon.modelId,
                    speakerName: conName,
                    position: 'CON',
                    role: conRole,
                    prompt: conPrompt,
                    userPrompt: conUserPrompt,
                    webSearch,
                    onTurnStart,
                    onTurnChunk,
                    onTurnThinking,
                    onTurnDone
                });

                if (this.isCancelled) return null;
                lastConText = conTurn?.content || lastConText;
            }

            // ==========================================
            // PHASE FINAL: HOST FINAL SUMMARY & VERDICT
            // ==========================================
            this.state.phase = 'summary';
            onPhaseChange({
                phase: 'summary',
                statusText: isKa ? 'შემაჯამებელი ვერდიქტი: მოდერატორის მიუკერძოებელი სინთეზი...' : 'Final Verdict: Host Synthesis & Evaluation...'
            });

            const summaryPrompt = ModePrompts.getDebateHostSummaryPrompt({
                topic,
                transcript: this.transcript,
                debaters: [
                    { name: proName, position: 'PRO' },
                    { name: conName, position: 'CON' }
                ],
                lang
            });

            const hostSummary = await this._executeTurn({
                modelId: effectiveHost.modelId,
                speakerName: hostName,
                position: 'HOST',
                role: hostRole,
                prompt: summaryPrompt,
                userPrompt: isKa 
                    ? `შეაჯამეთ დებატები თემაზე: "${topic}". გააანალიზეთ ორივე მხარის არგუმენტები და გააკეთეთ მიუკერძოებელი სინთეზი.` 
                    : `Synthesize the debate on: "${topic}". Evaluate both sides rigorously and provide an objective verdict.`,
                webSearch: false,
                onTurnStart,
                onTurnChunk,
                onTurnThinking,
                onTurnDone
            });

            this.state.phase = 'completed';
            onPhaseChange({
                phase: 'completed',
                statusText: isKa ? 'დებატები წარმატებით დასრულდა!' : 'Debate completed!'
            });

            const sessionData = {
                topic,
                host: { name: hostName, modelId: effectiveHost.modelId, role: hostRole },
                pro: { name: proName, modelId: effectivePro.modelId, role: proRole },
                con: { name: conName, modelId: effectiveCon.modelId, role: conRole },
                rounds,
                transcript: this.transcript,
                summary: hostSummary?.content || '',
                totalTokens: this.state.totalTokens,
                totalCostUsd: this.state.totalCostUsd,
                durationMs: Date.now() - startTime
            };

            onComplete(sessionData);
            return sessionData;

        } catch (err) {
            console.error('[DebateEngine] Critical debate error:', err);
            onError(err);
            throw err;
        }
    }
}

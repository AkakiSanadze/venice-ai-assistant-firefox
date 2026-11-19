/**
 * src/modes/council-engine.js
 * High-performance orchestrator for AI Council (კონსილიუმი).
 * Coordinates parallel expert assessments, live thinking stream capture, and Chairman synthesis.
 */

import { VeniceAPI } from '../api/venice.js';
import { ModePrompts } from './prompts.js';
import { modelRegistry } from '../models/registry.js';
import { getLanguage } from '../i18n/translations.js';
import { estimateTokens, calculateCostBreakdown } from '../utils/tokens.js';

export class CouncilEngine {
    constructor() {
        this.activeApis = [];
        this.isCancelled = false;
    }

    cancel() {
        this.isCancelled = true;
        for (const api of this.activeApis) {
            try {
                api.stopStream();
            } catch (e) {
                // ignore
            }
        }
        this.activeApis = [];
    }

    /**
     * Run a full AI Council session
     */
    async runSession({
        topic = '',
        members = [],
        chairman = null,
        context = '',
        webSearch = false,
        lang = getLanguage(),
        onStageChange = () => {},
        onMemberStart = () => {},
        onMemberChunk = () => {},
        onMemberThinking = () => {},
        onMemberDone = () => {},
        onChairmanStart = () => {},
        onChairmanChunk = () => {},
        onChairmanThinking = () => {},
        onChairmanDone = () => {},
        onError = () => {}
    }) {
        this.isCancelled = false;
        this.activeApis = [];

        const isKa = lang === 'ka';
        const startTime = Date.now();

        // 1. Validate inputs
        if (!topic || !topic.trim()) {
            throw new Error(isKa ? 'გთხოვთ მიუთითოთ კონსილიუმის თემა.' : 'Please provide a council topic.');
        }

        if (!members || members.length < 2) {
            throw new Error(isKa ? 'კონსილიუმისთვის საჭიროა მინიმუმ 2 წევრი.' : 'Council requires at least 2 members.');
        }

        const effectiveChairman = chairman || {
            modelId: 'deepseek-v3.2',
            roleKa: 'კონსილიუმის თავმჯდომარე',
            roleEn: 'Council Chairman'
        };

        const memberResponses = [];
        let totalCostUsd = 0;
        let totalTokens = 0;
        let totalPromptTokens = 0;
        let totalCompletionTokens = 0;

        // 2. STAGE 1: Parallel Expert Deliberation
        onStageChange('experts', isKa ? 'ეტაპი 1: დამოუკიდებელი ექსპერტიზა (პარალელური მსჯელობა)...' : 'Stage 1: Independent Expert Assessments...');

        const memberPromises = members.map(async (member, index) => {
            if (this.isCancelled) return null;

            const memberModel = modelRegistry.getModel(member.modelId) || { name: member.modelId };
            const memberRole = isKa ? (member.roleKa || member.role) : (member.roleEn || member.role);
            const memberName = member.name || memberModel.name || member.modelId;

            onMemberStart(index, {
                modelId: member.modelId,
                name: memberName,
                role: memberRole
            });

            const prompt = ModePrompts.getCouncilMemberPrompt({
                topic,
                role: memberRole,
                context,
                lang
            });

            const api = new VeniceAPI();
            this.activeApis.push(api);

            return new Promise((resolve) => {
                let memberContent = '';
                let memberThinking = '';
                let memberUsage = null;
                let memberCost = null;

                api.streamChat({
                    model: member.modelId,
                    messages: [
                        { role: 'user', content: topic }
                    ],
                    systemPrompt: prompt,
                    webSearch,
                    onChunk: (delta, full) => {
                        memberContent = full;
                        onMemberChunk(index, delta, full);
                    },
                    onThinking: (thinking) => {
                        memberThinking = thinking;
                        onMemberThinking(index, thinking);
                    },
                    onDone: (data) => {
                        if (data.cancelled || this.isCancelled) return resolve(null);
                        memberUsage = data.usage;
                        memberCost = data.cost;

                        const promptTokens = data.usage?.prompt_tokens || estimateTokens(prompt + topic);
                        const completionTokens = data.usage?.completion_tokens || estimateTokens(memberContent + memberThinking);
                        const breakdown = calculateCostBreakdown(
                            member.modelId,
                            promptTokens,
                            completionTokens,
                            memberCost,
                            0,
                            { hasWebSearch: webSearch }
                        );

                        const result = {
                            modelId: member.modelId,
                            modelName: memberName,
                            role: memberRole,
                            content: memberContent,
                            thinking: memberThinking,
                            citations: data.citations || [],
                            promptTokens,
                            completionTokens,
                            tokens: promptTokens + completionTokens,
                            costUsd: breakdown.totalCost,
                            durationMs: data.durationMs || 0
                        };

                        onMemberDone(index, result);
                        resolve(result);
                    },
                    onError: (err) => {
                        console.error(`[CouncilEngine] Member ${memberName} error:`, err);
                        const errResult = {
                            modelId: member.modelId,
                            modelName: memberName,
                            role: memberRole,
                            content: isKa ? `⚠️ შეცდომა პასუხის მიღებისას: ${err.message}` : `⚠️ Error receiving response: ${err.message}`,
                            thinking: '',
                            tokens: 0,
                            costUsd: 0,
                            error: err.message
                        };
                        onMemberDone(index, errResult);
                        resolve(errResult);
                    }
                });
            });
        });

        const settledResults = await Promise.all(memberPromises);
        if (this.isCancelled) return null;

        for (const res of settledResults) {
            if (res) {
                memberResponses.push(res);
                totalCostUsd += (res.costUsd || 0);
                totalTokens += (res.tokens || 0);
                totalPromptTokens += (res.promptTokens || 0);
                totalCompletionTokens += (res.completionTokens || 0);
            }
        }

        // 3. STAGE 2: Chairman Synthesis
        onStageChange('chairman', isKa ? 'ეტაპი 2: თავმჯდომარის სინთეზი და საბოლოო ვერდიქტი...' : 'Stage 2: Chairman Synthesis & Final Verdict...');

        const chairmanModel = modelRegistry.getModel(effectiveChairman.modelId) || { name: effectiveChairman.modelId };
        const chairmanRole = isKa ? (effectiveChairman.roleKa || effectiveChairman.role) : (effectiveChairman.roleEn || effectiveChairman.role);
        const chairmanName = effectiveChairman.name || chairmanModel.name || effectiveChairman.modelId;

        onChairmanStart({
            modelId: effectiveChairman.modelId,
            name: chairmanName,
            role: chairmanRole
        });

        const chairmanPrompt = ModePrompts.getCouncilChairmanPrompt({
            topic,
            memberResponses,
            context,
            lang
        });

        const chairmanApi = new VeniceAPI();
        this.activeApis.push(chairmanApi);

        const chairmanResult = await new Promise((resolve) => {
            let chairmanContent = '';
            let chairmanThinking = '';
            let chairmanUsage = null;
            let chairmanCost = null;

            chairmanApi.streamChat({
                model: effectiveChairman.modelId,
                messages: [
                    { role: 'user', content: isKa ? 'გთხოვთ შეაჯამოთ კონსილიუმის წევრების პოზიციები და წარმოადგინოთ საბოლოო ვერდიქტი.' : 'Please synthesize the council members’ assessments and present your definitive verdict.' }
                ],
                systemPrompt: chairmanPrompt,
                webSearch: false, // Chairman synthesizes members' data
                onChunk: (delta, full) => {
                    chairmanContent = full;
                    onChairmanChunk(delta, full);
                },
                onThinking: (thinking) => {
                    chairmanThinking = thinking;
                    onChairmanThinking(thinking);
                },
                onDone: (data) => {
                    if (data.cancelled || this.isCancelled) return resolve(null);
                    chairmanUsage = data.usage;
                    chairmanCost = data.cost;

                    const promptTokens = data.usage?.prompt_tokens || estimateTokens(chairmanPrompt);
                    const completionTokens = data.usage?.completion_tokens || estimateTokens(chairmanContent + chairmanThinking);
                    const breakdown = calculateCostBreakdown(
                        effectiveChairman.modelId,
                        promptTokens,
                        completionTokens,
                        chairmanCost,
                        0,
                        { hasWebSearch: false }
                    );

                    const result = {
                        modelId: effectiveChairman.modelId,
                        modelName: chairmanName,
                        role: chairmanRole,
                        content: chairmanContent,
                        thinking: chairmanThinking,
                        promptTokens,
                        completionTokens,
                        tokens: promptTokens + completionTokens,
                        costUsd: breakdown.totalCost,
                        durationMs: data.durationMs || 0
                    };

                    onChairmanDone(result);
                    resolve(result);
                },
                onError: (err) => {
                    console.error('[CouncilEngine] Chairman error:', err);
                    const errResult = {
                        modelId: effectiveChairman.modelId,
                        modelName: chairmanName,
                        role: chairmanRole,
                        content: isKa ? `⚠️ თავმჯდომარის შეცდომა: ${err.message}` : `⚠️ Chairman error: ${err.message}`,
                        thinking: '',
                        tokens: 0,
                        costUsd: 0,
                        error: err.message
                    };
                    onChairmanDone(errResult);
                    resolve(errResult);
                }
            });
        });

        if (this.isCancelled || !chairmanResult) return null;

        totalCostUsd += (chairmanResult.costUsd || 0);
        totalTokens += (chairmanResult.tokens || 0);
        totalPromptTokens += (chairmanResult.promptTokens || 0);
        totalCompletionTokens += (chairmanResult.completionTokens || 0);

        onStageChange('completed', isKa ? 'კონსილიუმი წარმატებით დასრულდა!' : 'Council session completed!');

        return {
            topic,
            context,
            members: memberResponses,
            chairman: chairmanResult,
            promptTokens: totalPromptTokens,
            completionTokens: totalCompletionTokens,
            totalTokens,
            totalCostUsd,
            durationMs: Date.now() - startTime
        };
    }
}

import { describe, it, expect } from 'vitest';
import { getExtraTrackCountsByModule, getExtraTrackQuestions, getPlayableQuestionBank } from '@/lib/server/questionBank';
import { getBestTkpOption, isPlayableQuestion } from '@/lib/gameLogic';
import { evaluateReviewEntry, parseExplanationSections } from '@/lib/studyReview';
import { STUDY_MATERIALS, matchModuleQuestions } from '@/lib/studyMaterials';

describe('Multi-Track Expansion — PPPK (1-4), Psikotes SKB, & Kedinasan', () => {
  const skd = getPlayableQuestionBank();
  const extra = getExtraTrackQuestions();
  const counts = getExtraTrackCountsByModule();

  it('contains expected clean question counts per active extended track without colliding with SKD', () => {
    expect(extra).toHaveLength(285);
    expect(counts).toEqual({
      'pppk-manajerial': 20,
      'pppk-sosiokultural': 20,
      'pppk-wawancara': 20,
      'pppk-teknis-pendidikan': 20,
      'pppk-teknis-kesehatan': 20,
      'pppk-teknis-administrasi': 20,
      'skb-psikotes': 25,
      'skb-matstat': 20,
      'skb-komputer': 20,
      'skb-hayat': 20,
      'skb-sosbud': 20,
      'stan-tpa': 20,
      'stan-tbi': 20,
      'stis-math': 20,
    });

    const skdIds = new Set(skd.map((q) => q.id));
    const skdStems = new Set(skd.map((q) => q.pertanyaan.trim().toLowerCase()));

    for (const q of extra) {
      expect(isPlayableQuestion(q)).toBe(true);
      expect(skdIds.has(q.id), `Bentrok ID dengan SKD: ${q.id}`).toBe(false);
      expect(skdStems.has(q.pertanyaan.trim().toLowerCase()), `Bentrok stem dengan SKD: ${q.id}`).toBe(false);
      expect(parseExplanationSections(q.pembahasan).length, `Pembahasan tidak terstruktur: ${q.id}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('evaluates PPPK 1-4 options accurately on A-D without expecting option E or score 5', () => {
    const pppkQuestions = extra.filter((q) => q.examTrack === 'pppk' && q.scoreScale === '1-4');
    expect(pppkQuestions).toHaveLength(60);

    for (const q of pppkQuestions) {
      expect(q.scoreScale).toBe('1-4');
      expect(q.pilihan.E).toBe('');
      const scores = ['A', 'B', 'C', 'D'].map((k) => q.tkpScores?.[k as 'A' | 'B' | 'C' | 'D']);
      expect([...scores].sort()).toEqual([1, 2, 3, 4]);

      const bestKey = getBestTkpOption(q);
      expect(bestKey).toBe(q.jawaban);

      const score4Key = (['A', 'B', 'C', 'D'] as const).find((k) => q.tkpScores?.[k] === 4)!;
      const score3Key = (['A', 'B', 'C', 'D'] as const).find((k) => q.tkpScores?.[k] === 3)!;

      const evalBest = evaluateReviewEntry({ uid: q.id, number: 1, question: q, chosen: score4Key });
      expect(evalBest.status).toBe('perfect');
      expect(evalBest.bestTkpScore).toBe(4);
      expect(evalBest.tkpScore).toBe(4);

      const evalSub = evaluateReviewEntry({ uid: q.id, number: 2, question: q, chosen: score3Key });
      expect(evalSub.status).toBe('suboptimal');
      expect(evalSub.bestTkpScore).toBe(4);
      expect(evalSub.tkpScore).toBe(3);
    }
  });

  it('matches extended study material modules purely to their track questions', () => {
    const combined = [...skd, ...extra];
    const extendedMats = STUDY_MATERIALS.filter((m) => Boolean(m.moduleSlug));
    expect(extendedMats).toHaveLength(14);

    for (const mod of extendedMats) {
      const matched = matchModuleQuestions(mod, combined);
      expect(matched.length, `Materi ${mod.id} tidak punya soal`).toBeGreaterThanOrEqual(20);
      expect(matched.every((q) => q.moduleSlug === mod.moduleSlug)).toBe(true);
    }

    const skdMats = STUDY_MATERIALS.filter((m) => !m.moduleSlug);
    for (const mod of skdMats) {
      const matched = matchModuleQuestions(mod, combined);
      expect(matched.every((q) => !q.moduleSlug)).toBe(true);
    }
  });
});

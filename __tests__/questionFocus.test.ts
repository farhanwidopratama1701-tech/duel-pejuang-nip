import { describe, it, expect } from 'vitest';
import questionsData from '@/data/questions.json';
import { formatSubkategori, isPlayableQuestion, shuffleQuestions } from '@/lib/gameLogic';
import { selectExamQuestionsFromServer, getPlayableQuestionBank } from '@/lib/server/questionBank';
import { classifySubtopicToBlueprint } from '@/lib/tryoutLogic';
import type { Question } from '@/lib/types';

const allQuestions = questionsData as Question[];
const playable = allQuestions.filter(isPlayableQuestion);

describe('Tryout BKN Blueprint & Arena Mabar Question Selection', () => {
  it('guarantees unique 1-2-3-4-5 TKP scores across all 2,672 TKP questions', () => {
    const tkpItems = allQuestions.filter((q) => q.kategori === 'TKP');
    expect(tkpItems.length).toBe(2672);
    for (const q of tkpItems) {
      expect(q.tkpScores).not.toBeNull();
      const sorted = Object.values(q.tkpScores!).sort((a, b) => a - b);
      expect(sorted, `TKP skor kembar pada ${q.id}`).toEqual([1, 2, 3, 4, 5]);
    }
  });

  it('produces stratified BKN kisi-kisi proportions in Full Tryout (110)', () => {
    const { selected } = selectExamQuestionsFromServer(new Set(), 'full');
    expect(selected).toHaveLength(110);

    const twkClusters = new Set(
      selected.filter((q) => q.kategori === 'TWK').map((q) => classifySubtopicToBlueprint('TWK', q.subkategori))
    );
    expect(twkClusters.has('twk_pilar')).toBe(true);
    expect(twkClusters.has('twk_integritas')).toBe(true);
    expect(twkClusters.has('twk_bahasa')).toBe(true);

    const tiuItems = selected.filter((q) => q.kategori === 'TIU');
    const figuralCount = tiuItems.filter((q) => /figural/i.test(q.subkategori)).length;
    const verbalCount = tiuItems.filter((q) => classifySubtopicToBlueprint('TIU', q.subkategori) === 'tiu_verbal').length;
    const numerikCount = tiuItems.filter((q) => classifySubtopicToBlueprint('TIU', q.subkategori) === 'tiu_numerik').length;
    const availableFigural = getPlayableQuestionBank().filter((q) => q.kategori === 'TIU' && /figural/i.test(q.subkategori)).length;
    expect(figuralCount).toBeGreaterThanOrEqual(Math.min(4, availableFigural));
    expect(verbalCount).toBeGreaterThanOrEqual(8);
    expect(numerikCount).toBeGreaterThanOrEqual(10);

    const tkpClusters = new Set(
      selected.filter((q) => q.kategori === 'TKP').map((q) => classifySubtopicToBlueprint('TKP', q.subkategori))
    );
    expect(tkpClusters.size).toBe(3);
  }, 15_000);

  it('prioritizes focused source questions and fills the category quota when needed', () => {
    const tiuFigural = selectExamQuestionsFromServer(new Set(), 'tiu', 'tiu_figural').selected;
    expect(tiuFigural).toHaveLength(35);
    expect(tiuFigural.every((q) => q.kategori === 'TIU')).toBe(true);
    const available = getPlayableQuestionBank().filter((q) => q.kategori === 'TIU' && /figural/i.test(q.subkategori)).length;
    expect(tiuFigural.filter((q) => /figural/i.test(q.subkategori))).toHaveLength(Math.min(35, available));

    const twkPilar = selectExamQuestionsFromServer(new Set(), 'twk', 'twk_pilar').selected;
    expect(twkPilar).toHaveLength(30);
    expect(
      twkPilar.every((q) => classifySubtopicToBlueprint('TWK', q.subkategori) === 'twk_pilar')
    ).toBe(true);

    const tkpPelayanan = selectExamQuestionsFromServer(new Set(), 'tkp', 'tkp_pelayanan').selected;
    expect(tkpPelayanan).toHaveLength(45);
    expect(
      tkpPelayanan.every((q) => classifySubtopicToBlueprint('TKP', q.subkategori) === 'tkp_pelayanan')
    ).toBe(true);
  });

  it('selects balanced interleave, focus filters, and anti-repeat order for Arena Mabar', () => {
    const mixedOrder = shuffleQuestions(playable, undefined, { focus: 'all' });
    expect(mixedOrder).toHaveLength(25);
    const mixedKats = new Set(mixedOrder.map((idx) => playable[idx].kategori));
    expect(mixedKats).toEqual(new Set(['TWK', 'TIU', 'TKP']));

    const tiuOrder = shuffleQuestions(playable, undefined, { focus: 'tiu' });
    expect(tiuOrder).toHaveLength(25);
    expect(tiuOrder.every((idx) => playable[idx].kategori === 'TIU')).toBe(true);
    const tiuSubs = new Set(tiuOrder.map((idx) => formatSubkategori(playable[idx].subkategori)));
    expect(tiuSubs.size).toBeGreaterThanOrEqual(4);

    const figuralOrder = shuffleQuestions(playable, undefined, { focus: 'figural' });
    expect(figuralOrder).toHaveLength(25);
    expect(figuralOrder.every((idx) => /figural/i.test(playable[idx].subkategori))).toBe(true);

    const prioritySample = [playable[10].id, playable[20].id];
    const recentIds = figuralOrder.map((idx) => playable[idx].id);
    const nextFigural = shuffleQuestions(playable, prioritySample, { focus: 'review', recentIds });
    expect(playable[nextFigural[0]].id).toBe(prioritySample[0]);
    expect(playable[nextFigural[1]].id).toBe(prioritySample[1]);
    // Recent figural IDs avoided in fresh fill slots while pool has plenty of non-recent items
    expect(nextFigural.slice(2).some((idx) => recentIds.includes(playable[idx].id))).toBe(false);
  });
});

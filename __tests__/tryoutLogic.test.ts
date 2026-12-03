import { describe, it, expect } from 'vitest';
import questionsData from '@/data/questions.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import { hitungHasilSesi, selectQuestionsLocal } from '@/lib/tryoutLogic';
import { MAX_SKOR, PASSING_GRADE, SOAL_COMPOSITION, type TryoutQuestion } from '@/lib/tryoutTypes';

const allPlayableQuestions = (questionsData as TryoutQuestion[]).filter(isPlayableQuestion);

function makeQuestion(id: string, kategori: 'TWK' | 'TIU' | 'TKP'): TryoutQuestion {
  return {
    id,
    kategori,
    subkategori: kategori,
    pertanyaan: `Pertanyaan ${id}`,
    pilihan: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' },
    jawaban: kategori === 'TKP' ? null : 'A',
    pembahasan: 'ok',
    tkpScores: kategori === 'TKP' ? { A: 5, B: 4, C: 3, D: 2, E: 1 } : null,
  };
}

describe('tryoutLogic', () => {
  it('follows official BKN SKD CPNS 110-question specification', () => {
    expect(SOAL_COMPOSITION).toEqual({ TWK: 30, TIU: 35, TKP: 45, TOTAL: 110 });
    expect(MAX_SKOR).toEqual({ TWK: 150, TIU: 175, TKP: 225, TOTAL: 550 });
    expect(PASSING_GRADE).toEqual({ TWK: 65, TIU: 80, TKP: 166 });
  });

  it('selectQuestionsLocal picks 30 TWK + 35 TIU + 45 TKP playable unique questions', () => {
    const selected = selectQuestionsLocal(allPlayableQuestions, 'test-device-uuid');
    expect(selected).toHaveLength(110);
    expect(selected.filter((q) => q.kategori === 'TWK')).toHaveLength(30);
    expect(selected.filter((q) => q.kategori === 'TIU')).toHaveLength(35);
    expect(selected.filter((q) => q.kategori === 'TKP')).toHaveLength(45);

    const uniqueIds = new Set(selected.map((q) => q.id));
    expect(uniqueIds.size).toBe(110);
    for (const q of selected) {
      expect(isPlayableQuestion(q)).toBe(true);
    }
  });

  it('evaluates passing grade thresholds strictly across all 3 pillars', () => {
    const qs: TryoutQuestion[] = [
      ...Array.from({ length: 30 }, (_, i) => makeQuestion(`TWK-${i}`, 'TWK')),
      ...Array.from({ length: 35 }, (_, i) => makeQuestion(`TIU-${i}`, 'TIU')),
      ...Array.from({ length: 45 }, (_, i) => makeQuestion(`TKP-${i}`, 'TKP')),
    ];

    // 13 TWK correct = 65, 16 TIU correct = 80, 34 TKP×5 + 11 TKP×1? Better: 31×5 + 14×1 = 169 >= 166
    const passingAnswers = qs.map((q, idx) => {
      if (q.kategori === 'TWK') {
        return { questionIndex: idx, answer: idx < 13 ? 'A' : 'B', status: 'answered' as const };
      }
      if (q.kategori === 'TIU') {
        const tiuIdx = idx - 30;
        return { questionIndex: idx, answer: tiuIdx < 16 ? 'A' : 'B', status: 'answered' as const };
      }
      const tkpIdx = idx - 65;
      return { questionIndex: idx, answer: tkpIdx < 31 ? 'A' : 'E', status: 'answered' as const };
    });

    const passRes = hitungHasilSesi(qs, passingAnswers, 'Pejuang', 1200, 'SESI-1');
    expect(passRes.skorTWK).toBe(65);
    expect(passRes.skorTIU).toBe(80);
    expect(passRes.skorTKP).toBe(31 * 5 + 14);
    expect(passRes.lulusSemua).toBe(true);

    // Fail TIU by 5 points (15 correct = 75 < 80)
    const failAnswers = passingAnswers.map((slot, idx) =>
      idx === 30 ? { ...slot, answer: 'B' } : slot
    );
    const failRes = hitungHasilSesi(qs, failAnswers, 'Pejuang', 1200, 'SESI-2');
    expect(failRes.skorTIU).toBe(75);
    expect(failRes.lulusTIU).toBe(false);
    expect(failRes.lulusSemua).toBe(false);
  });
});

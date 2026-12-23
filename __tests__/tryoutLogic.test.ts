import { describe, it, expect } from 'vitest';
import questionsData from '@/data/questions.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import {
  evaluateTryoutPassingGrade,
  hitungHasilSesi,
  reconstructTryoutResultFromSesi,
  selectQuestionsLocal,
} from '@/lib/tryoutLogic';
import {
  MAX_SKOR,
  PASSING_GRADE,
  SOAL_COMPOSITION,
  TRYOUT_MODE_INFO,
  type TryoutQuestion,
} from '@/lib/tryoutTypes';

const allPlayableQuestions = (questionsData as TryoutQuestion[]).filter(isPlayableQuestion);

function makeQuestion(id: string, kategori: 'TWK' | 'TIU' | 'TKP', sourceCollection?: string): TryoutQuestion {
  return {
    id,
    kategori,
    subkategori: kategori,
    pertanyaan: `Pertanyaan ${id}`,
    pilihan: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' },
    jawaban: kategori === 'TKP' ? null : 'A',
    pembahasan: 'ok',
    tkpScores: kategori === 'TKP' ? { A: 5, B: 4, C: 3, D: 2, E: 1 } : null,
    sourceCollection,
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

  it('selects per-pillar sources while preserving the 30/35/45 standard order', () => {
    const mixedSources = [
      ...Array.from({ length: 30 }, (_, i) => makeQuestion(`Tegar-TWK-${i}`, 'TWK', 'sahatu-twk')),
      ...Array.from({ length: 35 }, (_, i) => makeQuestion(`Yudi-TIU-${i}`, 'TIU', 'cpns-by-yudi')),
      ...Array.from({ length: 45 }, (_, i) => makeQuestion(`Tegar-TKP-${i}`, 'TKP', 'sahatu-tkp')),
    ];
    const selected = selectQuestionsLocal(mixedSources, 'test-source-mix', 'full', 'all', 'all', {
      TWK: 'tegar',
      TIU: 'yudi',
      TKP: 'tegar',
    });

    expect(selected).toHaveLength(110);
    expect(selected.slice(0, 30).every((q) => q.kategori === 'TWK' && q.sourceCollection === 'sahatu-twk')).toBe(true);
    expect(selected.slice(30, 65).every((q) => q.kategori === 'TIU' && q.sourceCollection === 'cpns-by-yudi')).toBe(true);
    expect(selected.slice(65).every((q) => q.kategori === 'TKP' && q.sourceCollection === 'sahatu-tkp')).toBe(true);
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

  it('selects mini tryout (37) and single-pilar timed drill compositions', () => {
    const mini = selectQuestionsLocal(allPlayableQuestions, 'test-mini-uuid', 'mini');
    expect(mini).toHaveLength(37);
    expect(TRYOUT_MODE_INFO.mini.composition.TOTAL).toBe(mini.length);
    expect(mini.filter((q) => q.kategori === 'TWK')).toHaveLength(10);
    expect(mini.filter((q) => q.kategori === 'TIU')).toHaveLength(12);
    expect(mini.filter((q) => q.kategori === 'TKP')).toHaveLength(15);

    const twkDrill = selectQuestionsLocal(allPlayableQuestions, 'test-twk-uuid', 'twk');
    expect(twkDrill).toHaveLength(30);
    expect(twkDrill.every((q) => q.kategori === 'TWK')).toBe(true);

    const tiuDrill = selectQuestionsLocal(allPlayableQuestions, 'test-tiu-uuid', 'tiu');
    expect(tiuDrill).toHaveLength(35);
    expect(tiuDrill.every((q) => q.kategori === 'TIU')).toBe(true);

    const tkpDrill = selectQuestionsLocal(allPlayableQuestions, 'test-tkp-uuid', 'tkp');
    expect(tkpDrill).toHaveLength(45);
    expect(tkpDrill.every((q) => q.kategori === 'TKP')).toBe(true);
  });

  it('scales passing grade dynamically for umum, cumlaude, and daerah formasi', () => {
    const umumMini = evaluateTryoutPassingGrade({
      skorTWK: 22,
      skorTIU: 27,
      skorTKP: 55,
      countTWK: 10,
      countTIU: 12,
      countTKP: 15,
      formasi: 'umum',
    });
    expect(umumMini.passingGradeTWK).toBe(22);
    expect(umumMini.passingGradeTIU).toBe(27);
    expect(umumMini.passingGradeTKP).toBe(55);
    expect(umumMini.passingGradeTotal).toBeNull();
    expect(umumMini.lulusSemua).toBe(true);

    const cumlaudeFullFailTiu = evaluateTryoutPassingGrade({
      skorTWK: 90,
      skorTIU: 80,
      skorTKP: 180,
      countTWK: 30,
      countTIU: 35,
      countTKP: 45,
      formasi: 'cumlaude',
    });
    expect(cumlaudeFullFailTiu.passingGradeTWK).toBeNull();
    expect(cumlaudeFullFailTiu.passingGradeTIU).toBe(85);
    expect(cumlaudeFullFailTiu.passingGradeTotal).toBe(311);
    expect(cumlaudeFullFailTiu.lulusTWK).toBe(true);
    expect(cumlaudeFullFailTiu.lulusTIU).toBe(false);
    expect(cumlaudeFullFailTiu.lulusSemua).toBe(false);

    const daerahFullPass = evaluateTryoutPassingGrade({
      skorTWK: 50,
      skorTIU: 60,
      skorTKP: 176,
      countTWK: 30,
      countTIU: 35,
      countTKP: 45,
      formasi: 'daerah',
    });
    expect(daerahFullPass.passingGradeTIU).toBe(60);
    expect(daerahFullPass.passingGradeTotal).toBe(286);
    expect(daerahFullPass.lulusSemua).toBe(true);
  });

  it('reconstructs replayable TryoutResult from saved summary metadata', () => {
    const sampleQs = allPlayableQuestions.slice(0, 5);
    const answers = sampleQs.map((q, idx) => ({
      questionIndex: idx,
      answer: q.kategori === 'TKP' ? 'A' : q.jawaban,
      status: 'answered' as const,
    }));
    const rebuilt = reconstructTryoutResultFromSesi(
      {
        id: 'ses-replay-1',
        tanggal: '2026-12-05T10:00:00.000Z',
        skorTotal: 25,
        skorTWK: 25,
        skorTIU: 0,
        skorTKP: 0,
        lulusSemua: true,
        mode: 'twk',
        formasi: 'umum',
        durasiDetik: 145,
        questionIds: sampleQs.map((q) => q.id),
        answers,
      },
      allPlayableQuestions,
      'Farhan'
    );
    expect(rebuilt).not.toBeNull();
    expect(rebuilt?.questions).toHaveLength(5);
    expect(rebuilt?.durasiDetik).toBe(145);
    expect(rebuilt?.tanggal).toBe('2026-12-05T10:00:00.000Z');

    const legacyNull = reconstructTryoutResultFromSesi(
      {
        tanggal: '2026-12-01T10:00:00.000Z',
        skorTotal: 300,
        skorTWK: 80,
        skorTIU: 90,
        skorTKP: 130,
        lulusSemua: false,
      },
      allPlayableQuestions,
      'Farhan'
    );
    expect(legacyNull).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import {
  createMemoryPairs,
  getArcadeCorrectOptions,
  getLocalDateKey,
  LOGIC_PUZZLES,
  selectArcadeQuestions,
} from '../lib/arcadeGames';
import type { Question } from '../lib/types';

function makeQuestion(id: string, answer = 'A'): Question {
  return {
    id,
    kategori: 'TWK',
    subkategori: 'Nasionalisme',
    pertanyaan: `Pertanyaan ${id}`,
    pilihan: { A: 'Jawaban benar', B: 'Jawaban dua', C: 'Jawaban tiga', D: 'Jawaban empat', E: '' },
    jawaban: answer,
    pembahasan: 'Pembahasan singkat.',
    tkpScores: null,
  };
}

describe('arcade games', () => {
  it('only selects unique playable questions with a valid answer', () => {
    const bank = [
      makeQuestion('valid-1'),
      makeQuestion('valid-2', 'B'),
      { ...makeQuestion('invalid'), jawaban: null },
      makeQuestion('valid-1'),
    ];

    const selected = selectArcadeQuestions(bank, 'sprint', '2026-12-13', () => 0);

    expect(selected.map((question) => question.id)).toEqual(['valid-2', 'valid-1']);
  });

  it('keeps the daily question set stable for the same date', () => {
    const bank = Array.from({ length: 20 }, (_, index) => makeQuestion(`q-${index}`));
    const first = selectArcadeQuestions(bank, 'daily', '2026-12-13', () => 0.1);
    const second = selectArcadeQuestions(bank, 'daily', '2026-12-13', () => 0.9);

    expect(first.map((question) => question.id)).toEqual(second.map((question) => question.id));
    expect(first).toHaveLength(10);
  });

  it('accepts high-scoring TKP options and builds matching cards from the best choice', () => {
    const question: Question = {
      ...makeQuestion('tkp'),
      kategori: 'TKP',
      jawaban: null,
      pilihan: { A: 'Pilihan A', B: 'Pilihan B', C: 'Pilihan C', D: 'Pilihan D', E: 'Pilihan E' },
      tkpScores: { A: 5, B: 4, C: 3, D: 2, E: 1 },
    };

    expect(getArcadeCorrectOptions(question)).toEqual(['A', 'B']);
    expect(createMemoryPairs([question])[0]).toMatchObject({
      id: 'tkp',
      answer: 'Pilihan A',
    });
  });

  it('keeps every logic puzzle answer within its options', () => {
    for (const puzzle of LOGIC_PUZZLES) {
      expect(puzzle.options[puzzle.answerIndex]).toBeTruthy();
      expect(puzzle.options).toHaveLength(4);
    }
  });

  it('formats the daily key using local calendar dates', () => {
    expect(getLocalDateKey(new Date(2026, 11, 13, 23, 59))).toBe('2026-12-13');
  });
});

import { describe, expect, it } from 'vitest';
import { createQuestionBankVersion } from '@/lib/questionBankVersion';
import type { Question } from '@/lib/types';

const question: Question = {
  id: 'cache-version-test',
  kategori: 'TIU',
  subkategori: 'Analogi',
  pertanyaan: 'PADI : BERAS = TEBU : ...',
  pilihan: { A: 'Air', B: 'Gula', C: 'Sirup', D: 'Minuman', E: 'Tepung' },
  jawaban: 'B',
  pembahasan: 'Tebu diolah menjadi gula.',
  tkpScores: null,
};

describe('question bank content version', () => {
  it('changes when question content changes without a count change', () => {
    const originalVersion = createQuestionBankVersion([question]);
    const editedVersion = createQuestionBankVersion([
      { ...question, pembahasan: 'Tebu diproses menjadi gula.' },
    ]);

    expect(editedVersion).not.toBe(originalVersion);
  });

  it('is deterministic for identical question content', () => {
    expect(createQuestionBankVersion([question])).toBe(createQuestionBankVersion([question]));
  });
});

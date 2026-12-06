import { describe, it, expect } from 'vitest';
import questionsData from '@/data/questions.json';
import { formatSubkategori } from '@/lib/gameLogic';
import { parseExplanationSections } from '@/lib/studyReview';
import type { Question } from '@/lib/types';

const allQuestions = questionsData as Question[];

describe('Learning audit — subcategories & human-friendly pembahasan', () => {
  it('merges legacy subcategory variants cleanly without breaking acronym rules', () => {
    expect(formatSubkategori('soalcerita')).toBe('Soal Cerita');
    expect(formatSubkategori('Soal Cerita')).toBe('Soal Cerita');
    expect(formatSubkategori('uud1945')).toBe('UUD 1945');
    expect(formatSubkategori('belanegara')).toBe('Bela Negara');
    expect(formatSubkategori('bhineka')).toBe('Bhinneka Tunggal Ika');
    expect(formatSubkategori('bhinneka')).toBe('Bhinneka Tunggal Ika');
    expect(formatSubkategori('numerik_deret')).toBe('Deret Angka');
    expect(formatSubkategori('numerik_aritmatika')).toBe('Berhitung');
    expect(formatSubkategori('pelayanan_publik')).toBe('Pelayanan Publik');
  });

  it('parses every single question explanation into structured learning sections without generic boilerplate', () => {
    expect(allQuestions.length).toBe(1584);

    for (const q of allQuestions) {
      const text = (q.pembahasan || '').trim();
      expect(text.length, `${q.id} terlalu singkat`).toBeGreaterThan(180);
      expect(text, `${q.id} masih memakai template lama`).not.toMatch(
        /paling tepat menjawab persoalan|Opsi lain \([A-E/]+\) tidak sesuai|Opsi pengecoh lainnya \([A-E/]+\) tidak memenuhi/i
      );

      const sections = parseExplanationSections(text);
      expect(sections.length, `${q.id} gagal di-parse ke section terstruktur`).toBeGreaterThanOrEqual(3);
    }
  });
});

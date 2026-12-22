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
    expect(allQuestions.length).toBe(9338);

    const byCategory = { TWK: 0, TIU: 0, TKP: 0 };
    const seenIds = new Set<string>();
    const seenStems = new Set<string>();

    for (const q of allQuestions) {
      expect(seenIds.has(q.id), `ID duplikat: ${q.id}`).toBe(false);
      seenIds.add(q.id);
      byCategory[q.kategori] += 1;

      const normalizedPrompt = q.pertanyaan.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
      // Figural source packs reuse a short prompt while each attached diagram is distinct.
      const normStem = `${normalizedPrompt} ${q.imageSrc ?? ''}`;
      if (!q.source) {
        expect(seenStems.has(normStem), `Stem duplikat pada ${q.id}`).toBe(false);
        seenStems.add(normStem);
      }

      const distinctOpts = new Set(Object.values(q.pilihan).map((v) => v.trim()));
      if (distinctOpts.size < 5) {
        expect(distinctOpts.size, `Terlalu banyak opsi kembar pada ${q.id}`).toBe(4);
        expect(q.sourceNote, `Opsi kembar pada ${q.id} perlu catatan sumber`).toMatch(/identik|duplikat/i);
      }

      const text = (q.pembahasan || '').trim();
      if (q.source?.collectionId) {
        expect(q.source.questionPages.length, `${q.id} kehilangan halaman sumber soal`).toBeGreaterThan(0);
        expect(q.source.explanationPages.length, `${q.id} kehilangan halaman sumber pembahasan`).toBeGreaterThan(0);
        expect(text.length, `${q.id} tidak memiliki pembahasan sumber`).toBeGreaterThan(0);
        continue;
      }

      expect(text.length, `${q.id} terlalu singkat`).toBeGreaterThan(180);
      expect(text, `${q.id} masih memakai template lama`).not.toMatch(
        /paling tepat menjawab persoalan|Opsi lain \([A-E/]+\) tidak sesuai|Opsi pengecoh lainnya \([A-E/]+\) tidak memenuhi/i
      );

      const sections = parseExplanationSections(text);
      expect(sections.length, `${q.id} gagal di-parse ke section terstruktur`).toBeGreaterThanOrEqual(3);
    }

    expect(byCategory).toEqual({ TWK: 2623, TIU: 4043, TKP: 2672 });
  }, 15_000);
});

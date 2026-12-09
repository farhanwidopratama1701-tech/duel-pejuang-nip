import { describe, it, expect } from 'vitest';
import questionsData from '@/data/questions.json';
import { formatSubkategori, isPlayableQuestion } from '@/lib/gameLogic';
import { getTryoutAkbarSchedule, isValidAkbarEditionKey, selectAkbarExamQuestions } from '@/lib/tryoutAkbar';
import { STRATEGY_GUIDES } from '@/lib/strategyGuides';
import type { Question } from '@/lib/types';

const playable = (questionsData as Question[]).filter(isPlayableQuestion);

describe('P2 Growth Loop — Tryout Akbar Mingguan & Panduan Strategi SKD', () => {
  it('generates identical 110-question packet for same weekly Akbar edition seed and diverges across weeks', () => {
    const editionA = 'akbar-2026-W50';
    const editionB = 'akbar-2026-W51';
    expect(isValidAkbarEditionKey(editionA)).toBe(true);
    expect(isValidAkbarEditionKey('invalid')).toBe(false);

    const run1 = selectAkbarExamQuestions(playable, editionA);
    const run2 = selectAkbarExamQuestions([...playable].reverse(), editionA);
    const nextWeek = selectAkbarExamQuestions(playable, editionB);

    expect(run1).toHaveLength(110);
    expect(run1.filter((q) => q.kategori === 'TWK')).toHaveLength(30);
    expect(run1.filter((q) => q.kategori === 'TIU')).toHaveLength(35);
    expect(run1.filter((q) => q.kategori === 'TKP')).toHaveLength(45);

    expect(run1.map((q) => q.id)).toEqual(run2.map((q) => q.id));
    expect(run1.map((q) => q.id)).not.toEqual(nextWeek.map((q) => q.id));
  });

  it('calculates WIB weekend window state accurately for Saturday active vs weekday warmup', () => {
    // Saturday 2026-12-12 10:00 WIB (03:00 UTC) -> open!
    const satWibMs = Date.UTC(2026, 11, 12, 3, 0, 0);
    const satInfo = getTryoutAkbarSchedule(satWibMs);
    expect(satInfo.isWeekendWindowOpen).toBe(true);
    expect(isValidAkbarEditionKey(satInfo.editionKey)).toBe(true);
    expect(satInfo.countdownText).toContain('Berakhir');

    // Wednesday 2026-12-09 10:00 WIB (03:00 UTC) -> warmup countdown!
    const wedWibMs = Date.UTC(2026, 11, 9, 3, 0, 0);
    const wedInfo = getTryoutAkbarSchedule(wedWibMs);
    expect(wedInfo.isWeekendWindowOpen).toBe(false);
    expect(wedInfo.countdownText).toContain('Sesi Akbar');
  });

  it('keeps all 6 SEO Strategy Guides clean under unslop-seo rules and backed by live questions', () => {
    expect(STRATEGY_GUIDES).toHaveLength(6);
    const seenSlugs = new Set<string>();
    const slopPattern = /[\u2013\u2014\u201c\u201d\u2018\u2019]|delve|pivotal|landscape|game-changing|seamless/i;

    for (const g of STRATEGY_GUIDES) {
      expect(seenSlugs.has(g.slug)).toBe(false);
      seenSlugs.add(g.slug);
      expect(g.metaTitle.length, `Meta title > 60 pada ${g.slug}`).toBeLessThanOrEqual(60);
      expect(g.table.rows.length).toBeGreaterThanOrEqual(3);
      expect(g.sections.length).toBeGreaterThanOrEqual(2);
      expect(g.faqs.length).toBeGreaterThanOrEqual(1);

      const allText = [
        g.title,
        g.leadAnswer,
        ...g.sections.flatMap((s) => [s.heading, s.directAnswer, ...s.bullets]),
        ...g.faqs.flatMap((f) => [f.q, f.a]),
      ].join(' ');
      expect(allText, `Slop punctuation/phrase pada ${g.slug}`).not.toMatch(slopPattern);

      const matchedSample = playable.filter(
        (q) =>
          q.kategori === g.kategori &&
          formatSubkategori(q.subkategori).toLowerCase() === g.targetSubcategory.toLowerCase()
      );
      expect(matchedSample.length, `Tidak ada soal untuk ${g.slug}`).toBeGreaterThan(0);
    }
  });
});

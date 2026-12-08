import { describe, it, expect } from 'vitest';
import {
  ALL_STUDY_CATALOG_CARDS,
  STUDY_TRACK_GROUPS,
  countQuestionsForCard,
} from '@/lib/studyCatalog';
import {
  getPlayableQuestionBank,
  getPlayableQuestionsByPack,
  getQuestionBankManifest,
} from '@/lib/server/questionBank';

describe('Ruang Belajar 2.0 catalog & sharded question bank', () => {
  it('exposes both active SKD CPNS tracks and transparent coming-soon CASN tracks', () => {
    const slugs = new Set(ALL_STUDY_CATALOG_CARDS.map((c) => c.slug));
    expect(slugs.size).toBe(ALL_STUDY_CATALOG_CARDS.length);

    const tracks = new Set(STUDY_TRACK_GROUPS.map((g) => g.track));
    expect(tracks.has('skd-cpns')).toBe(true);
    expect(tracks.has('kedinasan')).toBe(true);
    expect(tracks.has('pppk')).toBe(true);
    expect(tracks.has('psikotes-skb')).toBe(true);

    const activeCards = ALL_STUDY_CATALOG_CARDS.filter((c) => c.status === 'active');
    expect(activeCards.map((c) => c.slug)).toEqual(['tiu', 'twk', 'tkp']);

    const comingSoonCards = ALL_STUDY_CATALOG_CARDS.filter((c) => c.status === 'coming_soon');
    expect(comingSoonCards.length).toBeGreaterThanOrEqual(10);
  });

  it('computes accurate question counts for active cards and shards 5.000 items cleanly by pack', () => {
    const playable = getPlayableQuestionBank();
    const manifest = getQuestionBankManifest();

    expect(playable.length).toBe(5000);
    expect(manifest.total).toBe(5000);
    expect(manifest.counts).toEqual({ TWK: 1365, TIU: 1600, TKP: 2035 });

    const twkPack = getPlayableQuestionsByPack('twk');
    const tiuPack = getPlayableQuestionsByPack('tiu');
    const tkpPack = getPlayableQuestionsByPack('tkp');

    expect(twkPack.length).toBe(1365);
    expect(tiuPack.length).toBe(1600);
    expect(tkpPack.length).toBe(2035);
    expect(twkPack.length + tiuPack.length + tkpPack.length).toBe(playable.length);

    const tiuCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'tiu')!;
    const twkCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'twk')!;
    const tkpCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'tkp')!;
    const stanCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'stan-tpa')!;

    expect(countQuestionsForCard(tiuCard, playable)).toBe(1600);
    expect(countQuestionsForCard(twkCard, playable)).toBe(1365);
    expect(countQuestionsForCard(tkpCard, playable)).toBe(2035);
    expect(countQuestionsForCard(stanCard, playable)).toBe(0);
  });
});

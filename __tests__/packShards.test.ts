import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { ALL_STUDY_CATALOG_CARDS } from '@/lib/studyCatalog';
import { STUDY_MATERIALS, countModuleQuestionsFromManifest } from '@/lib/studyMaterials';
import { getPlayableQuestionBank, getStudyCatalogManifest, getStudyModuleCount } from '@/lib/server/questionBank';
import { isPlayableQuestion } from '@/lib/gameLogic';
import type { Question } from '@/lib/types';

describe('17-module Static Sharded Bank Soal & Manifest', () => {
  it('exposes the complete source-expanded catalog across all 17 modules', () => {
    const manifest = getStudyCatalogManifest();
    expect(manifest).not.toBeNull();
    expect(manifest?.ok).toBe(true);
    expect(manifest?.total).toBe(Object.values(manifest!.modules).reduce((a, b) => a + b, 0));
    expect(manifest?.skdTotal).toBe(getPlayableQuestionBank().length);
    expect(manifest?.moduleCount).toBe(17);
    expect(manifest?.perModuleTarget).toBe(5000);

    for (const card of ALL_STUDY_CATALOG_CARDS) {
      const moduleCount = manifest?.modules[card.slug];
      expect(moduleCount, `Missing count for ${card.slug}`).toBeGreaterThan(0);
      expect(getStudyModuleCount(card.slug)).toBe(moduleCount);
      const samples = manifest?.sampleByModule[card.slug] ?? [];
      expect(samples.length).toBeGreaterThanOrEqual(4);
      for (const s of samples) {
        expect(isPlayableQuestion(s)).toBe(true);
      }
    }
  });

  it('computes accurate subtopic counts for every STUDY_MATERIALS card via manifest', () => {
    const manifest = getStudyCatalogManifest();
    expect(manifest).not.toBeNull();
    for (const mod of STUDY_MATERIALS) {
      const count = countModuleQuestionsFromManifest(
        mod,
        manifest?.subStatsByModule,
        manifest?.modules
      );
      expect(count, `Manifest count missing for ${mod.id}`).not.toBeNull();
      expect(count!).toBeGreaterThanOrEqual(0);
      if (mod.moduleSlug) expect(count!).toBeGreaterThan(0);
    }
  });

  it('stores playable JSON questions in each static public/data/packs/<slug>.json shard', () => {
    const packsDir = path.resolve(process.cwd(), 'public', 'data', 'packs');
    // Spot-check REPRESENTATIVE shards (SKD, Psikotes, Kedinasan, PPPK 1-4, SKB Rumpun) to keep unit test ultra fast
    for (const slug of ['twk', 'tiu', 'tkp', 'skb-psikotes', 'stan-tbi', 'stis-math', 'pppk-manajerial', 'pppk-teknis-kesehatan', 'skb-matstat']) {
      const filePath = path.join(packsDir, `${slug}.json`);
      expect(fs.existsSync(filePath), `Missing shard ${filePath}`).toBe(true);
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Question[];
      expect(parsed).toHaveLength(getStudyModuleCount(slug));
      expect(parsed.every((q) => isPlayableQuestion(q))).toBe(true);
      if (slug === 'pppk-manajerial') {
        expect(parsed.every((q) => q.scoreScale === '1-4' && q.pilihan.E === '')).toBe(true);
      }
    }
  }, 15_000);
});

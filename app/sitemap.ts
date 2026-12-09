import type { MetadataRoute } from 'next';
import { ALL_STUDY_CATALOG_CARDS } from '@/lib/studyCatalog';
import { STUDY_MATERIALS } from '@/lib/studyMaterials';
import { STRATEGY_GUIDES } from '@/lib/strategyGuides';

const BASE_URL = 'https://duel-pejuang-nip.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const coreRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE_URL}/latihan-soal`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/materi`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/panduan`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/tryout-cat-cpns`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
  ];

  const bankRoutes: MetadataRoute.Sitemap = ALL_STUDY_CATALOG_CARDS.map((card) => ({
    url: `${BASE_URL}/latihan-soal/${card.slug}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: card.status === 'active' ? 0.85 : 0.65,
  }));

  const materiRoutes: MetadataRoute.Sitemap = STUDY_MATERIALS.map((mod) => ({
    url: `${BASE_URL}/materi/${mod.id}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const guideRoutes: MetadataRoute.Sitemap = STRATEGY_GUIDES.map((guide) => ({
    url: `${BASE_URL}/panduan/${guide.slug}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.85,
  }));

  return [...coreRoutes, ...bankRoutes, ...materiRoutes, ...guideRoutes];
}

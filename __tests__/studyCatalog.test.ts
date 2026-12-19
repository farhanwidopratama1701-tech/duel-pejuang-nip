import { describe, it, expect } from 'vitest';
import {
  ALL_STUDY_CATALOG_CARDS,
  STUDY_TRACK_GROUPS,
  countQuestionsForCard,
  filterStudyTrackGroupsByQuery,
  getStudySourceCollections,
} from '@/lib/studyCatalog';
import type { Kategori, Question } from '@/lib/types';
import {
  getExtraTrackQuestions,
  getPlayableQuestionBank,
  getPlayableQuestionsByPack,
  getQuestionBankManifest,
} from '@/lib/server/questionBank';

describe('Ruang Belajar 2.0 catalog & sharded question bank', () => {
  it('groups source questions into named collections with category and topic summaries', () => {
    const makeQuestion = (
      id: string,
      kategori: Kategori,
      subkategori: string,
      modelId: 'model-baru' | 'model-lama' = 'model-baru'
    ): Question => ({
      id,
      kategori,
      subkategori,
      pertanyaan: `Pertanyaan ${id}`,
      pilihan: { A: 'A', B: 'B', C: 'C', D: 'D', E: 'E' },
      jawaban: 'A',
      pembahasan: 'Pembahasan',
      tkpScores: null,
      source: {
        collectionId: 'cpns-by-yudi',
        collectionName: 'CPNS by Yudi',
        modelId,
        pdf: 'TWK/1 - Nasionalisme.pdf',
        questionPages: [1],
        explanationPages: [18],
      },
    });

    const collections = getStudySourceCollections([
      makeQuestion('yudi-1', 'TWK', 'Nasionalisme'),
      makeQuestion('yudi-2', 'TWK', 'Nasionalisme'),
      makeQuestion('yudi-3', 'TIU', 'Analogi', 'model-lama'),
      {
        ...makeQuestion('other', 'TIU', 'Analogi'),
        source: undefined,
      },
    ]);

    expect(collections).toEqual([
      {
        id: 'cpns-by-yudi',
        title: 'CPNS by Yudi',
        questionCount: 3,
        topics: ['TIU · Analogi', 'TWK · Nasionalisme'],
        models: [
          {
            id: 'model-baru',
            title: 'Model Baru',
            questionCount: 2,
            topics: ['TWK · Nasionalisme'],
          },
          {
            id: 'model-lama',
            title: 'Model Lama',
            questionCount: 1,
            topics: ['TIU · Analogi'],
          },
        ],
      },
    ]);
  });

  it('finds SKD modules by the acronyms advertised in the search placeholder', () => {
    const findSlugs = (query: string) =>
      filterStudyTrackGroupsByQuery(STUDY_TRACK_GROUPS, query)
        .flatMap((group) => group.cards)
        .map((card) => card.slug);

    expect(findSlugs('TIU')).toEqual(['tiu']);
    expect(findSlugs('twk')).toEqual(['twk']);
    expect(findSlugs(' TKP ')).toEqual(['tkp']);
    expect(findSlugs('Tes Intelegensi Umum')).toEqual(['tiu']);
  });

  it('exposes all 17 SKD, SKB Rumpun, Kedinasan, PPPK, and Psikotes SKB tracks as active', () => {
    const slugs = new Set(ALL_STUDY_CATALOG_CARDS.map((c) => c.slug));
    expect(slugs.size).toBe(ALL_STUDY_CATALOG_CARDS.length);

    const tracks = new Set(STUDY_TRACK_GROUPS.map((g) => g.track));
    expect(tracks.has('skd-cpns')).toBe(true);
    expect(tracks.has('kedinasan')).toBe(true);
    expect(tracks.has('pppk')).toBe(true);
    expect(tracks.has('psikotes-skb')).toBe(true);

    const activeSlugs = ALL_STUDY_CATALOG_CARDS.filter((c) => c.status === 'active').map((c) => c.slug);
    expect(activeSlugs).toEqual([
      'tiu',
      'twk',
      'tkp',
      'skb-matstat',
      'skb-komputer',
      'skb-hayat',
      'skb-sosbud',
      'stan-tpa',
      'stan-tbi',
      'stis-math',
      'pppk-manajerial',
      'pppk-sosiokultural',
      'pppk-wawancara',
      'pppk-teknis-pendidikan',
      'pppk-teknis-kesehatan',
      'pppk-teknis-administrasi',
      'skb-psikotes',
    ]);

    const comingSoonCards = ALL_STUDY_CATALOG_CARDS.filter((c) => c.status === 'coming_soon');
    expect(comingSoonCards.length).toBe(0);
  });

  it('keeps SKD items pure while counting all 14 active multi-track modules accurately', () => {
    const playable = getPlayableQuestionBank();
    const extra = getExtraTrackQuestions();
    const combined = [...playable, ...extra];
    const manifest = getQuestionBankManifest();

    expect(playable.length).toBe(6156);
    expect(manifest.total).toBe(6156);
    expect(manifest.counts).toEqual({ TWK: 1623, TIU: 2241, TKP: 2292 });
    expect(extra.length).toBe(323);
    const optimasiBiayaQuestions = playable.filter(
      (question) => question.source?.pdf === 'TIU/7 - OPTIMASI BIAYA.pdf'
    );
    expect(optimasiBiayaQuestions).toHaveLength(40);
    expect(optimasiBiayaQuestions.some((question) => question.id === 'yudi-tiu-optimasi-biaya-032')).toBe(true);
    const kecukupanDataQuestions = playable.filter(
      (question) => question.source?.pdf === 'TIU/4 - KECUKUPAN DATA.pdf'
    );
    expect(kecukupanDataQuestions).toHaveLength(50);
    expect(kecukupanDataQuestions.find((question) => question.id === 'yudi-tiu-kecukupan-data-010')?.pembahasan)
      .toContain('Yudi + Adi = 840');
    const polaBilanganQuestions = playable.filter(
      (question) => question.source?.pdf === 'TIU/3 - POLA BILANGAN.pdf'
    );
    expect(polaBilanganQuestions).toHaveLength(94);
    expect(
      Object.fromEntries(
        polaBilanganQuestions
          .filter((question) => ['005', '028', '049', '064', '070'].some((number) => question.id.endsWith(`-${number}`)))
          .map((question) => [question.id.slice(-3), question.jawaban])
      )
    ).toEqual({ '005': 'B', '028': 'E', '049': 'A', '064': 'D', '070': 'E' });
    const figuralQuestions = playable.filter(
      (question) => question.source?.pdf === 'TIU/6 - FIGURAL.pdf'
    );
    expect(figuralQuestions).toHaveLength(71);
    expect(figuralQuestions.every((question) => Boolean(question.imageSrc))).toBe(true);
    expect(kecukupanDataQuestions.find((question) => question.id.endsWith('-012'))?.pembahasan).toContain(
      '180/3 = 60 km/jam'
    );
    expect(kecukupanDataQuestions.find((question) => question.id.endsWith('-024'))?.pembahasan).toContain(
      '(12 ( 85 )+𝑛 ( 75))/(12+𝑛)'
    );
    const silogismeQuestions = playable.filter(
      (question) => question.source?.pdf === 'TIU/5 - SILOGISME.pdf'
    );
    expect(silogismeQuestions).toHaveLength(43);
    expect(
      Object.fromEntries(
        silogismeQuestions
          .filter((question) =>
            ['003', '019', '021', '023', '024', '025', '027', '028', '029', '031', '040'].some((number) =>
              question.id.endsWith(`-${number}`)
            )
          )
          .map((question) => [question.id.slice(-3), question.jawaban])
      )
    ).toEqual({
      '003': 'A',
      '019': 'A',
      '021': 'E',
      '023': 'E',
      '024': 'B',
      '025': 'E',
      '027': 'C',
      '028': 'E',
      '029': 'C',
      '031': 'D',
      '040': 'C',
    });
    const analitisQuestions = playable.filter(
      (question) => question.source?.pdf === 'TIU/8 - Analitis dan Soal Cerita .pdf'
    );
    expect(analitisQuestions).toHaveLength(40);
    expect(
      Object.fromEntries(
        analitisQuestions
          .filter((question) => ['005', '008', '017', '031', '035', '036'].some((number) => question.id.endsWith(`-${number}`)))
          .map((question) => [question.id.slice(-3), question.jawaban])
      )
    ).toEqual({ '005': 'C', '008': 'C', '017': 'B', '031': 'B', '035': 'C', '036': 'C' });
    expect(getStudySourceCollections(playable)).toEqual([
      {
        id: 'cpns-by-yudi',
        title: 'CPNS by Yudi',
        questionCount: 1137,
        topics: [
          'TIU · Analitis dan Soal Cerita',
          'TIU · Analogi',
          'TIU · Figural',
          'TIU · Hitung Cepat',
          'TIU · Kecukupan Data',
          'TIU · Optimasi Biaya',
          'TIU · Penalaran Induktif',
          'TIU · Perbandingan Kuantitatif',
          'TIU · Pola Bilangan',
          'TIU · Silogisme',
          'TKP · Anti Radikalisme',
          'TKP · Jejaring Kerja',
          'TKP · Pelayanan Publik',
          'TKP · Profesionalisme',
          'TKP · Sosial Budaya',
          'TKP · Teknologi Informasi',
          'TWK · Bahasa Indonesia',
          'TWK · Bela Negara',
          'TWK · Integritas',
          'TWK · Nasionalisme',
          'TWK · Pilar Negara',
        ],
        models: [
          {
            id: 'model-baru',
            title: 'Model Baru',
            questionCount: 973,
            topics: [
              'TIU · Analitis dan Soal Cerita',
              'TIU · Figural',
              'TIU · Hitung Cepat',
              'TIU · Kecukupan Data',
              'TIU · Optimasi Biaya',
              'TIU · Penalaran Induktif',
              'TIU · Perbandingan Kuantitatif',
              'TIU · Pola Bilangan',
              'TIU · Silogisme',
              'TKP · Anti Radikalisme',
              'TKP · Jejaring Kerja',
              'TKP · Pelayanan Publik',
              'TKP · Profesionalisme',
              'TKP · Sosial Budaya',
              'TKP · Teknologi Informasi',
              'TWK · Bahasa Indonesia',
              'TWK · Bela Negara',
              'TWK · Integritas',
              'TWK · Nasionalisme',
              'TWK · Pilar Negara',
            ],
          },
          {
            id: 'model-lama',
            title: 'Model Lama',
            questionCount: 164,
            topics: ['TIU · Analogi', 'TIU · Perbandingan Kuantitatif'],
          },
        ],
      },
    ]);

    const twkPack = getPlayableQuestionsByPack('twk');
    const tiuPack = getPlayableQuestionsByPack('tiu');
    const tkpPack = getPlayableQuestionsByPack('tkp');

    expect(twkPack.length).toBe(1623);
    expect(tiuPack.length).toBe(2241);
    expect(tkpPack.length).toBe(2292);
    expect(twkPack.length + tiuPack.length + tkpPack.length).toBe(playable.length);

    const tiuCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'tiu')!;
    const twkCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'twk')!;
    const tkpCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'tkp')!;
    const stanCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'stan-tpa')!;
    const pppkCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'pppk-manajerial')!;
    const psiCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'skb-psikotes')!;
    const kompCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'skb-komputer')!;
    const tekPendCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'pppk-teknis-pendidikan')!;
    const matstatCard = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === 'skb-matstat')!;

    expect(countQuestionsForCard(tiuCard, combined)).toBe(2241);
    expect(countQuestionsForCard(twkCard, combined)).toBe(1623);
    expect(countQuestionsForCard(tkpCard, combined)).toBe(2292);
    expect(countQuestionsForCard(stanCard, combined)).toBe(22);
    expect(countQuestionsForCard(pppkCard, combined)).toBe(22);
    expect(countQuestionsForCard(psiCard, combined)).toBe(27);
    expect(countQuestionsForCard(kompCard, combined)).toBe(22);
    expect(countQuestionsForCard(tekPendCard, combined)).toBe(22);
    expect(countQuestionsForCard(matstatCard, combined)).toBe(32);

    const mockManifestCounts = Object.fromEntries(
      ALL_STUDY_CATALOG_CARDS.map((c) => [c.slug, 5000])
    );
    expect(countQuestionsForCard(tiuCard, combined, mockManifestCounts)).toBe(5000);
    expect(countQuestionsForCard(pppkCard, combined, mockManifestCounts)).toBe(5000);
  });
});

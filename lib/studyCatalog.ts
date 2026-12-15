import type { ExamTrack, Kategori, Question } from './types';

export type StudyModuleStatus = 'active' | 'coming_soon';

export interface StudyCatalogCard {
  slug: string;
  title: string;
  description: string;
  track: ExamTrack;
  trackLabel: string;
  kategoriFilter?: Kategori;
  scoreScale?: '5-4-3-2-1' | '1-4';
  status: StudyModuleStatus;
  accent: 'sky' | 'amber' | 'emerald' | 'violet' | 'rose' | 'teal';
  emoji: string;
  roadmapNote?: string;
}

export interface StudyTrackGroup {
  track: ExamTrack;
  heading: string;
  subtitle: string;
  cards: StudyCatalogCard[];
}

export interface StudySourceCollection {
  id: string;
  title: string;
  questionCount: number;
  topics: string[];
  models: {
    id: 'model-baru' | 'model-lama';
    title: string;
    questionCount: number;
    topics: string[];
  }[];
}

export function getStudySourceCollections(questions: readonly Question[]): StudySourceCollection[] {
  const collections = new Map<
    string,
    {
      title: string;
      questionCount: number;
      topics: Set<string>;
      models: Map<
        'model-baru' | 'model-lama',
        { questionCount: number; topics: Set<string> }
      >;
    }
  >();
  for (const question of questions) {
    const id = question.source?.collectionId?.trim();
    const title = question.source?.collectionName?.trim();
    const modelId = question.source?.modelId;
    if (!id || !title || !modelId) continue;

    const collection = collections.get(id) ?? {
      title,
      questionCount: 0,
      topics: new Set<string>(),
      models: new Map(),
    };
    collection.questionCount += 1;
    const topic = `${question.kategori} · ${question.subkategori.trim().replace(/_/g, ' ') || question.kategori}`;
    collection.topics.add(topic);
    const model = collection.models.get(modelId) ?? {
      questionCount: 0,
      topics: new Set<string>(),
    };
    model.questionCount += 1;
    model.topics.add(topic);
    collection.models.set(modelId, model);
    collections.set(id, collection);
  }

  return Array.from(collections, ([id, collection]) => ({
    id,
    title: collection.title,
    questionCount: collection.questionCount,
    topics: Array.from(collection.topics).sort((a, b) => a.localeCompare(b, 'id')),
    models: Array.from(collection.models, ([modelId, model]) => ({
      id: modelId,
      title: modelId === 'model-baru' ? 'Model Baru' : 'Model Lama',
      questionCount: model.questionCount,
      topics: Array.from(model.topics).sort((a, b) => a.localeCompare(b, 'id')),
    })).sort((a, b) => a.title.localeCompare(b.title, 'id')),
  })).sort((a, b) => a.title.localeCompare(b.title, 'id'));
}

export const STUDY_TRACK_GROUPS: StudyTrackGroup[] = [
  {
    track: 'skd-cpns',
    heading: 'SKD CPNS',
    subtitle: 'Bank soal inti Seleksi Kompetensi Dasar (TWK, TIU, TKP) & peta Rumpun SKB Keppres 87/1999',
    cards: [
      {
        slug: 'tiu',
        title: 'Tes Intelegensi Umum',
        description:
          'Tes Intelegensi Umum — Mengukur kemampuan berpikir logis, verbal, berhitung, soal cerita, analitis, dan figural SVG.',
        track: 'skd-cpns',
        trackLabel: 'SKD CPNS',
        kategoriFilter: 'TIU',
        status: 'active',
        accent: 'amber',
        emoji: '🧠',
      },
      {
        slug: 'twk',
        title: 'Tes Wawasan Kebangsaan',
        description:
          'Tes Wawasan Kebangsaan — Mengukur penguasaan Pancasila, UUD 1945, NKRI, Bhinneka Tunggal Ika, Sejarah, & Bahasa Indonesia.',
        track: 'skd-cpns',
        trackLabel: 'SKD CPNS',
        kategoriFilter: 'TWK',
        status: 'active',
        accent: 'sky',
        emoji: 'ID',
      },
      {
        slug: 'tkp',
        title: 'Tes Karakteristik Pribadi',
        description:
          'Tes Karakteristik Pribadi — Mengukur sikap pelayanan publik, jejaring kerja, sosial budaya, TIK, profesionalisme, & anti radikalisme.',
        track: 'skd-cpns',
        trackLabel: 'SKD CPNS',
        kategoriFilter: 'TKP',
        status: 'active',
        accent: 'emerald',
        emoji: '💼',
      },
      {
        slug: 'skb-matstat',
        title: 'Matematika, Statistika & Berkaitan',
        description:
          '[Keppres 87/1999 Rumpun 2] Distribusi peluang, uji hipotesis, regresi, sampling BPS, aktuaria, matriks eigen, & kalkulus.',
        track: 'skb-rumpun',
        trackLabel: 'SKB Rumpun',
        status: 'active',
        accent: 'violet',
        emoji: '📊',
      },
      {
        slug: 'skb-komputer',
        title: 'Kekomputeran',
        description:
          '[Keppres 87/1999 Rumpun 3] Basis data/SQL, normalisasi, subnetting CIDR, keamanan web OWASP, algoritma, cloud, & SPBE.',
        track: 'skb-rumpun',
        trackLabel: 'SKB Rumpun',
        status: 'active',
        accent: 'sky',
        emoji: '💻',
      },
      {
        slug: 'skb-hayat',
        title: 'Ilmu Hayat',
        description:
          '[Keppres 87/1999 Rumpun 6] Mikrobiologi pangan/HACCP, genetika molekuler PCR, ekologi konservasi, agronomi, & biosekuriti.',
        track: 'skb-rumpun',
        trackLabel: 'SKB Rumpun',
        status: 'active',
        accent: 'teal',
        emoji: '🧬',
      },
      {
        slug: 'skb-sosbud',
        title: 'Sosial, Budaya, dan Keagamaan',
        description:
          '[Keppres 87/1999 Rumpun 22–24] Kearsipan dinamis-statis ANRI, sosiologi pemberdayaan, pemajuan kebudayaan, & moderasi beragama.',
        track: 'skb-rumpun',
        trackLabel: 'SKB Rumpun',
        status: 'active',
        accent: 'rose',
        emoji: '🏛️',
      },
    ],
  },
  {
    track: 'kedinasan',
    heading: 'Sekolah Kedinasan',
    subtitle: 'Jalur seleksi lanjutan PKN STAN, Polstat STIS, dan sekolah kedinasan kementerian/lembaga',
    cards: [
      {
        slug: 'stan-tpa',
        title: 'Tes Potensi Akademik',
        description:
          'Seleksi lanjutan PKN STAN: analogi verbal, silogisme majemuk, deret campuran dua larik, aljabar cepat, dan penalaran analitis.',
        track: 'kedinasan',
        trackLabel: 'Sekolah Kedinasan',
        status: 'active',
        accent: 'violet',
        emoji: '🎓',
      },
      {
        slug: 'stan-tbi',
        title: 'Tes Bahasa Inggris',
        description:
          'Seleksi lanjutan PKN STAN: Structure & Written Expression, Inversion, Subjunctive, Error Recognition, & Reading bergaya TOEFL ITP.',
        track: 'kedinasan',
        trackLabel: 'Sekolah Kedinasan',
        status: 'active',
        accent: 'sky',
        emoji: '📘',
      },
      {
        slug: 'stis-math',
        title: 'Matematika STIS',
        description:
          'Seleksi lanjutan Polstat STIS: logaritma, persamaan kuadrat, fungsi komposisi-invers, trigonometri, limit, turunan, peluang, & statistika.',
        track: 'kedinasan',
        trackLabel: 'Sekolah Kedinasan',
        status: 'active',
        accent: 'amber',
        emoji: '📐',
      },
    ],
  },
  {
    track: 'pppk',
    heading: 'PPPK',
    subtitle: 'Persiapan kompetensi Manajerial, Sosiokultural, Wawancara tertulis, serta rumpun Teknis PPPK',
    cards: [
      {
        slug: 'pppk-manajerial',
        title: 'Manajerial',
        description:
          'Soal kompetensi manajerial PPPK: integritas, kerja sama, komunikasi, orientasi hasil, & keputusan ber-skor 1–4 tiap opsi A–D.',
        track: 'pppk',
        trackLabel: 'PPPK',
        scoreScale: '1-4',
        status: 'active',
        accent: 'amber',
        emoji: '🧭',
      },
      {
        slug: 'pppk-sosiokultural',
        title: 'Sosiokultural',
        description:
          'Soal kompetensi sosiokultural PPPK tentang perekat bangsa, kepekaan konflik sosial, empati, & pelayanan inklusif ber-skor 1–4.',
        track: 'pppk',
        trackLabel: 'PPPK',
        scoreScale: '1-4',
        status: 'active',
        accent: 'emerald',
        emoji: '🤝',
      },
      {
        slug: 'pppk-wawancara',
        title: 'Wawancara',
        description:
          'Soal wawancara tertulis PPPK berbasis komputer mengukur integritas, antikorupsi, netralitas, dan moralitas ASN ber-skor 1–4.',
        track: 'pppk',
        trackLabel: 'PPPK',
        scoreScale: '1-4',
        status: 'active',
        accent: 'sky',
        emoji: '🎙️',
      },
      {
        slug: 'pppk-teknis-pendidikan',
        title: 'Teknis Pendidikan',
        description:
          'Kompetensi teknis PPPK guru & tendik: Kurikulum Merdeka (CP-TP-ATP), diferensiasi, Vygotsky, HOTS Bloom, & asesmen diagnostik.',
        track: 'pppk',
        trackLabel: 'PPPK',
        status: 'active',
        accent: 'teal',
        emoji: '📚',
      },
      {
        slug: 'pppk-teknis-kesehatan',
        title: 'Teknis Kesehatan',
        description:
          'Kompetensi teknis PPPK nakes: 6 Sasaran Keselamatan Pasien, PPI WHO, triage START, BHD 30:2, limbah medis, & ILP primer.',
        track: 'pppk',
        trackLabel: 'PPPK',
        status: 'active',
        accent: 'rose',
        emoji: '🩺',
      },
      {
        slug: 'pppk-teknis-administrasi',
        title: 'Teknis Administrasi',
        description:
          'Kompetensi teknis PPPK administrasi: Tata Naskah Dinas, SRIKANDI/SKKAAD, Standar Pelayanan UU 25/2009, PBJ, & tata kelola BMN.',
        track: 'pppk',
        trackLabel: 'PPPK',
        status: 'active',
        accent: 'violet',
        emoji: '🗂️',
      },
    ],
  },
  {
    track: 'psikotes-skb',
    heading: 'Psikotes SKB',
    subtitle: 'Latihan ketahanan konsentrasi & kecepatan ketelitian pola huruf, angka, dan simbol',
    cards: [
      {
        slug: 'skb-psikotes',
        title: 'Tes Psikotes',
        description:
          'Latihan psikotes kecepatan & ketelitian SKB instansi: tes kecermatan angka hilang, huruf hilang, simbol hilang, & ketelitian data (Mode 60s).',
        track: 'psikotes-skb',
        trackLabel: 'Psikotes SKB',
        status: 'active',
        accent: 'rose',
        emoji: '🎯',
      },
    ],
  },
];

export const ALL_STUDY_CATALOG_CARDS: StudyCatalogCard[] = STUDY_TRACK_GROUPS.flatMap((g) => g.cards);

export function filterStudyTrackGroupsByQuery(
  groups: readonly StudyTrackGroup[],
  query: string
): StudyTrackGroup[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return [...groups];
  }

  return groups
    .map((group) => ({
      ...group,
      cards: group.cards.filter((card) =>
        [
          card.title,
          card.description,
          card.slug,
          card.kategoriFilter,
          group.heading,
        ].some((value) => value?.toLowerCase().includes(normalizedQuery))
      ),
    }))
    .filter((group) => group.cards.length > 0);
}

export function countQuestionsForCard(
  card: StudyCatalogCard,
  playableQuestions: readonly Question[],
  manifestCounts?: Record<string, number>
): number {
  if (card.status !== 'active') {
    return 0;
  }
  if (manifestCounts && typeof manifestCounts[card.slug] === 'number') {
    return manifestCounts[card.slug];
  }
  if (card.kategoriFilter) {
    return playableQuestions.filter(
      (q) => !q.moduleSlug && q.kategori === card.kategoriFilter
    ).length;
  }
  return playableQuestions.filter((q) => q.moduleSlug === card.slug).length;
}

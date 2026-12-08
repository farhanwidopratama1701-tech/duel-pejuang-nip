import type { ExamTrack, Kategori, Question } from './types';

export type StudyModuleStatus = 'active' | 'coming_soon';

export interface StudyCatalogCard {
  slug: string;
  title: string;
  description: string;
  track: ExamTrack;
  trackLabel: string;
  kategoriFilter?: Kategori;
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
          '[Keppres 87/1999 Rumpun 2] Penelitian dan penerapan konsep matematika, aktuaria, statistika, serta ilmu sosial terkait.',
        track: 'skb-rumpun',
        trackLabel: 'SKB Rumpun',
        status: 'coming_soon',
        accent: 'violet',
        emoji: '📊',
        roadmapNote:
          'Disiapkan pada Phase 2 setelah ekspansi SKD 5.000 soal penuh. Saat ini gunakan modul Berhitung, Deret, & Perbandingan di TIU sebagai pemanasan.',
      },
      {
        slug: 'skb-komputer',
        title: 'Kekomputeran',
        description:
          '[Keppres 87/1999 Rumpun 3] Perencanaan, pengembangan, keamanan informasi, dan operasi sistem berbasis komputer.',
        track: 'skb-rumpun',
        trackLabel: 'SKB Rumpun',
        status: 'coming_soon',
        accent: 'sky',
        emoji: '💻',
        roadmapNote:
          'Akan hadir sebagai paket SKB Pranata Komputer & Manggala Informatika lengkap dengan simulasi studi kasus SPBE.',
      },
      {
        slug: 'skb-hayat',
        title: 'Ilmu Hayat',
        description:
          '[Keppres 87/1999 Rumpun 6] Biologi, mikrobiologi, botani, ilmu hewan, agronomi, kehutanan, dan farmakologi.',
        track: 'skb-rumpun',
        trackLabel: 'SKB Rumpun',
        status: 'coming_soon',
        accent: 'teal',
        emoji: '🧬',
        roadmapNote:
          'Sedang dikurasi untuk formasi teknis kesehatan, pertanian, peternakan, dan pengawasan pangan.',
      },
      {
        slug: 'skb-sosbud',
        title: 'Sosial, Budaya, dan Keagamaan',
        description:
          '[Keppres 87/1999 Rumpun 22–24] Gabungan rumpun sosio-kultural, pembinaan masyarakat, kearsipan, & keagamaan.',
        track: 'skb-rumpun',
        trackLabel: 'SKB Rumpun',
        status: 'coming_soon',
        accent: 'rose',
        emoji: '🏛️',
        roadmapNote:
          'Akan meluncur pada ekspansi Rumpun SKB bersama modul penyuluhan sosial dan kebijakan publik.',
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
          'Seleksi lanjutan PKN STAN: penalaran verbal, numerik cepat, dan logika tingkat kesulitan di atas TIU SKD standar.',
        track: 'kedinasan',
        trackLabel: 'Sekolah Kedinasan',
        status: 'coming_soon',
        accent: 'violet',
        emoji: '🎓',
        roadmapNote:
          'Sembari menunggu paket TPA STAN dibuka, kamu sudah bisa melatih dasar logika & hitungan pada modul TIU SKD CPNS.',
      },
      {
        slug: 'stan-tbi',
        title: 'Tes Bahasa Inggris',
        description:
          'Seleksi lanjutan PKN STAN: Structure & Written Expression, Error Recognition, serta Reading Comprehension akademik.',
        track: 'kedinasan',
        trackLabel: 'Sekolah Kedinasan',
        status: 'coming_soon',
        accent: 'sky',
        emoji: '📘',
        roadmapNote:
          'Sedang dalam tahap kurasi soal Structure, Written Expression, dan bacaan bergaya TOEFL ITP.',
      },
      {
        slug: 'stis-math',
        title: 'Matematika STIS',
        description:
          'Seleksi lanjutan Polstat STIS: aljabar lanjut, fungsi, trigonometri, kalkulus dasar, peluang, & kombinatorika.',
        track: 'kedinasan',
        trackLabel: 'Sekolah Kedinasan',
        status: 'coming_soon',
        accent: 'amber',
        emoji: '📐',
        roadmapNote:
          'Modul Matematika SMA lanjutan khusus seleksi Polstat STIS dijadwalkan pada rilis jalur Kedinasan.',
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
          'Soal kompetensi manajerial PPPK: studi kasus integritas, kerja sama, dan pengambilan keputusan ber-skor 1–4 tiap opsi.',
        track: 'pppk',
        trackLabel: 'PPPK',
        status: 'coming_soon',
        accent: 'amber',
        emoji: '🧭',
        roadmapNote:
          'Skema skor 1–4 Manajerial PPPK sedang disiapkan. Untuk saat ini, pola sikap kerja ASN serupa dapat dilatih di modul TKP.',
      },
      {
        slug: 'pppk-sosiokultural',
        title: 'Sosiokultural',
        description:
          'Soal kompetensi sosiokultural PPPK tentang perekat bangsa, kepekaan konflik sosial, empati, & pelayanan inklusif.',
        track: 'pppk',
        trackLabel: 'PPPK',
        status: 'coming_soon',
        accent: 'emerald',
        emoji: '🤝',
        roadmapNote:
          'Akan memakai penilaian bertingkat 1–4 pada studi kasus pelayanan masyarakat multikultural.',
      },
      {
        slug: 'pppk-wawancara',
        title: 'Wawancara',
        description:
          'Soal wawancara tertulis PPPK berbasis komputer mengukur integritas, etika, komitmen pelayanan, dan moralitas kerja.',
        track: 'pppk',
        trackLabel: 'PPPK',
        status: 'coming_soon',
        accent: 'sky',
        emoji: '🎙️',
        roadmapNote:
          'Modul simulasi wawancara tertulis 10 butir/sesi dijadwalkan rilis bersamaan paket PPPK gelombang berikutnya.',
      },
      {
        slug: 'pppk-teknis-pendidikan',
        title: 'Teknis Pendidikan',
        description:
          'Soal kompetensi teknis PPPK guru & tenaga kependidikan: kurikulum merdeka, pedagogi kelas, dan asesmen belajar.',
        track: 'pppk',
        trackLabel: 'PPPK',
        status: 'coming_soon',
        accent: 'teal',
        emoji: '📚',
        roadmapNote:
          'Sedang disusun bersama kumpulan skenario pembelajaran adaptif guru & kepala sekolah.',
      },
      {
        slug: 'pppk-teknis-kesehatan',
        title: 'Teknis Kesehatan',
        description:
          'Soal kompetensi teknis PPPK tenaga kesehatan: kasus klinis dasar, keselamatan pasien, sanitasi, & layanan puskesmas.',
        track: 'pppk',
        trackLabel: 'PPPK',
        status: 'coming_soon',
        accent: 'rose',
        emoji: '🩺',
        roadmapNote:
          'Meliputi standar profesi nakes fasyankes tingkat pertama dan rumah sakit daerah.',
      },
      {
        slug: 'pppk-teknis-administrasi',
        title: 'Teknis Administrasi',
        description:
          'Soal kompetensi teknis PPPK rumpun administrasi: tata naskah dinas, kearsipan modern, & layanan operasional perkantoran.',
        track: 'pppk',
        trackLabel: 'PPPK',
        status: 'coming_soon',
        accent: 'violet',
        emoji: '🗂️',
        roadmapNote:
          'Akan mencakup tata naskah dinas, ANRI, dan pengelolaan arsip elektronik instansi.',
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
          'Latihan psikotes kecepatan & ketelitian SKB instansi: tes kecermatan, angka hilang, huruf hilang, dan simbol hilang.',
        track: 'psikotes-skb',
        trackLabel: 'Psikotes SKB',
        status: 'coming_soon',
        accent: 'rose',
        emoji: '🎯',
        roadmapNote:
          'Mode kecermatan berjangka waktu cepat (timer ketat per kolom) sedang dirancang sebagai mode latihan terpisah pada Phase 2.',
      },
    ],
  },
];

export const ALL_STUDY_CATALOG_CARDS: StudyCatalogCard[] = STUDY_TRACK_GROUPS.flatMap((g) => g.cards);

export function countQuestionsForCard(
  card: StudyCatalogCard,
  playableQuestions: readonly Question[]
): number {
  if (card.status !== 'active' || !card.kategoriFilter) {
    return 0;
  }
  return playableQuestions.filter((q) => q.kategori === card.kategoriFilter).length;
}

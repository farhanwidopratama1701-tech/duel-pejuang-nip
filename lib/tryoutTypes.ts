import type { ExamTrack, Formasi } from './types';

export type TryoutKategori = 'TWK' | 'TIU' | 'TKP';
export type TryoutTrackCategory = 'skd-cpns' | 'pppk' | 'kedinasan' | 'skb-rumpun';
export type TryoutMode =
  | 'full'
  | 'mini'
  | 'twk'
  | 'tiu'
  | 'tkp'
  | 'pppk-pendidikan'
  | 'pppk-kesehatan'
  | 'pppk-administrasi'
  | 'pppk-mansoswa'
  | 'pppk-manajerial'
  | 'pppk-sosiokultural'
  | 'pppk-wawancara'
  | 'stan-full'
  | 'stan-tpa'
  | 'stan-tbi'
  | 'stis-math'
  | 'skb-matstat'
  | 'skb-komputer'
  | 'skb-prakom-irittech'
  | 'skb-hayat'
  | 'skb-sosbud'
  | 'skb-psikotes';
export type TryoutFocusCluster =
  | 'all'
  | 'twk_pilar'
  | 'twk_nasional'
  | 'twk_integritas_bhs'
  | 'tiu_numerik'
  | 'tiu_verbal'
  | 'tiu_figural'
  | 'tkp_pelayanan'
  | 'tkp_profesional'
  | 'tkp_sosbud';
export type TryoutSourcePool = 'all' | 'yudi' | 'mixed' | 'sahatu-tiu' | 'sahatu-twk' | 'irittech';
export type TryoutPilarSource = 'model-lama' | 'yudi' | 'mixed' | 'tegar';
export type TryoutSourceSelection = Record<TryoutKategori, TryoutPilarSource>;
export type AnswerStatus = 'unanswered' | 'answered' | 'flagged';

export const TRYOUT_PILAR_SOURCE_INFO: Record<
  TryoutPilarSource,
  { label: string; shortLabel: string; description: string }
> = {
  'model-lama': {
    label: 'Semua sumber SKD',
    shortLabel: 'Semua sumber SKD',
    description: 'Acak terstratifikasi kisi-kisi BKN dari seluruh bank SKD terkurasi (CPNS by Yudi + Sahatu/Tegar). Tanpa soal PPPK, Kedinasan, atau SKB Prakom.',
  },
  yudi: {
    label: 'CPNS by Yudi',
    shortLabel: 'CPNS by Yudi',
    description: '100% soal dari sumber CPNS by Yudi saja (tanpa campur atau fallback dari sumber lain).',
  },
  mixed: {
    label: 'Campuran (Yudi + Sahatu)',
    shortLabel: 'Campuran',
    description: 'Kombinasi seimbang ~50% CPNS by Yudi + ~50% Sahatu/Tegar dari bank SKD terkurasi pada subtes terkait, lalu diacak.',
  },
  tegar: {
    label: 'Tegar / Sahatu',
    shortLabel: 'Tegar / Sahatu',
    description: '100% soal dari paket Sahatu / Tegar Indera Hidayat pada subtes terkait (tanpa campur atau fallback).',
  },
};

export interface TryoutSourceStockByPilar {
  TWK: number;
  TIU: number;
  TKP: number;
}

export interface TryoutSourceStockMatrix {
  'model-lama': TryoutSourceStockByPilar;
  yudi: TryoutSourceStockByPilar;
  mixed: TryoutSourceStockByPilar;
  tegar: TryoutSourceStockByPilar;
  iritTechCount: number;
  sahatuBreakdown: {
    'sahatu-twk': number;
    'sahatu-tiu': number;
    'sahatu-tkp': number;
  };
}

export interface TryoutSourceShortage {
  kategori: TryoutKategori;
  source: TryoutPilarSource | TryoutSourcePool;
  sourceLabel: string;
  needed: number;
  available: number;
  missing: number;
}

export const TRYOUT_SOURCE_INFO: Record<
  TryoutSourcePool,
  { label: string; shortLabel: string; hint: string }
> = {
  all: {
    label: 'Semua sumber SKD',
    shortLabel: 'Semua sumber',
    hint: 'Soal SKD dari sumber yang telah diseleksi.',
  },
  yudi: {
    label: 'CPNS by Yudi',
    shortLabel: 'Yudi',
    hint: '100% soal CPNS by Yudi (110 soal) — otomatis berganti & tidak berulang tiap sesi.',
  },
  mixed: {
    label: 'Campuran (Lama + Yudi)',
    shortLabel: 'Campuran',
    hint: 'Gabungan soal Yudi dan sumber SKD lain yang tersedia.',
  },
  'sahatu-tiu': {
    label: 'Paket TIU Sahatu / Tegar Indera Hidayat',
    shortLabel: 'Sahatu · TIU',
    hint: 'Soal TIU dari paket Sahatu/Tegar. Pada tryout penuh, paket ini mengisi bagian TIU; pilar lain menggunakan sumber yang tersedia.',
  },
  'sahatu-twk': {
    label: 'Paket TWK Sahatu / Tegar Indera Hidayat',
    shortLabel: 'Sahatu · TWK',
    hint: 'Soal TWK dari paket Sahatu/Tegar. Pada tryout penuh, paket ini mengisi bagian TWK; pilar lain menggunakan sumber yang tersedia.',
  },
  irittech: {
    label: 'Irit Tech ID · SKB Prakom',
    shortLabel: 'Irit Tech ID',
    hint: '100% soal SKB Pranata Komputer dari Irit Tech ID (terpisah total dari bank TIU SKD).',
  },
};

export interface TryoutQuestion {
  id: string;
  kategori: TryoutKategori;
  subkategori: string;
  pertanyaan: string;
  pilihan: { A: string; B: string; C: string; D: string; E: string };
  jawaban: string | null;
  pembahasan: string;
  tkpScores: { A: number; B: number; C: number; D: number; E: number } | null;
  imageSrc?: string;
  imageAlt?: string;
  examTrack?: ExamTrack;
  moduleSlug?: string;
  scoreScale?: '5-4-3-2-1' | '1-4';
  sourceCollection?: string;
  sourceCollectionName?: string;
}

export interface TryoutSectionScore {
  key: string;
  label: string;
  skor: number;
  maxSkor: number;
  passingGrade: number | null;
  lulus: boolean;
  questionCount: number;
  color?: 'sky' | 'amber' | 'emerald' | 'violet' | 'rose' | 'teal';
}

export interface AnswerSlot {
  questionIndex: number;
  answer: string | null;
  status: AnswerStatus;
  timeAnswered?: number;
}

export interface TryoutSessionState {
  sessionId: string;
  questions: TryoutQuestion[];
  answers: AnswerSlot[];
  currentIndex: number;
  timeLeftSeconds: number;
  isStarted: boolean;
  isSubmitted: boolean;
  startedAt: number | null;
}

export interface TryoutResult {
  sessionId: string;
  nickname: string;
  tanggal: string;
  skorTWK: number;
  skorTIU: number;
  skorTKP: number;
  skorTotal: number;
  maxTWK: number;
  maxTIU: number;
  maxTKP: number;
  lulusTWK: boolean;
  lulusTIU: boolean;
  lulusTKP: boolean;
  lulusSemua: boolean;
  mode?: TryoutMode;
  sourcePool?: TryoutSourcePool;
  formasi?: Formasi;
  passingGradeTWK?: number | null;
  passingGradeTIU?: number | null;
  passingGradeTKP?: number | null;
  passingGradeTotal?: number | null;
  totalMaxSkor?: number;
  lulusTotal?: boolean;
  sectionBreakdown?: TryoutSectionScore[];
  passingRuleLabel?: string;
  totalBenar: number;
  totalSalah: number;
  totalKosong: number;
  durasiDetik: number;
  answers: AnswerSlot[];
  questions: TryoutQuestion[];
}

export interface TryoutParticipant {
  userId: string;
  nickname: string;
  isReady: boolean;
  isSubmitted: boolean;
  deviceType?: 'mobile' | 'desktop';
  answeredCount: number;
  result?: TryoutResult;
}

export interface TryoutRoomState {
  roomCode: string;
  hostId: string;
  maxParticipants: number;
  participants: TryoutParticipant[];
  status: 'waiting' | 'started' | 'finished';
  startedAt: number | null;
  questionIds: string[];
}

export interface TryoutSesiRingkas {
  id?: string;
  tanggal: string;
  skorTotal: number;
  skorTWK: number;
  skorTIU: number;
  skorTKP: number;
  lulusSemua: boolean;
  mode?: TryoutMode;
  sourcePool?: TryoutSourcePool;
  formasi?: Formasi;
  durasiDetik?: number;
  totalMaxSkor?: number;
  questionIds?: string[];
  answers?: AnswerSlot[];
}

export interface TryoutModuleQuota {
  packSlug: string;
  sectionKey: string;
  label: string;
  count: number;
  pointScale: '5-0' | '1-5' | '1-4';
  minPct: number | null;
  color: 'sky' | 'amber' | 'emerald' | 'violet' | 'rose' | 'teal';
}

export interface TryoutModeConfig {
  mode: TryoutMode;
  track: TryoutTrackCategory;
  label: string;
  shortLabel: string;
  description: string;
  durationSeconds: number;
  composition: { TWK: number; TIU: number; TKP: number; TOTAL: number };
  moduleQuotas?: TryoutModuleQuota[];
  passingSummary?: string;
}

export interface TryoutTrackGroupInfo {
  track: TryoutTrackCategory;
  label: string;
  badge: string;
  poolLabel: string;
  modes: TryoutMode[];
}

export interface FormasiPassingRule {
  label: string;
  twkMin: number | null;
  tiuMin: number | null;
  tkpMin: number | null;
  totalMin: number | null;
  summary: string;
}

// ── Konstanta ──────────────────────────────────────────

export const PASSING_GRADE = {
  TWK: 65,
  TIU: 80,
  TKP: 166,
} as const;

export const SOAL_COMPOSITION = {
  TWK: 30,
  TIU: 35,
  TKP: 45,
  TOTAL: 110,
} as const;

export const MAX_SKOR = {
  TWK: 30 * 5,   // 150
  TIU: 35 * 5,   // 175
  TKP: 45 * 5,   // 225
  TOTAL: 550,
} as const;

export const EXAM_DURATION_SECONDS = 100 * 60; // 6000

export const TRYOUT_MODE_INFO: Record<TryoutMode, TryoutModeConfig> = {
  full: {
    mode: 'full',
    track: 'skd-cpns',
    label: 'Tryout SKD Penuh',
    shortLabel: 'Full (110)',
    description: 'Simulasi CAT BKN standar dari bank SKD terpilih: 110 soal dalam 100 menit',
    durationSeconds: 100 * 60,
    composition: { TWK: 30, TIU: 35, TKP: 45, TOTAL: 110 },
  },
  mini: {
    mode: 'mini',
    track: 'skd-cpns',
    label: 'Mini Tryout',
    shortLabel: 'Mini (37)',
    description: 'Sprint seimbang 3 pilar dari bank SKD terpilih: 37 soal dalam 35 menit',
    durationSeconds: 35 * 60,
    composition: { TWK: 10, TIU: 12, TKP: 15, TOTAL: 37 },
  },
  twk: {
    mode: 'twk',
    track: 'skd-cpns',
    label: 'Drill TWK',
    shortLabel: 'TWK (30)',
    description: 'Latihan berbatas waktu khusus TWK: 30 soal dalam 25 menit',
    durationSeconds: 25 * 60,
    composition: { TWK: 30, TIU: 0, TKP: 0, TOTAL: 30 },
  },
  tiu: {
    mode: 'tiu',
    track: 'skd-cpns',
    label: 'Drill TIU',
    shortLabel: 'TIU (35)',
    description: 'Latihan berbatas waktu khusus TIU: 35 soal dalam 35 menit',
    durationSeconds: 35 * 60,
    composition: { TWK: 0, TIU: 35, TKP: 0, TOTAL: 35 },
  },
  tkp: {
    mode: 'tkp',
    track: 'skd-cpns',
    label: 'Drill TKP',
    shortLabel: 'TKP (45)',
    description: 'Latihan berbatas waktu khusus TKP: 45 soal dalam 40 menit',
    durationSeconds: 40 * 60,
    composition: { TWK: 0, TIU: 0, TKP: 45, TOTAL: 45 },
  },
  'pppk-pendidikan': {
    mode: 'pppk-pendidikan',
    track: 'pppk',
    label: 'PPPK Teknis Pendidikan',
    shortLabel: 'Pendidikan (145)',
    description: 'Simulasi CAT PPPK lengkap: 90 Teknis Pendidikan + 25 Manajerial + 20 Sosiokultural + 10 Wawancara (130 menit)',
    durationSeconds: 130 * 60,
    composition: { TWK: 90, TIU: 0, TKP: 55, TOTAL: 145 },
    passingSummary: 'Teknis ≥ 270 (60%) · ManSos ≥ 117 (65%) · Wawancara ≥ 24 (60%)',
    moduleQuotas: [
      { packSlug: 'pppk-teknis-pendidikan', sectionKey: 'teknis', label: 'Teknis Pendidikan', count: 90, pointScale: '5-0', minPct: 0.6, color: 'teal' },
      { packSlug: 'pppk-manajerial', sectionKey: 'manajerial', label: 'Manajerial', count: 25, pointScale: '1-4', minPct: 0.65, color: 'amber' },
      { packSlug: 'pppk-sosiokultural', sectionKey: 'sosiokultural', label: 'Sosiokultural', count: 20, pointScale: '1-4', minPct: 0.65, color: 'emerald' },
      { packSlug: 'pppk-wawancara', sectionKey: 'wawancara', label: 'Wawancara', count: 10, pointScale: '1-4', minPct: 0.6, color: 'sky' },
    ],
  },
  'pppk-kesehatan': {
    mode: 'pppk-kesehatan',
    track: 'pppk',
    label: 'PPPK Teknis Kesehatan',
    shortLabel: 'Kesehatan (145)',
    description: 'Simulasi CAT PPPK Nakes lengkap: 90 Teknis Kesehatan + 25 Manajerial + 20 Sosiokultural + 10 Wawancara (130 menit)',
    durationSeconds: 130 * 60,
    composition: { TWK: 90, TIU: 0, TKP: 55, TOTAL: 145 },
    passingSummary: 'Teknis ≥ 270 (60%) · ManSos ≥ 117 (65%) · Wawancara ≥ 24 (60%)',
    moduleQuotas: [
      { packSlug: 'pppk-teknis-kesehatan', sectionKey: 'teknis', label: 'Teknis Kesehatan', count: 90, pointScale: '5-0', minPct: 0.6, color: 'rose' },
      { packSlug: 'pppk-manajerial', sectionKey: 'manajerial', label: 'Manajerial', count: 25, pointScale: '1-4', minPct: 0.65, color: 'amber' },
      { packSlug: 'pppk-sosiokultural', sectionKey: 'sosiokultural', label: 'Sosiokultural', count: 20, pointScale: '1-4', minPct: 0.65, color: 'emerald' },
      { packSlug: 'pppk-wawancara', sectionKey: 'wawancara', label: 'Wawancara', count: 10, pointScale: '1-4', minPct: 0.6, color: 'sky' },
    ],
  },
  'pppk-administrasi': {
    mode: 'pppk-administrasi',
    track: 'pppk',
    label: 'PPPK Teknis Administrasi',
    shortLabel: 'Administrasi (145)',
    description: 'Simulasi CAT PPPK Administrasi lengkap: 90 Teknis + 25 Manajerial + 20 Sosiokultural + 10 Wawancara (130 menit)',
    durationSeconds: 130 * 60,
    composition: { TWK: 90, TIU: 0, TKP: 55, TOTAL: 145 },
    passingSummary: 'Teknis ≥ 270 (60%) · ManSos ≥ 117 (65%) · Wawancara ≥ 24 (60%)',
    moduleQuotas: [
      { packSlug: 'pppk-teknis-administrasi', sectionKey: 'teknis', label: 'Teknis Administrasi', count: 90, pointScale: '5-0', minPct: 0.6, color: 'violet' },
      { packSlug: 'pppk-manajerial', sectionKey: 'manajerial', label: 'Manajerial', count: 25, pointScale: '1-4', minPct: 0.65, color: 'amber' },
      { packSlug: 'pppk-sosiokultural', sectionKey: 'sosiokultural', label: 'Sosiokultural', count: 20, pointScale: '1-4', minPct: 0.65, color: 'emerald' },
      { packSlug: 'pppk-wawancara', sectionKey: 'wawancara', label: 'Wawancara', count: 10, pointScale: '1-4', minPct: 0.6, color: 'sky' },
    ],
  },
  'pppk-mansoswa': {
    mode: 'pppk-mansoswa',
    track: 'pppk',
    label: 'PPPK ManSos & Wawancara',
    shortLabel: 'ManSosWa (55)',
    description: 'Paket inti non-teknis PPPK skala 1–4: 25 Manajerial + 20 Sosiokultural + 10 Wawancara (50 menit)',
    durationSeconds: 50 * 60,
    composition: { TWK: 0, TIU: 0, TKP: 55, TOTAL: 55 },
    passingSummary: 'Manajerial ≥ 65 · Sosiokultural ≥ 52 · Wawancara ≥ 24 (Skala 1–4)',
    moduleQuotas: [
      { packSlug: 'pppk-manajerial', sectionKey: 'manajerial', label: 'Manajerial', count: 25, pointScale: '1-4', minPct: 0.65, color: 'amber' },
      { packSlug: 'pppk-sosiokultural', sectionKey: 'sosiokultural', label: 'Sosiokultural', count: 20, pointScale: '1-4', minPct: 0.65, color: 'emerald' },
      { packSlug: 'pppk-wawancara', sectionKey: 'wawancara', label: 'Wawancara', count: 10, pointScale: '1-4', minPct: 0.6, color: 'sky' },
    ],
  },
  'pppk-manajerial': {
    mode: 'pppk-manajerial',
    track: 'pppk',
    label: 'Drill PPPK Manajerial',
    shortLabel: 'Manajerial (25)',
    description: 'Simulasi khusus Kompetensi Manajerial PPPK (pool 5.000 soal, skala 1–4): 25 soal dalam 25 menit',
    durationSeconds: 25 * 60,
    composition: { TWK: 0, TIU: 0, TKP: 25, TOTAL: 25 },
    passingSummary: 'Skala 1–4 · Target ≥ 65/100 (65%)',
    moduleQuotas: [
      { packSlug: 'pppk-manajerial', sectionKey: 'manajerial', label: 'Manajerial', count: 25, pointScale: '1-4', minPct: 0.65, color: 'amber' },
    ],
  },
  'pppk-sosiokultural': {
    mode: 'pppk-sosiokultural',
    track: 'pppk',
    label: 'Drill PPPK Sosiokultural',
    shortLabel: 'Sosiokultural (20)',
    description: 'Simulasi khusus Kompetensi Sosiokultural PPPK (pool 5.000 soal, skala 1–4): 20 soal dalam 20 menit',
    durationSeconds: 20 * 60,
    composition: { TWK: 0, TIU: 0, TKP: 20, TOTAL: 20 },
    passingSummary: 'Skala 1–4 · Target ≥ 52/80 (65%)',
    moduleQuotas: [
      { packSlug: 'pppk-sosiokultural', sectionKey: 'sosiokultural', label: 'Sosiokultural', count: 20, pointScale: '1-4', minPct: 0.65, color: 'emerald' },
    ],
  },
  'pppk-wawancara': {
    mode: 'pppk-wawancara',
    track: 'pppk',
    label: 'Drill PPPK Wawancara',
    shortLabel: 'Wawancara (10)',
    description: 'Simulasi Wawancara Tertulis PPPK (pool 5.000 soal, skala 1–4): 10 soal dalam 10 menit',
    durationSeconds: 10 * 60,
    composition: { TWK: 0, TIU: 0, TKP: 10, TOTAL: 10 },
    passingSummary: 'Skala 1–4 · Ambang BKN ≥ 24/40 (60%)',
    moduleQuotas: [
      { packSlug: 'pppk-wawancara', sectionKey: 'wawancara', label: 'Wawancara', count: 10, pointScale: '1-4', minPct: 0.6, color: 'sky' },
    ],
  },
  'stan-full': {
    mode: 'stan-full',
    track: 'kedinasan',
    label: 'Tryout PKN STAN Lanjutan',
    shortLabel: 'PKN STAN (65)',
    description: 'Simulasi seleksi lanjutan PKN STAN: 35 TPA + 30 Tes Bahasa Inggris (60 menit, pool 10.000 soal)',
    durationSeconds: 60 * 60,
    composition: { TWK: 0, TIU: 65, TKP: 0, TOTAL: 65 },
    passingSummary: 'TPA ≥ 114 (65%) · TBI ≥ 90 (60%)',
    moduleQuotas: [
      { packSlug: 'stan-tpa', sectionKey: 'stan-tpa', label: 'TPA PKN STAN', count: 35, pointScale: '5-0', minPct: 0.65, color: 'violet' },
      { packSlug: 'stan-tbi', sectionKey: 'stan-tbi', label: 'TBI PKN STAN', count: 30, pointScale: '5-0', minPct: 0.6, color: 'sky' },
    ],
  },
  'stan-tpa': {
    mode: 'stan-tpa',
    track: 'kedinasan',
    label: 'Drill TPA STAN',
    shortLabel: 'TPA STAN (45)',
    description: 'Latihan berbatas waktu TPA PKN STAN: 45 soal dalam 40 menit',
    durationSeconds: 40 * 60,
    composition: { TWK: 0, TIU: 45, TKP: 0, TOTAL: 45 },
    passingSummary: 'Target ≥ 146/225 (65%)',
    moduleQuotas: [
      { packSlug: 'stan-tpa', sectionKey: 'stan-tpa', label: 'TPA PKN STAN', count: 45, pointScale: '5-0', minPct: 0.65, color: 'violet' },
    ],
  },
  'stan-tbi': {
    mode: 'stan-tbi',
    track: 'kedinasan',
    label: 'Drill TBI STAN',
    shortLabel: 'TBI STAN (35)',
    description: 'Latihan Structure & Reading TOEFL-style PKN STAN: 35 soal dalam 30 menit',
    durationSeconds: 30 * 60,
    composition: { TWK: 0, TIU: 35, TKP: 0, TOTAL: 35 },
    passingSummary: 'Target ≥ 105/175 (60%)',
    moduleQuotas: [
      { packSlug: 'stan-tbi', sectionKey: 'stan-tbi', label: 'TBI PKN STAN', count: 35, pointScale: '5-0', minPct: 0.6, color: 'sky' },
    ],
  },
  'stis-math': {
    mode: 'stis-math',
    track: 'kedinasan',
    label: 'Tryout Matematika STIS',
    shortLabel: 'Mat STIS (60)',
    description: 'Simulasi ujian Matematika Polstat STIS: 60 soal dalam 90 menit',
    durationSeconds: 90 * 60,
    composition: { TWK: 0, TIU: 60, TKP: 0, TOTAL: 60 },
    passingSummary: 'Target ≥ 195/300 (65%)',
    moduleQuotas: [
      { packSlug: 'stis-math', sectionKey: 'stis-math', label: 'Matematika STIS', count: 60, pointScale: '5-0', minPct: 0.65, color: 'amber' },
    ],
  },
  'skb-matstat': {
    mode: 'skb-matstat',
    track: 'skb-rumpun',
    label: 'SKB Matematika & Statistika',
    shortLabel: 'SKB MatStat (50)',
    description: 'Simulasi SKB Keppres Rumpun 2: 50 soal dalam 60 menit',
    durationSeconds: 60 * 60,
    composition: { TWK: 0, TIU: 50, TKP: 0, TOTAL: 50 },
    passingSummary: 'Target ≥ 163/250 (65%)',
    moduleQuotas: [
      { packSlug: 'skb-matstat', sectionKey: 'skb-matstat', label: 'SKB MatStat', count: 50, pointScale: '5-0', minPct: 0.65, color: 'violet' },
    ],
  },
  'skb-komputer': {
    mode: 'skb-komputer',
    track: 'skb-rumpun',
    label: 'SKB Kekomputeran',
    shortLabel: 'SKB Komputer (50)',
    description: 'Simulasi SKB Rumpun Kekomputeran & SPBE: 50 soal dalam 60 menit',
    durationSeconds: 60 * 60,
    composition: { TWK: 0, TIU: 50, TKP: 0, TOTAL: 50 },
    passingSummary: 'Target ≥ 163/250 (65%)',
    moduleQuotas: [
      { packSlug: 'skb-komputer', sectionKey: 'skb-komputer', label: 'SKB Kekomputeran', count: 50, pointScale: '5-0', minPct: 0.65, color: 'sky' },
    ],
  },
  'skb-prakom-irittech': {
    mode: 'skb-prakom-irittech',
    track: 'skb-rumpun',
    label: 'SKB Prakom · Irit Tech ID',
    shortLabel: 'SKB Prakom Irit Tech (90)',
    description: 'Paket utuh 90 soal SKB Pranata Komputer dari Irit Tech ID (Jaringan, IT Enterprise, Infrastruktur, Data, Risiko & Layanan TI) dalam 90 menit',
    durationSeconds: 90 * 60,
    composition: { TWK: 0, TIU: 90, TKP: 0, TOTAL: 90 },
    passingSummary: 'SKB Prakom Irit Tech ID · Target ≥ 293/450 (65%)',
    moduleQuotas: [
      { packSlug: 'irit-tech-id-skb-prakom', sectionKey: 'skb-komputer', label: 'SKB Prakom (Irit Tech ID)', count: 90, pointScale: '5-0', minPct: 0.65, color: 'amber' },
    ],
  },
  'skb-hayat': {
    mode: 'skb-hayat',
    track: 'skb-rumpun',
    label: 'SKB Ilmu Hayat',
    shortLabel: 'SKB Hayat (50)',
    description: 'Simulasi SKB Rumpun Ilmu Hayat: 50 soal dalam 60 menit',
    durationSeconds: 60 * 60,
    composition: { TWK: 50, TIU: 0, TKP: 0, TOTAL: 50 },
    passingSummary: 'Target ≥ 163/250 (65%)',
    moduleQuotas: [
      { packSlug: 'skb-hayat', sectionKey: 'skb-hayat', label: 'SKB Ilmu Hayat', count: 50, pointScale: '5-0', minPct: 0.65, color: 'teal' },
    ],
  },
  'skb-sosbud': {
    mode: 'skb-sosbud',
    track: 'skb-rumpun',
    label: 'SKB Sosial Budaya & Arsip',
    shortLabel: 'SKB SosBud (50)',
    description: 'Simulasi SKB Kearsipan, Sosiologi & Kebudayaan: 50 soal dalam 60 menit',
    durationSeconds: 60 * 60,
    composition: { TWK: 50, TIU: 0, TKP: 0, TOTAL: 50 },
    passingSummary: 'Target ≥ 163/250 (65%)',
    moduleQuotas: [
      { packSlug: 'skb-sosbud', sectionKey: 'skb-sosbud', label: 'SKB SosBud & Arsip', count: 50, pointScale: '5-0', minPct: 0.65, color: 'rose' },
    ],
  },
  'skb-psikotes': {
    mode: 'skb-psikotes',
    track: 'skb-rumpun',
    label: 'Tryout Psikotes Kecermatan',
    shortLabel: 'Psikotes (60)',
    description: 'Simulasi kecepatan & ketelitian SKB: 60 soal dalam 30 menit',
    durationSeconds: 30 * 60,
    composition: { TWK: 0, TIU: 60, TKP: 0, TOTAL: 60 },
    passingSummary: 'Kecepatan & Ketelitian · Target ≥ 210/300 (70%)',
    moduleQuotas: [
      { packSlug: 'skb-psikotes', sectionKey: 'skb-psikotes', label: 'Psikotes SKB', count: 60, pointScale: '5-0', minPct: 0.7, color: 'rose' },
    ],
  },
};

export const TRYOUT_TRACK_GROUPS: TryoutTrackGroupInfo[] = [
  {
    track: 'skd-cpns',
    label: 'SKD CPNS',
    badge: 'SKD',
    poolLabel: '3 modul SKD (TWK · TIU · TKP)',
    modes: ['full', 'mini', 'twk', 'tiu', 'tkp'],
  },
  {
    track: 'pppk',
    label: 'PPPK',
    badge: '30.000 Soal',
    poolLabel: 'Teknis (Pendidikan · Kesehatan · Administrasi) & Skala 1–4',
    modes: [
      'pppk-pendidikan',
      'pppk-kesehatan',
      'pppk-administrasi',
      'pppk-mansoswa',
      'pppk-manajerial',
      'pppk-sosiokultural',
      'pppk-wawancara',
    ],
  },
  {
    track: 'kedinasan',
    label: 'Kedinasan',
    badge: 'SKD',
    poolLabel: 'Seleksi lanjutan PKN STAN & Polstat STIS',
    modes: ['stan-full', 'stan-tpa', 'stan-tbi', 'stis-math'],
  },
  {
    track: 'skb-rumpun',
    label: 'SKB & Psikotes',
    badge: '25.000 Soal',
    poolLabel: 'Rumpun jabatan Keppres 87/1999 & Psikotes Kecermatan',
    modes: ['skb-matstat', 'skb-komputer', 'skb-prakom-irittech', 'skb-hayat', 'skb-sosbud', 'skb-psikotes'],
  },
];

const SKD_MODE_SET = new Set<TryoutMode>(['full', 'mini', 'twk', 'tiu', 'tkp']);

export function isSkdTryoutMode(mode?: TryoutMode | string | null): boolean {
  return !mode || SKD_MODE_SET.has(mode as TryoutMode);
}

export function isValidTryoutMode(value: unknown): value is TryoutMode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(TRYOUT_MODE_INFO, value);
}

export function getPackSlugsForTryoutMode(mode: TryoutMode = 'full'): string[] {
  const cfg = TRYOUT_MODE_INFO[mode];
  if (!cfg || isSkdTryoutMode(mode)) {
    if (mode === 'twk') return ['twk'];
    if (mode === 'tiu') return ['tiu'];
    if (mode === 'tkp') return ['tkp'];
    return ['twk', 'tiu', 'tkp'];
  }
  const slugs = new Set<string>();
  for (const quota of cfg.moduleQuotas ?? []) {
    slugs.add(quota.packSlug);
  }
  return Array.from(slugs);
}

export const FORMASI_PASSING_RULES: Record<Formasi, FormasiPassingRule> = {
  umum: {
    label: 'Formasi Umum',
    twkMin: 65,
    tiuMin: 80,
    tkpMin: 166,
    totalMin: null,
    summary: 'TWK ≥ 65, TIU ≥ 80, TKP ≥ 166',
  },
  cumlaude: {
    label: 'Cumlaude / Lulusan Terbaik',
    twkMin: null,
    tiuMin: 85,
    tkpMin: null,
    totalMin: 311,
    summary: 'TIU ≥ 85 & Total ≥ 311',
  },
  daerah: {
    label: 'Daerah / Afirmasi',
    twkMin: null,
    tiuMin: 60,
    tkpMin: null,
    totalMin: 286,
    summary: 'TIU ≥ 60 & Total ≥ 286',
  },
};

export interface TryoutFocusOption {
  id: TryoutFocusCluster;
  label: string;
  hint: string;
}

export const TRYOUT_FOCUS_BY_MODE: Partial<Record<TryoutMode, TryoutFocusOption[]>> = {
  twk: [
    { id: 'all', label: 'Semua Kisi-Kisi TWK', hint: 'Proporsi resmi seluruh subtopik TWK' },
    { id: 'twk_pilar', label: 'Pilar Negara & UUD', hint: 'Pancasila, UUD 1945, Bhinneka, NKRI' },
    { id: 'twk_nasional', label: 'Nasionalisme & Bela Negara', hint: 'Sejarah, semangat kebangsaan, bela negara' },
    { id: 'twk_integritas_bhs', label: 'Integritas & B. Indo', hint: 'Anti-korupsi, etika ASN, EYD & kalimat efektif' },
  ],
  tiu: [
    { id: 'all', label: 'Semua Kisi-Kisi TIU', hint: 'Seimbang Verbal, Numerik, & Figural SVG' },
    { id: 'tiu_numerik', label: 'Numerik & Cerita', hint: 'Deret angka, berhitung, perbandingan, soal cerita' },
    { id: 'tiu_verbal', label: 'Verbal & Penalaran', hint: 'Analogi, silogisme, analitis, sinonim/antonim' },
    { id: 'tiu_figural', label: 'Figural Visual SVG', hint: 'Deret gambar, analogi pola & ketidaksamaan' },
  ],
  tkp: [
    { id: 'all', label: 'Semua Kisi-Kisi TKP', hint: '6 aspek pelayanan ASN berskor unik 1–5' },
    { id: 'tkp_pelayanan', label: 'Pelayanan & Jejaring', hint: 'Pelayanan publik, jejaring kerja, kepemimpinan' },
    { id: 'tkp_profesional', label: 'Profesionalisme & TIK', hint: 'Profesionalisme kerja, integritas & literasi digital' },
    { id: 'tkp_sosbud', label: 'Sosbud & Anti-Radikal', hint: 'Sosial budaya & anti radikalisme' },
  ],
};

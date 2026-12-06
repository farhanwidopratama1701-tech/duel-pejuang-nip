import type { Formasi } from './types';

export type TryoutKategori = 'TWK' | 'TIU' | 'TKP';
export type TryoutMode = 'full' | 'mini' | 'twk' | 'tiu' | 'tkp';
export type AnswerStatus = 'unanswered' | 'answered' | 'flagged';

export interface TryoutQuestion {
  id: string;
  kategori: TryoutKategori;
  subkategori: string;
  pertanyaan: string;
  pilihan: { A: string; B: string; C: string; D: string; E: string };
  jawaban: string | null;
  pembahasan: string;
  tkpScores: { A: number; B: number; C: number; D: number; E: number } | null;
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
  formasi?: Formasi;
  passingGradeTWK?: number | null;
  passingGradeTIU?: number | null;
  passingGradeTKP?: number | null;
  passingGradeTotal?: number | null;
  totalMaxSkor?: number;
  lulusTotal?: boolean;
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
  formasi?: Formasi;
  durasiDetik?: number;
  totalMaxSkor?: number;
  questionIds?: string[];
  answers?: AnswerSlot[];
}

export interface TryoutModeConfig {
  mode: TryoutMode;
  label: string;
  shortLabel: string;
  description: string;
  durationSeconds: number;
  composition: { TWK: number; TIU: number; TKP: number; TOTAL: number };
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
    label: 'Tryout SKD Penuh',
    shortLabel: 'Full (110)',
    description: 'Simulasi CAT BKN standar: 110 soal dalam 100 menit',
    durationSeconds: 100 * 60,
    composition: { TWK: 30, TIU: 35, TKP: 45, TOTAL: 110 },
  },
  mini: {
    mode: 'mini',
    label: 'Mini Tryout',
    shortLabel: 'Mini (37)',
    description: 'Sprint seimbang 3 pilar: 37 soal dalam 35 menit',
    durationSeconds: 35 * 60,
    composition: { TWK: 10, TIU: 12, TKP: 15, TOTAL: 37 },
  },
  twk: {
    mode: 'twk',
    label: 'Drill TWK',
    shortLabel: 'TWK (30)',
    description: 'Latihan berbatas waktu khusus TWK: 30 soal dalam 25 menit',
    durationSeconds: 25 * 60,
    composition: { TWK: 30, TIU: 0, TKP: 0, TOTAL: 30 },
  },
  tiu: {
    mode: 'tiu',
    label: 'Drill TIU',
    shortLabel: 'TIU (35)',
    description: 'Latihan berbatas waktu khusus TIU: 35 soal dalam 35 menit',
    durationSeconds: 35 * 60,
    composition: { TWK: 0, TIU: 35, TKP: 0, TOTAL: 35 },
  },
  tkp: {
    mode: 'tkp',
    label: 'Drill TKP',
    shortLabel: 'TKP (45)',
    description: 'Latihan berbatas waktu khusus TKP: 45 soal dalam 40 menit',
    durationSeconds: 40 * 60,
    composition: { TWK: 0, TIU: 0, TKP: 45, TOTAL: 45 },
  },
};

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

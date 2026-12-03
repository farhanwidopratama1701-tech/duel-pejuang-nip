export type TryoutKategori = 'TWK' | 'TIU' | 'TKP';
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
  tanggal: string;
  skorTotal: number;
  skorTWK: number;
  skorTIU: number;
  skorTKP: number;
  lulusSemua: boolean;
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

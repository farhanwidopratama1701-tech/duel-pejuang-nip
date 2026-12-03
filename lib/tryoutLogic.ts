import {
  TryoutQuestion,
  TryoutResult,
  AnswerSlot,
  PASSING_GRADE,
  SOAL_COMPOSITION,
  MAX_SKOR,
  TryoutSesiRingkas,
} from './tryoutTypes';
import { isPlayableQuestion } from './gameLogic';

/** Fisher-Yates unbiased shuffle */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ── Hitung skor satu soal ──────────────────────────────
export function hitungSkorSoal(
  question: TryoutQuestion,
  jawaban: string | null
): number {
  if (!jawaban) return 0;
  if (question.kategori === 'TKP' && question.tkpScores) {
    return question.tkpScores[jawaban as 'A' | 'B' | 'C' | 'D' | 'E'] ?? 1;
  }
  return jawaban === question.jawaban ? 5 : 0;
}

// ── Hitung hasil lengkap sesi ──────────────────────────
export function hitungHasilSesi(
  questions: TryoutQuestion[],
  answers: AnswerSlot[],
  nickname: string,
  durasiDetik: number,
  sessionId: string
): TryoutResult {
  let skorTWK = 0, skorTIU = 0, skorTKP = 0;
  let totalBenar = 0, totalSalah = 0, totalKosong = 0;

  answers.forEach((slot) => {
    const q = questions[slot.questionIndex];
    if (!q) return;

    const skor = hitungSkorSoal(q, slot.answer);

    if (q.kategori === 'TWK') skorTWK += skor;
    else if (q.kategori === 'TIU') skorTIU += skor;
    else if (q.kategori === 'TKP') skorTKP += skor;

    if (!slot.answer) {
      totalKosong++;
    } else if (q.kategori === 'TKP') {
      // TKP tidak ada salah, selalu benar
      totalBenar++;
    } else if (skor > 0) {
      totalBenar++;
    } else {
      totalSalah++;
    }
  });

  const skorTotal = skorTWK + skorTIU + skorTKP;
  const maxTWK = questions.filter((q) => q.kategori === 'TWK').length * 5 || MAX_SKOR.TWK;
  const maxTIU = questions.filter((q) => q.kategori === 'TIU').length * 5 || MAX_SKOR.TIU;
  const maxTKP = questions.filter((q) => q.kategori === 'TKP').length * 5 || MAX_SKOR.TKP;

  return {
    sessionId,
    nickname,
    tanggal: new Date().toISOString(),
    skorTWK,
    skorTIU,
    skorTKP,
    skorTotal,
    maxTWK,
    maxTIU,
    maxTKP,
    lulusTWK: skorTWK >= PASSING_GRADE.TWK,
    lulusTIU: skorTIU >= PASSING_GRADE.TIU,
    lulusTKP: skorTKP >= PASSING_GRADE.TKP,
    lulusSemua:
      skorTWK >= PASSING_GRADE.TWK &&
      skorTIU >= PASSING_GRADE.TIU &&
      skorTKP >= PASSING_GRADE.TKP,
    totalBenar,
    totalSalah,
    totalKosong,
    durasiDetik,
    answers,
    questions,
  };
}

// ── Seleksi 110 soal dari pool ─────────────────────────
// Fase 1: Gunakan soal lokal, tracking via localStorage
export function selectQuestionsLocal(
  allQuestions: TryoutQuestion[],
  userId: string  // userId unik per device, bukan nickname
): TryoutQuestion[] {
  const historyKey = `dpn_q_history_${userId}`;
  let history: string[] = [];

  try {
    const saved = localStorage.getItem(historyKey);
    if (saved) history = JSON.parse(saved) as string[];
  } catch { history = []; }

  const playable = allQuestions.filter(isPlayableQuestion);
  const twkPool = playable.filter((q) => q.kategori === 'TWK');
  const tiuPool = playable.filter((q) => q.kategori === 'TIU');
  const tkpPool = playable.filter((q) => q.kategori === 'TKP');

  function pickFrom(pool: TryoutQuestion[], count: number): TryoutQuestion[] {
    // Belum pernah keluar
    let available = pool.filter((q) => !history.includes(q.id));
    // Jika kurang, reset histori untuk pilar ini
    if (available.length < count) {
      const usedIds = pool.map((q) => q.id);
      history = history.filter((id) => !usedIds.includes(id));
      available = pool;
    }
    // Shuffle dan ambil sejumlah count
    return shuffleArray(available).slice(0, count);
  }

  const selectedTWK = pickFrom(twkPool, Math.min(SOAL_COMPOSITION.TWK, twkPool.length));
  const selectedTIU = pickFrom(tiuPool, Math.min(SOAL_COMPOSITION.TIU, tiuPool.length));
  const selectedTKP = pickFrom(tkpPool, Math.min(SOAL_COMPOSITION.TKP, tkpPool.length));

  const selected = [...selectedTWK, ...selectedTIU, ...selectedTKP];

  // Update history
  const newHistory = [...new Set([...history, ...selected.map((q) => q.id)])];
  try {
    localStorage.setItem(historyKey, JSON.stringify(newHistory));
  } catch { /* ignore */ }

  // Shuffle urutan campuran (opsional — atau biarkan urut TWK-TIU-TKP)
  // Untuk simulasi BKN, urutannya TWK dulu, TIU, TKP — jadi tidak diacak
  return selected;
}

// ── Generate session ID ────────────────────────────────
export function generateSessionId(): string {
  return `ses-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ── Format waktu countdown ─────────────────────────────
export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// ── Simpan & load riwayat sesi (localStorage fallback) ─
export function saveSesiToLocal(result: TryoutResult): void {
  try {
    // Simpan per userId agar tidak tabrakan antar nickname sama
    const userId = typeof window !== 'undefined'
      ? (localStorage.getItem('dpn_user_id') ?? result.nickname)
      : result.nickname;
    const key = `dpn_tryout_history_${userId}`;
    const existing: TryoutSesiRingkas[] = JSON.parse(
      localStorage.getItem(key) ?? '[]'
    );
    const ringkas: TryoutSesiRingkas = {
      tanggal: result.tanggal,
      skorTotal: result.skorTotal,
      skorTWK: result.skorTWK,
      skorTIU: result.skorTIU,
      skorTKP: result.skorTKP,
      lulusSemua: result.lulusSemua,
    };
    const updated = [ringkas, ...existing].slice(0, 10);
    localStorage.setItem(key, JSON.stringify(updated));
  } catch { /* ignore */ }
}

export function loadSesiFromLocal(nickname: string): TryoutSesiRingkas[] {
  try {
    // Coba pakai userId dulu, fallback ke nickname (kompatibilitas lama)
    const userId = typeof window !== 'undefined'
      ? (localStorage.getItem('dpn_user_id') ?? nickname)
      : nickname;
    const keyById = `dpn_tryout_history_${userId}`;
    const keyByName = `dpn_tryout_history_${nickname}`;
    const byId = localStorage.getItem(keyById);
    if (byId) return JSON.parse(byId) as TryoutSesiRingkas[];
    // Fallback: data lama yang disimpan pakai nickname
    const byName = localStorage.getItem(keyByName);
    return byName ? JSON.parse(byName) as TryoutSesiRingkas[] : [];
  } catch { return []; }
}

// ── Generate room code ─────────────────────────────────
export function generateTryoutRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const suffix = Array.from({ length: 3 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
  return `TRY-${suffix}`;
}

// ── Persentase skor ────────────────────────────────────
export function hitungPersentase(skor: number, max: number): number {
  return Math.round((skor / max) * 100);
}

// ── Auto-save progres tryout ───────────────────────────
const AUTOSAVE_KEY = 'dpn_tryout_autosave';

export interface TryoutAutosave {
  questions: TryoutQuestion[];
  answers: AnswerSlot[];
  currentIndex: number;
  timeLeftSeconds: number;
  savedAt: string;
}

export function saveTryoutAutosave(data: TryoutAutosave): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function loadTryoutAutosave(): TryoutAutosave | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TryoutAutosave;
    if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) return null;
    if (parsed.timeLeftSeconds <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearTryoutAutosave(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    // ignore
  }
}

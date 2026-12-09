import {
  TryoutQuestion,
  TryoutResult,
  TryoutMode,
  AnswerSlot,
  PASSING_GRADE,
  SOAL_COMPOSITION,
  TRYOUT_MODE_INFO,
  FORMASI_PASSING_RULES,
  TryoutSesiRingkas,
} from './tryoutTypes';
import type { Formasi } from './types';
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

export interface PassingEvaluationInput {
  skorTWK: number;
  skorTIU: number;
  skorTKP: number;
  countTWK: number;
  countTIU: number;
  countTKP: number;
  formasi?: Formasi;
}

export interface PassingEvaluationResult {
  maxTWK: number;
  maxTIU: number;
  maxTKP: number;
  totalMaxSkor: number;
  passingGradeTWK: number | null;
  passingGradeTIU: number | null;
  passingGradeTKP: number | null;
  passingGradeTotal: number | null;
  lulusTWK: boolean;
  lulusTIU: boolean;
  lulusTKP: boolean;
  lulusTotal: boolean;
  lulusSemua: boolean;
}

/** Infer TryoutMode when only pillar question counts are known. */
export function inferTryoutModeFromCounts(
  countTWK: number,
  countTIU: number,
  countTKP: number
): TryoutMode {
  if (countTWK === 10 && countTIU === 12 && countTKP === 15) return 'mini';
  if (countTWK > 0 && countTIU === 0 && countTKP === 0) return 'twk';
  if (countTIU > 0 && countTWK === 0 && countTKP === 0) return 'tiu';
  if (countTKP > 0 && countTWK === 0 && countTIU === 0) return 'tkp';
  return 'full';
}

/**
 * Evaluate tryout scores against formasi-specific thresholds scaled proportionally
 * to the actual number of questions per pillar in the session.
 */
export function evaluateTryoutPassingGrade(
  input: PassingEvaluationInput
): PassingEvaluationResult {
  const formasi: Formasi = input.formasi ?? 'umum';
  const rule = FORMASI_PASSING_RULES[formasi] ?? FORMASI_PASSING_RULES.umum;

  const maxTWK = input.countTWK * 5;
  const maxTIU = input.countTIU * 5;
  const maxTKP = input.countTKP * 5;
  const totalMaxSkor = maxTWK + maxTIU + maxTKP;
  const totalCount = input.countTWK + input.countTIU + input.countTKP;
  const skorTotal = input.skorTWK + input.skorTIU + input.skorTKP;

  const passingGradeTWK =
    rule.twkMin !== null && input.countTWK > 0
      ? Math.round((rule.twkMin * input.countTWK) / SOAL_COMPOSITION.TWK)
      : null;
  const passingGradeTIU =
    rule.tiuMin !== null && input.countTIU > 0
      ? Math.round((rule.tiuMin * input.countTIU) / SOAL_COMPOSITION.TIU)
      : null;
  const passingGradeTKP =
    rule.tkpMin !== null && input.countTKP > 0
      ? Math.round((rule.tkpMin * input.countTKP) / SOAL_COMPOSITION.TKP)
      : null;
  const passingGradeTotal =
    rule.totalMin !== null && totalCount > 0
      ? Math.round((rule.totalMin * totalCount) / SOAL_COMPOSITION.TOTAL)
      : null;

  const lulusTWK = passingGradeTWK === null || input.skorTWK >= passingGradeTWK;
  const lulusTIU = passingGradeTIU === null || input.skorTIU >= passingGradeTIU;
  const lulusTKP = passingGradeTKP === null || input.skorTKP >= passingGradeTKP;
  const lulusTotal = passingGradeTotal === null || skorTotal >= passingGradeTotal;
  const lulusSemua = lulusTWK && lulusTIU && lulusTKP && lulusTotal;

  return {
    maxTWK,
    maxTIU,
    maxTKP,
    totalMaxSkor,
    passingGradeTWK,
    passingGradeTIU,
    passingGradeTKP,
    passingGradeTotal,
    lulusTWK,
    lulusTIU,
    lulusTKP,
    lulusTotal,
    lulusSemua,
  };
}

// ── Hitung hasil lengkap sesi ──────────────────────────
export function hitungHasilSesi(
  questions: TryoutQuestion[],
  answers: AnswerSlot[],
  nickname: string,
  durasiDetik: number,
  sessionId: string,
  options?: { mode?: TryoutMode; formasi?: Formasi }
): TryoutResult {
  let skorTWK = 0, skorTIU = 0, skorTKP = 0;
  let totalBenar = 0, totalSalah = 0, totalKosong = 0;
  let countTWK = 0, countTIU = 0, countTKP = 0;

  const answerByIndex = new Map<number, AnswerSlot>();
  for (const slot of answers) {
    answerByIndex.set(slot.questionIndex, slot);
  }

  questions.forEach((q, idx) => {
    if (q.kategori === 'TWK') countTWK += 1;
    else if (q.kategori === 'TIU') countTIU += 1;
    else if (q.kategori === 'TKP') countTKP += 1;

    const slot = answerByIndex.get(idx);
    const chosen = slot?.answer ?? null;
    if (!chosen) {
      totalKosong++;
      return;
    }

    const skor = hitungSkorSoal(q, chosen);
    if (q.kategori === 'TWK') skorTWK += skor;
    else if (q.kategori === 'TIU') skorTIU += skor;
    else if (q.kategori === 'TKP') skorTKP += skor;

    if (q.kategori === 'TKP') {
      // TKP tidak ada salah, selalu bernilai 1..5
      totalBenar++;
    } else if (skor > 0) {
      totalBenar++;
    } else {
      totalSalah++;
    }
  });

  const skorTotal = skorTWK + skorTIU + skorTKP;
  const formasi: Formasi = options?.formasi ?? 'umum';
  const mode: TryoutMode = options?.mode ?? inferTryoutModeFromCounts(countTWK, countTIU, countTKP);
  const evaluation = evaluateTryoutPassingGrade({
    skorTWK,
    skorTIU,
    skorTKP,
    countTWK,
    countTIU,
    countTKP,
    formasi,
  });

  return {
    sessionId,
    nickname,
    tanggal: new Date().toISOString(),
    skorTWK,
    skorTIU,
    skorTKP,
    skorTotal,
    maxTWK: evaluation.maxTWK,
    maxTIU: evaluation.maxTIU,
    maxTKP: evaluation.maxTKP,
    lulusTWK: evaluation.lulusTWK,
    lulusTIU: evaluation.lulusTIU,
    lulusTKP: evaluation.lulusTKP,
    lulusSemua: evaluation.lulusSemua,
    mode,
    formasi,
    passingGradeTWK: evaluation.passingGradeTWK,
    passingGradeTIU: evaluation.passingGradeTIU,
    passingGradeTKP: evaluation.passingGradeTKP,
    passingGradeTotal: evaluation.passingGradeTotal,
    totalMaxSkor: evaluation.totalMaxSkor,
    lulusTotal: evaluation.lulusTotal,
    totalBenar,
    totalSalah,
    totalKosong,
    durasiDetik,
    answers,
    questions,
  };
}

export { PASSING_GRADE };

// ── Seleksi soal sesuai mode dari pool ──────────────────
// Fase 1: Gunakan soal lokal, tracking via localStorage
export function selectQuestionsLocal(
  allQuestions: TryoutQuestion[],
  userId: string,  // userId unik per device, bukan nickname
  mode: TryoutMode = 'full'
): TryoutQuestion[] {
  const historyKey = `dpn_q_history_${userId}`;
  let history: string[] = [];

  try {
    const saved = localStorage.getItem(historyKey);
    if (saved) history = JSON.parse(saved) as string[];
  } catch { history = []; }

  const composition = (TRYOUT_MODE_INFO[mode] ?? TRYOUT_MODE_INFO.full).composition;
  const playable = allQuestions.filter(isPlayableQuestion);
  const twkPool = playable.filter((q) => q.kategori === 'TWK');
  const tiuPool = playable.filter((q) => q.kategori === 'TIU');
  const tkpPool = playable.filter((q) => q.kategori === 'TKP');

  function pickFrom(pool: TryoutQuestion[], count: number): TryoutQuestion[] {
    if (count <= 0 || pool.length === 0) return [];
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

  const selectedTWK = pickFrom(twkPool, Math.min(composition.TWK, twkPool.length));
  const selectedTIU = pickFrom(tiuPool, Math.min(composition.TIU, tiuPool.length));
  const selectedTKP = pickFrom(tkpPool, Math.min(composition.TKP, tkpPool.length));

  const selected = [...selectedTWK, ...selectedTIU, ...selectedTKP];

  // Update history
  const newHistory = [...new Set([...history, ...selected.map((q) => q.id)])];
  try {
    localStorage.setItem(historyKey, JSON.stringify(newHistory));
  } catch { /* ignore */ }

  // Urutan simulasi BKN: TWK dulu, TIU, lalu TKP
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
    const totalMaxSkor =
      result.totalMaxSkor ?? result.maxTWK + result.maxTIU + result.maxTKP;
    const ringkas: TryoutSesiRingkas = {
      id: result.sessionId,
      tanggal: result.tanggal,
      skorTotal: result.skorTotal,
      skorTWK: result.skorTWK,
      skorTIU: result.skorTIU,
      skorTKP: result.skorTKP,
      lulusSemua: result.lulusSemua,
      mode: result.mode,
      formasi: result.formasi,
      durasiDetik: result.durasiDetik,
      totalMaxSkor,
      questionIds: result.questions.map((q) => q.id),
      answers: result.answers.map((a) => ({
        questionIndex: a.questionIndex,
        answer: a.answer,
        status: a.status,
        timeAnswered: a.timeAnswered,
      })),
    };
    const filtered = existing.filter(
      (item) => (item.id && item.id !== ringkas.id) || (!item.id && item.tanggal !== ringkas.tanggal)
    );
    const updated = [ringkas, ...filtered].slice(0, 15);
    localStorage.setItem(key, JSON.stringify(updated));
  } catch { /* ignore */ }
}

/** Reconstruct a complete TryoutResult from a saved summary record + full question bank. */
export function reconstructTryoutResultFromSesi(
  sesi: TryoutSesiRingkas,
  bank: TryoutQuestion[],
  nickname: string,
  fallbackFormasi: Formasi = 'umum'
): TryoutResult | null {
  if (!Array.isArray(sesi.questionIds) || sesi.questionIds.length === 0) {
    return null;
  }
  const byId = new Map<string, TryoutQuestion>();
  for (const q of bank) byId.set(q.id, q);

  const questions: TryoutQuestion[] = [];
  const rawAnswers = Array.isArray(sesi.answers) ? sesi.answers : [];
  const resolvedAnswers: AnswerSlot[] = [];

  sesi.questionIds.forEach((qid, origIdx) => {
    const q = byId.get(qid);
    if (!q) return;
    const matchedSlot = rawAnswers.find((a) => a.questionIndex === origIdx) ?? rawAnswers[origIdx];
    const ans = matchedSlot?.answer ?? null;
    resolvedAnswers.push({
      questionIndex: questions.length,
      answer: ans,
      status: matchedSlot?.status ?? (ans ? 'answered' : 'unanswered'),
      timeAnswered: matchedSlot?.timeAnswered,
    });
    questions.push(q);
  });

  if (questions.length === 0) return null;

  const rebuilt = hitungHasilSesi(
    questions,
    resolvedAnswers,
    nickname,
    sesi.durasiDetik ?? 0,
    sesi.id ?? `ses-${sesi.tanggal}`,
    {
      mode: sesi.mode,
      formasi: sesi.formasi ?? fallbackFormasi,
    }
  );

  return {
    ...rebuilt,
    tanggal: sesi.tanggal,
  };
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
  if (max <= 0) return 0;
  return Math.round((skor / max) * 100);
}

// ── Auto-save progres tryout ───────────────────────────
const AUTOSAVE_KEY = 'dpn_tryout_autosave';

export interface TryoutAutosave {
  sessionId?: string;
  questions: TryoutQuestion[];
  answers: AnswerSlot[];
  currentIndex: number;
  timeLeftSeconds: number;
  savedAt: string;
  mode?: TryoutMode;
  formasi?: Formasi;
  durationSeconds?: number;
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

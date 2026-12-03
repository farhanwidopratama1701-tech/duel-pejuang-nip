import questionsData from '@/data/questions.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import { PASSING_GRADE, MAX_SKOR } from '@/lib/tryoutTypes';
import type { Question, BotDifficulty, Formasi } from '@/lib/types';

const VALID_OPTIONS = new Set(['A', 'B', 'C', 'D', 'E']);
const VALID_FORMASI = new Set<Formasi>(['cumlaude', 'umum', 'daerah']);
const VALID_BOT_DIFF = new Set<BotDifficulty>(['magang', 'pns', 'eselon']);

const QUESTION_MAP = new Map<string, Question>();
for (const q of questionsData as Question[]) {
  QUESTION_MAP.set(q.id, q);
}

export function getServerQuestion(id: string): Question | undefined {
  return QUESTION_MAP.get(id);
}

export function isValidFormasi(value: unknown): value is Formasi {
  return typeof value === 'string' && VALID_FORMASI.has(value as Formasi);
}

export function isValidBotDifficulty(value: unknown): value is BotDifficulty {
  return typeof value === 'string' && VALID_BOT_DIFF.has(value as BotDifficulty);
}

export interface TryoutAnswerInput {
  questionIndex: number;
  answer: string | null;
}

export interface AuthoritativeTryoutScore {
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
  sanitizedAnswers: TryoutAnswerInput[];
}

export function scoreTryoutAuthoritatively(
  questionIds: unknown,
  rawAnswers: unknown
): { ok: true; score: AuthoritativeTryoutScore } | { ok: false; error: string } {
  if (!Array.isArray(questionIds) || questionIds.length === 0 || questionIds.length > 150) {
    return { ok: false, error: 'Daftar ID soal tryout tidak valid.' };
  }

  const seenQids = new Set<string>();
  const resolvedQuestions: Question[] = [];
  for (const rawId of questionIds) {
    if (typeof rawId !== 'string' || seenQids.has(rawId)) {
      return { ok: false, error: 'Terdapat ID soal duplikat atau tidak valid.' };
    }
    const q = QUESTION_MAP.get(rawId);
    if (!q || !isPlayableQuestion(q)) {
      return { ok: false, error: `Soal "${String(rawId)}" tidak ditemukan atau tidak valid.` };
    }
    seenQids.add(rawId);
    resolvedQuestions.push(q);
  }

  const answerByIndex = new Map<number, string | null>();
  if (Array.isArray(rawAnswers)) {
    for (const item of rawAnswers) {
      if (!item || typeof item !== 'object') continue;
      const idx = (item as { questionIndex?: unknown }).questionIndex;
      const ans = (item as { answer?: unknown }).answer;
      if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx >= resolvedQuestions.length) {
        continue;
      }
      if (ans === null || ans === undefined) {
        answerByIndex.set(idx, null);
      } else if (typeof ans === 'string' && VALID_OPTIONS.has(ans)) {
        answerByIndex.set(idx, ans);
      }
    }
  }

  let skorTWK = 0;
  let skorTIU = 0;
  let skorTKP = 0;
  let totalBenar = 0;
  let totalSalah = 0;
  let totalKosong = 0;
  let countTWK = 0;
  let countTIU = 0;
  let countTKP = 0;

  const sanitizedAnswers: TryoutAnswerInput[] = resolvedQuestions.map((q, idx) => {
    const chosen = answerByIndex.get(idx) ?? null;
    if (q.kategori === 'TWK') countTWK += 1;
    else if (q.kategori === 'TIU') countTIU += 1;
    else countTKP += 1;

    if (!chosen) {
      totalKosong += 1;
    } else if (q.kategori === 'TKP' && q.tkpScores) {
      const pts = q.tkpScores[chosen as 'A' | 'B' | 'C' | 'D' | 'E'] ?? 1;
      skorTKP += pts;
      totalBenar += 1;
    } else {
      const correct = chosen === q.jawaban;
      const pts = correct ? 5 : 0;
      if (q.kategori === 'TWK') skorTWK += pts;
      else if (q.kategori === 'TIU') skorTIU += pts;
      else skorTKP += pts;

      if (correct) totalBenar += 1;
      else totalSalah += 1;
    }

    return { questionIndex: idx, answer: chosen };
  });

  const maxTWK = countTWK * 5 || MAX_SKOR.TWK;
  const maxTIU = countTIU * 5 || MAX_SKOR.TIU;
  const maxTKP = countTKP * 5 || MAX_SKOR.TKP;
  const skorTotal = skorTWK + skorTIU + skorTKP;
  const lulusTWK = skorTWK >= PASSING_GRADE.TWK;
  const lulusTIU = skorTIU >= PASSING_GRADE.TIU;
  const lulusTKP = skorTKP >= PASSING_GRADE.TKP;

  return {
    ok: true,
    score: {
      skorTWK,
      skorTIU,
      skorTKP,
      skorTotal,
      maxTWK,
      maxTIU,
      maxTKP,
      lulusTWK,
      lulusTIU,
      lulusTKP,
      lulusSemua: lulusTWK && lulusTIU && lulusTKP,
      totalBenar,
      totalSalah,
      totalKosong,
      sanitizedAnswers,
    },
  };
}

export interface DuelAnswerProofItem {
  questionId: string;
  chosen: string | null;
}

/**
 * Validasi riwayat jawaban duel di server terhadap bank soal asli.
 * Mencegah klaim menang Bot tanpa menjawab satu soal pun yang benar di arena.
 */
export function verifyDuelAnswers(
  rawProof: unknown
): { ok: true; totalRounds: number; verifiedCorrect: number } | { ok: false; error: string } {
  if (rawProof === undefined || rawProof === null) {
    return { ok: true, totalRounds: 0, verifiedCorrect: 0 };
  }
  if (!Array.isArray(rawProof) || rawProof.length > 40) {
    return { ok: false, error: 'Riwayat jawaban duel tidak valid.' };
  }

  let verifiedCorrect = 0;
  for (const row of rawProof) {
    if (!row || typeof row !== 'object') {
      return { ok: false, error: 'Format riwayat duel rusak.' };
    }
    const qid = (row as { questionId?: unknown }).questionId;
    const chosen = (row as { chosen?: unknown }).chosen;
    if (typeof qid !== 'string') {
      return { ok: false, error: 'ID soal pada riwayat duel tidak valid.' };
    }
    const q = QUESTION_MAP.get(qid);
    if (!q || !isPlayableQuestion(q)) {
      return { ok: false, error: 'Soal pada riwayat duel tidak dikenal.' };
    }
    if (chosen !== null && chosen !== undefined) {
      if (typeof chosen !== 'string' || !VALID_OPTIONS.has(chosen)) {
        return { ok: false, error: 'Opsi jawaban duel tidak valid.' };
      }
      if (q.kategori === 'TKP' && q.tkpScores) {
        if ((q.tkpScores[chosen as 'A' | 'B' | 'C' | 'D' | 'E'] ?? 0) >= 4) {
          verifiedCorrect += 1;
        }
      } else if (chosen === q.jawaban) {
        verifiedCorrect += 1;
      }
    }
  }

  return { ok: true, totalRounds: rawProof.length, verifiedCorrect };
}

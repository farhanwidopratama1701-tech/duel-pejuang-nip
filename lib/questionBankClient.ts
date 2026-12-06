import { isPlayableQuestion } from './gameLogic';
import type { Question } from './types';
import type { TryoutQuestion } from './tryoutTypes';

let cachedBank: Question[] | null = null;
let pendingBankPromise: Promise<Question[]> | null = null;

export function getCachedQuestionBank(): Question[] {
  return cachedBank ?? [];
}

export function toTryoutQuestions(list: readonly Question[]): TryoutQuestion[] {
  return list
    .filter(isPlayableQuestion)
    .map((q) => ({
      id: q.id,
      kategori: q.kategori as TryoutQuestion['kategori'],
      subkategori: q.subkategori,
      pertanyaan: q.pertanyaan,
      pilihan: q.pilihan,
      jawaban: q.jawaban,
      pembahasan: q.pembahasan,
      tkpScores: q.tkpScores,
    }));
}

/**
 * Muat bank soal SKD dari endpoint server on-demand dan simpan di memori.
 * Memisahkan 1,5 MB data soal dari bundle awal "/" agar halaman utama cepat dibuka.
 */
export async function loadQuestionBank(): Promise<Question[]> {
  if (cachedBank && cachedBank.length > 0) {
    return cachedBank;
  }
  if (pendingBankPromise) {
    return pendingBankPromise;
  }

  pendingBankPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch('/api/questions', {
        method: 'GET',
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as { ok?: boolean; questions?: Question[] };
      if (!json?.ok || !Array.isArray(json.questions)) {
        throw new Error('Respons bank soal tidak valid');
      }
      const playable = json.questions.filter(isPlayableQuestion);
      cachedBank = playable;
      return playable;
    } finally {
      clearTimeout(timeoutId);
      pendingBankPromise = null;
    }
  })();

  return pendingBankPromise;
}

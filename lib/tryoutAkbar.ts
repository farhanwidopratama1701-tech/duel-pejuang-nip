import type { Formasi, Question } from './types';
import type { TryoutQuestion, TryoutResult } from './tryoutTypes';
import { selectStratifiedPilarQuestions } from './tryoutLogic';

export interface TryoutAkbarScheduleInfo {
  editionKey: string;
  editionLabel: string;
  weekNumber: number;
  isWeekendWindowOpen: boolean;
  statusLabel: string;
  countdownText: string;
  scheduleSummary: string;
}

export interface TryoutAkbarRecord {
  editionKey: string;
  editionLabel: string;
  nickname: string;
  formasi: Formasi;
  skorTotal: number;
  skorTWK: number;
  skorTIU: number;
  skorTKP: number;
  lulusSemua: boolean;
  completedAt: string;
}

const AKBAR_STORAGE_KEY = 'dpn_akbar_participation_v1';
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** PRNG deterministik Mulberry32 dari string seed edisi Tryout Akbar. */
export function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getIsoWeekWib(wibDate: Date): { year: number; week: number } {
  const temp = new Date(Date.UTC(wibDate.getUTCFullYear(), wibDate.getUTCMonth(), wibDate.getUTCDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((temp.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7);
  return { year: temp.getUTCFullYear(), week: weekNo };
}

/**
 * Jadwal Tryout Akbar Nasional setiap Akhir Pekan: Sabtu 08:00 WIB – Minggu 22:00 WIB.
 * Menghasilkan seed edisi pekan konsisten untuk seluruh peserta Indonesia.
 */
export function getTryoutAkbarSchedule(nowMs = Date.now()): TryoutAkbarScheduleInfo {
  const wibDate = new Date(nowMs + WIB_OFFSET_MS);
  const day = wibDate.getUTCDay(); // 0 = Min, 6 = Sab
  const hour = wibDate.getUTCHours();

  const { year, week } = getIsoWeekWib(wibDate);
  const weekPadded = String(week).padStart(2, '0');
  const editionKey = `akbar-${year}-W${weekPadded}`;
  const editionLabel = `Edisi Pekan #${weekPadded} (${year})`;

  const isWeekendWindowOpen =
    (day === 6 && hour >= 8) || (day === 0 && hour < 22);

  let diffMs = 0;
  if (isWeekendWindowOpen) {
    // Hitung sisa waktu hingga Minggu 22:00 WIB
    const endSundayWib = Date.UTC(
      wibDate.getUTCFullYear(),
      wibDate.getUTCMonth(),
      wibDate.getUTCDate() + (day === 6 ? 1 : 0),
      22,
      0,
      0
    );
    diffMs = Math.max(0, endSundayWib - wibDate.getTime());
  } else {
    // Hitung waktu menuju Sabtu 08:00 WIB berikutnya
    const daysUntilSat = day === 6 ? 0 : (6 - day + 7) % 7;
    const nextSatWib = Date.UTC(
      wibDate.getUTCFullYear(),
      wibDate.getUTCMonth(),
      wibDate.getUTCDate() + (day === 6 && hour >= 22 ? 7 : daysUntilSat),
      8,
      0,
      0
    );
    diffMs = Math.max(0, nextSatWib - wibDate.getTime());
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const d = Math.floor(totalMinutes / (24 * 60));
  const h = Math.floor((totalMinutes % (24 * 60)) / 60);
  const m = totalMinutes % 60;
  const countdownText = d > 0 ? `${d}h ${h}j` : h > 0 ? `${h}j ${m}m` : `${m}m`;

  return {
    editionKey,
    editionLabel,
    weekNumber: week,
    isWeekendWindowOpen,
    statusLabel: isWeekendWindowOpen ? 'Sedang Berlangsung (Akhir Pekan)' : 'Pemanasan Paket Serentak',
    countdownText: isWeekendWindowOpen
      ? `Berakhir dlm ${countdownText}`
      : `Sesi Akbar dlm ${countdownText}`,
    scheduleSummary: 'Setiap Sabtu 08:00 WIB – Minggu 22:00 WIB · Paket 110 Soal Serentak Nasional',
  };
}

export function isValidAkbarEditionKey(val: unknown): val is string {
  return typeof val === 'string' && /^akbar-\d{4}-W\d{2}$/.test(val);
}

/** Memilih paket 110 soal Kisi-Kisi BKN identik bagi seluruh peserta edisi Akbar pekan ini. */
export function selectAkbarExamQuestions<T extends Pick<TryoutQuestion | Question, 'id' | 'kategori' | 'subkategori'>>(
  pool: readonly T[],
  editionKey: string
): T[] {
  const rng = createSeededRng(`${editionKey}-v1`);
  // Urutkan kanonik berdasar ID sebelum seeded-shuffle agar urutan input client/server 100% identik
  const canonical = [...pool].sort((a, b) => a.id.localeCompare(b.id));
  const twk = selectStratifiedPilarQuestions(canonical, 'TWK', 30, { rng }).picked;
  const tiu = selectStratifiedPilarQuestions(canonical, 'TIU', 35, { rng }).picked;
  const tkp = selectStratifiedPilarQuestions(canonical, 'TKP', 45, { rng }).picked;
  return [...twk, ...tiu, ...tkp];
}

export function loadAkbarParticipation(): TryoutAkbarRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AKBAR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TryoutAkbarRecord[]) : [];
  } catch {
    return [];
  }
}

export function loadAkbarRecordForEdition(editionKey: string): TryoutAkbarRecord | null {
  return loadAkbarParticipation().find((r) => r.editionKey === editionKey) ?? null;
}

export function recordAkbarParticipation(editionKey: string, result: TryoutResult): void {
  if (typeof window === 'undefined' || !isValidAkbarEditionKey(editionKey)) return;
  try {
    const info = getTryoutAkbarSchedule();
    const record: TryoutAkbarRecord = {
      editionKey,
      editionLabel: info.editionLabel,
      nickname: result.nickname || 'Pejuang NIP',
      formasi: result.formasi ?? 'umum',
      skorTotal: result.skorTotal,
      skorTWK: result.skorTWK,
      skorTIU: result.skorTIU,
      skorTKP: result.skorTKP,
      lulusSemua: result.lulusSemua,
      completedAt: result.tanggal || new Date().toISOString(),
    };
    const prev = loadAkbarParticipation().filter((r) => r.editionKey !== editionKey);
    const updated = [record, ...prev].slice(0, 12);
    localStorage.setItem(AKBAR_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
}

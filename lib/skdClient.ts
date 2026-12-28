import type { StudySourceCollection } from './studyCatalog';
import type { Question } from './types';
import type { Kategori } from './types';
import type { ClampedMixSelection, MixSelection } from './studyQuestionMix';
import { formatSubkategori } from './gameLogic';
import type { TryoutSourceStockMatrix } from './tryoutTypes';
import { STUDY_MATERIALS, matchModuleQuestions } from './studyMaterials';

export interface SkdOverview {
  version: string;
  total: number;
  counts: Record<'TWK' | 'TIU' | 'TKP', number>;
  collections: StudySourceCollection[];
  preview: Question[];
  topics: { kategori: Kategori; subkategori: string; source: string; count: number }[];
  sourceStock?: TryoutSourceStockMatrix;
}

export interface SkdFilters {
  kategori?: string;
  source?: string;
  model?: string;
  topic?: string;
  search?: string;
  page?: number;
  material?: string;
  review?: boolean;
}

export interface SkdBrowseResult {
  version?: string;
  reviewReasons?: Record<string, string[]>;
  questions: Question[];
  total: number;
  page: number;
  totalPages: number;
  topics: { key: string; kategori: 'TWK' | 'TIU' | 'TKP'; shortLabel: string; label: string; count: number }[];
}

function paramsFor(filters: SkdFilters) {
  const params = new URLSearchParams();
  if (filters.kategori) params.set('kategori', filters.kategori);
  if (filters.source) params.set('source', filters.source);
  if (filters.model) params.set('model', filters.model);
  if (filters.topic) params.set('topic', filters.topic);
  if (filters.material) params.set('material', filters.material);
  if (filters.review) params.set('review', '1');
  if (filters.search) params.set('q', filters.search);
  if (filters.page) params.set('page', String(filters.page));
  return params;
}

async function readJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat soal.');
  const json = await res.json() as T & { ok?: boolean };
  if (!json.ok) throw new Error('Respons bank soal tidak valid.');
  return json;
}

let overviewPromise: Promise<SkdOverview> | null = null;
export function loadSkdOverview(): Promise<SkdOverview> {
  if (!overviewPromise) {
    overviewPromise = readJson<SkdOverview>('/api/questions/overview').catch(async (error) => {
      const db = await openOfflineBank();
      const saved = db ? await readStore<{ overview: SkdOverview }>(db, OFFLINE_META) : null;
      db?.close();
      if (saved?.overview) return saved.overview;
      overviewPromise = null;
      throw error;
    });
  }
  return overviewPromise;
}

export async function browseSkd(filters: SkdFilters, signal?: AbortSignal): Promise<SkdBrowseResult> {
  try {
    return await readJson<SkdBrowseResult>('/api/questions/browse?' + paramsFor(filters), signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    if (filters.review) throw error;
    const result = await scanOffline(filters, false, signal);
    if (result) return result;
    throw error;
  }
}

export async function practiceSkd(filters: SkdFilters, limit = 10): Promise<Question[]> {
  const params = paramsFor(filters);
  params.set('limit', String(limit));
  try {
    const data = await readJson<{ questions: Question[] }>('/api/questions/practice?' + params);
    return data.questions;
  } catch (error) {
    const result = await scanOffline(filters, true, undefined, limit);
    if (result) return result.questions;
    throw error;
  }
}

export async function lookupQuestions(ids: readonly string[]): Promise<Question[]> {
  const result: Question[] = [];
  try {
  for (let i = 0; i < ids.length; i += 160) {
    const res = await fetch('/api/questions/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: ids.slice(i, i + 160) }),
    });
    if (!res.ok) throw new Error('Gagal memuat soal tersimpan.');
    const data = await res.json() as { ok: boolean; questions: Question[] };
    if (!data.ok || !Array.isArray(data.questions)) throw new Error('Respons soal tidak valid.');
    result.push(...data.questions);
  }
  return result;
  } catch (error) {
    const db = await openOfflineBank();
    const meta = db ? await readStore<{ pages: number; version: string }>(db, OFFLINE_META) : null;
    if (!db || !meta) { db?.close(); throw error; }
    const wanted = new Set(ids);
    const found = new Map<string, Question>();
    try {
      for (let page = 0; page < meta.pages && found.size < wanted.size; page++) {
        const row = await readStore<{ questions: Question[] }>(db, offlinePageKey(meta.version, page));
        for (const q of row?.questions ?? []) if (wanted.has(q.id)) found.set(q.id, q);
      }
    } finally { db.close(); }
    return ids.flatMap((id) => found.has(id) ? [found.get(id)!] : []);
  }
}

export type QuestionSummary = Pick<Question, 'id' | 'kategori' | 'subkategori' | 'source' | 'moduleSlug'>;

export async function lookupQuestionSummaries(ids: readonly string[]): Promise<QuestionSummary[]> {
  const summaries: QuestionSummary[] = [];
  try {
    for (let i = 0; i < ids.length; i += 160) {
      const res = await fetch('/api/questions/summaries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: ids.slice(i, i + 160) }),
      });
      if (!res.ok) throw new Error('Gagal memuat ringkasan soal.');
      const data = await res.json() as { ok: boolean; summaries: QuestionSummary[] };
      if (!data.ok || !Array.isArray(data.summaries)) throw new Error('Respons ringkasan tidak valid.');
      summaries.push(...data.summaries);
    }
  } catch (error) {
    const db = await openOfflineBank();
    const meta = db ? await readStore<{ version: string; pages: number }>(db, OFFLINE_META) : null;
    if (!db || !meta) { db?.close(); throw error; }
    const wanted = new Set(ids);
    summaries.length = 0;
    try {
      for (let page = 0; page < meta.pages; page++) {
        const row = await readStore<{ questions: Question[] }>(db, offlinePageKey(meta.version, page));
        for (const q of row?.questions ?? []) if (wanted.has(q.id)) {
          const { id, kategori, subkategori, source, moduleSlug } = q;
          summaries.push({ id, kategori, subkategori, source, moduleSlug });
        }
      }
    } finally { db.close(); }
  }
  return summaries;
}

// Reuse the bank's IndexedDB store. Offline pages are written only on request.
const OFFLINE_META = 'skd-offline-meta-v1';
const OFFLINE_PAGE_SIZE = 15;
function offlinePageKey(version: string, page: number) {
  return 'skd-offline-' + version + '-' + page;
}
function openOfflineBank(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open('duel-pejuang-nip-bank', 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('packs')) req.result.createObjectStore('packs');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => resolve(null);
  });
}
function readStore<T>(db: IDBDatabase, key: string): Promise<T | null> {
  return new Promise((resolve) => {
    const req = db.transaction('packs', 'readonly').objectStore('packs').get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => resolve(null);
  });
}
function writeStore(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('packs', 'readwrite');
    tx.objectStore('packs').put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Penyimpanan offline gagal.'));
    tx.onabort = () => reject(tx.error ?? new Error('Penyimpanan offline dibatalkan.'));
  });
}

export async function saveOfflineSkd(): Promise<void> {
  const overview = await readJson<SkdOverview>('/api/questions/overview');
  const db = await openOfflineBank();
  if (!db) throw new Error('Penyimpanan offline tidak tersedia.');
  try {
    const pages = Math.ceil(overview.total / OFFLINE_PAGE_SIZE);
    for (let page = 0; page < pages; page++) {
      const data = await readJson<SkdBrowseResult>('/api/questions/browse?page=' + (page + 1));
      if (data.version !== overview.version) throw new Error('Versi bank soal berubah. Ulangi penyimpanan offline.');
      await writeStore(db, offlinePageKey(overview.version, page), { questions: data.questions });
    }
    await writeStore(db, OFFLINE_META, { overview, version: overview.version, pages });
  } finally { db.close(); }
}

async function scanOffline(filters: SkdFilters, sample: boolean, signal?: AbortSignal, limit = 10): Promise<SkdBrowseResult | null> {
  const db = await openOfflineBank();
  if (!db) return null;
  try {
    const meta = await readStore<{ version: string; pages: number }>(db, OFFLINE_META);
    if (!meta) return null;
    const topics = new Map<string, SkdBrowseResult['topics'][number]>();
    const questions: Question[] = [];
    const page = Math.max(1, Math.floor(filters.page || 1));
    const search = filters.search?.trim().toLocaleLowerCase('id-ID') ?? '';
    const sampleLimit = Math.max(1, Math.min(25, limit));
    const material = filters.material ? STUDY_MATERIALS.find((m) => m.id === filters.material && !m.moduleSlug) : undefined;
    let total = 0;
    for (let i = 0; i < meta.pages; i++) {
      if (signal?.aborted) throw new Error('Dibatalkan.');
      const row = await readStore<{ questions: Question[] }>(db, offlinePageKey(meta.version, i));
      for (const q of row?.questions ?? []) {
        if (filters.material && (!material || !matchModuleQuestions(material, [q]).length)) continue;
        if (filters.kategori && filters.kategori !== 'ALL' && q.kategori !== filters.kategori) continue;
        if (filters.source && q.source?.collectionId !== filters.source) continue;
        if (filters.model && q.source?.modelId !== filters.model) continue;
        const shortLabel = formatSubkategori(q.subkategori) || q.kategori;
        const key = q.kategori + '::' + shortLabel;
        const topic = topics.get(key) ?? {
          key, kategori: q.kategori, shortLabel,
          label: !filters.kategori || filters.kategori === 'ALL' ? q.kategori + ' · ' + shortLabel : shortLabel,
          count: 0,
        };
        topic.count++;
        topics.set(key, topic);
        if (filters.topic && filters.topic !== 'ALL' && key !== filters.topic) continue;
        if (search && ![q.id, q.pertanyaan, q.subkategori, ...Object.values(q.pilihan), q.pembahasan]
          .join(' ').toLocaleLowerCase('id-ID').includes(search)) continue;
        total++;
        if (sample) {
          if (questions.length < sampleLimit) questions.push(q);
          else {
            const j = Math.floor(Math.random() * total);
            if (j < sampleLimit) questions[j] = q;
          }
        } else if (total > (page - 1) * OFFLINE_PAGE_SIZE && total <= page * OFFLINE_PAGE_SIZE) questions.push(q);
      }
    }
    const totalPages = Math.max(1, Math.ceil(total / OFFLINE_PAGE_SIZE));
    if (!sample && page > totalPages) return await scanOffline({ ...filters, page: totalPages }, false, signal, limit);
    return {
      questions, total, page: Math.min(page, totalPages), totalPages,
      topics: [...topics.values()].sort((a, b) => a.label.localeCompare(b.label, 'id')),
    };
  } finally { db.close(); }
}

export async function selectRoomSkd(topic: string, subtopic: string | null, selections: MixSelection[]) {
  const res = await fetch('/api/questions/room-selection', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, subtopic, selections }),
  });
  if (!res.ok) throw new Error('Gagal menyiapkan sesi belajar.');
  const data = await res.json() as {
    ok: boolean;
    ids: string[];
    groups: Record<Kategori, number>;
    shortage?: { selection: MixSelection; available: number };
    actualCounts?: Record<string, number>;
    clamped?: ClampedMixSelection[];
  };
  if (!data.ok || !Array.isArray(data.ids)) throw new Error('Respons sesi tidak valid.');
  return data;
}

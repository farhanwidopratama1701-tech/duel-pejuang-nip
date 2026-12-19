import { isPlayableQuestion } from './gameLogic';
import type {
  Question,
  QuestionBankManifest,
  QuestionPackSlug,
  StudyCatalogManifest,
} from './types';
import { getPackSlugsForTryoutMode, type TryoutMode, type TryoutQuestion } from './tryoutTypes';
import { inferPackSlugsFromQuestionIds } from './tryoutLogic';

const IDB_DB_NAME = 'duel-pejuang-nip-bank';
const IDB_STORE_NAME = 'packs';
const IDB_BANK_KEY = 'skd-full-bank';
const IDB_EXTRA_TRACKS_KEY = 'extra-tracks-v2';
const IDB_MANIFEST_KEY = 'catalog-manifest-v1';
const PACK_LIST: QuestionPackSlug[] = ['twk', 'tiu', 'tkp'];

interface CachedIdbBankRecord {
  version: string;
  savedAt: number;
  questions: Question[];
}

interface CachedIdbManifestRecord {
  savedAt: number;
  manifest: StudyCatalogManifest;
}

let cachedBank: Question[] | null = null;
let cachedVersion: string | null = null;
let pendingBankPromise: Promise<Question[]> | null = null;
let cachedExtraTracks: Question[] | null = null;
let pendingExtraTracksPromise: Promise<Question[]> | null = null;
let cachedCatalogManifest: StudyCatalogManifest | null = null;
let pendingCatalogManifestPromise: Promise<StudyCatalogManifest | null> | null = null;
const cachedModulePacks = new Map<string, Question[]>();
const pendingModulePackPromises = new Map<string, Promise<Question[]>>();

export function getCachedQuestionBank(): Question[] {
  return cachedBank ?? [];
}

export function getCachedExtraTrackQuestions(): Question[] {
  return cachedExtraTracks ?? [];
}

export function getCachedModulePack(slug: string): Question[] | null {
  return cachedModulePacks.get(slug) ?? null;
}

export function getCachedQuestionBankVersion(): string | null {
  return cachedVersion;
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
      ...(q.imageSrc ? { imageSrc: q.imageSrc } : {}),
      ...(q.imageAlt ? { imageAlt: q.imageAlt } : {}),
      ...(q.examTrack ? { examTrack: q.examTrack } : {}),
      ...(q.moduleSlug ? { moduleSlug: q.moduleSlug } : {}),
      ...(q.scoreScale ? { scoreScale: q.scoreScale } : {}),
      ...((q as { sourceCollection?: string }).sourceCollection || q.source?.collectionId
        ? {
            sourceCollection:
              (q as { sourceCollection?: string }).sourceCollection ?? q.source?.collectionId,
          }
        : {}),
    }));
}

function openBankIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbBank(storeKey = IDB_BANK_KEY): Promise<CachedIdbBankRecord | null> {
  const db = await openBankIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(storeKey);
      req.onsuccess = () => {
        const val = req.result as CachedIdbBankRecord | undefined;
        resolve(val && Array.isArray(val.questions) ? val : null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeIdbBank(record: CachedIdbBankRecord, storeKey = IDB_BANK_KEY): Promise<void> {
  const db = await openBankIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      tx.objectStore(IDB_STORE_NAME).put(record, storeKey);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

function scheduleIdbBankWrite(record: CachedIdbBankRecord, storeKey = IDB_BANK_KEY): void {
  if (typeof window === 'undefined') return;
  window.setTimeout(() => {
    void writeIdbBank(record, storeKey);
  }, 150);
}

async function fetchManifestWithTimeout(timeoutMs = 3_000): Promise<QuestionBankManifest | null> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/api/questions/meta', {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as QuestionBankManifest;
    return json?.ok && typeof json.version === 'string' ? json : null;
  } catch {
    return null;
  } finally {
    clearTimeout(id);
  }
}

export async function loadQuestionPack(
  pack: QuestionPackSlug,
  signal?: AbortSignal,
  version?: string | null
): Promise<{ questions: Question[]; version?: string }> {
  let res: Response;
  if (version) {
    try {
      res = await fetch(`/data/packs/${pack}.json?v=${encodeURIComponent(version)}`, {
        method: 'GET',
        signal,
      });
      if (res.ok) {
        const questions = (await res.json()) as Question[];
        if (Array.isArray(questions)) {
          return { questions: questions.filter(isPlayableQuestion), version };
        }
      }
    } catch {
      // The API route below remains available through the service worker's offline cache.
    }
  }

  res = await fetch(
    `/api/questions/${pack}${version ? `?v=${encodeURIComponent(version)}` : ''}`,
    { method: 'GET', ...(version ? {} : { cache: 'no-store' as RequestCache }), signal }
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat memuat pack ${pack}`);
  }
  const json = (await res.json()) as {
    ok?: boolean;
    version?: string;
    questions?: Question[];
  };
  if (!json?.ok || !Array.isArray(json.questions)) {
    throw new Error(`Respons pack ${pack} tidak valid`);
  }
  return {
    questions: json.questions.filter(isPlayableQuestion),
    version: json.version,
  };
}

/**
 * Muat 5.000+ bank soal SKD lewat cache IndexedDB berversi atau shard paralel per pilar (/api/questions/[pack]),
 * dengan fallback aman ke /api/questions agar ringan di seluler maupun saat offline.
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
    const timeoutId = setTimeout(() => controller.abort(), 16_000);
    try {
      const [idbRecord, manifest] = await Promise.all([
        readIdbBank(),
        fetchManifestWithTimeout(3_000),
      ]);

      // Jika IndexedDB masih segar sesuai versi manifest (atau sedang offline total), pakai instan!
      if (idbRecord && idbRecord.questions.length > 0) {
        const versionMatches = !manifest || idbRecord.version === manifest.version;
        if (versionMatches) {
          const playableCached = idbRecord.questions.filter(isPlayableQuestion);
          if (playableCached.length > 0) {
            cachedBank = playableCached;
            cachedVersion = idbRecord.version;
            return playableCached;
          }
        }
      }

      // Ambil 3 shard per pilar paralel agar payload dipecah ringan
      let playable: Question[] = [];
      let nextVersion = manifest?.version ?? `v-${Date.now()}`;

      try {
        const shardResults = await Promise.all(
          PACK_LIST.map((pack) => loadQuestionPack(pack, controller.signal, manifest?.version))
        );
        playable = shardResults.flatMap((r) => r.questions);
        const firstVer = shardResults.find((r) => r.version)?.version;
        if (firstVer) nextVersion = firstVer;
      } catch {
        // Fallback aman ke endpoint agregat /api/questions
        const res = await fetch('/api/questions', {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) {
          if (idbRecord?.questions?.length) {
            const offlinePlayable = idbRecord.questions.filter(isPlayableQuestion);
            cachedBank = offlinePlayable;
            cachedVersion = idbRecord.version;
            return offlinePlayable;
          }
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as { ok?: boolean; questions?: Question[] };
        if (!json?.ok || !Array.isArray(json.questions)) {
          throw new Error('Respons bank soal tidak valid');
        }
        playable = json.questions.filter(isPlayableQuestion);
      }

      cachedBank = playable;
      cachedVersion = nextVersion;
      scheduleIdbBankWrite({ version: nextVersion, savedAt: Date.now(), questions: playable });
      return playable;
    } finally {
      clearTimeout(timeoutId);
      pendingBankPromise = null;
    }
  })();

  return pendingBankPromise;
}

/**
 * Muat bank soal Jalur Lanjutan (PPPK 1-4, Psikotes SKB, & Kedinasan STAN/STIS) dari /api/questions/tracks
 * dengan cache IndexedDB berversi supaya terpisah rapi dari bank SKD 5.000.
 */
export async function loadExtraTrackQuestions(): Promise<Question[]> {
  if (cachedExtraTracks && cachedExtraTracks.length > 0) {
    return cachedExtraTracks;
  }
  if (pendingExtraTracksPromise) {
    return pendingExtraTracksPromise;
  }

  pendingExtraTracksPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12_000);
    try {
      const [idbRecord, manifest] = await Promise.all([
        readIdbBank(IDB_EXTRA_TRACKS_KEY),
        fetchManifestWithTimeout(2_500),
      ]);

      if (idbRecord && idbRecord.questions.length > 0) {
        const versionMatches = !manifest || idbRecord.version === manifest.version;
        if (versionMatches) {
          const playableCached = idbRecord.questions.filter(isPlayableQuestion);
          if (playableCached.length > 0) {
            cachedExtraTracks = playableCached;
            return playableCached;
          }
        }
      }

      const res = await fetch(
        `/api/questions/tracks${manifest?.version ? `?v=${encodeURIComponent(manifest.version)}` : ''}`,
        {
        method: 'GET',
        ...(manifest?.version ? {} : { cache: 'no-store' as RequestCache }),
        signal: controller.signal,
        }
      );
      if (!res.ok) {
        if (idbRecord?.questions?.length) {
          cachedExtraTracks = idbRecord.questions.filter(isPlayableQuestion);
          return cachedExtraTracks;
        }
        throw new Error(`HTTP ${res.status} saat memuat bank jalur lanjutan`);
      }

      const json = (await res.json()) as {
        ok?: boolean;
        version?: string;
        questions?: Question[];
      };
      if (!json?.ok || !Array.isArray(json.questions)) {
        throw new Error('Respons bank jalur lanjutan tidak valid');
      }

      const playable = json.questions.filter(isPlayableQuestion);
      cachedExtraTracks = playable;
      const version = json.version ?? manifest?.version ?? `ext-${Date.now()}`;
      scheduleIdbBankWrite({ version, savedAt: Date.now(), questions: playable }, IDB_EXTRA_TRACKS_KEY);
      return playable;
    } catch {
      const idbFallback = await readIdbBank(IDB_EXTRA_TRACKS_KEY);
      if (idbFallback?.questions?.length) {
        const playable = idbFallback.questions.filter(isPlayableQuestion);
        cachedExtraTracks = playable;
        return playable;
      }
      return [];
    } finally {
      clearTimeout(timeoutId);
      pendingExtraTracksPromise = null;
    }
  })();

  return pendingExtraTracksPromise;
}

async function readIdbManifest(): Promise<StudyCatalogManifest | null> {
  const db = await openBankIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const req = tx.objectStore(IDB_STORE_NAME).get(IDB_MANIFEST_KEY);
      req.onsuccess = () => {
        const val = req.result as CachedIdbManifestRecord | undefined;
        resolve(val?.manifest?.ok ? val.manifest : null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeIdbManifest(manifest: StudyCatalogManifest): Promise<void> {
  const db = await openBankIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      tx.objectStore(IDB_STORE_NAME).put({ savedAt: Date.now(), manifest }, IDB_MANIFEST_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Muat manifest ringkas 17 x 5.000 soal (/data/catalog-manifest.json, ~120 KB) untuk hitungan
 * instan Direktori Ruang Belajar tanpa mengunduh seluruh 85.000 soal saat awal buka.
 */
export async function loadCatalogManifest(): Promise<StudyCatalogManifest | null> {
  if (cachedCatalogManifest) return cachedCatalogManifest;
  if (pendingCatalogManifestPromise) return pendingCatalogManifestPromise;

  pendingCatalogManifestPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5_000);
    try {
      const res = await fetch('/data/catalog-manifest.json', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (res.ok) {
        const json = (await res.json()) as StudyCatalogManifest;
        if (json?.ok && json.modules) {
          cachedCatalogManifest = json;
          void writeIdbManifest(json);
          return json;
        }
      }
      const fallback = await readIdbManifest();
      if (fallback) cachedCatalogManifest = fallback;
      return fallback;
    } catch {
      const fallback = await readIdbManifest();
      if (fallback) cachedCatalogManifest = fallback;
      return fallback;
    } finally {
      clearTimeout(timeoutId);
      pendingCatalogManifestPromise = null;
    }
  })();

  return pendingCatalogManifestPromise;
}

/**
 * Muat shard 5.000 soal per modul (/data/packs/<slug>.json) secara on-demand hanya ketika pengguna
 * membuka workspace modul terkait, lengkap dengan cache IndexedDB per modul.
 */
export async function loadModulePackQuestions(slug: string): Promise<Question[]> {
  const cached = cachedModulePacks.get(slug);
  if (cached && cached.length > 0) return cached;

  const existing = pendingModulePackPromises.get(slug);
  if (existing) return existing;

  const idbKey = `pack-${slug}-v1`;
  const promise = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20_000);
    try {
      const [idbRecord, manifest] = await Promise.all([
        readIdbBank(idbKey),
        loadCatalogManifest().catch(() => null),
      ]);

      const expectedCount = manifest?.modules?.[slug];
      if (
        idbRecord &&
        idbRecord.questions.length > 0 &&
        (!manifest || idbRecord.version === manifest.version) &&
        (!expectedCount || idbRecord.questions.length >= expectedCount)
      ) {
        const playableCached = idbRecord.questions.filter(isPlayableQuestion);
        if (playableCached.length > 0) {
          cachedModulePacks.set(slug, playableCached);
          return playableCached;
        }
      }

      const res = await fetch(`/data/packs/${encodeURIComponent(slug)}.json`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok) {
        if (idbRecord?.questions?.length) {
          const offlinePlayable = idbRecord.questions.filter(isPlayableQuestion);
          cachedModulePacks.set(slug, offlinePlayable);
          return offlinePlayable;
        }
        throw new Error(`HTTP ${res.status} saat memuat modul ${slug}`);
      }

      const rawList = (await res.json()) as Question[];
      if (!Array.isArray(rawList)) {
        throw new Error(`Format shard modul '${slug}' tidak valid`);
      }

      const playable = rawList.filter(isPlayableQuestion);
      cachedModulePacks.set(slug, playable);
      const nextVersion = manifest?.version ?? `pack-${slug}-${playable.length}`;
      scheduleIdbBankWrite({ version: nextVersion, savedAt: Date.now(), questions: playable }, idbKey);
      return playable;
    } catch {
      const idbFallback = await readIdbBank(idbKey);
      if (idbFallback?.questions?.length) {
        const playable = idbFallback.questions.filter(isPlayableQuestion);
        cachedModulePacks.set(slug, playable);
        return playable;
      }
      if (typeof caches !== 'undefined') {
        const cachedRes = await caches
          .match(`/data/packs/${encodeURIComponent(slug)}.json`)
          .catch(() => undefined);
        if (cachedRes?.ok) {
          const rawList = (await cachedRes.json().catch(() => null)) as Question[] | null;
          if (Array.isArray(rawList)) {
            const playable = rawList.filter(isPlayableQuestion);
            cachedModulePacks.set(slug, playable);
            return playable;
          }
        }
      }
      return [];
    } finally {
      clearTimeout(timeoutId);
      pendingModulePackPromises.delete(slug);
    }
  })();

  pendingModulePackPromises.set(slug, promise);
  return promise;
}

function dedupeQuestionsById(lists: readonly (readonly Question[])[]): Question[] {
  const byId = new Map<string, Question>();
  for (const list of lists) {
    for (const q of list) {
      if (!byId.has(q.id)) byId.set(q.id, q);
    }
  }
  return Array.from(byId.values());
}

/**
 * Muat pool soal lengkap langsung dari shard modul yang sesuai dengan mode Tryout
 * (mis. 15.000 SKD dari {twk,tiu,tkp}.json atau paket PPPK / Kedinasan / SKB).
 */
export async function loadQuestionsForTryoutMode(mode: TryoutMode = 'full'): Promise<Question[]> {
  const slugs = getPackSlugsForTryoutMode(mode);
  const shardLists = await Promise.all(slugs.map((slug) => loadModulePackQuestions(slug)));
  const merged = dedupeQuestionsById(shardLists);
  if (merged.length > 0) return merged;

  const fallbackLists = await Promise.all([loadQuestionBank(), loadExtraTrackQuestions()]);
  return dedupeQuestionsById(fallbackLists);
}

/**
 * Muat soal berdasarkan daftar ID (mis. untuk Bedah Soal riwayat & fallback submit offline).
 */
export async function loadQuestionsForIds(
  questionIds: readonly string[],
  modeHint?: TryoutMode
): Promise<Question[]> {
  if (questionIds.length === 0) return [];
  const slugs = inferPackSlugsFromQuestionIds(questionIds, modeHint);
  const shardLists = await Promise.all(slugs.map((slug) => loadModulePackQuestions(slug)));
  const needExtra = questionIds.some((id) => id.startsWith('ORIG-EXTRA-'));
  const extraList = needExtra ? await loadExtraTrackQuestions() : [];
  const merged = dedupeQuestionsById([...shardLists, extraList]);
  if (merged.length > 0) return merged;

  const fallbackLists = await Promise.all([loadQuestionBank(), loadExtraTrackQuestions()]);
  return dedupeQuestionsById(fallbackLists);
}

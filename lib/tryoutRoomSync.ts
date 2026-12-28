import type { AnswerSlot, AnswerStatus, TryoutParticipant, TryoutResult } from './tryoutTypes';

export type TryoutAnswerEntry = {
  key: string;
  roomCode: string;
  sessionEpoch: string;
  userId: string;
  questionIndex: number;
  questionId: string;
  answer: string | null;
  status: AnswerStatus;
  updatedAtMs: number;
  synced: boolean;
};

export type TryoutPendingSubmission = {
  roomCode: string;
  sessionEpoch: string;
  userId: string;
  nickname: string;
  durationSeconds: number;
  sessionId: string;
  submittedAtMs: number;
  synced: boolean;
};

export type TryoutRoomSessionRecord = {
  roomCode: string;
  sessionEpoch: string;
  hostUserId: string;
  questionIds: string[];
  startedAtMs: number;
  durationSeconds: number;
  participants: TryoutParticipant[];
  status: 'active' | 'revealed';
  updatedAtMs: number;
};

export type TryoutSubmissionRecord = {
  userId: string;
  nickname: string;
  durationSeconds: number;
  result: TryoutResult | null;
  submittedAtMs: number;
};

export type TryoutRoomSyncResponse = {
  ok: boolean;
  persistence: 'supabase' | 'memory';
  session: TryoutRoomSessionRecord | null;
  answersByUser: Record<string, AnswerSlot[]>;
  submissions: TryoutSubmissionRecord[];
};

const OUTBOX_KEY = 'dpn_tryout_answer_outbox_v1';
const PENDING_SUBMIT_KEY = 'dpn_tryout_pending_submit_v1';
const CLIENT_ID_KEY = 'dpn_tryout_client_id_v1';
const MAX_OUTBOX_ENTRIES = 1200;

export function makeTryoutAnswerKey(
  roomCode: string,
  sessionEpoch: string,
  userId: string,
  questionIndex: number
): string {
  return `${roomCode.trim().toUpperCase()}:${sessionEpoch}:${userId}:${questionIndex}`;
}

export function makeTryoutSessionEpoch(startedAtMs: number): string {
  return `ep-${startedAtMs}`;
}

/**
 * Tab-stable participant ID for Tryout Bareng so reconnects and page refreshes
 * keep the exact same identity and answer slot while separate tabs stay distinct.
 */
export function getStableTryoutUserId(baseUserId: string): string {
  if (typeof window === 'undefined') return `${baseUserId}-srv`;
  try {
    const existing = window.sessionStorage.getItem(CLIENT_ID_KEY);
    if (existing && existing.startsWith(`${baseUserId}-`)) return existing;
    const generated = `${baseUserId}-${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return `${baseUserId}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function readOutbox(): TryoutAnswerEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TryoutAnswerEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as TryoutAnswerEntry).key === 'string' &&
        typeof (item as TryoutAnswerEntry).roomCode === 'string' &&
        typeof (item as TryoutAnswerEntry).sessionEpoch === 'string' &&
        typeof (item as TryoutAnswerEntry).userId === 'string' &&
        typeof (item as TryoutAnswerEntry).questionIndex === 'number'
    );
  } catch {
    return [];
  }
}

function writeOutbox(entries: TryoutAnswerEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed =
      entries.length > MAX_OUTBOX_ENTRIES
        ? entries.slice(entries.length - MAX_OUTBOX_ENTRIES)
        : entries;
    window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(trimmed));
  } catch {
    // Storage may be unavailable.
  }
}

/** Idempotent latest-write-wins upsert into the persistent local outbox. */
export function enqueueTryoutAnswer(
  entry: Omit<TryoutAnswerEntry, 'key' | 'synced'>
): TryoutAnswerEntry {
  const code = entry.roomCode.trim().toUpperCase();
  const key = makeTryoutAnswerKey(code, entry.sessionEpoch, entry.userId, entry.questionIndex);
  const entries = readOutbox();
  const idx = entries.findIndex((item) => item.key === key);
  const record: TryoutAnswerEntry = { ...entry, roomCode: code, key, synced: false };
  if (idx >= 0) {
    if (entries[idx].updatedAtMs > entry.updatedAtMs) {
      return entries[idx];
    }
    const next = [...entries];
    next[idx] = record;
    writeOutbox(next);
    return record;
  }
  writeOutbox([...entries, record]);
  return record;
}

export function markTryoutAnswersSynced(keys: readonly string[]): void {
  if (!keys.length) return;
  const keySet = new Set(keys);
  writeOutbox(readOutbox().map((item) => (keySet.has(item.key) ? { ...item, synced: true } : item)));
}

export function getPendingTryoutAnswers(
  roomCode: string,
  sessionEpoch?: string
): TryoutAnswerEntry[] {
  const code = roomCode.trim().toUpperCase();
  return readOutbox().filter(
    (item) =>
      !item.synced &&
      item.roomCode === code &&
      (!sessionEpoch || item.sessionEpoch === sessionEpoch)
  );
}

export function getStoredTryoutAnswers(
  roomCode: string,
  sessionEpoch: string,
  userId: string
): TryoutAnswerEntry[] {
  const code = roomCode.trim().toUpperCase();
  return readOutbox().filter(
    (item) => item.roomCode === code && item.sessionEpoch === sessionEpoch && item.userId === userId
  );
}

export function clearTryoutRoomOutbox(roomCode: string): void {
  const code = roomCode.trim().toUpperCase();
  writeOutbox(readOutbox().filter((item) => item.roomCode !== code));
  clearPendingTryoutSubmission(code);
}

export function savePendingTryoutSubmission(sub: TryoutPendingSubmission): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(PENDING_SUBMIT_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, TryoutPendingSubmission>) : {};
    map[sub.roomCode.trim().toUpperCase()] = { ...sub, roomCode: sub.roomCode.trim().toUpperCase() };
    window.localStorage.setItem(PENDING_SUBMIT_KEY, JSON.stringify(map));
  } catch {
    // Storage may be unavailable.
  }
}

export function readPendingTryoutSubmission(roomCode: string): TryoutPendingSubmission | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PENDING_SUBMIT_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, TryoutPendingSubmission>;
    return map[roomCode.trim().toUpperCase()] ?? null;
  } catch {
    return null;
  }
}

export function clearPendingTryoutSubmission(roomCode: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(PENDING_SUBMIT_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, TryoutPendingSubmission>;
    delete map[roomCode.trim().toUpperCase()];
    window.localStorage.setItem(PENDING_SUBMIT_KEY, JSON.stringify(map));
  } catch {
    // Storage may be unavailable.
  }
}

/**
 * Merges answer slots keeping the newest non-lost value per question index.
 * Never turns an answered slot back into unanswered due to stale server/local data.
 */
export function mergeTryoutAnswerSlots(
  base: AnswerSlot[],
  ...sources: ReadonlyArray<ReadonlyArray<Partial<AnswerSlot> & { questionIndex: number; updatedAtMs?: number }> | null | undefined>
): AnswerSlot[] {
  const next = base.map((slot) => ({ ...slot }));
  for (const source of sources) {
    if (!source) continue;
    for (const incoming of source) {
      const idx = incoming.questionIndex;
      if (idx < 0 || idx >= next.length) continue;
      const cur = next[idx];
      const curTs = cur.timeAnswered ?? 0;
      const incTs = incoming.updatedAtMs ?? incoming.timeAnswered ?? 0;
      const incHasAnswer = Boolean(incoming.answer);
      const curHasAnswer = Boolean(cur.answer);

      if (incHasAnswer && (!curHasAnswer || incTs >= curTs)) {
        next[idx] = {
          questionIndex: idx,
          answer: incoming.answer ?? cur.answer,
          status: incoming.status ?? (incoming.answer ? 'answered' : cur.status),
          timeAnswered: incTs || curTs || Date.now(),
        };
      } else if (!curHasAnswer && incoming.status === 'flagged') {
        next[idx] = { ...cur, status: 'flagged' };
      } else if (curHasAnswer && incoming.status === 'flagged' && incTs >= curTs) {
        next[idx] = { ...cur, status: 'flagged' };
      }
    }
  }
  return next;
}

export async function saveTryoutRoomSessionToServer(
  session: Omit<TryoutRoomSessionRecord, 'updatedAtMs'>
): Promise<boolean> {
  try {
    const res = await fetch('/api/tryout-rooms/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save_session', session }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pushTryoutAnswersToServer(
  answers: readonly TryoutAnswerEntry[]
): Promise<{ ok: boolean; ackKeys: string[]; result?: TryoutResult | null }> {
  if (!answers.length) return { ok: true, ackKeys: [] };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('/api/tryout-rooms/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save_answers_batch', answers }),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, ackKeys: [] };
    const data = (await res.json()) as {
      ok?: boolean;
      ackKeys?: string[];
      result?: TryoutResult | null;
    };
    return {
      ok: Boolean(data.ok),
      ackKeys: Array.isArray(data.ackKeys) ? data.ackKeys : [],
      result: data.result ?? null,
    };
  } catch {
    return { ok: false, ackKeys: [] };
  } finally {
    clearTimeout(timer);
  }
}

export async function submitTryoutParticipantToServer(payload: {
  roomCode: string;
  sessionEpoch: string;
  userId: string;
  nickname: string;
  durationSeconds: number;
  sessionId: string;
  result?: TryoutResult | null;
  answers?: AnswerSlot[];
  questionIds?: string[];
}): Promise<{ ok: boolean; result: TryoutResult | null; status: 'active' | 'revealed' }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch('/api/tryout-rooms/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'submit_participant', ...payload }),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, result: null, status: 'active' };
    const data = (await res.json()) as {
      ok?: boolean;
      result?: TryoutResult | null;
      status?: 'active' | 'revealed';
    };
    return {
      ok: Boolean(data.ok),
      result: data.result ?? null,
      status: data.status === 'revealed' ? 'revealed' : 'active',
    };
  } catch {
    return { ok: false, result: null, status: 'active' };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTryoutRoomSync(
  roomCode: string,
  timeoutMs = 5000
): Promise<TryoutRoomSyncResponse> {
  const code = roomCode.trim().toUpperCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/tryout-rooms/sync?roomCode=${encodeURIComponent(code)}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('Gagal memuat status room tryout.');
    const data = (await res.json()) as TryoutRoomSyncResponse;
    if (!data.ok) throw new Error('Respons sinkronisasi tryout tidak valid.');
    return data;
  } finally {
    clearTimeout(timer);
  }
}

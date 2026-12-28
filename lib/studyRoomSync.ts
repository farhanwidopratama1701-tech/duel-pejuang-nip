import type { StudyAnswers } from './studyDiscussionScore';
import type { Kategori } from './types';
import type { MixSelection } from './studyQuestionMix';

export type StudyConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'syncing'
  | 'disconnected'
  | 'error';

export type PendingStudyAnswer = {
  key: string;
  roomCode: string;
  runId: string;
  userId: string;
  nickname: string;
  questionId: string;
  index: number;
  option: string;
  lockedAt: number;
  synced: boolean;
};

export type StudyRoomSnapshot = {
  roomCode: string;
  hostId: string;
  hostNickname: string;
  mode: 'waiting' | 'exam';
  runId: string;
  currentIndex: number;
  revealed: boolean;
  discussionFinished: boolean;
  topicFilter: string;
  subtopicFilter: string | null;
  mixSelections: MixSelection[];
  mixQuestionIds: string[] | null;
  selection: { ids: string[]; groups: Record<Kategori, number> } | null;
  lockedQuestions: Record<string, boolean>;
  lockedAnswersByQ: Record<string, Record<string, string>>;
  updatedAt: number;
};

const OUTBOX_KEY = 'dpn_study_answer_outbox_v1';
const DRAFTS_PREFIX = 'dpn_study_drafts_v1_';
const CLIENT_ID_KEY = 'dpn_study_client_id_v1';
const MAX_OUTBOX_ENTRIES = 500;
const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 15000];

export function makeStudyAnswerKey(
  roomCode: string,
  runId: string,
  userId: string,
  questionId: string
): string {
  return `${roomCode.trim().toUpperCase()}:${runId}:${userId}:${questionId}`;
}

export function getReconnectDelayMs(attempt: number, jitter = Math.random()): number {
  const index = Math.max(0, Math.min(attempt, RECONNECT_DELAYS_MS.length - 1));
  const base = RECONNECT_DELAYS_MS[index];
  return base + Math.floor(Math.max(0, Math.min(1, jitter)) * 400);
}

/**
 * Returns a tab-stable participant ID so reconnects and page refreshes within
 * the same tab keep the exact same identity, while two tabs in the same browser
 * can still join the same room as distinct participants.
 */
export function getStableStudyUserId(baseUserId: string): string {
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

function readOutbox(): PendingStudyAnswer[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PendingStudyAnswer =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as PendingStudyAnswer).key === 'string' &&
        typeof (item as PendingStudyAnswer).roomCode === 'string' &&
        typeof (item as PendingStudyAnswer).runId === 'string' &&
        typeof (item as PendingStudyAnswer).userId === 'string' &&
        typeof (item as PendingStudyAnswer).questionId === 'string' &&
        typeof (item as PendingStudyAnswer).option === 'string'
    );
  } catch {
    return [];
  }
}

function writeOutbox(entries: PendingStudyAnswer[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed =
      entries.length > MAX_OUTBOX_ENTRIES
        ? entries.slice(entries.length - MAX_OUTBOX_ENTRIES)
        : entries;
    window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(trimmed));
  } catch {
    // Storage may be unavailable or full.
  }
}

/** Idempotent upsert of a locked answer into the persistent local outbox. */
export function enqueueStudyAnswer(
  entry: Omit<PendingStudyAnswer, 'key' | 'synced'>
): PendingStudyAnswer {
  const key = makeStudyAnswerKey(entry.roomCode, entry.runId, entry.userId, entry.questionId);
  const entries = readOutbox();
  const existingIndex = entries.findIndex((item) => item.key === key);
  if (existingIndex >= 0) {
    // Once a question is locked, keep the original locked option (idempotent).
    return entries[existingIndex];
  }
  const record: PendingStudyAnswer = {
    ...entry,
    roomCode: entry.roomCode.trim().toUpperCase(),
    key,
    synced: false,
  };
  writeOutbox([...entries, record]);
  return record;
}

export function markStudyAnswersSynced(keys: readonly string[]): void {
  if (!keys.length) return;
  const keySet = new Set(keys);
  const next = readOutbox().map((item) =>
    keySet.has(item.key) ? { ...item, synced: true } : item
  );
  writeOutbox(next);
}

export function getPendingStudyAnswers(roomCode: string, runId?: string): PendingStudyAnswer[] {
  const code = roomCode.trim().toUpperCase();
  return readOutbox().filter(
    (item) =>
      !item.synced &&
      item.roomCode === code &&
      (!runId || item.runId === runId)
  );
}

export function getStoredRunAnswers(
  roomCode: string,
  runId: string,
  userId?: string
): StudyAnswers {
  const code = roomCode.trim().toUpperCase();
  const result: StudyAnswers = {};
  for (const item of readOutbox()) {
    if (item.roomCode !== code || item.runId !== runId) continue;
    if (userId && item.userId !== userId) continue;
    result[item.questionId] = item.option;
  }
  return result;
}

export function getStoredRunAnswersByQuestion(
  roomCode: string,
  runId: string
): Record<string, Record<string, string>> {
  const code = roomCode.trim().toUpperCase();
  const byQ: Record<string, Record<string, string>> = {};
  for (const item of readOutbox()) {
    if (item.roomCode !== code || item.runId !== runId) continue;
    if (!byQ[item.questionId]) byQ[item.questionId] = {};
    byQ[item.questionId][item.userId] = item.option;
  }
  return byQ;
}

export function clearStudyRunOutbox(roomCode: string, runId?: string): void {
  const code = roomCode.trim().toUpperCase();
  const next = readOutbox().filter((item) => {
    if (item.roomCode !== code) return true;
    if (runId && item.runId !== runId) return true;
    return false;
  });
  writeOutbox(next);
}

export function mergeStudyAnswers(
  ...sources: ReadonlyArray<StudyAnswers | null | undefined>
): StudyAnswers {
  const merged: StudyAnswers = {};
  for (const source of sources) {
    if (!source) continue;
    for (const [questionId, option] of Object.entries(source)) {
      if (option && !merged[questionId]) merged[questionId] = option;
    }
  }
  return merged;
}

export function mergeLockedAnswersByQuestion(
  base: Record<string, Record<string, string>>,
  incoming: Record<string, Record<string, string>> | null | undefined
): Record<string, Record<string, string>> {
  if (!incoming) return base;
  const next: Record<string, Record<string, string>> = { ...base };
  for (const [qId, userMap] of Object.entries(incoming)) {
    if (!userMap || typeof userMap !== 'object') continue;
    next[qId] = { ...(next[qId] ?? {}), ...userMap };
  }
  return next;
}

function draftsKey(roomCode: string, runId: string): string {
  return `${DRAFTS_PREFIX}${roomCode.trim().toUpperCase()}_${runId}`;
}

export function saveStudyDrafts(
  roomCode: string,
  runId: string,
  drafts: Record<string, string>
): void {
  if (typeof window === 'undefined' || !roomCode || !runId) return;
  try {
    window.localStorage.setItem(draftsKey(roomCode, runId), JSON.stringify(drafts));
  } catch {
    // Storage may be unavailable.
  }
}

export function readStudyDrafts(roomCode: string, runId: string): Record<string, string> {
  if (typeof window === 'undefined' || !roomCode || !runId) return {};
  try {
    const raw = window.localStorage.getItem(draftsKey(roomCode, runId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function clearStudyDrafts(roomCode: string, runId?: string): void {
  if (typeof window === 'undefined' || !roomCode) return;
  try {
    if (runId) {
      window.localStorage.removeItem(draftsKey(roomCode, runId));
      return;
    }
    const prefix = `${DRAFTS_PREFIX}${roomCode.trim().toUpperCase()}_`;
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(prefix)) toRemove.push(k);
    }
    for (const k of toRemove) window.localStorage.removeItem(k);
  } catch {
    // Storage may be unavailable.
  }
}

export function getConnectionStatusLabel(
  status: StudyConnectionStatus,
  pendingCount: number,
  options?: { attempt?: number; hostOffline?: boolean; isHost?: boolean }
): string {
  if (options?.hostOffline && !options.isHost) {
    if (status === 'reconnecting') return options.attempt && options.attempt > 1 ? `Menyambungkan Ulang… (#${options.attempt})` : 'Menyambungkan Ulang…';
    return 'Host Terputus';
  }
  if (pendingCount > 0 && status === 'connected') {
    return `Menyinkronkan ${pendingCount} jawaban…`;
  }
  switch (status) {
    case 'connected':
      return 'Terhubung';
    case 'reconnecting':
      return options?.attempt && options.attempt > 1
        ? `Menyambungkan Ulang… (#${options.attempt})`
        : 'Menyambungkan Ulang…';
    case 'syncing':
      return pendingCount > 0
        ? `Menyinkronkan ${pendingCount} jawaban…`
        : 'Menyambungkan Ulang…';
    case 'disconnected':
      return 'Terputus';
    case 'error':
      return 'Terputus';
    default:
      return 'Menyambungkan Ulang…';
  }
}

export type ConnectionTransitionEvent =
  | { type: 'CHANNEL_SUBSCRIBED' }
  | { type: 'HANDSHAKE_OK' }
  | { type: 'HANDSHAKE_FAILED' }
  | { type: 'CHANNEL_LOST' }
  | { type: 'BROWSER_OFFLINE' }
  | { type: 'RECONNECT_START' }
  | { type: 'HEARTBEAT_FAIL'; consecutiveFailures: number };

/**
 * Pure single-source-of-truth reducer for Study Room connection status.
 * Ensures `connected` is reachable ONLY after full server handshake (never from browser `online` alone).
 */
export function reduceStudyConnectionStatus(
  current: StudyConnectionStatus,
  event: ConnectionTransitionEvent
): StudyConnectionStatus {
  switch (event.type) {
    case 'BROWSER_OFFLINE':
    case 'CHANNEL_LOST':
    case 'HANDSHAKE_FAILED':
      return 'disconnected';
    case 'HEARTBEAT_FAIL':
      return event.consecutiveFailures >= 2 ? 'disconnected' : current;
    case 'RECONNECT_START':
      return 'reconnecting';
    case 'CHANNEL_SUBSCRIBED':
      return 'syncing';
    case 'HANDSHAKE_OK':
      return 'connected';
    default:
      return current;
  }
}

export async function pushStudyAnswersToServer(
  answers: readonly PendingStudyAnswer[]
): Promise<{ ok: boolean; ackKeys: string[]; persistence?: string }> {
  if (!answers.length) return { ok: true, ackKeys: [] };
  const res = await fetch('/api/study-rooms/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'save_answers_batch', answers }),
  });
  if (!res.ok) return { ok: false, ackKeys: [] };
  const data = (await res.json()) as { ok?: boolean; ackKeys?: string[]; persistence?: string };
  return {
    ok: Boolean(data.ok),
    ackKeys: Array.isArray(data.ackKeys) ? data.ackKeys : [],
    persistence: data.persistence,
  };
}

export async function pushStudyRoomSnapshot(
  snapshot: StudyRoomSnapshot,
  hostResumeToken?: string
): Promise<boolean> {
  const res = await fetch('/api/study-rooms/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'save_state', snapshot, hostResumeToken }),
  });
  return res.ok;
}

export async function clearStudyRoomServerRun(
  roomCode: string,
  runId?: string,
  action: 'clear_run' | 'close_room' = 'clear_run',
  hostResumeToken?: string
): Promise<boolean> {
  const res = await fetch('/api/study-rooms/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, roomCode, runId, hostResumeToken }),
  });
  return res.ok;
}

export async function fetchStudyRoomSync(
  roomCode: string,
  runId?: string,
  timeoutMs = 5000
): Promise<{
  ok: boolean;
  persistence: 'supabase' | 'memory';
  snapshot: StudyRoomSnapshot | null;
  answersByQ: Record<string, Record<string, string>>;
}> {
  const params = new URLSearchParams({ roomCode: roomCode.trim().toUpperCase() });
  if (runId) params.set('runId', runId);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/study-rooms/sync?${params.toString()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('Gagal menyinkronkan room.');
    const data = (await res.json()) as {
      ok: boolean;
      persistence?: 'supabase' | 'memory';
      snapshot?: StudyRoomSnapshot | null;
      answersByQ?: Record<string, Record<string, string>>;
    };
    return {
      ok: Boolean(data.ok),
      persistence: data.persistence === 'supabase' ? 'supabase' : 'memory',
      snapshot: data.snapshot ?? null,
      answersByQ: data.answersByQ ?? {},
    };
  } finally {
    clearTimeout(timer);
  }
}

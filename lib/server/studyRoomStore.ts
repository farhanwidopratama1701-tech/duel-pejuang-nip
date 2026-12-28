import type { PendingStudyAnswer, StudyRoomSnapshot } from '@/lib/studyRoomSync';
import { getServerSupabase, isMissingRpcError } from './supabaseServer';

type MemoryRoomRecord = {
  snapshot: StudyRoomSnapshot;
  // key: `${runId}:${questionId}:${userId}` -> option
  answers: Map<string, { runId: string; questionId: string; userId: string; option: string; lockedAt: number }>;
  updatedAt: number;
};

const MAX_ROOMS = 300;
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

declare global {
  var __dpnStudyRoomStore: Map<string, MemoryRoomRecord> | undefined;
}

function getStore(): Map<string, MemoryRoomRecord> {
  if (!globalThis.__dpnStudyRoomStore) {
    globalThis.__dpnStudyRoomStore = new Map();
  }
  return globalThis.__dpnStudyRoomStore;
}

function pruneStore(store: Map<string, MemoryRoomRecord>) {
  const now = Date.now();
  for (const [code, rec] of store.entries()) {
    if (now - rec.updatedAt > ROOM_TTL_MS) store.delete(code);
  }
  while (store.size > MAX_ROOMS) {
    const oldest = store.keys().next().value;
    if (!oldest) break;
    store.delete(oldest);
  }
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9-]{4,8}$/.test(code);
}

function mergeAnswersMapToByQ(
  rec: MemoryRoomRecord | undefined,
  runId?: string
): Record<string, Record<string, string>> {
  const byQ: Record<string, Record<string, string>> = {};
  if (!rec) return byQ;
  const targetRun = runId || rec.snapshot.runId;
  for (const entry of rec.answers.values()) {
    if (targetRun && entry.runId !== targetRun) continue;
    if (!byQ[entry.questionId]) byQ[entry.questionId] = {};
    byQ[entry.questionId][entry.userId] = entry.option;
  }
  return byQ;
}

export async function saveStudyRoomSnapshotServer(
  snapshot: StudyRoomSnapshot,
  hostResumeToken?: string
): Promise<{ persistence: 'supabase' | 'memory' }> {
  const code = normalizeRoomCode(snapshot.roomCode);
  const normalized: StudyRoomSnapshot = {
    ...snapshot,
    roomCode: code,
    updatedAt: Date.now(),
  };

  const ctx = getServerSupabase();
  if (ctx && hostResumeToken) {
    try {
      const { error } = await ctx.client.rpc('save_persistent_study_room', {
        p_room_code: code,
        p_host_guest_user_id: normalized.hostId,
        p_host_resume_token: hostResumeToken,
        p_host_nickname: normalized.hostNickname || 'Host',
        p_is_public: true,
        p_room_state: normalized,
      });
      if (!error) {
        return { persistence: 'supabase' };
      }
      if (!isMissingRpcError(error)) {
        // Fall through to memory store so state sync never silently drops
      }
    } catch {
      // Fallback to memory store below
    }
  }

  const store = getStore();
  pruneStore(store);
  const existing = store.get(code);
  const answers = existing?.answers ?? new Map();
  // Merge any locked answers included in the snapshot without deleting server answers
  for (const [qId, userMap] of Object.entries(normalized.lockedAnswersByQ ?? {})) {
    if (!normalized.runId || !userMap || typeof userMap !== 'object') continue;
    for (const [uid, opt] of Object.entries(userMap)) {
      if (typeof opt !== 'string' || !opt) continue;
      const aKey = `${normalized.runId}:${qId}:${uid}`;
      if (!answers.has(aKey)) {
        answers.set(aKey, { runId: normalized.runId, questionId: qId, userId: uid, option: opt, lockedAt: Date.now() });
      }
    }
  }
  store.set(code, { snapshot: normalized, answers, updatedAt: Date.now() });
  return { persistence: 'memory' };
}

export async function saveStudyAnswersBatchServer(
  entries: readonly PendingStudyAnswer[]
): Promise<{ ackKeys: string[]; persistence: 'supabase' | 'memory' }> {
  if (!entries.length) return { ackKeys: [], persistence: 'memory' };
  const ackKeys: string[] = [];
  let usedSupabase = false;

  const ctx = getServerSupabase();
  if (ctx) {
    try {
      const payload = entries.map((e) => ({
        room_code: normalizeRoomCode(e.roomCode),
        run_id: e.runId,
        user_id: e.userId,
        nickname: e.nickname || 'Pejuang',
        question_id: e.questionId,
        option: e.option,
        question_index: Number.isInteger(e.index) ? e.index : 0,
        locked_at: new Date(e.lockedAt || Date.now()).toISOString(),
      }));
      const { error } = await ctx.client.rpc('save_study_room_answers_batch', {
        p_answers: payload,
      });
      if (!error) {
        usedSupabase = true;
      }
    } catch {
      usedSupabase = false;
    }
  }

  const store = getStore();
  pruneStore(store);
  for (const entry of entries) {
    const code = normalizeRoomCode(entry.roomCode);
    if (!isValidRoomCode(code) || !entry.runId || !entry.userId || !entry.questionId || !entry.option) {
      continue;
    }
    let rec = store.get(code);
    if (!rec) {
      rec = {
        snapshot: {
          roomCode: code,
          hostId: '',
          hostNickname: 'Host',
          mode: 'exam',
          runId: entry.runId,
          currentIndex: Math.max(0, entry.index || 0),
          revealed: false,
          discussionFinished: false,
          topicFilter: 'ALL',
          subtopicFilter: null,
          mixSelections: [],
          mixQuestionIds: null,
          selection: null,
          lockedQuestions: {},
          lockedAnswersByQ: {},
          updatedAt: Date.now(),
        },
        answers: new Map(),
        updatedAt: Date.now(),
      };
      store.set(code, rec);
    }
    // Idempotent upsert: preserve the first locked option per (runId, questionId, userId).
    const aKey = `${entry.runId}:${entry.questionId}:${entry.userId}`;
    if (!rec.answers.has(aKey)) {
      rec.answers.set(aKey, {
        runId: entry.runId,
        questionId: entry.questionId,
        userId: entry.userId,
        option: entry.option,
        lockedAt: entry.lockedAt || Date.now(),
      });
    }
    rec.updatedAt = Date.now();
    ackKeys.push(entry.key);
  }

  return { ackKeys, persistence: usedSupabase ? 'supabase' : 'memory' };
}

export async function getStudyRoomSyncServer(
  rawRoomCode: string,
  runId?: string
): Promise<{
  persistence: 'supabase' | 'memory';
  snapshot: StudyRoomSnapshot | null;
  answersByQ: Record<string, Record<string, string>>;
}> {
  const code = normalizeRoomCode(rawRoomCode);
  let snapshot: StudyRoomSnapshot | null = null;
  const answersByQ: Record<string, Record<string, string>> = {};
  let usedSupabase = false;

  const ctx = getServerSupabase();
  if (ctx) {
    try {
      const { data: roomRows, error: roomErr } = await ctx.client.rpc('get_persistent_study_room', {
        p_room_code: code,
      });
      if (!roomErr && Array.isArray(roomRows)) {
        usedSupabase = true;
        if (roomRows[0]?.room_state) {
          snapshot = roomRows[0].room_state as StudyRoomSnapshot;
        }
      }
      const targetRun = runId || snapshot?.runId || '';
      if (targetRun) {
        const { data: ansRows, error: ansErr } = await ctx.client.rpc('get_study_room_answers', {
          p_room_code: code,
          p_run_id: targetRun,
        });
        if (!ansErr && Array.isArray(ansRows)) {
          usedSupabase = true;
          for (const row of ansRows as Array<{ question_id: string; user_id: string; option: string }>) {
            if (!answersByQ[row.question_id]) answersByQ[row.question_id] = {};
            answersByQ[row.question_id][row.user_id] = row.option;
          }
        }
      }
    } catch {
      // Fallback to memory store below
    }
  }

  const rec = getStore().get(code);
  if (!snapshot && rec) snapshot = rec.snapshot;
  const memByQ = mergeAnswersMapToByQ(rec, runId || snapshot?.runId);
  for (const [qId, userMap] of Object.entries(memByQ)) {
    answersByQ[qId] = { ...userMap, ...(answersByQ[qId] ?? {}) };
  }
  if (snapshot?.lockedAnswersByQ) {
    for (const [qId, userMap] of Object.entries(snapshot.lockedAnswersByQ)) {
      if (!userMap || typeof userMap !== 'object') continue;
      answersByQ[qId] = { ...userMap, ...(answersByQ[qId] ?? {}) };
    }
  }

  return {
    persistence: usedSupabase ? 'supabase' : 'memory',
    snapshot,
    answersByQ,
  };
}

export async function clearStudyRoomServer(
  rawRoomCode: string,
  runId?: string,
  closeRoom = false,
  hostResumeToken?: string
): Promise<void> {
  const code = normalizeRoomCode(rawRoomCode);
  const store = getStore();
  if (closeRoom) {
    store.delete(code);
  } else {
    const rec = store.get(code);
    if (rec) {
      if (runId) {
        for (const [k, v] of rec.answers.entries()) {
          if (v.runId === runId) rec.answers.delete(k);
        }
      } else {
        rec.answers.clear();
      }
      rec.snapshot = {
        ...rec.snapshot,
        mode: 'waiting',
        runId: '',
        currentIndex: 0,
        revealed: false,
        discussionFinished: false,
        subtopicFilter: null,
        mixSelections: [],
        mixQuestionIds: null,
        selection: null,
        lockedQuestions: {},
        lockedAnswersByQ: {},
        updatedAt: Date.now(),
      };
      rec.updatedAt = Date.now();
    }
  }

  const ctx = getServerSupabase();
  if (ctx && closeRoom && hostResumeToken) {
    try {
      await ctx.client.rpc('close_persistent_study_room', {
        p_room_code: code,
        p_host_resume_token: hostResumeToken,
      });
    } catch {
      // Safe no-op if migration isn't applied yet
    }
  }
}

export function __resetStudyRoomMemoryStoreForTests(): void {
  globalThis.__dpnStudyRoomStore = new Map();
}

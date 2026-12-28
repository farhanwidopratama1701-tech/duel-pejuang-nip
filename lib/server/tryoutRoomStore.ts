import type { AnswerSlot, AnswerStatus, TryoutParticipant, TryoutResult } from '@/lib/tryoutTypes';
import type {
  TryoutAnswerEntry,
  TryoutRoomSessionRecord,
  TryoutSubmissionRecord,
} from '@/lib/tryoutRoomSync';
import { hitungHasilSesi } from '@/lib/tryoutLogic';
import { toTryoutQuestions } from '@/lib/questionBankClient';
import { getServerQuestion } from './questionBank';
import { getServerSupabase } from './supabaseServer';

type StoredAnswer = {
  questionIndex: number;
  questionId: string;
  answer: string | null;
  status: AnswerStatus;
  updatedAtMs: number;
};

type MemoryTryoutRoom = {
  session: TryoutRoomSessionRecord;
  // key: `${sessionEpoch}:${userId}:${questionIndex}`
  answers: Map<string, { sessionEpoch: string; userId: string } & StoredAnswer>;
  // key: `${sessionEpoch}:${userId}`
  submissions: Map<string, { sessionEpoch: string } & TryoutSubmissionRecord>;
  updatedAtMs: number;
};

const MAX_ROOMS = 200;
const ROOM_TTL_MS = 48 * 60 * 60 * 1000;

declare global {
  var __dpnTryoutRoomStore: Map<string, MemoryTryoutRoom> | undefined;
}

function getStore(): Map<string, MemoryTryoutRoom> {
  if (!globalThis.__dpnTryoutRoomStore) {
    globalThis.__dpnTryoutRoomStore = new Map();
  }
  return globalThis.__dpnTryoutRoomStore;
}

function pruneStore(store: Map<string, MemoryTryoutRoom>) {
  const now = Date.now();
  for (const [code, rec] of store.entries()) {
    if (now - rec.updatedAtMs > ROOM_TTL_MS) store.delete(code);
  }
  while (store.size > MAX_ROOMS) {
    const oldest = store.keys().next().value;
    if (!oldest) break;
    store.delete(oldest);
  }
}

export function normalizeTryoutRoomCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidTryoutRoomCode(code: string): boolean {
  return /^[A-Z0-9-]{4,8}$/.test(code);
}

function buildAuthoritativeResult(
  questionIds: string[],
  answersMap: Map<number, StoredAnswer>,
  nickname: string,
  durationSeconds: number,
  sessionId: string
): TryoutResult | null {
  if (!questionIds.length) return null;
  const rawQuestions = questionIds.flatMap((id) => {
    const q = getServerQuestion(id);
    return q ? [q] : [];
  });
  if (rawQuestions.length !== questionIds.length) return null;
  const tryoutQuestions = toTryoutQuestions(rawQuestions);
  const slots: AnswerSlot[] = tryoutQuestions.map((_, index) => {
    const stored = answersMap.get(index);
    return {
      questionIndex: index,
      answer: stored?.answer ?? null,
      status: stored?.status ?? (stored?.answer ? 'answered' : 'unanswered'),
      timeAnswered: stored?.updatedAtMs || undefined,
    };
  });
  return hitungHasilSesi(tryoutQuestions, slots, nickname || 'Pejuang', Math.max(1, durationSeconds), sessionId);
}

function answersForUser(
  rec: MemoryTryoutRoom,
  sessionEpoch: string,
  userId: string
): Map<number, StoredAnswer> {
  const map = new Map<number, StoredAnswer>();
  for (const entry of rec.answers.values()) {
    if (entry.sessionEpoch !== sessionEpoch || entry.userId !== userId) continue;
    map.set(entry.questionIndex, entry);
  }
  return map;
}

function recomputeIfSubmitted(rec: MemoryTryoutRoom, sessionEpoch: string, userId: string): TryoutResult | null {
  const subKey = `${sessionEpoch}:${userId}`;
  const sub = rec.submissions.get(subKey);
  if (!sub) return null;
  const ansMap = answersForUser(rec, sessionEpoch, userId);
  const recomputed = buildAuthoritativeResult(
    rec.session.questionIds,
    ansMap,
    sub.nickname,
    sub.durationSeconds,
    sub.result?.sessionId || `to-${rec.session.roomCode}-${userId}`
  );
  if (recomputed) {
    sub.result = recomputed;
    rec.submissions.set(subKey, sub);
    rec.session.participants = rec.session.participants.map((p) =>
      p.userId === userId ? { ...p, isSubmitted: true, result: recomputed, answeredCount: recomputed.totalBenar + recomputed.totalSalah } : p
    );
    return recomputed;
  }
  return sub.result;
}

function maybeFinalizeSession(rec: MemoryTryoutRoom, sessionEpoch: string): 'active' | 'revealed' {
  if (rec.session.status === 'revealed') return 'revealed';
  const participants = rec.session.participants;
  const now = Date.now();
  const expired = rec.session.startedAtMs > 0 && now >= rec.session.startedAtMs + rec.session.durationSeconds * 1000;
  const allSubmitted =
    participants.length > 0 &&
    participants.every((p) => rec.submissions.has(`${sessionEpoch}:${p.userId}`));

  if (allSubmitted || (expired && rec.submissions.size > 0)) {
    rec.session.status = 'revealed';
    for (const p of participants) {
      recomputeIfSubmitted(rec, sessionEpoch, p.userId);
    }
  }
  return rec.session.status;
}

export async function saveTryoutSessionServer(
  session: Omit<TryoutRoomSessionRecord, 'updatedAtMs'>
): Promise<{ persistence: 'supabase' | 'memory' }> {
  const code = normalizeTryoutRoomCode(session.roomCode);
  const record: TryoutRoomSessionRecord = {
    ...session,
    roomCode: code,
    updatedAtMs: Date.now(),
  };

  let usedSupabase = false;
  const ctx = getServerSupabase();
  if (ctx) {
    try {
      const { error } = await ctx.client.rpc('save_tryout_room_session', {
        p_room_code: code,
        p_session_epoch: record.sessionEpoch,
        p_host_user_id: record.hostUserId,
        p_question_ids: record.questionIds,
        p_started_at_ms: record.startedAtMs,
        p_duration_seconds: record.durationSeconds,
        p_participants: record.participants,
        p_status: record.status,
      });
      if (!error) usedSupabase = true;
    } catch {
      usedSupabase = false;
    }
  }

  const store = getStore();
  pruneStore(store);
  const existing = store.get(code);
  if (existing && existing.session.sessionEpoch === record.sessionEpoch) {
    existing.session = {
      ...existing.session,
      ...record,
      status: existing.session.status === 'revealed' ? 'revealed' : record.status,
      participants: record.participants.length ? record.participants : existing.session.participants,
    };
    existing.updatedAtMs = Date.now();
  } else {
    store.set(code, {
      session: record,
      answers: new Map(),
      submissions: new Map(),
      updatedAtMs: Date.now(),
    });
  }

  return { persistence: usedSupabase ? 'supabase' : 'memory' };
}

export async function saveTryoutAnswersBatchServer(
  entries: readonly TryoutAnswerEntry[]
): Promise<{ ackKeys: string[]; recomputedResult: TryoutResult | null; persistence: 'supabase' | 'memory' }> {
  if (!entries.length) return { ackKeys: [], recomputedResult: null, persistence: 'memory' };
  const ackKeys: string[] = [];
  let usedSupabase = false;

  const ctx = getServerSupabase();
  if (ctx) {
    try {
      const payload = entries.map((e) => ({
        room_code: normalizeTryoutRoomCode(e.roomCode),
        session_epoch: e.sessionEpoch,
        user_id: e.userId,
        question_index: e.questionIndex,
        question_id: e.questionId,
        answer: e.answer,
        status: e.status,
        updated_at_ms: e.updatedAtMs,
      }));
      const { error } = await ctx.client.rpc('upsert_tryout_room_answers_batch', {
        p_answers: payload,
      });
      if (!error) usedSupabase = true;
    } catch {
      usedSupabase = false;
    }
  }

  const store = getStore();
  pruneStore(store);
  const touched = new Set<string>();
  let recomputedResult: TryoutResult | null = null;

  for (const entry of entries) {
    const code = normalizeTryoutRoomCode(entry.roomCode);
    if (!isValidTryoutRoomCode(code) || !entry.sessionEpoch || !entry.userId || !entry.questionId) {
      continue;
    }
    let rec = store.get(code);
    if (!rec) {
      rec = {
        session: {
          roomCode: code,
          sessionEpoch: entry.sessionEpoch,
          hostUserId: '',
          questionIds: [],
          startedAtMs: 0,
          durationSeconds: 6000,
          participants: [],
          status: 'active',
          updatedAtMs: Date.now(),
        },
        answers: new Map(),
        submissions: new Map(),
        updatedAtMs: Date.now(),
      };
      store.set(code, rec);
    }
    const aKey = `${entry.sessionEpoch}:${entry.userId}:${entry.questionIndex}`;
    const existing = rec.answers.get(aKey);
    if (!existing || entry.updatedAtMs >= existing.updatedAtMs) {
      rec.answers.set(aKey, {
        sessionEpoch: entry.sessionEpoch,
        userId: entry.userId,
        questionIndex: entry.questionIndex,
        questionId: entry.questionId,
        answer: entry.answer,
        status: entry.status,
        updatedAtMs: entry.updatedAtMs,
      });
      touched.add(`${code}|${entry.sessionEpoch}|${entry.userId}`);
    }
    rec.updatedAtMs = Date.now();
    ackKeys.push(entry.key);
  }

  // If a late/post-reconnect answer arrives for an already-submitted user, recompute their result!
  for (const marker of touched) {
    const [code, epoch, uid] = marker.split('|');
    const rec = store.get(code);
    if (!rec) continue;
    const latest = recomputeIfSubmitted(rec, epoch, uid);
    if (latest) {
      recomputedResult = latest;
      if (ctx) {
        try {
          await ctx.client.rpc('save_tryout_room_submission', {
            p_room_code: code,
            p_session_epoch: epoch,
            p_user_id: uid,
            p_nickname: rec.submissions.get(`${epoch}:${uid}`)?.nickname || 'Pejuang',
            p_duration_seconds: rec.submissions.get(`${epoch}:${uid}`)?.durationSeconds || 1,
            p_result_json: latest,
          });
        } catch {
          // Best-effort sync back to Supabase
        }
      }
    }
  }

  return { ackKeys, recomputedResult, persistence: usedSupabase ? 'supabase' : 'memory' };
}

export async function saveTryoutSubmissionServer(input: {
  roomCode: string;
  sessionEpoch: string;
  userId: string;
  nickname: string;
  durationSeconds: number;
  sessionId: string;
  result?: TryoutResult | null;
  answers?: AnswerSlot[];
  questionIds?: string[];
}): Promise<{ result: TryoutResult | null; status: 'active' | 'revealed'; persistence: 'supabase' | 'memory' }> {
  const code = normalizeTryoutRoomCode(input.roomCode);
  const store = getStore();
  pruneStore(store);

  let rec = store.get(code);
  if (!rec) {
    rec = {
      session: {
        roomCode: code,
        sessionEpoch: input.sessionEpoch,
        hostUserId: '',
        questionIds: input.questionIds ?? [],
        startedAtMs: 0,
        durationSeconds: 6000,
        participants: [],
        status: 'active',
        updatedAtMs: Date.now(),
      },
      answers: new Map(),
      submissions: new Map(),
      updatedAtMs: Date.now(),
    };
    store.set(code, rec);
  }
  if (!rec.session.questionIds.length && input.questionIds?.length) {
    rec.session.questionIds = [...input.questionIds];
  }

  // Merge any final answers sent alongside submission
  if (Array.isArray(input.answers)) {
    for (const slot of input.answers) {
      if (!slot || typeof slot.questionIndex !== 'number') continue;
      const qId = rec.session.questionIds[slot.questionIndex] || `idx-${slot.questionIndex}`;
      const aKey = `${input.sessionEpoch}:${input.userId}:${slot.questionIndex}`;
      const existing = rec.answers.get(aKey);
      const ts = slot.timeAnswered ?? Date.now();
      if (!existing || (slot.answer && (!existing.answer || ts >= existing.updatedAtMs))) {
        rec.answers.set(aKey, {
          sessionEpoch: input.sessionEpoch,
          userId: input.userId,
          questionIndex: slot.questionIndex,
          questionId: qId,
          answer: slot.answer,
          status: slot.status,
          updatedAtMs: ts,
        });
      }
    }
  }

  const ansMap = answersForUser(rec, input.sessionEpoch, input.userId);
  const authoritative =
    buildAuthoritativeResult(
      rec.session.questionIds,
      ansMap,
      input.nickname,
      input.durationSeconds,
      input.sessionId
    ) ?? input.result ?? null;

  const subKey = `${input.sessionEpoch}:${input.userId}`;
  rec.submissions.set(subKey, {
    sessionEpoch: input.sessionEpoch,
    userId: input.userId,
    nickname: input.nickname || 'Pejuang',
    durationSeconds: Math.max(1, input.durationSeconds || 1),
    result: authoritative,
    submittedAtMs: Date.now(),
  });

  if (!rec.session.participants.some((p) => p.userId === input.userId)) {
    rec.session.participants.push({
      userId: input.userId,
      nickname: input.nickname || 'Pejuang',
      isReady: true,
      isSubmitted: true,
      answeredCount: ansMap.size,
      result: authoritative ?? undefined,
    });
  } else {
    rec.session.participants = rec.session.participants.map((p) =>
      p.userId === input.userId
        ? { ...p, isSubmitted: true, result: authoritative ?? p.result, answeredCount: Math.max(p.answeredCount, [...ansMap.values()].filter((a) => a.answer).length) }
        : p
    );
  }

  const status = maybeFinalizeSession(rec, input.sessionEpoch);
  rec.updatedAtMs = Date.now();

  let usedSupabase = false;
  const ctx = getServerSupabase();
  if (ctx) {
    try {
      await ctx.client.rpc('save_tryout_room_submission', {
        p_room_code: code,
        p_session_epoch: input.sessionEpoch,
        p_user_id: input.userId,
        p_nickname: input.nickname || 'Pejuang',
        p_duration_seconds: Math.max(1, input.durationSeconds || 1),
        p_result_json: authoritative,
      });
      if (rec.session.questionIds.length && rec.session.hostUserId) {
        await ctx.client.rpc('save_tryout_room_session', {
          p_room_code: code,
          p_session_epoch: rec.session.sessionEpoch,
          p_host_user_id: rec.session.hostUserId,
          p_question_ids: rec.session.questionIds,
          p_started_at_ms: rec.session.startedAtMs,
          p_duration_seconds: rec.session.durationSeconds,
          p_participants: rec.session.participants,
          p_status: status,
        });
      }
      usedSupabase = true;
    } catch {
      usedSupabase = false;
    }
  }

  return { result: authoritative, status, persistence: usedSupabase ? 'supabase' : 'memory' };
}

export async function getTryoutRoomSyncServer(rawRoomCode: string): Promise<{
  persistence: 'supabase' | 'memory';
  session: TryoutRoomSessionRecord | null;
  answersByUser: Record<string, AnswerSlot[]>;
  submissions: TryoutSubmissionRecord[];
}> {
  const code = normalizeTryoutRoomCode(rawRoomCode);
  let session: TryoutRoomSessionRecord | null = null;
  const answersByUser: Record<string, AnswerSlot[]> = {};
  const submissionsMap = new Map<string, TryoutSubmissionRecord>();
  let usedSupabase = false;

  const ctx = getServerSupabase();
  if (ctx) {
    try {
      const { data, error } = await ctx.client.rpc('get_tryout_room_sync', {
        p_room_code: code,
      });
      if (!error && data && typeof data === 'object') {
        usedSupabase = true;
        const payload = data as {
          session?: {
            room_code: string;
            session_epoch: string;
            host_user_id: string;
            question_ids: string[];
            started_at_ms: number;
            duration_seconds: number;
            participants: TryoutParticipant[];
            status: 'active' | 'revealed';
          } | null;
          answers?: Array<{
            user_id: string;
            question_index: number;
            answer: string | null;
            status: AnswerStatus;
            updated_at_ms: number;
          }>;
          submissions?: Array<{
            user_id: string;
            nickname: string;
            duration_seconds: number;
            result_json: TryoutResult | null;
            submitted_at: string;
          }>;
        };
        if (payload.session) {
          session = {
            roomCode: payload.session.room_code,
            sessionEpoch: payload.session.session_epoch,
            hostUserId: payload.session.host_user_id,
            questionIds: Array.isArray(payload.session.question_ids) ? payload.session.question_ids : [],
            startedAtMs: Number(payload.session.started_at_ms) || 0,
            durationSeconds: Number(payload.session.duration_seconds) || 6000,
            participants: Array.isArray(payload.session.participants) ? payload.session.participants : [],
            status: payload.session.status === 'revealed' ? 'revealed' : 'active',
            updatedAtMs: Date.now(),
          };
        }
        for (const a of payload.answers ?? []) {
          if (!answersByUser[a.user_id]) answersByUser[a.user_id] = [];
          answersByUser[a.user_id].push({
            questionIndex: a.question_index,
            answer: a.answer,
            status: a.status,
            timeAnswered: Number(a.updated_at_ms) || undefined,
          });
        }
        for (const s of payload.submissions ?? []) {
          submissionsMap.set(s.user_id, {
            userId: s.user_id,
            nickname: s.nickname,
            durationSeconds: s.duration_seconds,
            result: s.result_json,
            submittedAtMs: Date.parse(s.submitted_at) || Date.now(),
          });
        }
      }
    } catch {
      usedSupabase = false;
    }
  }

  const rec = getStore().get(code);
  if (rec) {
    if (!session) session = { ...rec.session };
    const epoch = session.sessionEpoch;
    for (const a of rec.answers.values()) {
      if (a.sessionEpoch !== epoch) continue;
      if (!answersByUser[a.userId]) answersByUser[a.userId] = [];
      const idx = answersByUser[a.userId].findIndex((s) => s.questionIndex === a.questionIndex);
      const slot: AnswerSlot = {
        questionIndex: a.questionIndex,
        answer: a.answer,
        status: a.status,
        timeAnswered: a.updatedAtMs || undefined,
      };
      if (idx < 0) {
        answersByUser[a.userId].push(slot);
      } else if ((a.updatedAtMs || 0) >= (answersByUser[a.userId][idx].timeAnswered ?? 0)) {
        answersByUser[a.userId][idx] = slot;
      }
    }
    for (const sub of rec.submissions.values()) {
      if (sub.sessionEpoch !== epoch) continue;
      if (!submissionsMap.has(sub.userId) || (!submissionsMap.get(sub.userId)?.result && sub.result)) {
        submissionsMap.set(sub.userId, {
          userId: sub.userId,
          nickname: sub.nickname,
          durationSeconds: sub.durationSeconds,
          result: sub.result,
          submittedAtMs: sub.submittedAtMs,
        });
      }
    }
    maybeFinalizeSession(rec, epoch);
    session.status = rec.session.status;
  }

  // Server-authoritative finalization check across merged Supabase + memory submissions
  if (session) {
    const allSubmitted =
      session.participants.length > 0 &&
      session.participants.every((p) => submissionsMap.has(p.userId));
    const expired = session.startedAtMs > 0 && Date.now() >= session.startedAtMs + session.durationSeconds * 1000;
    if (allSubmitted || (expired && submissionsMap.size > 0)) {
      session.status = 'revealed';
    }
    session.participants = session.participants.map((p) => {
      const sub = submissionsMap.get(p.userId);
      const ansList = answersByUser[p.userId] ?? [];
      const answeredCount = ansList.filter((a) => Boolean(a.answer)).length;
      return {
        ...p,
        isSubmitted: Boolean(sub) || p.isSubmitted,
        result: sub?.result ?? p.result,
        answeredCount: Math.max(p.answeredCount, answeredCount),
      };
    });
  }

  return {
    persistence: usedSupabase ? 'supabase' : 'memory',
    session,
    answersByUser,
    submissions: [...submissionsMap.values()],
  };
}

export async function dissolveTryoutRoomServer(rawRoomCode: string): Promise<void> {
  const code = normalizeTryoutRoomCode(rawRoomCode);
  const store = getStore();
  const rec = store.get(code);
  if (rec) {
    rec.session = { ...rec.session, status: 'revealed' as 'active' | 'revealed', updatedAtMs: Date.now() };
    (rec.session as { dissolved?: boolean }).dissolved = true;
    rec.updatedAtMs = Date.now();
  }
}

export function __resetTryoutRoomMemoryStoreForTests(): void {
  globalThis.__dpnTryoutRoomStore = new Map();
}

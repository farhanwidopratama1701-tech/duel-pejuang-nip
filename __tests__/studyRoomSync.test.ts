import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as syncGet, POST as syncPost } from '@/app/api/study-rooms/sync/route';
import { __resetStudyRoomMemoryStoreForTests } from '@/lib/server/studyRoomStore';
import { scoreStudyDiscussion } from '@/lib/studyDiscussionScore';
import {
  clearStudyDrafts,
  clearStudyRunOutbox,
  enqueueStudyAnswer,
  getConnectionStatusLabel,
  getPendingStudyAnswers,
  getReconnectDelayMs,
  getStableStudyUserId,
  getStoredRunAnswers,
  markStudyAnswersSynced,
  mergeLockedAnswersByQuestion,
  mergeStudyAnswers,
  readStudyDrafts,
  reduceStudyConnectionStatus,
  saveStudyDrafts,
  type StudyConnectionStatus,
  type StudyRoomSnapshot,
} from '@/lib/studyRoomSync';

const localMap = new Map<string, string>();
const sessionMap = new Map<string, string>();

beforeEach(() => {
  localMap.clear();
  sessionMap.clear();
  __resetStudyRoomMemoryStoreForTests();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k),
      key: (i: number) => [...localMap.keys()][i] ?? null,
      get length() {
        return localMap.size;
      },
    },
    sessionStorage: {
      getItem: (k: string) => sessionMap.get(k) ?? null,
      setItem: (k: string, v: string) => sessionMap.set(k, v),
      removeItem: (k: string) => sessionMap.delete(k),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('studyRoomSync — Bug 1 (offline answer outbox & server persistence)', () => {
  it('keeps stable participant ID across reconnects in the same tab', () => {
    const id1 = getStableStudyUserId('guest-123');
    const id2 = getStableStudyUserId('guest-123');
    expect(id1).toBe(id2);
    expect(id1.startsWith('guest-123-')).toBe(true);
  });

  it('queues Q6..Q10 while offline, retries idempotently, acks on server, and scores all 10 as answered', async () => {
    const roomCode = 'TRY-10Q';
    const runId = 'run-10q-001';
    const participantId = getStableStudyUserId('peserta-1');
    const questionIds = Array.from({ length: 10 }, (_, i) => `Q-${i + 1}`);
    const questions = questionIds.map((id) => ({
      id,
      kategori: 'TIU' as const,
      jawaban: 'A' as const,
      tkpScores: null,
    }));

    // Q1..Q5 answered and synced before disconnect
    for (let i = 0; i < 5; i++) {
      enqueueStudyAnswer({
        roomCode,
        runId,
        userId: participantId,
        nickname: 'Peserta',
        questionId: questionIds[i],
        index: i,
        option: 'A',
        lockedAt: 1000 + i,
      });
    }
    const firstBatch = getPendingStudyAnswers(roomCode, runId);
    expect(firstBatch).toHaveLength(5);
    const res1 = await syncPost(
      new Request('http://localhost/api/study-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_answers_batch', answers: firstBatch }),
      })
    );
    const json1 = (await res1.json()) as { ok: boolean; ackKeys: string[] };
    expect(json1.ok).toBe(true);
    expect(json1.ackKeys).toHaveLength(5);
    markStudyAnswersSynced(json1.ackKeys);
    expect(getPendingStudyAnswers(roomCode, runId)).toHaveLength(0);

    // Participant disconnects at Q5 -> Q6..Q10 drafts saved locally & locked into outbox while offline
    const drafts: Record<string, string> = {};
    for (let i = 5; i < 10; i++) {
      drafts[questionIds[i]] = 'A';
      saveStudyDrafts(roomCode, runId, drafts);
      enqueueStudyAnswer({
        roomCode,
        runId,
        userId: participantId,
        nickname: 'Peserta',
        questionId: questionIds[i],
        index: i,
        option: 'A',
        lockedAt: 2000 + i,
      });
    }
    expect(readStudyDrafts(roomCode, runId)['Q-10']).toBe('A');
    expect(getPendingStudyAnswers(roomCode, runId)).toHaveLength(5);
    expect(getConnectionStatusLabel('connected', 5)).toBe('Menyinkronkan 5 jawaban…');

    // Attempt to re-enqueue Q6 with a different option -> idempotent, keeps original 'A'
    enqueueStudyAnswer({
      roomCode,
      runId,
      userId: participantId,
      nickname: 'Peserta',
      questionId: 'Q-6',
      index: 5,
      option: 'E',
      lockedAt: 3000,
    });
    expect(getStoredRunAnswers(roomCode, runId, participantId)['Q-6']).toBe('A');

    // Network recovers -> flush pending batch (and send twice to verify server idempotency)
    const retryBatch = getPendingStudyAnswers(roomCode, runId);
    expect(retryBatch).toHaveLength(5);
    const res2 = await syncPost(
      new Request('http://localhost/api/study-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_answers_batch', answers: retryBatch }),
      })
    );
    const json2 = (await res2.json()) as { ok: boolean; ackKeys: string[] };
    expect(json2.ok).toBe(true);
    expect(json2.ackKeys).toHaveLength(5);
    markStudyAnswersSynced(json2.ackKeys);
    expect(getPendingStudyAnswers(roomCode, runId)).toHaveLength(0);

    // Fetch authoritative answers back from server
    const getRes = await syncGet(
      new Request(`http://localhost/api/study-rooms/sync?roomCode=${roomCode}&runId=${runId}`)
    );
    const getJson = (await getRes.json()) as {
      ok: boolean;
      answersByQ: Record<string, Record<string, string>>;
    };
    expect(getJson.ok).toBe(true);
    const serverMine: Record<string, string> = {};
    for (const [qId, userMap] of Object.entries(getJson.answersByQ)) {
      if (userMap[participantId]) serverMine[qId] = userMap[participantId];
    }
    expect(Object.keys(serverMine)).toHaveLength(10);

    const localStored = getStoredRunAnswers(roomCode, runId, participantId);
    const finalAnswers = mergeStudyAnswers(serverMine, localStored);
    const score = scoreStudyDiscussion(questions, finalAnswers);
    expect(score.answered).toBe(10);
    expect(score.unanswered).toBe(0);
    expect(score.correct).toBe(10);
    expect(score.score).toBe(50);

    // Cleanup only happens on intentional exit/lobby reset
    clearStudyRunOutbox(roomCode, runId);
    clearStudyDrafts(roomCode, runId);
    expect(getStoredRunAnswers(roomCode, runId, participantId)).toEqual({});
  });
});

describe('studyRoomSync — Bug 2 (host disconnect/reconnect snapshot & backoff)', () => {
  it('persists and restores exact roomCode, question 15 of 25, and locked answers for Q1..Q14', async () => {
    const ids = Array.from({ length: 25 }, (_, i) => `Q25-${i + 1}`);
    const lockedQuestions = Object.fromEntries(ids.slice(0, 14).map((id) => [id, true]));
    const lockedAnswersByQ = Object.fromEntries(
      ids.slice(0, 14).map((id) => [id, { 'host-1': 'B', 'guest-1': 'C' }])
    );
    const snapshot: StudyRoomSnapshot = {
      roomCode: 'HOST25',
      hostId: 'host-1',
      hostNickname: 'Host',
      mode: 'exam',
      runId: 'run-25q',
      currentIndex: 14, // soal ke-15 (0-indexed)
      revealed: false,
      discussionFinished: false,
      topicFilter: 'ALL',
      subtopicFilter: 'ALL',
      mixSelections: [],
      mixQuestionIds: ids,
      selection: { ids, groups: { TWK: 0, TIU: 125, TKP: 0 } },
      lockedQuestions,
      lockedAnswersByQ,
      updatedAt: Date.now(),
    };

    const saveRes = await syncPost(
      new Request('http://localhost/api/study-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_state', snapshot }),
      })
    );
    expect(saveRes.status).toBe(200);

    const getRes = await syncGet(
      new Request('http://localhost/api/study-rooms/sync?roomCode=HOST25&runId=run-25q')
    );
    const getJson = (await getRes.json()) as {
      ok: boolean;
      snapshot: StudyRoomSnapshot | null;
      answersByQ: Record<string, Record<string, string>>;
    };
    expect(getJson.ok).toBe(true);
    expect(getJson.snapshot?.roomCode).toBe('HOST25');
    expect(getJson.snapshot?.currentIndex).toBe(14);
    expect(Object.keys(getJson.answersByQ)).toHaveLength(14);
    expect(getJson.answersByQ['Q25-14']).toEqual({ 'host-1': 'B', 'guest-1': 'C' });

    const merged = mergeLockedAnswersByQuestion(
      getJson.answersByQ,
      { 'Q25-15': { 'guest-1': 'D' } }
    );
    expect(merged['Q25-14']['host-1']).toBe('B');
    expect(merged['Q25-15']['guest-1']).toBe('D');
  });

  it('uses capped exponential backoff and clear Indonesian connection status labels', () => {
    expect(getReconnectDelayMs(0, 0)).toBe(1000);
    expect(getReconnectDelayMs(1, 0)).toBe(2000);
    expect(getReconnectDelayMs(2, 0)).toBe(4000);
    expect(getReconnectDelayMs(3, 0)).toBe(8000);
    expect(getReconnectDelayMs(10, 0)).toBe(15000);

    expect(getConnectionStatusLabel('connected', 0)).toBe('Terhubung');
    expect(getConnectionStatusLabel('reconnecting', 0)).toBe('Menyambungkan Ulang…');
    expect(getConnectionStatusLabel('reconnecting', 0, { attempt: 3 })).toBe('Menyambungkan Ulang… (#3)');
    expect(getConnectionStatusLabel('syncing', 2)).toBe('Menyinkronkan 2 jawaban…');
    expect(getConnectionStatusLabel('disconnected', 0)).toBe('Terputus');
    expect(getConnectionStatusLabel('connected', 0, { hostOffline: true, isHost: false })).toBe('Host Terputus');
    expect(getConnectionStatusLabel('connected', 0, { hostOffline: true, isHost: true })).toBe('Terhubung');
  });

  it('transitions automatically across 3 disconnect/reconnect cycles and blocks false connected on fake Wi-Fi', () => {
    let status: StudyConnectionStatus = 'connected';
    const log: string[] = [getConnectionStatusLabel(status, 0)];
    const step = (event: Parameters<typeof reduceStudyConnectionStatus>[1]) => {
      status = reduceStudyConnectionStatus(status, event);
      log.push(getConnectionStatusLabel(status, 0));
    };

    // 3 consecutive disconnect -> reconnect -> sync -> connected cycles
    for (let cycle = 1; cycle <= 3; cycle++) {
      step({ type: 'CHANNEL_LOST' });
      expect(status).toBe('disconnected');
      step({ type: 'RECONNECT_START' });
      expect(status).toBe('reconnecting');
      step({ type: 'CHANNEL_SUBSCRIBED' });
      expect(status).toBe('syncing');
      step({ type: 'HANDSHAKE_OK' });
      expect(status).toBe('connected');
    }
    expect(log).toEqual([
      'Terhubung',
      'Terputus', 'Menyambungkan Ulang…', 'Menyambungkan Ulang…', 'Terhubung',
      'Terputus', 'Menyambungkan Ulang…', 'Menyambungkan Ulang…', 'Terhubung',
      'Terputus', 'Menyambungkan Ulang…', 'Menyambungkan Ulang…', 'Terhubung',
    ]);

    // Trap: Wi-Fi ON (navigator.onLine === true) but server unreachable (heartbeat fails x2 + handshake fails)
    step({ type: 'HEARTBEAT_FAIL', consecutiveFailures: 1 });
    expect(status).toBe('connected'); // 1 transient blip ignored
    step({ type: 'HEARTBEAT_FAIL', consecutiveFailures: 2 });
    expect(status).toBe('disconnected'); // 2 failures -> Terputus
    step({ type: 'RECONNECT_START' });
    step({ type: 'CHANNEL_SUBSCRIBED' });
    step({ type: 'HANDSHAKE_FAILED' });
    expect(status).toBe('disconnected'); // NEVER flips to connected without server ack!
    step({ type: 'RECONNECT_START' });
    step({ type: 'CHANNEL_SUBSCRIBED' });
    step({ type: 'HANDSHAKE_OK' });
    expect(status).toBe('connected'); // Recovers only after real server handshake
  });

  it('resets server run cleanly on clear_run when returning to Lobby', async () => {
    await syncPost(
      new Request('http://localhost/api/study-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_answers_batch',
          answers: [
            {
              key: 'RST01:run-old:u1:Q1',
              roomCode: 'RST01',
              runId: 'run-old',
              userId: 'u1',
              nickname: 'User',
              questionId: 'Q1',
              index: 0,
              option: 'A',
              lockedAt: 1000,
              synced: false,
            },
          ],
        }),
      })
    );
    await syncPost(
      new Request('http://localhost/api/study-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear_run', roomCode: 'RST01', runId: 'run-old' }),
      })
    );
    const res = await syncGet(
      new Request('http://localhost/api/study-rooms/sync?roomCode=RST01&runId=run-old')
    );
    const json = (await res.json()) as {
      snapshot: StudyRoomSnapshot | null;
      answersByQ: Record<string, Record<string, string>>;
    };
    expect(json.snapshot?.mode).toBe('waiting');
    expect(json.answersByQ).toEqual({});
  });
});

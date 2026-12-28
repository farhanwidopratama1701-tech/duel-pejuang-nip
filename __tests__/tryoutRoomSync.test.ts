import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as syncGet, POST as syncPost } from '@/app/api/tryout-rooms/sync/route';
import { __resetTryoutRoomMemoryStoreForTests } from '@/lib/server/tryoutRoomStore';
import { clearRoomRecovery, readRoomRecovery, saveRoomRecovery } from '@/lib/roomRecovery';
import { getConnectionStatusLabel, reduceStudyConnectionStatus, type StudyConnectionStatus } from '@/lib/studyRoomSync';
import {
  clearTryoutRoomOutbox,
  enqueueTryoutAnswer,
  getPendingTryoutAnswers,
  getStableTryoutUserId,
  getStoredTryoutAnswers,
  makeTryoutSessionEpoch,
  markTryoutAnswersSynced,
  mergeTryoutAnswerSlots,
  readPendingTryoutSubmission,
  savePendingTryoutSubmission,
  type TryoutRoomSyncResponse,
} from '@/lib/tryoutRoomSync';
import type { AnswerSlot, TryoutParticipant } from '@/lib/tryoutTypes';

const localMap = new Map<string, string>();
const sessionMap = new Map<string, string>();

beforeEach(() => {
  localMap.clear();
  sessionMap.clear();
  __resetTryoutRoomMemoryStoreForTests();
  const storage = {
    getItem: (k: string) => localMap.get(k) ?? null,
    setItem: (k: string, v: string) => localMap.set(k, v),
    removeItem: (k: string) => localMap.delete(k),
    key: (i: number) => [...localMap.keys()][i] ?? null,
    get length() {
      return localMap.size;
    },
  };
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', {
    localStorage: storage,
    sessionStorage: {
      getItem: (k: string) => sessionMap.get(k) ?? null,
      setItem: (k: string, v: string) => sessionMap.set(k, v),
      removeItem: (k: string) => sessionMap.delete(k),
    },
    dispatchEvent: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function seedSession(roomCode: string, startedAtMs: number, participants: TryoutParticipant[], count = 10) {
  const questionIds = Array.from({ length: count }, (_, i) => `Q-${i + 1}`);
  const epoch = makeTryoutSessionEpoch(startedAtMs);
  await syncPost(
    new Request('http://localhost/api/tryout-rooms/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_session',
        session: {
          roomCode,
          sessionEpoch: epoch,
          hostUserId: participants[0].userId,
          questionIds,
          startedAtMs,
          durationSeconds: 6000,
          participants,
          status: 'active',
        },
      }),
    })
  );
  return { epoch, questionIds };
}

describe('Tryout Bareng sync — Scenarios A, B, C, and D', () => {
  it('A & B: A finishes first and leaves/disconnects, B finishes while A is offline, server finalizes independently and A recovers results', async () => {
    const roomCode = 'TO-AB01';
    const startedAtMs = Date.now() - 10 * 60 * 1000;
    const hostId = getStableTryoutUserId('host-a');
    const guestId = 'guest-b-stable';
    const participants: TryoutParticipant[] = [
      { userId: hostId, nickname: 'A', isReady: true, isSubmitted: false, answeredCount: 0 },
      { userId: guestId, nickname: 'B', isReady: true, isSubmitted: false, answeredCount: 0 },
    ];
    const { epoch, questionIds } = await seedSession(roomCode, startedAtMs, participants, 10);

    // Client A answers all 10 and submits first, then closes tab even past the 100-min deadline.
    const aSlots: AnswerSlot[] = questionIds.map((_, i) => ({
      questionIndex: i,
      answer: 'A',
      status: 'answered',
      timeAnswered: startedAtMs + i * 1000,
    }));
    saveRoomRecovery({
      kind: 'tryout-room',
      roomCode,
      userId: hostId,
      isHost: true,
      questions: questionIds.map((id) => ({ id, kategori: 'TIU', subkategori: 'Tes', pertanyaan: 'Q', pilihan: { A: 'A', B: 'B', C: 'C', D: 'D', E: 'E' }, jawaban: 'A', pembahasan: '', tkpScores: null })),
      answers: aSlots,
      currentIndex: 9,
      startedAtMs,
      durationSeconds: 6000,
      sessionId: 'sid-a',
      submitted: true,
      participants,
      updatedAt: startedAtMs + 60_000,
    });
    const subA = await syncPost(
      new Request('http://localhost/api/tryout-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_participant',
          roomCode,
          sessionEpoch: epoch,
          userId: hostId,
          nickname: 'A',
          durationSeconds: 600,
          sessionId: 'sid-a',
          answers: aSlots,
          questionIds,
        }),
      })
    );
    expect(((await subA.json()) as { status: string }).status).toBe('active');

    // Recovery MUST remain readable even AFTER the 100-minute deadline expires when submitted=true!
    const recoveredAfterDeadline = readRoomRecovery('tryout-room', startedAtMs + 6000 * 1000 + 3600 * 1000);
    expect(recoveredAfterDeadline?.kind).toBe('tryout-room');

    // Client B finishes while A is completely offline -> SERVER finalizes session to 'revealed'!
    const bSlots: AnswerSlot[] = questionIds.map((_, i) => ({
      questionIndex: i,
      answer: 'B',
      status: 'answered',
      timeAnswered: startedAtMs + 10_000 + i * 1000,
    }));
    const subB = await syncPost(
      new Request('http://localhost/api/tryout-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_participant',
          roomCode,
          sessionEpoch: epoch,
          userId: guestId,
          nickname: 'B',
          durationSeconds: 900,
          sessionId: 'sid-b',
          answers: bSlots,
          questionIds,
        }),
      })
    );
    expect(((await subB.json()) as { status: string }).status).toBe('revealed');

    // Client A comes back online and polls GET /api/tryout-rooms/sync -> gets revealed + all 10 answers!
    const syncRes = await syncGet(new Request(`http://localhost/api/tryout-rooms/sync?roomCode=${roomCode}`));
    const syncData = (await syncRes.json()) as TryoutRoomSyncResponse;
    expect(syncData.session?.status).toBe('revealed');
    expect(syncData.answersByUser[hostId]).toHaveLength(10);
    expect(syncData.submissions.find((s) => s.userId === hostId)).toBeDefined();
    expect(syncData.submissions.find((s) => s.userId === guestId)).toBeDefined();
  });

  it('C: answers made offline AND after reconnect never turn into Tidak Dijawab and trigger result recompute if late', async () => {
    const roomCode = 'TO-C01';
    const startedAtMs = Date.now() - 5 * 60 * 1000;
    const userId = getStableTryoutUserId('peserta-c');
    const otherId = 'host-c';
    const participants: TryoutParticipant[] = [
      { userId: otherId, nickname: 'Host', isReady: true, isSubmitted: false, answeredCount: 0 },
      { userId, nickname: 'Peserta', isReady: true, isSubmitted: false, answeredCount: 0 },
    ];
    const { epoch, questionIds } = await seedSession(roomCode, startedAtMs, participants, 10);

    // Q1..Q5 answered and ACKed before disconnect
    for (let i = 0; i < 5; i++) {
      enqueueTryoutAnswer({
        roomCode,
        sessionEpoch: epoch,
        userId,
        questionIndex: i,
        questionId: questionIds[i],
        answer: 'A',
        status: 'answered',
        updatedAtMs: startedAtMs + i * 1000,
      });
    }
    const batch1 = getPendingTryoutAnswers(roomCode, epoch);
    const res1 = await syncPost(
      new Request('http://localhost/api/tryout-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_answers_batch', answers: batch1 }),
      })
    );
    const json1 = (await res1.json()) as { ackKeys: string[] };
    expect(json1.ackKeys).toHaveLength(5);
    markTryoutAnswersSynced(json1.ackKeys);

    // Disconnect at Q6 -> Q6..Q7 queued offline, Q8..Q10 answered right after reconnect
    for (let i = 5; i < 10; i++) {
      enqueueTryoutAnswer({
        roomCode,
        sessionEpoch: epoch,
        userId,
        questionIndex: i,
        questionId: questionIds[i],
        answer: 'C',
        status: i === 6 ? 'flagged' : 'answered',
        updatedAtMs: startedAtMs + 50_000 + i * 1000,
      });
    }
    expect(getPendingTryoutAnswers(roomCode, epoch)).toHaveLength(5);

    // Submit happens before late answers are flushed (worst-case race)
    savePendingTryoutSubmission({
      roomCode,
      sessionEpoch: epoch,
      userId,
      nickname: 'Peserta',
      durationSeconds: 500,
      sessionId: 'sid-c',
      submittedAtMs: Date.now(),
      synced: false,
    });
    expect(readPendingTryoutSubmission(roomCode)?.synced).toBe(false);

    // Server receives submission early (only Q1..Q5 synced so far)
    await syncPost(
      new Request('http://localhost/api/tryout-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_participant',
          roomCode,
          sessionEpoch: epoch,
          userId,
          nickname: 'Peserta',
          durationSeconds: 500,
          sessionId: 'sid-c',
          questionIds,
        }),
      })
    );

    // Flush outbox Q6..Q10 -> server accepts them AND recomputes participant's result!
    const batch2 = getPendingTryoutAnswers(roomCode, epoch);
    expect(batch2).toHaveLength(5);
    const res2 = await syncPost(
      new Request('http://localhost/api/tryout-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_answers_batch', answers: batch2 }),
      })
    );
    const json2 = (await res2.json()) as { ackKeys: string[] };
    expect(json2.ackKeys).toHaveLength(5);
    markTryoutAnswersSynced(json2.ackKeys);
    expect(getPendingTryoutAnswers(roomCode, epoch)).toHaveLength(0);

    // Merge server + local stored answers -> all 10 answered, Q7 retains flagged status!
    const getData = (await (await syncGet(new Request(`http://localhost/api/tryout-rooms/sync?roomCode=${roomCode}`))).json()) as TryoutRoomSyncResponse;
    expect(getData.answersByUser[userId]).toHaveLength(10);
    const base: AnswerSlot[] = questionIds.map((_, i) => ({ questionIndex: i, answer: null, status: 'unanswered' }));
    const merged = mergeTryoutAnswerSlots(base, getData.answersByUser[userId], getStoredTryoutAnswers(roomCode, epoch, userId));
    expect(merged.every((s) => s.answer !== null)).toBe(true);
    expect(merged[6].status).toBe('flagged');
    expect(merged[6].answer).toBe('C');

    // Intentional exit clears recovery and outbox
    clearTryoutRoomOutbox(roomCode);
    clearRoomRecovery('tryout-room', roomCode);
    expect(getStoredTryoutAnswers(roomCode, epoch, userId)).toHaveLength(0);
  });

  it('D: keeps tab-stable ID and recovers cleanly across 3 consecutive disconnect/reconnect cycles', () => {
    const id1 = getStableTryoutUserId('user-d');
    const id2 = getStableTryoutUserId('user-d');
    expect(id1).toBe(id2);

    let status: StudyConnectionStatus = 'connected';
    const labels: string[] = [getConnectionStatusLabel(status, 0)];
    const fire = (event: Parameters<typeof reduceStudyConnectionStatus>[1]) => {
      status = reduceStudyConnectionStatus(status, event);
      labels.push(getConnectionStatusLabel(status, 0));
    };
    for (let i = 0; i < 3; i++) {
      fire({ type: 'CHANNEL_LOST' });
      fire({ type: 'RECONNECT_START' });
      fire({ type: 'CHANNEL_SUBSCRIBED' });
      fire({ type: 'HANDSHAKE_OK' });
    }
    expect(labels).toEqual([
      'Terhubung',
      'Terputus', 'Menyambungkan Ulang…', 'Menyambungkan Ulang…', 'Terhubung',
      'Terputus', 'Menyambungkan Ulang…', 'Menyambungkan Ulang…', 'Terhubung',
      'Terputus', 'Menyambungkan Ulang…', 'Menyambungkan Ulang…', 'Terhubung',
    ]);
  });
});

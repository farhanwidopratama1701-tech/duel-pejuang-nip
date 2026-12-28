import { beforeEach, describe, expect, it } from 'vitest';
import { GET as dirGet, POST as dirPost } from '@/app/api/rooms/directory/route';
import { GET as tryoutSyncGet, POST as tryoutSyncPost } from '@/app/api/tryout-rooms/sync/route';
import { __resetRoomDirectoryMemoryStoreForTests } from '@/lib/server/roomDirectoryStore';
import { __resetTryoutRoomMemoryStoreForTests } from '@/lib/server/tryoutRoomStore';
import { __resetStudyRoomMemoryStoreForTests } from '@/lib/server/studyRoomStore';
import { reconcileRoomCachesWithServerSnapshot } from '@/lib/openRoomsSupabase';

async function postDir(body: Record<string, unknown>) {
  const res = await dirPost(
    new Request('http://localhost/api/rooms/directory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  );
  return { status: res.status, json: await res.json() };
}

async function listDir(kind: string) {
  const res = await dirGet(new Request(`http://localhost/api/rooms/directory?kind=${kind}`));
  return (await res.json()) as { ok: boolean; rooms: Array<{ roomCode: string; hostUserId: string; status: string; participants: Array<{ userId: string; isHost: boolean; isReady: boolean }> }> };
}

async function getDirEntry(kind: string, roomCode: string) {
  const res = await dirGet(new Request(`http://localhost/api/rooms/directory?kind=${kind}&roomCode=${roomCode}`));
  return (await res.json()) as { ok: boolean; entry: { roomCode: string; hostUserId: string; status: string; participants: Array<{ userId: string; isHost: boolean; isReady: boolean }> } | null };
}

describe('Room Directory, Ready State, Rejoin & Lifecycle (Study + Tryout)', () => {
  beforeEach(() => {
    __resetRoomDirectoryMemoryStoreForTests();
    __resetTryoutRoomMemoryStoreForTests();
    __resetStudyRoomMemoryStoreForTests();
  });

  it('Scenario 1: open public rooms appear immediately across devices with live participant counts', async () => {
    for (const kind of ['study', 'tryout'] as const) {
      const code = kind === 'study' ? 'STD-01' : 'TRY-VT9';
      expect((await listDir(kind)).rooms).toHaveLength(0);

      const created = await postDir({
        action: 'register_or_update',
        kind,
        roomCode: code,
        hostUserId: 'host-a',
        hostNickname: 'Host A',
        isPublic: true,
        status: 'waiting',
        maxPlayers: 10,
      });
      expect(created.status).toBe(200);

      const visibleToB = await listDir(kind);
      expect(visibleToB.rooms).toHaveLength(1);
      expect(visibleToB.rooms[0].roomCode).toBe(code);
      expect(visibleToB.rooms[0].participants).toHaveLength(1);

      const joined = await postDir({
        action: 'join_participant',
        kind,
        roomCode: code,
        userId: 'guest-b',
        nickname: 'Guest B',
      });
      expect(joined.status).toBe(200);
      expect((await listDir(kind)).rooms[0].participants).toHaveLength(2);

      // Rejoin same userId is idempotent (no duplicate participant slot!)
      await postDir({
        action: 'join_participant',
        kind,
        roomCode: code,
        userId: 'guest-b',
        nickname: 'Guest B',
      });
      expect((await listDir(kind)).rooms[0].participants).toHaveLength(2);
    }
  });

  it('Scenario 2 & 6: Ready state is server-persisted, idempotent, and survives rejoin & host transfer', async () => {
    for (const kind of ['study', 'tryout'] as const) {
      const code = kind === 'study' ? 'STD-RDY' : 'TRY-RDY';
      await postDir({
        action: 'register_or_update',
        kind,
        roomCode: code,
        hostUserId: 'host-a',
        hostNickname: 'Host A',
        isPublic: true,
        status: 'waiting',
        maxPlayers: 10,
      });
      await postDir({ action: 'join_participant', kind, roomCode: code, userId: 'guest-b', nickname: 'Guest B' });

      // Explicit boolean set_ready (sending true twice never toggles back to false!)
      await postDir({ action: 'set_ready', kind, roomCode: code, userId: 'guest-b', isReady: true });
      await postDir({ action: 'set_ready', kind, roomCode: code, userId: 'guest-b', isReady: true });
      await postDir({ action: 'set_ready', kind, roomCode: code, userId: 'host-a', isReady: true });

      let entry = (await getDirEntry(kind, code)).entry!;
      expect(entry.participants.every((p) => p.isReady)).toBe(true);

      // Metadata re-sync / rejoin must NEVER reset existing isReady to false!
      await postDir({
        action: 'register_or_update',
        kind,
        roomCode: code,
        hostUserId: 'host-a',
        participants: [{ userId: 'guest-b', nickname: 'Guest B', isReady: false }],
      });
      entry = (await getDirEntry(kind, code)).entry!;
      expect(entry.participants.find((p) => p.userId === 'guest-b')?.isReady).toBe(true);

      // Non-host cannot transfer host
      const badTransfer = await postDir({
        action: 'transfer_host',
        kind,
        roomCode: code,
        requesterUserId: 'guest-b',
        newHostUserId: 'guest-b',
      });
      expect(badTransfer.status).toBe(403);

      // Host transfers to guest-b; ALL isReady states remain preserved!
      const okTransfer = await postDir({
        action: 'transfer_host',
        kind,
        roomCode: code,
        requesterUserId: 'host-a',
        newHostUserId: 'guest-b',
      });
      expect(okTransfer.status).toBe(200);
      entry = (await getDirEntry(kind, code)).entry!;
      expect(entry.hostUserId).toBe('guest-b');
      expect(entry.participants.find((p) => p.userId === 'host-a')?.isReady).toBe(true);
      expect(entry.participants.find((p) => p.userId === 'guest-b')?.isReady).toBe(true);

      // Old host leaving voluntarily as non-host keeps room alive in open directory!
      const leaveRes = await postDir({
        action: 'leave_participant',
        kind,
        roomCode: code,
        userId: 'host-a',
      });
      expect(leaveRes.status).toBe(200);
      expect((await listDir(kind)).rooms).toHaveLength(1);
      expect((await listDir(kind)).rooms[0].hostUserId).toBe('guest-b');
    }
  });

  it('Scenario 3: Rejoin active Tryout Bareng restores exact answers, flags, and server deadline with no duplicates', async () => {
    const roomCode = 'TRY-RJN';
    const startedAtMs = Date.now() - 120_000; // started 2 minutes ago
    const epoch = `ep-${startedAtMs}`;

    await tryoutSyncPost(
      new Request('http://localhost/api/tryout-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_session',
          session: {
            roomCode,
            sessionEpoch: epoch,
            hostUserId: 'host-a',
            questionIds: ['q1', 'q2', 'q3'],
            startedAtMs,
            durationSeconds: 6000,
            participants: [
              { userId: 'host-a', nickname: 'Host A', isReady: true, isSubmitted: false, answeredCount: 0 },
              { userId: 'guest-b', nickname: 'Guest B', isReady: true, isSubmitted: false, answeredCount: 0 },
            ],
            status: 'active',
          },
        }),
      })
    );

    // Guest B answers q1=B and flags q2=C
    await tryoutSyncPost(
      new Request('http://localhost/api/tryout-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_answers_batch',
          answers: [
            { key: 'k1', roomCode, sessionEpoch: epoch, userId: 'guest-b', questionIndex: 0, questionId: 'q1', answer: 'B', status: 'answered', updatedAtMs: 1000 },
            { key: 'k2', roomCode, sessionEpoch: epoch, userId: 'guest-b', questionIndex: 1, questionId: 'q2', answer: 'C', status: 'flagged', updatedAtMs: 2000 },
          ],
        }),
      })
    );

    // Simulate duplicate/re-flush after rejoin
    await tryoutSyncPost(
      new Request('http://localhost/api/tryout-rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_answers_batch',
          answers: [
            { key: 'k1', roomCode, sessionEpoch: epoch, userId: 'guest-b', questionIndex: 0, questionId: 'q1', answer: 'B', status: 'answered', updatedAtMs: 1000 },
          ],
        }),
      })
    );

    const syncRes = await tryoutSyncGet(new Request(`http://localhost/api/tryout-rooms/sync?roomCode=${roomCode}`));
    const syncData = await syncRes.json();
    expect(syncData.session.startedAtMs).toBe(startedAtMs);
    expect(syncData.session.questionIds).toEqual(['q1', 'q2', 'q3']);
    expect(syncData.session.participants).toHaveLength(2);
    expect(syncData.answersByUser['guest-b']).toHaveLength(2);
    expect(syncData.answersByUser['guest-b'].find((s: { questionIndex: number }) => s.questionIndex === 0)).toMatchObject({ answer: 'B', status: 'answered' });
    expect(syncData.answersByUser['guest-b'].find((s: { questionIndex: number }) => s.questionIndex === 1)).toMatchObject({ answer: 'C', status: 'flagged' });
  });

  it('Scenario 4, 5, 7 & 8: Host leave/disconnect cannot remove room; only confirmed host dissolve removes it', async () => {
    for (const kind of ['study', 'tryout'] as const) {
      const code = kind === 'study' ? 'STD-DIS' : 'TRY-DIS';
      await postDir({
        action: 'register_or_update',
        kind,
        roomCode: code,
        hostUserId: 'host-a',
        hostNickname: 'Host A',
        isPublic: true,
        status: 'waiting',
        maxPlayers: 10,
      });
      await postDir({ action: 'join_participant', kind, roomCode: code, userId: 'guest-b', nickname: 'Guest B' });

      // Accidental host leave rejected without transfer/dissolve
      const hostLeave = await postDir({ action: 'leave_participant', kind, roomCode: code, userId: 'host-a' });
      expect(hostLeave.status).toBe(409);
      expect((await listDir(kind)).rooms).toHaveLength(1);

      // Non-host cannot dissolve
      const guestDissolve = await postDir({
        action: 'dissolve_room',
        kind,
        roomCode: code,
        requesterUserId: 'guest-b',
        confirm: true,
      });
      expect(guestDissolve.status).toBe(403);
      expect((await listDir(kind)).rooms).toHaveLength(1);

      // Dissolve without confirm rejected
      const noConfirm = await postDir({
        action: 'dissolve_room',
        kind,
        roomCode: code,
        requesterUserId: 'host-a',
        confirm: false,
      });
      expect(noConfirm.status).toBe(400);
      expect((await listDir(kind)).rooms).toHaveLength(1);

      // Confirmed host dissolve removes room from open list & blocks rejoin with HTTP 410
      const okDissolve = await postDir({
        action: 'dissolve_room',
        kind,
        roomCode: code,
        requesterUserId: 'host-a',
        confirm: true,
      });
      expect(okDissolve.status).toBe(200);
      expect((await listDir(kind)).rooms).toHaveLength(0);

      const lateJoin = await postDir({
        action: 'join_participant',
        kind,
        roomCode: code,
        userId: 'guest-c',
        nickname: 'Guest C',
      });
      expect(lateJoin.status).toBe(410);
      expect(lateJoin.json.code).toBe('ROOM_DISSOLVED');
    }
  });

  it('Ghost room reconciliation: missed dissolve broadcast is healed by server refetch (purges server + broadcast caches)', () => {
    const serverRooms = new Map([
      ['study:STD-GHOST', { kind: 'study' as const, roomCode: 'STD-GHOST', hostUserId: 'h1', hostName: 'Host', playerCount: 2, maxPlayers: 10, updatedAt: 1000 }],
      ['tryout:TRY-ALIVE', { kind: 'tryout' as const, roomCode: 'TRY-ALIVE', hostUserId: 'h2', hostName: 'Host 2', playerCount: 1, maxPlayers: 10, updatedAt: 1000 }],
    ]);
    const broadcastRooms = new Map([
      ['study:STD-GHOST', { kind: 'study' as const, roomCode: 'STD-GHOST', hostUserId: 'h1', hostName: 'Host', playerCount: 2, maxPlayers: 10, updatedAt: 1000, receivedAt: 1000 }],
    ]);
    const dissolvedRooms = new Map<string, number>();

    // Server returns empty list for 'study' (HP missed room_closed while locked).
    const studyResult = reconcileRoomCachesWithServerSnapshot('study', [], 5000, {
      serverRooms,
      broadcastRooms,
      dissolvedRooms,
    });
    expect(studyResult).toEqual([]);
    expect(serverRooms.has('study:STD-GHOST')).toBe(false);
    expect(broadcastRooms.has('study:STD-GHOST')).toBe(false);
    expect(dissolvedRooms.has('study:STD-GHOST')).toBe(true);
    // Unrelated kind ('tryout') stays untouched.
    expect(serverRooms.has('tryout:TRY-ALIVE')).toBe(true);
  });

  it('Stale in-flight snapshot started BEFORE dissolve cannot resurrect a purged ghost room', () => {
    const serverRooms = new Map();
    const broadcastRooms = new Map();
    const dissolvedRooms = new Map([['study:TRY-CSD', 65000]]);
    const dissolvedAtMap = new Map([['study:TRY-CSD', 5000]]);

    const staleRes = reconcileRoomCachesWithServerSnapshot(
      'study',
      [
        {
          kind: 'study',
          roomCode: 'TRY-CSD',
          hostUserId: 'host-a',
          hostNickname: 'Farhan',
          isPublic: true,
          status: 'waiting',
          maxPlayers: 20,
          participants: [],
          updatedAt: 4000,
          dissolvedAt: null,
        },
      ],
      6000,
      {
        serverRooms,
        broadcastRooms,
        dissolvedRooms,
        dissolvedAtMap,
        requestStartedAt: 4500, // started BEFORE purge at 5000!
      }
    );

    expect(staleRes).toEqual([]);
    expect(serverRooms.has('study:TRY-CSD')).toBe(false);
    expect(dissolvedRooms.has('study:TRY-CSD')).toBe(true);
  });

  it('3 consecutive create-dissolve cycles alternating host leave zero ghost rooms or duplicate cards', async () => {
    for (const kind of ['study', 'tryout'] as const) {
      for (let cycle = 1; cycle <= 3; cycle++) {
        const host = cycle % 2 === 1 ? 'laptop-user' : 'hp-user';
        const guest = cycle % 2 === 1 ? 'hp-user' : 'laptop-user';
        const code = `${kind === 'study' ? 'STD' : 'TRY'}-C${cycle}X`;

        await postDir({ action: 'register_or_update', kind, roomCode: code, hostUserId: host, hostNickname: host, isPublic: true, status: 'waiting', maxPlayers: 10 });
        await postDir({ action: 'join_participant', kind, roomCode: code, userId: guest, nickname: guest });
        expect((await listDir(kind)).rooms.map((r) => r.roomCode)).toEqual([code]);

        // Duplicate dissolve calls must be idempotent & never resurrect the room
        expect((await postDir({ action: 'dissolve_room', kind, roomCode: code, requesterUserId: host, confirm: true })).status).toBe(200);
        expect((await postDir({ action: 'dissolve_room', kind, roomCode: code, requesterUserId: host, confirm: true })).status).toBe(200);
        expect((await listDir(kind)).rooms).toHaveLength(0);
      }
    }
  });
});

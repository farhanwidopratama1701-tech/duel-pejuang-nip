import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearRoomRecovery, readRoomRecovery, saveRoomRecovery, type RoomRecovery } from '@/lib/roomRecovery';
import { getTryoutAutosaveDeadline, type TryoutAutosave } from '@/lib/tryoutLogic';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('window', { dispatchEvent: vi.fn() });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('pemulihan sesi', () => {
  it('memakai batas waktu asli atau waktu simpan untuk autosave lama', () => {
    const data = { savedAt: '2026-01-01T00:00:00.000Z', timeLeftSeconds: 30 } as TryoutAutosave;
    expect(getTryoutAutosaveDeadline(data)).toBe(Date.parse(data.savedAt) + 30000);
    expect(getTryoutAutosaveDeadline({ ...data, deadlineMs: 1234 })).toBe(1234);
  });

  it('memulihkan jawaban room selama waktu ujian masih berjalan', () => {
    const room = {
      kind: 'tryout-room', roomCode: 'ABC123', isHost: false,
      questions: [{ id: 'q1' }], answers: [{ questionIndex: 0, answer: 'B', status: 'flagged' }],
      currentIndex: 0, startedAtMs: 1000, durationSeconds: 60, sessionId: 's1', updatedAt: 2000,
    } as unknown as RoomRecovery;
    saveRoomRecovery(room);
    expect(readRoomRecovery('tryout-room', 60000)).toEqual(room);
    expect(readRoomRecovery('tryout-room', 61000)).toBeNull();
    clearRoomRecovery('tryout-room', 'OTHER');
    expect(readRoomRecovery('tryout-room', 2000)).toEqual(room);
    clearRoomRecovery('tryout-room', 'ABC123');
    expect(readRoomRecovery('tryout-room', 2000)).toBeNull();
  });

  it('menolak checkpoint belajar kedaluwarsa atau rusak', () => {
    const room = {
      kind: 'study', roomCode: 'ABC123', runId: 'run1', isHost: true,
      selection: { ids: ['q1'], groups: { TWK: 1, TIU: 0, TKP: 0 } },
      answers: { q1: 'A' }, updatedAt: 1000,
    } as unknown as RoomRecovery;
    saveRoomRecovery(room);
    expect(readRoomRecovery('study', 2000)).toEqual(room);
    expect(readRoomRecovery('study', 1000 + 86400001)).toBeNull();
    store.set('dpn_room_recovery_v1_study', '{');
    expect(readRoomRecovery('study', 2000)).toBeNull();
  });
});

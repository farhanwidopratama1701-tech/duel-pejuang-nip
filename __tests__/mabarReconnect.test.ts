import { describe, it, expect, beforeEach } from 'vitest';
import {
  ACTIVE_MABAR_MAX_AGE_MS,
  ACTIVE_MABAR_SESSION_KEY,
  applyGuestRejoinToSnapshot,
  buildClientArenaHydration,
  findRejoiningMember,
  loadActiveMabarSession,
  saveActiveMabarSession,
} from '@/lib/gameLogic';
import type { ArenaMatchSnapshot } from '@/lib/types';

function createSampleSnapshot(): ArenaMatchSnapshot {
  return {
    roomCode: 'NIP99',
    hostUserId: 'host-1',
    mode: '2v2',
    focus: 'all',
    questionSeconds: 30,
    members: [
      { userId: 'host-1', nickname: 'HostGaruda', formasi: 'umum', team: 'A', maxHp: 100 },
      { userId: 'guest-2', nickname: 'TemanSatu', formasi: 'cumlaude', team: 'B', maxHp: 90 },
      { userId: 'bot-ally-A-1', nickname: 'Rekan Bot 1', formasi: 'daerah', team: 'A', maxHp: 120, isBot: true },
      { userId: 'bot-enemy-B-1', nickname: 'Bot BKN 1', formasi: 'daerah', team: 'B', maxHp: 120, isBot: true },
    ],
    questionOrder: [0, 1, 2, 3, 4],
    teamHp: { A: 145, B: 112 },
    teamMaxHp: { A: 220, B: 210 },
    currentQIndex: 3,
    timeLeft: 18,
    updatedAt: 1_700_000_000_000,
  };
}

describe('Mabar Reconnect & Match Resync Helpers', () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    Object.defineProperty(globalThis, 'window', {
      value: globalThis,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
        removeItem: (k: string) => {
          delete store[k];
        },
      },
      writable: true,
      configurable: true,
    });
  });

  it('finds rejoining participants by exact userId or fallback human nickname without matching bots', () => {
    const snap = createSampleSnapshot();

    expect(findRejoiningMember(snap.members, 'guest-2')?.nickname).toBe('TemanSatu');
    expect(findRejoiningMember(snap.members, 'new-browser-uid', 'temansatu')?.userId).toBe('guest-2');
    expect(findRejoiningMember(snap.members, 'unknown-uid', 'Bot BKN 1')).toBeNull();
    expect(findRejoiningMember(snap.members, 'unknown-uid', 'OrangBaru')).toBeNull();
  });

  it('remaps userId and preserves team/host role cleanly when participant rejoins on fresh session', () => {
    const snap = createSampleSnapshot();
    const { matchedMember, updatedSnapshot } = applyGuestRejoinToSnapshot(
      snap,
      'host-reloaded-99',
      'HostGaruda',
      'mobile'
    );

    expect(matchedMember?.team).toBe('A');
    expect(matchedMember?.userId).toBe('host-reloaded-99');
    expect(updatedSnapshot.hostUserId).toBe('host-reloaded-99');
    expect(updatedSnapshot.members.find((m) => m.team === 'A' && !m.isBot)?.deviceType).toBe('mobile');
  });

  it('hydrates client team HP, opponent HP, current question index, and skips intro splash', () => {
    const snap = createSampleSnapshot();

    const teamAHydration = buildClientArenaHydration(snap, 'A');
    expect(teamAHydration).toEqual({
      myHp: 145,
      opponentHp: 112,
      currentQIndex: 3,
      timeLeft: 18,
      skipIntro: true,
    });

    const teamBHydration = buildClientArenaHydration(snap, 'B');
    expect(teamBHydration).toEqual({
      myHp: 112,
      opponentHp: 145,
      currentQIndex: 3,
      timeLeft: 18,
      skipIntro: true,
    });
  });

  it('persists, reloads, and expires active Mabar sessions safely', () => {
    const snap = createSampleSnapshot();
    saveActiveMabarSession(snap);

    expect(localStorage.getItem(ACTIVE_MABAR_SESSION_KEY)).toBeTruthy();
    expect(loadActiveMabarSession(snap.updatedAt + 60_000)?.roomCode).toBe('NIP99');
    expect(loadActiveMabarSession(snap.updatedAt + ACTIVE_MABAR_MAX_AGE_MS + 1)).toBeNull();
    expect(localStorage.getItem(ACTIVE_MABAR_SESSION_KEY)).toBeNull();

    saveActiveMabarSession(snap);
    saveActiveMabarSession(null);
    expect(loadActiveMabarSession(snap.updatedAt)).toBeNull();
  });
});

import { describe, it, expect, afterEach } from 'vitest';
import {
  NICKNAME_MIN_LENGTH,
  NICKNAME_MAX_LENGTH,
  normalizeNickname,
  validateNickname,
  getAvatarInitials,
  normalizeLoadedProfile,
  loadProfile,
  saveProfile,
  reconcileRemoteProfile,
  saveProfileSettings,
} from '@/lib/gameLogic';
import { RIVAL_BOTS, checkNicknameAvailability } from '@/lib/leaderboardSupabase';

const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');

afterEach(() => {
  if (originalWindowDescriptor) {
    Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
  } else {
    delete (globalThis as Record<string, unknown>).window;
  }
  delete (globalThis as Record<string, unknown>).localStorage;
});

function installMockStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, 'window', { value: {}, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true, writable: true });
  return mockStorage;
}

describe('profile identity & avatar helpers', () => {
  it('normalizes extra whitespace inside nicknames', () => {
    expect(normalizeNickname('   Andi   Wijaya  ')).toBe('Andi Wijaya');
    expect(normalizeNickname('   ')).toBe('');
  });

  it('validates nickname constraints, allowed chars, and reserved bot names', () => {
    expect(validateNickname('')).toMatchObject({ valid: false });
    expect(validateNickname('A')).toMatchObject({
      valid: false,
      error: `Nickname minimal ${NICKNAME_MIN_LENGTH} karakter.`,
    });
    expect(validateNickname('a'.repeat(NICKNAME_MAX_LENGTH + 1))).toMatchObject({
      valid: false,
      error: `Nickname maksimal ${NICKNAME_MAX_LENGTH} karakter.`,
    });
    expect(validateNickname('???')).toMatchObject({ valid: false });
    expect(validateNickname('Nama@Invalid!')).toMatchObject({ valid: false });
    expect(validateNickname('Bot BKN')).toMatchObject({ valid: false });
    expect(validateNickname('bot garuda nip')).toMatchObject({ valid: false });
    expect(validateNickname('Pejuang Tamu')).toMatchObject({ valid: false });

    expect(validateNickname('  pejuang_nip26  ')).toEqual({
      valid: true,
      normalized: 'pejuang_nip26',
    });
    expect(validateNickname('Siti A. Rahma-99')).toEqual({
      valid: true,
      normalized: 'Siti A. Rahma-99',
    });
  });

  it('never returns "??" initials for empty, whitespace, or symbol-only nicknames', () => {
    const emptyCases = [undefined, null, '', '   ', '??', '---', '...'];
    for (const input of emptyCases) {
      const initials = getAvatarInitials(input);
      expect(initials).toBeNull();
      expect(initials).not.toBe('??');
    }

    expect(getAvatarInitials('Farhan')).toBe('FA');
    expect(getAvatarInitials('Pejuang NIP')).toBe('PN');
    expect(getAvatarInitials('B')).toBe('B');
    expect(getAvatarInitials('  andi   pratama_99 ')).toBe('AP');
  });

  it('marks every seeded leaderboard bot with isBot=true and rejects their names during signup', async () => {
    expect(RIVAL_BOTS.length).toBeGreaterThan(0);
    for (const bot of RIVAL_BOTS) {
      expect(bot.isBot).toBe(true);
      expect(validateNickname(bot.nickname).valid).toBe(false);
      const avail = await checkNicknameAvailability(bot.nickname, 'user-test-123');
      expect(avail).toEqual({ available: false, reason: 'duplicate' });
    }
  });

  it('strictly isolates remote identity reconciliation by user_id (never merges Farhan 73 RP into another session)', () => {
    const guestLocal = {
      nickname: '',
      rankPoints: 0,
      winStreak: 0,
      selectedFormasi: 'umum' as const,
    };
    const farhanServerRow = {
      user_id: 'uid-farhan-prod',
      nickname: 'Farhan',
      rank_points: 73,
      win_streak: 2,
      selected_formasi: 'cumlaude',
    };

    // Different user_id MUST NEVER leak Farhan's identity or 73 RP into guest session
    expect(reconcileRemoteProfile(guestLocal, 'uid-guest-other', farhanServerRow)).toBeNull();

    // Exact matching user_id restores remote RP, streak, formasi, and nickname consistently
    expect(reconcileRemoteProfile(guestLocal, 'uid-farhan-prod', farhanServerRow)).toEqual({
      nickname: 'Farhan',
      rankPoints: 73,
      winStreak: 2,
      selectedFormasi: 'cumlaude',
    });

    // Never overwrites a newer local nickname or downgrades local RP
    expect(
      reconcileRemoteProfile(
        { nickname: 'Farhan_Baru', rankPoints: 90, winStreak: 4, selectedFormasi: 'daerah' },
        'uid-farhan-prod',
        farhanServerRow
      )
    ).toBeNull();
  });

  it('persists profile changes cleanly via saveProfileSettings and loadProfile without losing RP', async () => {
    installMockStorage();
    const initial = normalizeLoadedProfile({
      nickname: '',
      rankPoints: 24,
      winStreak: 1,
      selectedFormasi: 'invalid-role',
    });
    expect(initial).toEqual({
      nickname: '',
      rankPoints: 24,
      winStreak: 1,
      selectedFormasi: 'umum',
    });

    // Rejects duplicate name like Farhan without calling syncProfile
    let syncedCalls = 0;
    const dupResult = await saveProfileSettings({
      currentProfile: initial,
      draftNickname: 'Farhan',
      draftFormasi: 'cumlaude',
      userId: 'uid-guest-123',
      checkAvailability: async () => ({ available: false, reason: 'duplicate' }),
      syncProfile: async () => {
        syncedCalls += 1;
        return { synced: true };
      },
    });
    expect(dupResult.ok).toBe(false);
    expect(dupResult.error).toContain('sudah digunakan');
    expect(syncedCalls).toBe(0);

    // Saves valid profile and falls back cleanly if server sync is pending
    const savedLocalResult = await saveProfileSettings({
      currentProfile: initial,
      draftNickname: '  Pejuang_QA  ',
      draftFormasi: 'cumlaude',
      userId: 'uid-guest-123',
      checkAvailability: async () => ({ available: true }),
      syncProfile: async () => ({ synced: false, error: 'offline' }),
    });
    expect(savedLocalResult.ok).toBe(true);
    expect(savedLocalResult.nextProfile).toEqual({
      nickname: 'Pejuang_QA',
      rankPoints: 24,
      winStreak: 1,
      selectedFormasi: 'cumlaude',
    });
    expect(savedLocalResult.syncNotice).toContain('disimpan lokal');

    saveProfile(savedLocalResult.nextProfile!);
    expect(loadProfile()).toEqual({
      nickname: 'Pejuang_QA',
      rankPoints: 24,
      winStreak: 1,
      selectedFormasi: 'cumlaude',
    });
  });
});

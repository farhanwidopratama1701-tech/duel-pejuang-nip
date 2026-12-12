import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, INITIAL_GAME_STATE, gameReducer } from '@/lib/gameState';

describe('home game state reducer', () => {
  it('navigates between views and clears match results when returning home', () => {
    const withResult = gameReducer(INITIAL_GAME_STATE, {
      type: 'GAME_END',
      won: true,
      myHp: 80,
      opponentHp: 0,
      pointsChange: 15,
      newRankPoints: 115,
    });

    expect(withResult.view).toBe('result');
    expect(withResult.resultData?.won).toBe(true);

    const onStudy = gameReducer(withResult, { type: 'GOTO', view: 'study' });
    expect(onStudy.view).toBe('study');
    expect(onStudy.resultData).toEqual(withResult.resultData);

    const home = gameReducer(onStudy, { type: 'GOTO', view: 'menu' });
    expect(home.view).toBe('menu');
    expect(home.resultData).toBeNull();
  });

  it('resets arena state when navigating back to the lobby', () => {
    const inArena = {
      ...INITIAL_GAME_STATE,
      view: 'arena' as const,
      isSabotaged: true,
      roomCode: 'NIP99',
    };

    const lobby = gameReducer(inArena, { type: 'BACK_TO_LOBBY' });
    expect(lobby.view).toBe('lobby');
    expect(lobby.isSabotaged).toBe(false);
    expect(lobby.arenaHydration).toBeNull();
    expect(lobby.resultData).toBeNull();
  });

  it('updates the profile without mutating the shared initial state', () => {
    const profile = { ...DEFAULT_PROFILE, nickname: 'PejuangUji' };
    const next = gameReducer(INITIAL_GAME_STATE, { type: 'SET_PROFILE', profile });

    expect(next.profile).toEqual(profile);
    expect(INITIAL_GAME_STATE.profile).toEqual(DEFAULT_PROFILE);
  });
});

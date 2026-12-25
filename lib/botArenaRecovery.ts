import type { DuelStats } from '@/components/ArenaView';
import type { BattleMode, ArenaQuestionFocus, BotDifficulty, PlayerState, RoomMember } from './types';
import { RECOVERY_EVENT } from './roomRecovery';

export type BotArenaRecovery = {
  mode: BattleMode;
  focus: ArenaQuestionFocus;
  difficulty: BotDifficulty;
  questionSeconds: number;
  questionIds: string[];
  myState: PlayerState;
  opponentState: PlayerState;
  members: RoomMember[];
  myUserId: string;
  myHp: number;
  opponentHp: number;
  currentQIndex: number;
  timeLeft: number;
  stats?: DuelStats;
  updatedAt: number;
};
const KEY = 'dpn_bot_arena_recovery_v1';
export function readBotArenaRecovery(): BotArenaRecovery | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as BotArenaRecovery;
    if (!Array.isArray(value.questionIds) || !value.questionIds.length || !Array.isArray(value.members) ||
      !value.myState || !value.opponentState || !Number.isFinite(value.updatedAt) ||
      Date.now() - value.updatedAt > 24 * 60 * 60 * 1000) return null;
    return value;
  } catch { return null; }
}
export function saveBotArenaRecovery(value: BotArenaRecovery | null) {
  if (typeof window === 'undefined') return;
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value));
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(RECOVERY_EVENT));
  } catch { /* Storage may be unavailable. */ }
}

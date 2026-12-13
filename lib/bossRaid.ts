import { selectArcadeQuestions, type ArcadeCompletion } from './arcadeGames';
import type { Question } from './types';

export const BOSS_RAID_PROGRESS_KEY = 'dpn_boss_raid_progress_v1';
export const BOSS_RAID_QUESTION_COUNT = 10;
export const BOSS_RAID_QUESTION_SECONDS = 25;
export const BOSS_RAID_MAX_PLAYERS = 3;

export interface BossRaidProgress {
  level: number;
  xp: number;
  coins: number;
  weaponLevel: number;
  armorLevel: number;
  wins: number;
  raids: number;
}

export const DEFAULT_BOSS_RAID_PROGRESS: BossRaidProgress = {
  level: 1,
  xp: 0,
  coins: 0,
  weaponLevel: 1,
  armorLevel: 1,
  wins: 0,
  raids: 0,
};

export function parseBossRaidProgress(value: unknown): BossRaidProgress {
  if (!value || typeof value !== 'object') return { ...DEFAULT_BOSS_RAID_PROGRESS };
  const raw = value as Partial<BossRaidProgress>;
  const boundedInt = (input: unknown, fallback: number, min: number, max: number) =>
    typeof input === 'number' && Number.isFinite(input)
      ? Math.max(min, Math.min(max, Math.floor(input)))
      : fallback;
  return {
    level: boundedInt(raw.level, 1, 1, 99),
    xp: boundedInt(raw.xp, 0, 0, 1_000_000),
    coins: boundedInt(raw.coins, 0, 0, 1_000_000),
    weaponLevel: boundedInt(raw.weaponLevel, 1, 1, 20),
    armorLevel: boundedInt(raw.armorLevel, 1, 1, 20),
    wins: boundedInt(raw.wins, 0, 0, 1_000_000),
    raids: boundedInt(raw.raids, 0, 0, 1_000_000),
  };
}

export function xpToNextRaidLevel(level: number): number {
  return Math.max(100, Math.floor(level) * 100);
}

export function selectBossRaidQuestions(
  bank: Question[],
  random: () => number = Math.random
): Question[] {
  return selectArcadeQuestions(bank, 'boss', undefined, random);
}

export function bossHpForParty(playerCount: number): number {
  const players = Math.max(1, Math.min(BOSS_RAID_MAX_PLAYERS, Math.floor(playerCount)));
  return 100 + (players - 1) * 55;
}

export function bossRaidDamage(combo: number, weaponLevel: number): number {
  return 16 + Math.min(5, Math.max(0, Math.floor(combo))) * 2 + Math.max(0, weaponLevel - 1) * 3;
}

export function bossRaidCounterDamage(armorLevel: number): number {
  return Math.max(4, 14 - Math.max(0, armorLevel - 1) * 2);
}

export function bossRaidUpgradeCost(kind: 'weapon' | 'armor', currentLevel: number): number {
  const base = kind === 'weapon' ? 45 : 40;
  return base + Math.max(0, currentLevel - 1) * 35;
}

export function canUpgradeRaidGear(
  progress: BossRaidProgress,
  kind: 'weapon' | 'armor'
): boolean {
  const level = kind === 'weapon' ? progress.weaponLevel : progress.armorLevel;
  return level < 20 && progress.coins >= bossRaidUpgradeCost(kind, level);
}

export function upgradeRaidGear(
  progress: BossRaidProgress,
  kind: 'weapon' | 'armor'
): BossRaidProgress | null {
  if (!canUpgradeRaidGear(progress, kind)) return null;
  const level = kind === 'weapon' ? progress.weaponLevel : progress.armorLevel;
  const nextLevel = level + 1;
  return {
    ...progress,
    coins: progress.coins - bossRaidUpgradeCost(kind, level),
    weaponLevel: kind === 'weapon' ? nextLevel : progress.weaponLevel,
    armorLevel: kind === 'armor' ? nextLevel : progress.armorLevel,
  };
}

export function awardBossRaidProgress(
  progress: BossRaidProgress,
  completion: Pick<ArcadeCompletion, 'correctCount' | 'totalAnswered' | 'won'>
): BossRaidProgress {
  const correctCount = Math.max(0, Math.floor(completion.correctCount));
  const next = {
    ...progress,
    xp: progress.xp + correctCount * 15 + (completion.won ? 100 : 25),
    coins: progress.coins + correctCount * 4 + (completion.won ? 45 : 10),
    wins: progress.wins + Number(completion.won),
    raids: progress.raids + Number(completion.totalAnswered > 0),
  };
  let level = next.level;
  let remainingXp = next.xp;
  while (level < 99 && remainingXp >= xpToNextRaidLevel(level)) {
    remainingXp -= xpToNextRaidLevel(level);
    level += 1;
  }
  return { ...next, level, xp: remainingXp };
}

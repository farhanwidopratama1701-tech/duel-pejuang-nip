import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BOSS_RAID_PROGRESS,
  awardBossRaidProgress,
  bossHpForParty,
  bossRaidCounterDamage,
  bossRaidDamage,
  bossRaidUpgradeCost,
  canUpgradeRaidGear,
  parseBossRaidProgress,
  upgradeRaidGear,
  xpToNextRaidLevel,
} from '../lib/bossRaid';

describe('boss raid progression', () => {
  it('scales the boss health for a party and clamps the party size', () => {
    expect(bossHpForParty(1)).toBe(100);
    expect(bossHpForParty(3)).toBe(210);
    expect(bossHpForParty(99)).toBe(210);
  });

  it('applies persistent weapon and armor upgrades to combat values', () => {
    const upgraded = upgradeRaidGear({ ...DEFAULT_BOSS_RAID_PROGRESS, coins: 100 }, 'weapon');

    expect(upgraded).toMatchObject({ coins: 55, weaponLevel: 2 });
    expect(bossRaidDamage(2, upgraded?.weaponLevel ?? 1)).toBeGreaterThan(bossRaidDamage(2, 1));
    expect(bossRaidCounterDamage(2)).toBeLessThan(bossRaidCounterDamage(1));
    expect(bossRaidUpgradeCost('armor', 1)).toBe(40);
  });

  it('requires enough coins and caps gear levels', () => {
    expect(canUpgradeRaidGear(DEFAULT_BOSS_RAID_PROGRESS, 'armor')).toBe(false);
    expect(upgradeRaidGear(DEFAULT_BOSS_RAID_PROGRESS, 'armor')).toBeNull();
    expect(
      canUpgradeRaidGear(
        { ...DEFAULT_BOSS_RAID_PROGRESS, coins: 100_000, armorLevel: 20 },
        'armor'
      )
    ).toBe(false);
  });

  it('awards raid rewards and carries remaining XP into the next level', () => {
    const progress = awardBossRaidProgress(
      { ...DEFAULT_BOSS_RAID_PROGRESS, xp: 90 },
      { correctCount: 2, totalAnswered: 3, won: true }
    );

    expect(progress).toMatchObject({
      level: 2,
      xp: 120,
      coins: 53,
      wins: 1,
      raids: 1,
    });
    expect(xpToNextRaidLevel(progress.level)).toBe(200);
  });

  it('sanitizes persisted progress before using it', () => {
    expect(
      parseBossRaidProgress({
        level: 500,
        xp: -1,
        coins: 3.9,
        weaponLevel: 0,
        armorLevel: 'high',
        wins: Number.NaN,
      })
    ).toEqual({
      level: 99,
      xp: 0,
      coins: 3,
      weaponLevel: 1,
      armorLevel: 1,
      wins: 0,
      raids: 0,
    });
  });
});

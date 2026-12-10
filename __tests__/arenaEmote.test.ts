import { describe, it, expect } from 'vitest';
import { ARENA_EMOTES, getArenaEmotePreset } from '@/lib/types';

describe('Arena emote presets', () => {
  it('defines unique emote ids, emojis, labels, and taunt captions', () => {
    expect(ARENA_EMOTES.length).toBeGreaterThanOrEqual(6);

    const ids = new Set(ARENA_EMOTES.map((preset) => preset.id));
    expect(ids.size).toBe(ARENA_EMOTES.length);

    for (const preset of ARENA_EMOTES) {
      expect(preset.emoji.length).toBeGreaterThan(0);
      expect(preset.label.trim().length).toBeGreaterThan(0);
      expect(preset.tauntText.trim().length).toBeGreaterThan(0);
      expect(['bounce', 'wiggle', 'pop', 'pulse']).toContain(preset.motion);
    }
  });

  it('resolves known emote ids and safely returns null for unknown values', () => {
    expect(getArenaEmotePreset('ez')?.tauntText).toBe('Terlalu EZ!');
    expect(getArenaEmotePreset('ngopi')?.emoji).toBe('☕');
    expect(getArenaEmotePreset('unknown')).toBeNull();
    expect(getArenaEmotePreset(null)).toBeNull();
    expect(getArenaEmotePreset(undefined)).toBeNull();
  });
});

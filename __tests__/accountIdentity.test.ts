import { describe, expect, it } from 'vitest';
import {
  createInternalAuthEmail,
  isValidAccountId,
  isValidAccountPin,
  normalizeAccountId,
} from '@/lib/accountIdentity';

describe('account ID and PIN rules', () => {
  it('normalizes IDs and accepts only unique-handle-friendly characters', () => {
    expect(normalizeAccountId('  Pejuang_123 ')).toBe('pejuang_123');
    expect(isValidAccountId('Pejuang_123')).toBe(true);
    expect(isValidAccountId('ab')).toBe(false);
    expect(isValidAccountId('pejuang nip')).toBe(false);
    expect(createInternalAuthEmail('Pejuang_123')).toBe(
      'player-pejuang_123@accounts.duel-pejuang-nip.invalid'
    );
  });

  it('requires a six-to-twelve digit PIN', () => {
    expect(isValidAccountPin('123456')).toBe(true);
    expect(isValidAccountPin('12345')).toBe(false);
    expect(isValidAccountPin('12345a')).toBe(false);
  });
});

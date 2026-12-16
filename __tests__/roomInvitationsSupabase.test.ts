import { describe, expect, it } from 'vitest';
import { normalizeRoomCode, sendRoomInvitation } from '@/lib/roomInvitationsSupabase';

describe('room invitation input validation', () => {
  it('normalizes accepted room codes', () => {
    expect(normalizeRoomCode(' try-abc ')).toBe('TRY-ABC');
    expect(normalizeRoomCode('NIP7')).toBe('NIP7');
  });

  it('rejects malformed room codes and recipient IDs before making requests', async () => {
    expect(() => normalizeRoomCode('bad code')).toThrow(
      'Kode room harus 4–8 karakter: huruf, angka, atau tanda -.'
    );
    await expect(sendRoomInvitation('arena', 'NIP7', 'not-a-uuid')).rejects.toThrow(
      'Akun teman tidak valid.'
    );
  });
});

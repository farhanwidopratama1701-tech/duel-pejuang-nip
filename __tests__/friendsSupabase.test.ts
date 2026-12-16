import { describe, expect, it } from 'vitest';
import {
  lookupFriendById,
  respondToFriendRequest,
  sendFriendRequest,
} from '@/lib/friendsSupabase';

describe('friend network input validation', () => {
  it('rejects malformed account IDs before making a friend lookup', async () => {
    await expect(lookupFriendById('not an ID')).rejects.toThrow(
      'ID teman harus 3–20 karakter: huruf, angka, _ atau -.'
    );
  });

  it('rejects non-UUID account and request IDs before calling Supabase', async () => {
    await expect(sendFriendRequest('browser-generated-user-id')).rejects.toThrow(
      'ID akun tujuan tidak valid.'
    );
    await expect(respondToFriendRequest('not-a-request-id', true)).rejects.toThrow(
      'ID permintaan teman tidak valid.'
    );
  });
});

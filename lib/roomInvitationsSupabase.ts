import { supabase } from './supabase';
import type { OpenRoomKind } from './openRoomsSupabase';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRoomKind(value: unknown): value is OpenRoomKind {
  return value === 'arena' || value === 'tryout' || value === 'study' || value === 'boss-raid';
}

export interface IncomingRoomInvitation {
  id: string;
  roomKind: OpenRoomKind;
  roomCode: string;
  inviterNickname: string;
  expiresAt: string;
}

export interface AcceptedRoomInvitation {
  roomKind: OpenRoomKind;
  roomCode: string;
}

export function normalizeRoomCode(value: string): string {
  const roomCode = value.trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,8}$/.test(roomCode)) {
    throw new Error('Kode room harus 4–8 karakter: huruf, angka, atau tanda -.');
  }
  return roomCode;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readRoomKind(value: unknown): OpenRoomKind {
  if (!isRoomKind(value)) {
    throw new Error('Server mengembalikan jenis room undangan yang tidak valid.');
  }
  return value;
}

function readString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value) {
    throw new Error(`Respons server tidak valid: ${field} tidak tersedia.`);
  }
  return value;
}

async function requireSignedInUser(): Promise<string> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk undangan room.');
  const { data, error } = await supabase.auth.getUser();
  if (error) throw new Error(`Sesi akun tidak dapat diverifikasi: ${error.message}`);
  if (!data.user) throw new Error('Masuk ke akun terlebih dahulu untuk menggunakan undangan room.');
  return data.user.id;
}

export async function registerHostedRoom(
  roomKind: OpenRoomKind,
  roomCode: string,
  guestUserId: string,
  playerCount: number,
  maxPlayers: number
): Promise<void> {
  const normalizedCode = normalizeRoomCode(roomCode);
  if (!guestUserId.trim() || guestUserId.length > 128) {
    throw new Error('Identitas host room tidak valid.');
  }
  if (
    !Number.isInteger(playerCount)
    || !Number.isInteger(maxPlayers)
    || playerCount < 0
    || maxPlayers < 1
    || playerCount > maxPlayers
  ) {
    throw new Error('Jumlah peserta room tidak valid.');
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk undangan room.');
  await requireSignedInUser();

  const { error } = await supabase.rpc('register_hosted_room', {
    p_room_kind: roomKind,
    p_room_code: normalizedCode,
    p_guest_user_id: guestUserId,
    p_player_count: playerCount,
    p_max_players: maxPlayers,
  });
  if (error) throw new Error(`Status host room gagal diperbarui: ${error.message}`);
}

export async function unregisterHostedRoom(
  roomKind: OpenRoomKind,
  roomCode: string
): Promise<void> {
  const normalizedCode = normalizeRoomCode(roomCode);
  if (!supabase) return;
  const { data, error: sessionError } = await supabase.auth.getUser();
  if (sessionError) throw new Error(`Sesi akun tidak dapat diverifikasi: ${sessionError.message}`);
  if (!data.user) return;

  const { error } = await supabase.rpc('unregister_hosted_room', {
    p_room_kind: roomKind,
    p_room_code: normalizedCode,
  });
  if (error) throw new Error(`Status host room gagal ditutup: ${error.message}`);
}

export async function sendRoomInvitation(
  roomKind: OpenRoomKind,
  roomCode: string,
  recipientAuthUserId: string
): Promise<string> {
  const normalizedCode = normalizeRoomCode(roomCode);
  if (!UUID_PATTERN.test(recipientAuthUserId)) throw new Error('Akun teman tidak valid.');
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk undangan room.');
  await requireSignedInUser();

  const { data, error } = await supabase.rpc('send_room_invitation', {
    p_room_kind: roomKind,
    p_room_code: normalizedCode,
    p_recipient_auth_user_id: recipientAuthUserId,
  });
  if (error) throw new Error(`Undangan room gagal dikirim: ${error.message}`);
  if (typeof data !== 'string' || !UUID_PATTERN.test(data)) {
    throw new Error('Server tidak mengembalikan ID undangan room yang valid.');
  }
  return data;
}

export async function listIncomingRoomInvitations(): Promise<IncomingRoomInvitation[]> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk undangan room.');
  await requireSignedInUser();

  const { data, error } = await supabase.rpc('list_my_room_invitations');
  if (error) throw new Error(`Gagal memuat undangan room: ${error.message}`);
  if (!Array.isArray(data)) throw new Error('Format daftar undangan room dari server tidak valid.');

  return data.map((item: unknown) => {
    if (!isRecord(item)) throw new Error('Data undangan room dari server tidak valid.');
    const id = readString(item.invitation_id, 'invitation_id');
    if (!UUID_PATTERN.test(id)) throw new Error('ID undangan room dari server bukan UUID.');
    return {
      id,
      roomKind: readRoomKind(item.room_kind),
      roomCode: normalizeRoomCode(readString(item.room_code, 'room_code')),
      inviterNickname: readString(item.inviter_nickname, 'inviter_nickname'),
      expiresAt: readString(item.expires_at, 'expires_at'),
    };
  });
}

export async function respondToRoomInvitation(
  invitationId: string,
  accept: boolean
): Promise<AcceptedRoomInvitation | null> {
  if (!UUID_PATTERN.test(invitationId)) throw new Error('ID undangan room tidak valid.');
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk undangan room.');
  await requireSignedInUser();

  const { data, error } = await supabase.rpc('respond_to_room_invitation', {
    p_invitation_id: invitationId,
    p_accept: accept,
  });
  if (error) throw new Error(`Undangan room gagal diproses: ${error.message}`);
  if (!Array.isArray(data)) throw new Error('Format jawaban undangan room dari server tidak valid.');
  if (!accept) return null;
  if (data.length !== 1 || !isRecord(data[0])) {
    throw new Error('Server tidak mengembalikan room dari undangan yang diterima.');
  }
  return {
    roomKind: readRoomKind(data[0].room_kind),
    roomCode: normalizeRoomCode(readString(data[0].room_code, 'room_code')),
  };
}

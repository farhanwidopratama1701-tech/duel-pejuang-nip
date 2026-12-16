import { supabase } from './supabase';
import { isValidAccountId, normalizeAccountId } from './accountIdentity';

export interface FriendProfile {
  userId: string;
  nickname: string;
  friendedAt: string;
}

export interface FriendRequest {
  requestId: string;
  senderId: string;
  recipientId: string;
  peerNickname: string;
  createdAt: string;
}

export interface FriendNetwork {
  friends: FriendProfile[];
  requests: FriendRequest[];
}

export interface FriendLookupResult {
  userId: string;
  nickname: string;
}

type JsonRecord = Record<string, unknown>;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value) {
    throw new Error(`Respons server tidak valid: ${field} tidak tersedia.`);
  }
  return value;
}

function readUuid(value: unknown, field: string): string {
  const result = readString(value, field);
  if (!UUID_PATTERN.test(result)) throw new Error(`Respons server tidak valid: ${field} bukan UUID.`);
  return result;
}

async function requireSignedInUser(): Promise<string> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk fitur teman.');
  const { data, error } = await supabase.auth.getUser();
  if (error) throw new Error(`Sesi akun tidak dapat diverifikasi: ${error.message}`);
  if (!data.user) throw new Error('Masuk ke akun terlebih dahulu untuk menggunakan fitur teman.');
  return data.user.id;
}

function parseFriendRows(value: unknown): FriendProfile[] {
  if (!Array.isArray(value)) throw new Error('Format daftar teman dari server tidak valid.');
  return value.map((item) => {
    if (!isRecord(item)) throw new Error('Data teman dari server tidak valid.');
    return {
      userId: readUuid(item.friend_user_id, 'friend_user_id'),
      nickname: readString(item.nickname, 'nickname'),
      friendedAt: readString(item.friended_at, 'friended_at'),
    };
  });
}

function parseRequestRows(value: unknown): FriendRequest[] {
  if (!Array.isArray(value)) throw new Error('Format permintaan teman dari server tidak valid.');
  return value.map((item) => {
    if (!isRecord(item)) throw new Error('Data permintaan teman dari server tidak valid.');
    return {
      requestId: readUuid(item.request_id, 'request_id'),
      senderId: readUuid(item.sender_id, 'sender_id'),
      recipientId: readUuid(item.recipient_id, 'recipient_id'),
      peerNickname: readString(item.peer_nickname, 'peer_nickname'),
      createdAt: readString(item.created_at, 'created_at'),
    };
  });
}

export async function lookupFriendById(accountId: string): Promise<FriendLookupResult | null> {
  const normalizedId = normalizeAccountId(accountId);
  if (!isValidAccountId(normalizedId)) {
    throw new Error('ID teman harus 3–20 karakter: huruf, angka, _ atau -.');
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk fitur teman.');
  await requireSignedInUser();

  const { data, error } = await supabase.rpc('lookup_friend_by_account_id', {
    p_account_id: normalizedId,
  });
  if (error) throw new Error(`Pencarian akun gagal: ${error.message}`);
  const rows: unknown = data;
  if (!Array.isArray(rows)) throw new Error('Format hasil pencarian akun tidak valid.');
  if (rows.length === 0) return null;
  const row: unknown = rows[0];
  if (!isRecord(row)) throw new Error('Data akun dari server tidak valid.');
  return {
    userId: readUuid(row.friend_user_id, 'friend_user_id'),
    nickname: readString(row.nickname, 'nickname'),
  };
}

export async function sendFriendRequest(recipientId: string): Promise<string> {
  if (!UUID_PATTERN.test(recipientId)) throw new Error('ID akun tujuan tidak valid.');
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk fitur teman.');
  await requireSignedInUser();

  const { data, error } = await supabase.rpc('send_friend_request', {
    p_recipient_id: recipientId,
  });
  if (error) throw new Error(`Permintaan teman gagal dikirim: ${error.message}`);
  const requestId: unknown = data;
  if (typeof requestId !== 'string' || !UUID_PATTERN.test(requestId)) {
    throw new Error('Server tidak mengembalikan ID permintaan teman yang valid.');
  }
  return requestId;
}

export async function respondToFriendRequest(
  requestId: string,
  accept: boolean
): Promise<void> {
  if (!UUID_PATTERN.test(requestId)) throw new Error('ID permintaan teman tidak valid.');
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk fitur teman.');
  await requireSignedInUser();

  const { error } = await supabase.rpc('respond_friend_request', {
    p_request_id: requestId,
    p_accept: accept,
  });
  if (error) throw new Error(`Permintaan teman gagal diproses: ${error.message}`);
}

export async function loadFriendNetwork(): Promise<FriendNetwork> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk fitur teman.');
  await requireSignedInUser();

  const [friendsResult, requestsResult] = await Promise.all([
    supabase.rpc('list_my_friends'),
    supabase.rpc('list_my_friend_requests'),
  ]);
  if (friendsResult.error) throw new Error(`Gagal memuat daftar teman: ${friendsResult.error.message}`);
  if (requestsResult.error) {
    throw new Error(`Gagal memuat permintaan teman: ${requestsResult.error.message}`);
  }

  const friends: unknown = friendsResult.data;
  const requests: unknown = requestsResult.data;
  return {
    friends: parseFriendRows(friends),
    requests: parseRequestRows(requests),
  };
}

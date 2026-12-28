import type { OpenRoomKind } from '@/lib/openRoomsSupabase';
import {
  getServerSupabase,
  getServerSupabaseDiagnostics,
  getServerSupabasePublicFallback,
} from './supabaseServer';

async function callDirectoryRpc<T>(
  fn: string,
  args: Record<string, unknown>
): Promise<{ data: T | null; error: string | null; usedSupabase: boolean }> {
  const primary = getServerSupabase();
  if (!primary) return { data: null, error: 'supabase_unconfigured', usedSupabase: false };
  try {
    const res = await primary.client.rpc(fn, args);
    if (!res.error) return { data: res.data as T, error: null, usedSupabase: true };
    const firstErr = `${res.error.code ?? 'ERR'}:${(res.error.message ?? '').slice(0, 80)}`;
    if (primary.isAdmin) {
      const fallback = getServerSupabasePublicFallback();
      if (fallback) {
        const res2 = await fallback.client.rpc(fn, args);
        if (!res2.error) return { data: res2.data as T, error: null, usedSupabase: true };
        return {
          data: null,
          error: `${firstErr}|fallback:${res2.error.code ?? 'ERR'}:${(res2.error.message ?? '').slice(0, 60)}`,
          usedSupabase: false,
        };
      }
    }
    return { data: null, error: firstErr, usedSupabase: false };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message.slice(0, 80) : 'rpc_exception',
      usedSupabase: false,
    };
  }
}

export type RoomDirectoryStatus = 'waiting' | 'active' | 'dissolved';

export interface RoomDirectoryParticipant {
  userId: string;
  nickname: string;
  isHost: boolean;
  isReady: boolean;
  joinedAt: number;
  lastSeenAt: number;
}

export interface RoomDirectoryEntry {
  kind: OpenRoomKind;
  roomCode: string;
  hostUserId: string;
  hostNickname: string;
  isPublic: boolean;
  status: RoomDirectoryStatus;
  maxPlayers: number;
  battleMode?: string;
  modeLabel?: string;
  participants: RoomDirectoryParticipant[];
  updatedAt: number;
  dissolvedAt?: number | null;
}

const MAX_DIRECTORY_ROOMS = 400;
const DISSOLVED_TTL_MS = 24 * 60 * 60 * 1000;
const ACTIVE_TTL_MS = 48 * 60 * 60 * 1000;

declare global {
  var __dpnRoomDirectoryStore: Map<string, RoomDirectoryEntry> | undefined;
}

function getStore(): Map<string, RoomDirectoryEntry> {
  if (!globalThis.__dpnRoomDirectoryStore) {
    globalThis.__dpnRoomDirectoryStore = new Map();
  }
  return globalThis.__dpnRoomDirectoryStore;
}

function entryKey(kind: OpenRoomKind, roomCode: string): string {
  return `${kind}:${normalizeDirectoryRoomCode(roomCode)}`;
}

export function normalizeDirectoryRoomCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidDirectoryRoomCode(code: string): boolean {
  return /^[A-Z0-9-]{4,8}$/.test(code);
}

export function isValidRoomKind(kind: unknown): kind is OpenRoomKind {
  return kind === 'study' || kind === 'tryout' || kind === 'arena' || kind === 'boss-raid';
}

function pruneStore(store: Map<string, RoomDirectoryEntry>): void {
  const now = Date.now();
  for (const [key, rec] of store.entries()) {
    const ttl = rec.status === 'dissolved' ? DISSOLVED_TTL_MS : ACTIVE_TTL_MS;
    if (now - rec.updatedAt > ttl) {
      store.delete(key);
    }
  }
  while (store.size > MAX_DIRECTORY_ROOMS) {
    const oldest = store.keys().next().value;
    if (!oldest) break;
    store.delete(oldest);
  }
}

function fromSupabaseRow(raw: unknown): RoomDirectoryEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const kind = row.kind;
  const code = typeof row.room_code === 'string' ? row.room_code : '';
  const hostUserId = typeof row.host_user_id === 'string' ? row.host_user_id : '';
  if (!isValidRoomKind(kind) || !code || !hostUserId) return null;
  const rawParticipants = Array.isArray(row.participants) ? row.participants : [];
  const participants: RoomDirectoryParticipant[] = rawParticipants
    .filter((p): p is Record<string, unknown> => Boolean(p) && typeof p === 'object' && typeof (p as Record<string, unknown>).userId === 'string')
    .map((p) => ({
      userId: String(p.userId),
      nickname: typeof p.nickname === 'string' && p.nickname.trim() ? p.nickname.trim() : 'Pejuang',
      isHost: Boolean(p.isHost ?? p.userId === hostUserId),
      isReady: Boolean(p.isReady),
      joinedAt: typeof p.joinedAt === 'number' ? p.joinedAt : Date.now(),
      lastSeenAt: typeof p.lastSeenAt === 'number' ? p.lastSeenAt : Date.now(),
    }));
  const status: RoomDirectoryStatus =
    row.status === 'dissolved' ? 'dissolved' : row.status === 'active' ? 'active' : 'waiting';
  return {
    kind,
    roomCode: normalizeDirectoryRoomCode(code),
    hostUserId,
    hostNickname: typeof row.host_nickname === 'string' && row.host_nickname.trim() ? row.host_nickname : 'Host',
    isPublic: Boolean(row.is_public),
    status,
    maxPlayers: typeof row.max_players === 'number' ? row.max_players : 10,
    battleMode: typeof row.battle_mode === 'string' ? row.battle_mode : undefined,
    modeLabel: typeof row.mode_label === 'string' ? row.mode_label : undefined,
    participants,
    updatedAt: typeof row.updated_at === 'string' ? (Date.parse(row.updated_at) || Date.now()) : Date.now(),
    dissolvedAt: typeof row.dissolved_at === 'string' ? (Date.parse(row.dissolved_at) || null) : null,
  };
}

function mergeParticipantsPreservingReady(
  existing: readonly RoomDirectoryParticipant[],
  incoming: readonly Partial<RoomDirectoryParticipant>[],
  hostUserId: string,
  now: number
): RoomDirectoryParticipant[] {
  const byId = new Map<string, RoomDirectoryParticipant>();
  for (const p of existing) {
    byId.set(p.userId, { ...p, isHost: p.userId === hostUserId });
  }
  for (const p of incoming) {
    if (!p.userId) continue;
    const prev = byId.get(p.userId);
    if (prev) {
      byId.set(p.userId, {
        ...prev,
        nickname: p.nickname?.trim() || prev.nickname,
        isHost: p.userId === hostUserId,
        // Never silently overwrite an existing participant's server isReady when syncing metadata.
        isReady: prev.isReady,
        lastSeenAt: now,
      });
    } else {
      byId.set(p.userId, {
        userId: p.userId,
        nickname: p.nickname?.trim() || 'Pejuang',
        isHost: p.userId === hostUserId,
        isReady: Boolean(p.isReady),
        joinedAt: p.joinedAt ?? now,
        lastSeenAt: now,
      });
    }
  }
  return Array.from(byId.values());
}

async function persistEntryToSupabase(entry: RoomDirectoryEntry): Promise<boolean> {
  const res = await callDirectoryRpc('upsert_open_room_directory', {
    p_kind: entry.kind,
    p_room_code: entry.roomCode,
    p_host_user_id: entry.hostUserId,
    p_host_nickname: entry.hostNickname,
    p_is_public: entry.isPublic,
    p_status: entry.status,
    p_max_players: entry.maxPlayers,
    p_battle_mode: entry.battleMode ?? null,
    p_mode_label: entry.modeLabel ?? null,
    p_participants: entry.participants,
  });
  return res.usedSupabase;
}

export async function getRoomDirectoryEntryServer(
  kind: OpenRoomKind,
  rawRoomCode: string
): Promise<{ entry: RoomDirectoryEntry | null; persistence: 'supabase' | 'memory'; rpcError?: string | null }> {
  const code = normalizeDirectoryRoomCode(rawRoomCode);
  const rpc = await callDirectoryRpc<unknown>('get_open_room_directory', {
    p_kind: kind,
    p_room_code: code,
  });
  const usedSupabase = rpc.usedSupabase;
  const remote = usedSupabase ? fromSupabaseRow(rpc.data) : null;
  const local = getStore().get(entryKey(kind, code)) ?? null;
  if (remote && local) {
    if (local.status === 'dissolved' || remote.status === 'dissolved') {
      const dissolved = local.status === 'dissolved' ? local : remote;
      getStore().set(entryKey(kind, code), dissolved);
      return { entry: dissolved, persistence: usedSupabase ? 'supabase' : 'memory', rpcError: rpc.error };
    }
    const chosen = remote.updatedAt >= local.updatedAt ? remote : local;
    getStore().set(entryKey(kind, code), chosen);
    return { entry: chosen, persistence: usedSupabase ? 'supabase' : 'memory', rpcError: rpc.error };
  }
  const resolved = remote ?? local;
  if (resolved) getStore().set(entryKey(kind, code), resolved);
  return { entry: resolved, persistence: usedSupabase ? 'supabase' : 'memory', rpcError: rpc.error };
}

export async function listOpenRoomDirectoryServer(
  kindFilter: OpenRoomKind | 'all' = 'all'
): Promise<{
  rooms: RoomDirectoryEntry[];
  persistence: 'supabase' | 'memory';
  diag: ReturnType<typeof getServerSupabaseDiagnostics> & { rpcError: string | null };
}> {
  const byKey = new Map<string, RoomDirectoryEntry>();
  const rpc = await callDirectoryRpc<unknown[]>('list_open_room_directory', {
    p_kind: kindFilter,
  });
  const usedSupabase = rpc.usedSupabase;
  if (usedSupabase && Array.isArray(rpc.data)) {
    for (const raw of rpc.data) {
      const parsed = fromSupabaseRow(raw);
      if (parsed && parsed.isPublic && parsed.status !== 'dissolved') {
        byKey.set(entryKey(parsed.kind, parsed.roomCode), parsed);
      }
    }
  }

  const store = getStore();
  pruneStore(store);
  for (const [k, rec] of store.entries()) {
    if (kindFilter !== 'all' && rec.kind !== kindFilter) continue;
    if (rec.status === 'dissolved' || !rec.isPublic) {
      byKey.delete(k);
      continue;
    }
    const prev = byKey.get(k);
    if (!prev || rec.updatedAt >= prev.updatedAt) {
      byKey.set(k, rec);
    }
  }

  const rooms = Array.from(byKey.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  return {
    rooms,
    persistence: usedSupabase ? 'supabase' : 'memory',
    diag: { ...getServerSupabaseDiagnostics(), rpcError: rpc.error },
  };
}

export async function upsertRoomDirectoryServer(input: {
  kind: OpenRoomKind;
  roomCode: string;
  hostUserId: string;
  hostNickname?: string;
  isPublic?: boolean;
  status?: RoomDirectoryStatus;
  maxPlayers?: number;
  battleMode?: string;
  modeLabel?: string;
  participants?: Partial<RoomDirectoryParticipant>[];
}): Promise<{ ok: boolean; error?: string; entry?: RoomDirectoryEntry; persistence: 'supabase' | 'memory' }> {
  const code = normalizeDirectoryRoomCode(input.roomCode);
  const now = Date.now();
  const { entry: existing } = await getRoomDirectoryEntryServer(input.kind, code);

  if (existing?.status === 'dissolved') {
    return {
      ok: false,
      error: 'Room ini sudah dibubarkan oleh host.',
      entry: existing,
      persistence: 'memory',
    };
  }

  const effectiveHostId = existing?.hostUserId || input.hostUserId;
  const hostNick =
    input.hostNickname?.trim() ||
    existing?.hostNickname ||
    'Host';
  const mergedParticipants = mergeParticipantsPreservingReady(
    existing?.participants ?? [],
    input.participants ?? [{ userId: effectiveHostId, nickname: hostNick, isHost: true, isReady: false }],
    effectiveHostId,
    now
  );
  if (!mergedParticipants.some((p) => p.userId === effectiveHostId)) {
    mergedParticipants.unshift({
      userId: effectiveHostId,
      nickname: hostNick,
      isHost: true,
      isReady: false,
      joinedAt: now,
      lastSeenAt: now,
    });
  }

  const next: RoomDirectoryEntry = {
    kind: input.kind,
    roomCode: code,
    hostUserId: effectiveHostId,
    hostNickname: hostNick,
    isPublic: input.isPublic ?? existing?.isPublic ?? true,
    status: input.status ?? existing?.status ?? 'waiting',
    maxPlayers: Math.max(1, Math.min(100, input.maxPlayers ?? existing?.maxPlayers ?? 10)),
    battleMode: input.battleMode ?? existing?.battleMode,
    modeLabel: input.modeLabel ?? existing?.modeLabel,
    participants: mergedParticipants,
    updatedAt: now,
    dissolvedAt: null,
  };

  getStore().set(entryKey(input.kind, code), next);
  const persisted = await persistEntryToSupabase(next);
  return { ok: true, entry: next, persistence: persisted ? 'supabase' : 'memory' };
}

export async function joinRoomDirectoryParticipantServer(input: {
  kind: OpenRoomKind;
  roomCode: string;
  userId: string;
  nickname: string;
}): Promise<{ ok: boolean; code?: string; error?: string; entry?: RoomDirectoryEntry; persistence: 'supabase' | 'memory' }> {
  const code = normalizeDirectoryRoomCode(input.roomCode);
  const now = Date.now();
  const { entry: existing } = await getRoomDirectoryEntryServer(input.kind, code);

  if (existing?.status === 'dissolved') {
    return { ok: false, code: 'ROOM_DISSOLVED', error: 'Room ini sudah dibubarkan oleh host.', entry: existing, persistence: 'memory' };
  }
  if (!existing) {
    // Allow lazy creation only when a host/guest joins a room that hasn't synced yet.
    return { ok: false, code: 'ROOM_NOT_FOUND', error: 'Room belum terdaftar di server.', persistence: 'memory' };
  }

  const alreadyMember = existing.participants.some((p) => p.userId === input.userId);
  if (!alreadyMember && existing.participants.length >= existing.maxPlayers) {
    return { ok: false, code: 'ROOM_FULL', error: `Room penuh (${existing.maxPlayers} peserta).`, entry: existing, persistence: 'memory' };
  }

  const participants = alreadyMember
    ? existing.participants.map((p) =>
        p.userId === input.userId
          ? { ...p, nickname: input.nickname.trim() || p.nickname, lastSeenAt: now }
          : p
      )
    : [
        ...existing.participants,
        {
          userId: input.userId,
          nickname: input.nickname.trim() || 'Pejuang',
          isHost: input.userId === existing.hostUserId,
          isReady: false,
          joinedAt: now,
          lastSeenAt: now,
        },
      ];

  const next: RoomDirectoryEntry = { ...existing, participants, updatedAt: now };
  getStore().set(entryKey(input.kind, code), next);
  const persisted = await persistEntryToSupabase(next);
  return { ok: true, entry: next, persistence: persisted ? 'supabase' : 'memory' };
}

export async function leaveRoomDirectoryParticipantServer(input: {
  kind: OpenRoomKind;
  roomCode: string;
  userId: string;
}): Promise<{ ok: boolean; error?: string; entry?: RoomDirectoryEntry; persistence: 'supabase' | 'memory' }> {
  const code = normalizeDirectoryRoomCode(input.roomCode);
  const { entry: existing } = await getRoomDirectoryEntryServer(input.kind, code);
  if (!existing) return { ok: true, persistence: 'memory' };
  if (existing.status === 'dissolved') return { ok: true, entry: existing, persistence: 'memory' };

  // Never allow leave_participant to remove the host slot or delete the room!
  if (input.userId === existing.hostUserId) {
    return {
      ok: false,
      error: 'Host harus memindahkan host atau menekan Bubarkan Room secara eksplisit.',
      entry: existing,
      persistence: 'memory',
    };
  }

  // While a tryout exam is active, keep the participant slot so they can rejoin seamlessly!
  const next: RoomDirectoryEntry =
    existing.kind === 'tryout' && existing.status === 'active'
      ? { ...existing, updatedAt: Date.now() }
      : {
          ...existing,
          participants: existing.participants.filter((p) => p.userId !== input.userId),
          updatedAt: Date.now(),
        };

  getStore().set(entryKey(input.kind, code), next);
  const persisted = await persistEntryToSupabase(next);
  return { ok: true, entry: next, persistence: persisted ? 'supabase' : 'memory' };
}

export async function setRoomParticipantReadyServer(input: {
  kind: OpenRoomKind;
  roomCode: string;
  userId: string;
  nickname?: string;
  isReady: boolean;
}): Promise<{ ok: boolean; code?: string; error?: string; entry?: RoomDirectoryEntry; persistence: 'supabase' | 'memory' }> {
  const code = normalizeDirectoryRoomCode(input.roomCode);
  const now = Date.now();
  const { entry: existing } = await getRoomDirectoryEntryServer(input.kind, code);
  if (!existing) {
    return { ok: false, code: 'ROOM_NOT_FOUND', error: 'Room tidak ditemukan di server.', persistence: 'memory' };
  }
  if (existing.status === 'dissolved') {
    return { ok: false, code: 'ROOM_DISSOLVED', error: 'Room ini sudah dibubarkan oleh host.', entry: existing, persistence: 'memory' };
  }

  const exists = existing.participants.some((p) => p.userId === input.userId);
  const participants = exists
    ? existing.participants.map((p) =>
        p.userId === input.userId
          ? {
              ...p,
              nickname: input.nickname?.trim() || p.nickname,
              isReady: Boolean(input.isReady),
              lastSeenAt: now,
            }
          : p
      )
    : [
        ...existing.participants,
        {
          userId: input.userId,
          nickname: input.nickname?.trim() || 'Pejuang',
          isHost: input.userId === existing.hostUserId,
          isReady: Boolean(input.isReady),
          joinedAt: now,
          lastSeenAt: now,
        },
      ];

  const next: RoomDirectoryEntry = { ...existing, participants, updatedAt: now };
  getStore().set(entryKey(input.kind, code), next);
  const persisted = await persistEntryToSupabase(next);
  return { ok: true, entry: next, persistence: persisted ? 'supabase' : 'memory' };
}

export async function transferRoomHostServer(input: {
  kind: OpenRoomKind;
  roomCode: string;
  requesterUserId: string;
  newHostUserId: string;
}): Promise<{ ok: boolean; code?: string; error?: string; entry?: RoomDirectoryEntry; persistence: 'supabase' | 'memory' }> {
  const code = normalizeDirectoryRoomCode(input.roomCode);
  const now = Date.now();
  const { entry: existing } = await getRoomDirectoryEntryServer(input.kind, code);
  if (!existing) {
    return { ok: false, code: 'ROOM_NOT_FOUND', error: 'Room tidak ditemukan di server.', persistence: 'memory' };
  }
  if (existing.status === 'dissolved') {
    return { ok: false, code: 'ROOM_DISSOLVED', error: 'Room ini sudah dibubarkan oleh host.', entry: existing, persistence: 'memory' };
  }
  if (existing.hostUserId !== input.requesterUserId) {
    return { ok: false, code: 'NOT_HOST', error: 'Hanya host saat ini yang dapat memindahkan host.', entry: existing, persistence: 'memory' };
  }
  const target = existing.participants.find((p) => p.userId === input.newHostUserId);
  if (!target) {
    return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Peserta tujuan tidak berada di room ini.', entry: existing, persistence: 'memory' };
  }

  // Strictly preserve every participant's isReady status during host transfer.
  const participants = existing.participants.map((p) => ({
    ...p,
    isHost: p.userId === input.newHostUserId,
    lastSeenAt: p.userId === input.newHostUserId ? now : p.lastSeenAt,
  }));

  const next: RoomDirectoryEntry = {
    ...existing,
    hostUserId: target.userId,
    hostNickname: target.nickname,
    participants,
    updatedAt: now,
  };
  getStore().set(entryKey(input.kind, code), next);
  const persisted = await persistEntryToSupabase(next);
  return { ok: true, entry: next, persistence: persisted ? 'supabase' : 'memory' };
}

export async function dissolveRoomDirectoryServer(input: {
  kind: OpenRoomKind;
  roomCode: string;
  requesterUserId: string;
  confirm?: boolean;
}): Promise<{ ok: boolean; code?: string; error?: string; entry?: RoomDirectoryEntry; persistence: 'supabase' | 'memory' }> {
  if (input.confirm !== true) {
    return { ok: false, code: 'CONFIRM_REQUIRED', error: 'Konfirmasi pembubaran room diperlukan.', persistence: 'memory' };
  }
  const code = normalizeDirectoryRoomCode(input.roomCode);
  const now = Date.now();
  const { entry: existing } = await getRoomDirectoryEntryServer(input.kind, code);
  if (existing && existing.status === 'dissolved') {
    return { ok: true, entry: existing, persistence: 'memory' };
  }
  if (existing && existing.hostUserId !== input.requesterUserId) {
    return { ok: false, code: 'NOT_HOST', error: 'Hanya host saat ini yang boleh membubarkan room.', entry: existing, persistence: 'memory' };
  }

  const dissolved: RoomDirectoryEntry = {
    kind: input.kind,
    roomCode: code,
    hostUserId: existing?.hostUserId ?? input.requesterUserId,
    hostNickname: existing?.hostNickname ?? 'Host',
    isPublic: false,
    status: 'dissolved',
    maxPlayers: existing?.maxPlayers ?? 10,
    battleMode: existing?.battleMode,
    modeLabel: existing?.modeLabel,
    participants: existing?.participants ?? [],
    updatedAt: now,
    dissolvedAt: now,
  };
  getStore().set(entryKey(input.kind, code), dissolved);

  const rpc = await callDirectoryRpc('dissolve_open_room_directory', {
    p_kind: input.kind,
    p_room_code: code,
    p_requester_user_id: input.requesterUserId,
  });
  return { ok: true, entry: dissolved, persistence: rpc.usedSupabase ? 'supabase' : 'memory' };
}

export function __resetRoomDirectoryMemoryStoreForTests(): void {
  globalThis.__dpnRoomDirectoryStore = new Map();
}

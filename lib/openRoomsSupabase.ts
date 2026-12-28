import { supabase } from './supabase';
import { refreshRealtimeAuthForReconnect } from './realtimeRecovery';
import type { BattleMode, BotDifficulty } from './types';

export type OpenRoomKind = 'arena' | 'tryout' | 'boss-raid' | 'study';

export interface RoomDirectoryParticipantClient {
  userId: string;
  nickname: string;
  isHost: boolean;
  isReady: boolean;
  joinedAt: number;
  lastSeenAt: number;
}

export interface RoomDirectoryEntryClient {
  kind: OpenRoomKind;
  roomCode: string;
  hostUserId: string;
  hostNickname: string;
  isPublic: boolean;
  status: 'waiting' | 'active' | 'dissolved';
  maxPlayers: number;
  battleMode?: string;
  modeLabel?: string;
  participants: RoomDirectoryParticipantClient[];
  updatedAt: number;
  dissolvedAt?: number | null;
}

export interface OpenRoomListing {
  kind: OpenRoomKind;
  roomCode: string;
  hostUserId: string;
  hostName: string;
  battleMode?: BattleMode;
  modeLabel?: string;
  status?: 'waiting' | 'active';
  playerCount: number;
  maxPlayers: number;
  updatedAt: number;
}

const OPEN_ROOMS_CHANNEL = 'dpn-open-rooms';
const STALE_ROOM_MS = 60_000;

type OpenRoomsChannel = ReturnType<NonNullable<typeof supabase>['channel']>;

interface InternalRoomEntry extends OpenRoomListing {
  receivedAt: number;
}

let sharedChannel: OpenRoomsChannel | null = null;
let sharedChannelSubscribed = false;
let sharedChannelRefCount = 0;
let sharedChannelReconnecting = false;
const syncListeners = new Set<() => void>();
const subscribeListeners = new Set<() => void>();
const serverRooms = new Map<string, OpenRoomListing>();
const broadcastRooms = new Map<string, InternalRoomEntry>();
const dissolvedRooms = new Map<string, number>();
const dissolvedAtMap = new Map<string, number>();
let latestFetchSeq = 0;
let appliedFetchSeq = 0;
const roomAnnouncers = new Set<() => void>();

function toListingFromDirectory(entry: RoomDirectoryEntryClient): OpenRoomListing {
  return {
    kind: entry.kind,
    roomCode: entry.roomCode,
    hostUserId: entry.hostUserId,
    hostName: entry.hostNickname || 'Host',
    battleMode: entry.battleMode as BattleMode | undefined,
    modeLabel: entry.modeLabel,
    status: entry.status === 'active' ? 'active' : 'waiting',
    playerCount: entry.participants.length,
    maxPlayers: entry.maxPlayers,
    updatedAt: entry.updatedAt,
  };
}

export function purgeClosedRoom(kind: OpenRoomKind, roomCode: string, ttlMs = STALE_ROOM_MS): void {
  const code = roomCode.trim().toUpperCase();
  if (!code) return;
  const key = `${kind}:${code}`;
  const now = Date.now();
  dissolvedRooms.set(key, now + ttlMs);
  dissolvedAtMap.set(key, now);
  serverRooms.delete(key);
  broadcastRooms.delete(key);
  syncListeners.forEach((fn) => fn());
}

/**
 * Pure reconciliation helper: removes any room in `kindFilter` missing from the
 * authoritative server snapshot so ghost rooms never survive missed broadcasts.
 */
export function reconcileRoomCachesWithServerSnapshot(
  kindFilter: OpenRoomKind | 'all',
  roomsFromServer: readonly RoomDirectoryEntryClient[],
  now = Date.now(),
  caches?: {
    serverRooms: Map<string, OpenRoomListing>;
    broadcastRooms: Map<string, InternalRoomEntry>;
    dissolvedRooms: Map<string, number>;
    dissolvedAtMap?: Map<string, number>;
    requestStartedAt?: number;
  }
): OpenRoomListing[] {
  const targetServer = caches?.serverRooms ?? serverRooms;
  const targetBroadcast = caches?.broadcastRooms ?? broadcastRooms;
  const targetDissolved = caches?.dissolvedRooms ?? dissolvedRooms;
  const targetDissolvedAt = caches?.dissolvedAtMap ?? dissolvedAtMap;
  const reqStartedAt = caches?.requestStartedAt ?? now;

  const activeKeys = new Set<string>();
  const listings: OpenRoomListing[] = [];

  for (const entry of roomsFromServer) {
    const key = `${entry.kind}:${entry.roomCode.trim().toUpperCase()}`;
    if (entry.status === 'dissolved' || !entry.isPublic) {
      targetDissolved.set(key, now + STALE_ROOM_MS);
      targetDissolvedAt.set(key, now);
      targetServer.delete(key);
      targetBroadcast.delete(key);
      continue;
    }
    const purgedAt = targetDissolvedAt.get(key);
    // Never let an older in-flight poll resurrect a room that was already purged after it started!
    if (targetDissolved.has(key) && purgedAt !== undefined && reqStartedAt <= purgedAt) {
      continue;
    }
    activeKeys.add(key);
    targetDissolved.delete(key);
    targetDissolvedAt.delete(key);
    const listing = toListingFromDirectory(entry);
    targetServer.set(key, listing);
    listings.push(listing);
  }

  // Purge any previously cached room (both serverRooms & broadcastRooms!) absent from server snapshot.
  for (const [key, item] of targetServer.entries()) {
    if ((kindFilter === 'all' || item.kind === kindFilter) && !activeKeys.has(key)) {
      targetServer.delete(key);
      targetBroadcast.delete(key);
      targetDissolved.set(key, now + STALE_ROOM_MS);
      targetDissolvedAt.set(key, now);
    }
  }
  for (const [key, item] of targetBroadcast.entries()) {
    if ((kindFilter === 'all' || item.kind === kindFilter) && !activeKeys.has(key)) {
      // Only suppress entries older than the server fetch start or already known absent.
      if (item.receivedAt <= reqStartedAt || !targetServer.has(key)) {
        targetBroadcast.delete(key);
        targetDissolved.set(key, now + STALE_ROOM_MS);
        targetDissolvedAt.set(key, now);
      }
    }
  }

  return listings;
}

export async function fetchOpenRoomsFromServer(
  kindFilter: OpenRoomKind | 'all' = 'all'
): Promise<OpenRoomListing[]> {
  const reqSeq = ++latestFetchSeq;
  const startedAt = Date.now();
  try {
    const res = await fetch(`/api/rooms/directory?kind=${encodeURIComponent(kindFilter)}&t=${startedAt}`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { ok?: boolean; rooms?: RoomDirectoryEntryClient[] };
    if (!data?.ok || !Array.isArray(data.rooms)) return [];
    // Drop out-of-order responses that finished after a newer snapshot.
    if (reqSeq < appliedFetchSeq) return [];
    appliedFetchSeq = reqSeq;
    return reconcileRoomCachesWithServerSnapshot(kindFilter, data.rooms, Date.now(), {
      serverRooms,
      broadcastRooms,
      dissolvedRooms,
      dissolvedAtMap,
      requestStartedAt: startedAt,
    });
  } catch {
    return [];
  }
}

export async function fetchRoomDirectoryEntry(
  kind: OpenRoomKind,
  roomCode: string
): Promise<RoomDirectoryEntryClient | null> {
  try {
    const res = await fetch(
      `/api/rooms/directory?kind=${encodeURIComponent(kind)}&roomCode=${encodeURIComponent(roomCode)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; entry?: RoomDirectoryEntryClient | null };
    return data?.ok ? (data.entry ?? null) : null;
  } catch {
    return null;
  }
}

export async function syncRoomDirectoryAction(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; code?: string; error?: string; entry?: RoomDirectoryEntryClient }> {
  try {
    const res = await fetch('/api/rooms/directory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      code?: string;
      error?: string;
      entry?: RoomDirectoryEntryClient;
    } | null;
    if (!res.ok || !data?.ok) {
      // If server rejects a join/action because the room is dissolved, purge the ghost card immediately!
      if (
        (res.status === 410 || data?.code === 'ROOM_DISSOLVED' || data?.entry?.status === 'dissolved') &&
        typeof payload.kind === 'string' &&
        typeof payload.roomCode === 'string'
      ) {
        purgeClosedRoom(payload.kind as OpenRoomKind, payload.roomCode);
      }
      return {
        ok: false,
        status: res.status,
        code: data?.code,
        error: data?.error || 'Gagal menyinkronkan status room ke server.',
        entry: data?.entry,
      };
    }
    if (data.entry) {
      const key = `${data.entry.kind}:${data.entry.roomCode}`;
      if (data.entry.status === 'dissolved') {
        const now = Date.now();
        dissolvedRooms.set(key, now + STALE_ROOM_MS);
        dissolvedAtMap.set(key, now);
        serverRooms.delete(key);
        broadcastRooms.delete(key);
      } else if (data.entry.isPublic) {
        dissolvedRooms.delete(key);
        dissolvedAtMap.delete(key);
        const listing = toListingFromDirectory(data.entry);
        serverRooms.set(key, listing);
        broadcastRooms.set(key, { ...listing, receivedAt: Date.now() });
      } else {
        serverRooms.delete(key);
        broadcastRooms.delete(key);
      }
      syncListeners.forEach((fn) => fn());
    }
    return { ok: true, status: res.status, entry: data.entry };
  } catch {
    return { ok: false, status: 0, error: 'Koneksi ke server room gagal.' };
  }
}

export function broadcastOpenRoomChanged(listing: Omit<OpenRoomListing, 'updatedAt'>): void {
  const payload: OpenRoomListing = { ...listing, updatedAt: Date.now() };
  const key = `${payload.kind}:${payload.roomCode}`;
  dissolvedRooms.delete(key);
  broadcastRooms.set(key, { ...payload, receivedAt: Date.now() });
  if (sharedChannel && sharedChannelSubscribed) {
    void sharedChannel.send({ type: 'broadcast', event: 'open_rooms_announce', payload }).catch(() => {});
  }
  syncListeners.forEach((fn) => fn());
}

export function broadcastOpenRoomClosed(kind: OpenRoomKind, roomCode: string): void {
  const code = roomCode.trim().toUpperCase();
  if (!code) return;
  purgeClosedRoom(kind, code);
  if (sharedChannel && sharedChannelSubscribed) {
    void sharedChannel
      .send({ type: 'broadcast', event: 'open_rooms_closed', payload: { kind, roomCode: code } })
      .catch(() => {});
  }
}

function handleOpenRoomsChannelStatus(
  channel: OpenRoomsChannel,
  status: string
): void {
  if (channel !== sharedChannel) return;
  if (status === 'SUBSCRIBED') {
    sharedChannelSubscribed = true;
    sharedChannelReconnecting = false;
    subscribeListeners.forEach((fn) => fn());
    channel.send({ type: 'broadcast', event: 'open_rooms_request', payload: {} }).catch(() => {});
    void fetchOpenRoomsFromServer('all').finally(() => {
      syncListeners.forEach((fn) => fn());
    });
  } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
    sharedChannelSubscribed = false;
    if (status !== 'CLOSED') sharedChannelReconnecting = false;
  }
}

function acquireOpenRoomsChannel(): OpenRoomsChannel | null {
  if (!supabase) return null;
  sharedChannelRefCount += 1;
  if (!sharedChannel) {
    const ch = supabase.channel(OPEN_ROOMS_CHANNEL, {
      config: {
        broadcast: { self: false },
        presence: { key: `client-${Math.random().toString(36).slice(2, 10)}` },
      },
    });
    const notify = () => {
      syncListeners.forEach((fn) => fn());
    };
    ch.on('presence', { event: 'sync' }, notify)
      .on('presence', { event: 'join' }, notify)
      .on('presence', { event: 'leave' }, notify)
      .on('broadcast', { event: 'open_rooms_request' }, () => {
        roomAnnouncers.forEach((fn) => fn());
      })
      .on('broadcast', { event: 'open_rooms_announce' }, ({ payload }) => {
        if (!payload || typeof payload !== 'object') return;
        const item = payload as Partial<OpenRoomListing>;
        if (
          (item.kind !== 'arena' && item.kind !== 'tryout' && item.kind !== 'boss-raid' && item.kind !== 'study') ||
          typeof item.roomCode !== 'string' ||
          !item.roomCode ||
          typeof item.hostUserId !== 'string' ||
          typeof item.playerCount !== 'number' ||
          typeof item.maxPlayers !== 'number'
        ) {
          return;
        }
        const key = `${item.kind}:${item.roomCode.trim().toUpperCase()}`;
        // Never let a stale/delayed broadcast resurrect a room already marked dissolved!
        if (dissolvedRooms.has(key)) {
          void fetchOpenRoomsFromServer(item.kind).finally(notify);
          return;
        }
        broadcastRooms.set(key, {
          kind: item.kind,
          roomCode: item.roomCode.trim().toUpperCase(),
          hostUserId: item.hostUserId,
          hostName: typeof item.hostName === 'string' && item.hostName.trim() ? item.hostName : 'Host',
          battleMode: item.battleMode,
          modeLabel: item.modeLabel,
          status: item.status === 'active' ? 'active' : 'waiting',
          playerCount: item.playerCount,
          maxPlayers: item.maxPlayers,
          updatedAt: Date.now(),
          receivedAt: Date.now(),
        });
        notify();
        void fetchOpenRoomsFromServer(item.kind).finally(notify);
      })
      .on('broadcast', { event: 'open_rooms_closed' }, ({ payload }) => {
        const p = payload as { kind?: OpenRoomKind; roomCode?: string };
        if (p?.kind && p?.roomCode) {
          purgeClosedRoom(p.kind, p.roomCode);
          void fetchOpenRoomsFromServer(p.kind).finally(notify);
        }
      })
      .subscribe((status) => handleOpenRoomsChannelStatus(ch, status));
    sharedChannel = ch;
  } else if (sharedChannelSubscribed) {
    sharedChannel.send({ type: 'broadcast', event: 'open_rooms_request', payload: {} }).catch(() => {});
    window.setTimeout(() => {
      syncListeners.forEach((fn) => fn());
    }, 0);
  }
  return sharedChannel;
}

function releaseOpenRoomsChannel(): void {
  sharedChannelRefCount = Math.max(0, sharedChannelRefCount - 1);
  if (sharedChannelRefCount === 0 && sharedChannel) {
    const ch = sharedChannel;
    sharedChannel = null;
    sharedChannelSubscribed = false;
    sharedChannelReconnecting = false;
    if (supabase) {
      void supabase.removeChannel(ch);
    } else {
      void ch.unsubscribe();
    }
  }
}

/** Pick BotDifficulty matching player's current RP for Quick Match fallback. */
export function calibrateBotDifficultyByRp(rankPoints: number): BotDifficulty {
  if (rankPoints >= 250) return 'eselon';
  if (rankPoints >= 100) return 'pns';
  return 'magang';
}

function extractValidRooms(
  presenceState: Record<string, unknown[]>,
  kindFilter: OpenRoomKind | 'all',
  now: number
): OpenRoomListing[] {
  const byKey = new Map<string, OpenRoomListing>();
  dissolvedRooms.forEach((expires, key) => {
    if (expires <= now) dissolvedRooms.delete(key);
  });

  // 1) Server-authoritative rooms (durable across devices & mobile backgrounds)
  serverRooms.forEach((entry, dedupKey) => {
    if (dissolvedRooms.has(dedupKey)) return;
    if (kindFilter !== 'all' && entry.kind !== kindFilter) return;
    byKey.set(dedupKey, entry);
  });

  // 2) Live presence entries (fast local hints, never override dissolved rooms)
  for (const metas of Object.values(presenceState)) {
    if (!Array.isArray(metas)) continue;
    for (const raw of metas) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Partial<OpenRoomListing>;
      if (
        (item.kind !== 'arena' && item.kind !== 'tryout' && item.kind !== 'boss-raid' && item.kind !== 'study') ||
        typeof item.roomCode !== 'string' ||
        !item.roomCode ||
        typeof item.hostUserId !== 'string' ||
        typeof item.playerCount !== 'number' ||
        typeof item.maxPlayers !== 'number'
      ) {
        continue;
      }
      if (kindFilter !== 'all' && item.kind !== kindFilter) continue;

      const updatedAt = typeof item.updatedAt === 'number' ? item.updatedAt : now;
      const dedupKey = `${item.kind}:${item.roomCode}`;
      if (dissolvedRooms.has(dedupKey)) continue;
      const existing = byKey.get(dedupKey);
      if (!existing || updatedAt > existing.updatedAt) {
        byKey.set(dedupKey, {
          kind: item.kind,
          roomCode: item.roomCode,
          hostUserId: item.hostUserId,
          hostName: typeof item.hostName === 'string' && item.hostName.trim() ? item.hostName : 'Host',
          battleMode: item.battleMode,
          modeLabel: item.modeLabel,
          status: item.status === 'active' ? 'active' : 'waiting',
          playerCount: item.playerCount,
          maxPlayers: item.maxPlayers,
          updatedAt,
        });
      }
    }
  }

  // 3) Recent broadcast announcements
  broadcastRooms.forEach((entry, dedupKey) => {
    if (now - entry.receivedAt > STALE_ROOM_MS) {
      broadcastRooms.delete(dedupKey);
      return;
    }
    if (dissolvedRooms.has(dedupKey)) return;
    if (kindFilter !== 'all' && entry.kind !== kindFilter) return;
    const existing = byKey.get(dedupKey);
    if (!existing || entry.receivedAt >= existing.updatedAt) {
      byKey.set(dedupKey, {
        kind: entry.kind,
        roomCode: entry.roomCode,
        hostUserId: entry.hostUserId,
        hostName: entry.hostName,
        battleMode: entry.battleMode,
        modeLabel: entry.modeLabel,
        status: entry.status === 'active' ? 'active' : 'waiting',
        playerCount: entry.playerCount,
        maxPlayers: entry.maxPlayers,
        updatedAt: entry.receivedAt,
      });
    }
  });

  // Hide full waiting rooms for non-member discovery only for arena quick-match;
  // show study/tryout rooms even when active so members can rejoin directly!
  return Array.from(byKey.values())
    .filter((room) => (room.kind === 'arena' || room.kind === 'boss-raid' ? room.playerCount < room.maxPlayers : true))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Subscribe to currently open public rooms via Server Directory + Realtime + resume refetch. */
export function subscribeOpenRooms(
  kindFilter: OpenRoomKind | 'all',
  onUpdate: (rooms: OpenRoomListing[]) => void
): () => void {
  const ch = acquireOpenRoomsChannel();

  const emitRooms = () => {
    const state = (ch?.presenceState?.() ?? {}) as Record<string, unknown[]>;
    onUpdate(extractValidRooms(state, kindFilter, Date.now()));
  };

  syncListeners.add(emitRooms);
  emitRooms();
  void fetchOpenRoomsFromServer(kindFilter).finally(emitRooms);

  const pollTimer = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (ch && sharedChannel === ch && sharedChannelSubscribed) {
      ch.send({ type: 'broadcast', event: 'open_rooms_request', payload: {} }).catch(() => {});
    }
    void fetchOpenRoomsFromServer(kindFilter).finally(emitRooms);
  }, 3_000);

  let wasHidden = false;
  const recoverOnResume = () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      wasHidden = true;
      return;
    }
    const channel = sharedChannel;
    if (channel && sharedChannelRefCount > 0 && (wasHidden || !sharedChannelSubscribed) && !sharedChannelReconnecting) {
      wasHidden = false;
      sharedChannelReconnecting = true;
      sharedChannelSubscribed = false;
      void (async () => {
        await refreshRealtimeAuthForReconnect().catch(() => {});
        try {
          await channel.unsubscribe();
        } catch {
          // Ignore unsubscribe errors on dead mobile sockets
        }
        if (channel !== sharedChannel || sharedChannelRefCount === 0) {
          sharedChannelReconnecting = false;
          return;
        }
        channel.subscribe((status) => handleOpenRoomsChannelStatus(channel, status));
      })();
    }
    void fetchOpenRoomsFromServer(kindFilter).finally(emitRooms);
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', recoverOnResume);
  if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', recoverOnResume);
    window.addEventListener('focus', recoverOnResume);
    window.addEventListener('online', recoverOnResume);
  }

  return () => {
    clearInterval(pollTimer);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', recoverOnResume);
    if (typeof window !== 'undefined') {
      window.removeEventListener('pageshow', recoverOnResume);
      window.removeEventListener('focus', recoverOnResume);
      window.removeEventListener('online', recoverOnResume);
    }
    syncListeners.delete(emitRooms);
    if (ch) releaseOpenRoomsChannel();
  };
}

/**
 * Publish & maintain heartbeat for a host's open public room.
 * IMPORTANT: `stop()` ONLY pauses local heartbeats (unmount / reconnect / exam start)
 * and NEVER dissolves or hides the room from other devices!
 * Only `dissolve()` (explicit host "Bubarkan Room") removes the room publicly.
 */
export function startOpenRoomPublisher(initialListing: Omit<OpenRoomListing, 'updatedAt'>): {
  update: (patch: Partial<Omit<OpenRoomListing, 'updatedAt'>>) => void;
  stop: () => void;
  dissolve: () => void;
} {
  const ch = acquireOpenRoomsChannel();
  let current: OpenRoomListing = { ...initialListing, updatedAt: Date.now() };
  let stopped = false;

  const trackCurrent = () => {
    if (stopped) return;
    current = { ...current, updatedAt: Date.now() };
    const key = `${current.kind}:${current.roomCode}`;
    dissolvedRooms.delete(key);
    dissolvedAtMap.delete(key);
    broadcastRooms.set(key, { ...current, receivedAt: Date.now() });
    if (ch && sharedChannelSubscribed) {
      ch.track(current).catch(() => {});
      ch.send({ type: 'broadcast', event: 'open_rooms_announce', payload: current }).catch(() => {});
    }
    syncListeners.forEach((fn) => fn());
  };

  roomAnnouncers.add(trackCurrent);

  const onSubscribed = () => {
    trackCurrent();
  };
  subscribeListeners.add(onSubscribed);

  trackCurrent();

  const heartbeat = setInterval(trackCurrent, 10_000);

  const cleanupLocal = () => {
    if (stopped) return false;
    stopped = true;
    clearInterval(heartbeat);
    roomAnnouncers.delete(trackCurrent);
    subscribeListeners.delete(onSubscribed);
    if (ch) {
      ch.untrack().catch(() => {});
      releaseOpenRoomsChannel();
    }
    return true;
  };

  return {
    update: (patch) => {
      current = { ...current, ...patch, updatedAt: Date.now() };
      trackCurrent();
    },
    stop: () => {
      // Pause local heartbeat ONLY — room stays alive in server directory!
      cleanupLocal();
    },
    dissolve: () => {
      const wasActive = cleanupLocal();
      if (!wasActive) return;
      broadcastOpenRoomClosed(current.kind, current.roomCode);
    },
  };
}

/** Quick helper to snapshot an open Arena room (for Quick Match) within a short timeout. */
export async function findOpenArenaRoomForQuickMatch(
  preferredMode: BattleMode,
  myUserId: string,
  timeoutMs = 1300
): Promise<OpenRoomListing | null> {
  return findOpenRoomForQuickMatch('arena', myUserId, timeoutMs, preferredMode);
}

async function findOpenRoomForQuickMatch(
  kind: OpenRoomKind,
  myUserId: string,
  timeoutMs: number,
  preferredMode?: BattleMode
): Promise<OpenRoomListing | null> {
  if (!supabase) return null;

  return new Promise((resolve) => {
    let latest: OpenRoomListing[] = [];
    let settled = false;
    const finish = (room: OpenRoomListing | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      unsubscribe();
      resolve(room);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    const unsubscribe = subscribeOpenRooms(kind, (rooms) => {
      latest = rooms.filter((room) => room.hostUserId !== myUserId);
      if (!latest.length) return;
      const match = preferredMode
        ? latest.find((room) => room.battleMode === preferredMode) ?? latest[0]
        : latest[0];
      queueMicrotask(() => finish(match));
    });
  });
}

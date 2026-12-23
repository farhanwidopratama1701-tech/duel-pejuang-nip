import { supabase } from './supabase';
import type { BattleMode, BotDifficulty } from './types';

export type OpenRoomKind = 'arena' | 'tryout' | 'boss-raid' | 'study';

export interface OpenRoomListing {
  kind: OpenRoomKind;
  roomCode: string;
  hostUserId: string;
  hostName: string;
  battleMode?: BattleMode;
  playerCount: number;
  maxPlayers: number;
  updatedAt: number;
}

const OPEN_ROOMS_CHANNEL = 'dpn-open-rooms';
const STALE_ROOM_MS = 45_000;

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
const broadcastRooms = new Map<string, InternalRoomEntry>();
const closedRooms = new Map<string, number>();
const roomAnnouncers = new Set<() => void>();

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
    syncListeners.forEach((fn) => fn());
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
        const key = `${item.kind}:${item.roomCode}`;
        if ((closedRooms.get(key) ?? 0) > Date.now()) return;
        broadcastRooms.set(key, {
          kind: item.kind,
          roomCode: item.roomCode,
          hostUserId: item.hostUserId,
          hostName: typeof item.hostName === 'string' && item.hostName.trim() ? item.hostName : 'Host',
          battleMode: item.battleMode,
          playerCount: item.playerCount,
          maxPlayers: item.maxPlayers,
          updatedAt: Date.now(),
          receivedAt: Date.now(),
        });
        notify();
      })
      .on('broadcast', { event: 'open_rooms_closed' }, ({ payload }) => {
        const p = payload as { kind?: OpenRoomKind; roomCode?: string };
        if (p?.kind && p?.roomCode) {
          const key = `${p.kind}:${p.roomCode}`;
          closedRooms.set(key, Date.now() + STALE_ROOM_MS);
          broadcastRooms.delete(key);
          notify();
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
  closedRooms.forEach((expires, key) => {
    if (expires <= now) closedRooms.delete(key);
  });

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
      if (item.playerCount >= item.maxPlayers) continue;

      const updatedAt = typeof item.updatedAt === 'number' ? item.updatedAt : now;
      const dedupKey = `${item.kind}:${item.roomCode}`;
      if (closedRooms.has(dedupKey)) continue;
      const existing = byKey.get(dedupKey);
      if (!existing || updatedAt > existing.updatedAt) {
        byKey.set(dedupKey, {
          kind: item.kind,
          roomCode: item.roomCode,
          hostUserId: item.hostUserId,
          hostName: typeof item.hostName === 'string' && item.hostName.trim() ? item.hostName : 'Host',
          battleMode: item.battleMode,
          playerCount: item.playerCount,
          maxPlayers: item.maxPlayers,
          updatedAt,
        });
      }
    }
  }

  broadcastRooms.forEach((entry, dedupKey) => {
    if (now - entry.receivedAt > STALE_ROOM_MS) {
      broadcastRooms.delete(dedupKey);
      return;
    }
    if (kindFilter !== 'all' && entry.kind !== kindFilter) return;
    if (entry.playerCount >= entry.maxPlayers) {
      byKey.delete(dedupKey);
      return;
    }
    byKey.set(dedupKey, {
      kind: entry.kind,
      roomCode: entry.roomCode,
      hostUserId: entry.hostUserId,
      hostName: entry.hostName,
      battleMode: entry.battleMode,
      playerCount: entry.playerCount,
      maxPlayers: entry.maxPlayers,
      updatedAt: entry.receivedAt,
    });
  });

  return Array.from(byKey.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Subscribe to currently open public Arena / Tryout rooms via Realtime Presence. */
export function subscribeOpenRooms(
  kindFilter: OpenRoomKind | 'all',
  onUpdate: (rooms: OpenRoomListing[]) => void
): () => void {
  const ch = acquireOpenRoomsChannel();
  if (!ch) {
    onUpdate([]);
    return () => {};
  }

  const emitRooms = () => {
    const state = ch.presenceState() as Record<string, unknown[]>;
    onUpdate(extractValidRooms(state, kindFilter, Date.now()));
  };

  syncListeners.add(emitRooms);
  if (sharedChannelSubscribed) {
    emitRooms();
  }

  // Presence sync is the fast path. Ask hosts to re-announce periodically as
  // well: mobile browsers can suspend presence heartbeats while backgrounded,
  // and the resumed client may otherwise keep a stale lobby until a new room
  // is created. Hosts answer this broadcast with their current room snapshot.
  const pruneTimer = setInterval(() => {
    if (sharedChannel === ch && sharedChannelSubscribed) {
      ch.send({ type: 'broadcast', event: 'open_rooms_request', payload: {} }).catch(() => {});
    }
    emitRooms();
  }, 5_000);
  let wasHidden = false;
  const recoverOnResume = () => {
    if (document.visibilityState !== 'visible') {
      wasHidden = true;
      return;
    }
    const channel = sharedChannel;
    if (channel && sharedChannelRefCount > 0 && (wasHidden || !sharedChannelSubscribed) && !sharedChannelReconnecting) {
      wasHidden = false;
      sharedChannelReconnecting = true;
      sharedChannelSubscribed = false;
      void channel.unsubscribe().finally(() => {
        if (channel !== sharedChannel || sharedChannelRefCount === 0) {
          sharedChannelReconnecting = false;
          return;
        }
        channel.subscribe((status) => handleOpenRoomsChannelStatus(channel, status));
      });
    }
    emitRooms();
  };
  document.addEventListener('visibilitychange', recoverOnResume);
  window.addEventListener('pageshow', recoverOnResume);

  return () => {
    clearInterval(pruneTimer);
    document.removeEventListener('visibilitychange', recoverOnResume);
    window.removeEventListener('pageshow', recoverOnResume);
    syncListeners.delete(emitRooms);
    releaseOpenRoomsChannel();
  };
}

/** Publish & maintain heartbeat for a host's open public room. */
export function startOpenRoomPublisher(initialListing: Omit<OpenRoomListing, 'updatedAt'>): {
  update: (patch: Partial<Omit<OpenRoomListing, 'updatedAt'>>) => void;
  stop: () => void;
} {
  const ch = acquireOpenRoomsChannel();
  if (!ch) {
    return { update: () => {}, stop: () => {} };
  }

  let current: OpenRoomListing = { ...initialListing, updatedAt: Date.now() };
  let stopped = false;

  const trackCurrent = () => {
    if (stopped || !sharedChannelSubscribed) return;
    current = { ...current, updatedAt: Date.now() };
    const key = `${current.kind}:${current.roomCode}`;
    broadcastRooms.set(key, { ...current, receivedAt: Date.now() });
    ch.track(current).catch(() => {});
    ch.send({ type: 'broadcast', event: 'open_rooms_announce', payload: current }).catch(() => {});
    syncListeners.forEach((fn) => fn());
  };

  roomAnnouncers.add(trackCurrent);

  const onSubscribed = () => {
    trackCurrent();
  };
  subscribeListeners.add(onSubscribed);

  if (sharedChannelSubscribed) {
    trackCurrent();
  }

  const heartbeat = setInterval(trackCurrent, 10_000);

  return {
    update: (patch) => {
      current = { ...current, ...patch, updatedAt: Date.now() };
      trackCurrent();
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      clearInterval(heartbeat);
      roomAnnouncers.delete(trackCurrent);
      subscribeListeners.delete(onSubscribed);
      const key = `${current.kind}:${current.roomCode}`;
      closedRooms.set(key, Date.now() + STALE_ROOM_MS);
      broadcastRooms.delete(key);
      ch.send({
        type: 'broadcast',
        event: 'open_rooms_closed',
        payload: { kind: current.kind, roomCode: current.roomCode },
      }).catch(() => {});
      ch.untrack().catch(() => {});
      syncListeners.forEach((fn) => fn());
      releaseOpenRoomsChannel();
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
  const client = supabase;

  return new Promise((resolve) => {
    let settled = false;
    const channel = client.channel(OPEN_ROOMS_CHANNEL, {
      config: { presence: { key: `qm-${myUserId}-${Math.random().toString(36).slice(2, 6)}` } },
    });

    const finish = (room: OpenRoomListing | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      channel.unsubscribe();
      resolve(room);
    };

    const pickRoom = () => {
      const state = channel.presenceState() as Record<string, unknown[]>;
      const rooms = extractValidRooms(state, kind, Date.now()).filter(
        (r) => r.hostUserId !== myUserId
      );
      if (rooms.length === 0) return null;
      if (preferredMode) {
        return rooms.find((room) => room.battleMode === preferredMode) ?? rooms[0];
      }
      return rooms[0];
    };

    const timer = setTimeout(() => {
      finish(pickRoom());
    }, timeoutMs);

    channel
      .on('presence', { event: 'sync' }, () => {
        const match = pickRoom();
        if (match) finish(match);
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          finish(null);
        }
      });
  });
}

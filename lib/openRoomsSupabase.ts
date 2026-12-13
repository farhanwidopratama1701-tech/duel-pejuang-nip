import { supabase } from './supabase';
import type { BattleMode, BotDifficulty } from './types';

export type OpenRoomKind = 'arena' | 'tryout' | 'boss-raid';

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

  for (const metas of Object.values(presenceState)) {
    if (!Array.isArray(metas)) continue;
    for (const raw of metas) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Partial<OpenRoomListing>;
      if (
        (item.kind !== 'arena' && item.kind !== 'tryout' && item.kind !== 'boss-raid') ||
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
      if (now - updatedAt > STALE_ROOM_MS) continue;
      if (item.playerCount >= item.maxPlayers) continue;

      const dedupKey = `${item.kind}:${item.roomCode}`;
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

  return Array.from(byKey.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Subscribe to currently open public Arena / Tryout rooms via Realtime Presence. */
export function subscribeOpenRooms(
  kindFilter: OpenRoomKind | 'all',
  onUpdate: (rooms: OpenRoomListing[]) => void
): () => void {
  if (!supabase) {
    onUpdate([]);
    return () => {};
  }

  const client = supabase;
  const sharedChannel = client.channel(OPEN_ROOMS_CHANNEL, {
    config: { presence: { key: `viewer-${Math.random().toString(36).slice(2, 8)}` } },
  });

  const emitRooms = () => {
    const state = sharedChannel.presenceState() as Record<string, unknown[]>;
    onUpdate(extractValidRooms(state, kindFilter, Date.now()));
  };

  sharedChannel
    .on('presence', { event: 'sync' }, emitRooms)
    .on('presence', { event: 'join' }, emitRooms)
    .on('presence', { event: 'leave' }, emitRooms)
    .subscribe();

  const pruneTimer = setInterval(emitRooms, 10_000);

  return () => {
    clearInterval(pruneTimer);
    sharedChannel.unsubscribe();
  };
}

/** Publish & maintain heartbeat for a host's open public room. */
export function startOpenRoomPublisher(initialListing: Omit<OpenRoomListing, 'updatedAt'>): {
  update: (patch: Partial<Omit<OpenRoomListing, 'updatedAt'>>) => void;
  stop: () => void;
} {
  if (!supabase) {
    return { update: () => {}, stop: () => {} };
  }

  const client = supabase;
  let current: OpenRoomListing = { ...initialListing, updatedAt: Date.now() };
  let stopped = false;

  const channel = client.channel(OPEN_ROOMS_CHANNEL, {
    config: { presence: { key: `host:${initialListing.kind}:${initialListing.roomCode}` } },
  });

  const trackCurrent = () => {
    if (stopped) return;
    current = { ...current, updatedAt: Date.now() };
    channel.track(current).catch(() => {});
  };

  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED' && !stopped) {
      trackCurrent();
    }
  });

  const heartbeat = setInterval(trackCurrent, 12_000);

  return {
    update: (patch) => {
      current = { ...current, ...patch, updatedAt: Date.now() };
      trackCurrent();
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      clearInterval(heartbeat);
      channel.untrack().catch(() => {});
      channel.unsubscribe();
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

export async function findOpenBossRaidRoomForQuickMatch(
  myUserId: string,
  timeoutMs = 1300
): Promise<OpenRoomListing | null> {
  return findOpenRoomForQuickMatch('boss-raid', myUserId, timeoutMs);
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

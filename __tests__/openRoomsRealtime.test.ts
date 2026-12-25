import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => {
  const handlers = new Map<string, (message: { payload: unknown }) => void>();
  const channel = {
    on: vi.fn((type: string, filter: { event: string }, callback: (message: { payload: unknown }) => void) => {
      handlers.set(`${type}:${filter.event}`, callback);
      return channel;
    }),
    subscribe: vi.fn((callback: (status: string) => void) => {
      channel.status = callback;
      return channel;
    }),
    status: (status: string) => { void status; },
    presenceState: vi.fn(() => ({})),
    send: vi.fn(async () => 'ok'),
    track: vi.fn(async () => 'ok'),
    untrack: vi.fn(async () => 'ok'),
  };
  return { handlers, channel, client: { channel: vi.fn(() => channel), removeChannel: vi.fn(async () => 'ok') } };
});

vi.mock('@/lib/supabase', () => ({ supabase: mock.client }));

import { findOpenArenaRoomForQuickMatch, startOpenRoomPublisher, subscribeOpenRooms } from '@/lib/openRoomsSupabase';

const room = {
  kind: 'arena' as const, roomCode: 'ABC123', hostUserId: 'host', hostName: 'Host',
  playerCount: 1, maxPlayers: 2,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mock.handlers.clear();
  const events = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal('document', { ...events, visibilityState: 'visible' });
  vi.stubGlobal('window', { ...events, setTimeout });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('public room directory', () => {
  it('shows a room again when its host announces it after closing', () => {
    const updates: string[][] = [];
    const stop = subscribeOpenRooms('arena', (rooms) => updates.push(rooms.map((item) => item.roomCode)));
    mock.channel.status('SUBSCRIBED');
    const announce = () => mock.handlers.get('broadcast:open_rooms_announce')?.({ payload: room });
    announce();
    expect(updates.at(-1)).toEqual(['ABC123']);
    mock.handlers.get('broadcast:open_rooms_closed')?.({ payload: room });
    expect(updates.at(-1)).toEqual([]);
    announce();
    expect(updates.at(-1)).toEqual(['ABC123']);
    stop();
  });

  it('uses the existing directory channel for quick match', async () => {
    const stop = subscribeOpenRooms('arena', () => {});
    mock.channel.status('SUBSCRIBED');
    const publisher = startOpenRoomPublisher(room);
    const match = await findOpenArenaRoomForQuickMatch('1v1', 'guest');
    expect(match?.roomCode).toBe('ABC123');
    expect(mock.client.channel).toHaveBeenCalledTimes(1);
    publisher.stop();
    stop();
  });
});

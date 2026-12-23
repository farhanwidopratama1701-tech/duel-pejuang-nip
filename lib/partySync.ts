import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type PartyMember = {
  userId: string;
  nickname: string;
  isHost?: boolean;
};

export interface PartyState {
  active: boolean;
  code: string;
  isHost: boolean;
  hostName: string;
  userId: string;
  nickname: string;
  autoFollow: boolean;
  members: PartyMember[];
  lastNavigate: { view: string; at: number } | null;
}

const INITIAL_STATE: PartyState = {
  active: false,
  code: '',
  isHost: false,
  hostName: '',
  userId: '',
  nickname: '',
  autoFollow: true,
  members: [],
  lastNavigate: null,
};

let state: PartyState = INITIAL_STATE;
let channel: RealtimeChannel | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

function setState(patch: Partial<PartyState>) {
  state = { ...state, ...patch };
  emit();
}

export function getPartyState(): PartyState {
  return state;
}

export function subscribePartyState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setPartyAutoFollow(value: boolean) {
  setState({ autoFollow: value });
}

function cleanupChannel() {
  if (channel) {
    void channel.unsubscribe();
    channel = null;
  }
}

function connectChannel(code: string, me: PartyMember, hostName: string) {
  cleanupChannel();
  if (!supabase) return;

  const ch = supabase.channel(`party-sync-${code}`, {
    config: { presence: { key: me.userId } },
  });
  channel = ch;

  ch.on('presence', { event: 'sync' }, () => {
    const raw = ch.presenceState<{ userId: string; nickname: string; isHost?: boolean }>();
    const list: PartyMember[] = [];
    let resolvedHostName = hostName;

    Object.values(raw).forEach((entries) => {
      const entry = entries[0];
      if (!entry) return;
      list.push({
        userId: entry.userId,
        nickname: entry.nickname,
        isHost: Boolean(entry.isHost),
      });
      if (entry.isHost && entry.nickname) {
        resolvedHostName = entry.nickname;
      }
    });

    setState({
      members: list.length > 0 ? list : [me],
      hostName: resolvedHostName,
    });
  })
    .on('broadcast', { event: 'party_navigate' }, ({ payload }) => {
      const data = payload as { view?: string; hostName?: string; at?: number };
      if (!data?.view) return;
      if (state.isHost) return; // Host already navigated locally
      setState({
        hostName: data.hostName || state.hostName,
        lastNavigate: { view: data.view, at: data.at ?? Date.now() },
      });
    })
    .on('broadcast', { event: 'party_closed' }, () => {
      if (!state.isHost) {
        leaveParty();
      }
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        void ch.track(me);
      }
    });
}

export function startPartyAsHost(code: string, hostName: string, userId: string) {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return;
  const me: PartyMember = { userId, nickname: hostName || 'Host', isHost: true };
  setState({
    active: true,
    code: cleanCode,
    isHost: true,
    hostName: me.nickname,
    userId,
    nickname: me.nickname,
    autoFollow: true,
    members: [me],
    lastNavigate: null,
  });
  connectChannel(cleanCode, me, me.nickname);
}

export function joinPartyAsMember(code: string, memberName: string, userId: string) {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return;
  const me: PartyMember = { userId, nickname: memberName || 'Pejuang', isHost: false };
  setState({
    active: true,
    code: cleanCode,
    isHost: false,
    hostName: state.hostName || 'Host',
    userId,
    nickname: me.nickname,
    autoFollow: true,
    members: [me],
    lastNavigate: null,
  });
  connectChannel(cleanCode, me, 'Host');
}

export function broadcastPartyNavigate(view: string) {
  if (!state.active || !state.isHost || !channel) return;
  void channel.send({
    type: 'broadcast',
    event: 'party_navigate',
    payload: {
      view,
      hostName: state.hostName,
      at: Date.now(),
    },
  });
}

let hostedRoomCloser: (() => Promise<void>) | null = null;

export function registerHostedRoomCloser(close: () => Promise<void>): () => void {
  hostedRoomCloser = close;
  return () => {
    if (hostedRoomCloser === close) hostedRoomCloser = null;
  };
}

export async function closePartyForEveryone(): Promise<void> {
  if (!state.isHost) return;
  const activeChannel = channel;
  try {
    await activeChannel?.send({
      type: 'broadcast',
      event: 'party_closed',
      payload: { code: state.code },
    });
  } catch {
    // Local cleanup still completes if the connection has already dropped.
  } finally {
    leaveParty();
  }
}

export async function requestCloseHostedParty(): Promise<void> {
  if (!state.isHost || !window.confirm('Bubarkan room untuk semua peserta?')) return;
  if (hostedRoomCloser) await hostedRoomCloser();
  else await closePartyForEveryone();
}

export function leaveParty(closeIfHost = false) {
  if (closeIfHost && state.isHost && channel) {
    void channel.send({
      type: 'broadcast',
      event: 'party_closed',
      payload: { code: state.code },
    });
  }
  cleanupChannel();
  state = INITIAL_STATE;
  emit();
}

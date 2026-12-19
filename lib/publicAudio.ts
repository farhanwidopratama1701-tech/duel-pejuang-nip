'use client';

import { supabase } from './supabase';
import { getOrCreateUserId } from './gameLogic';

export interface PublicMusicPayload {
  videoId: string;
  title: string;
  author: string;
  thumbnail: string;
  isPlaying: boolean;
  senderName: string;
  senderId: string;
}

export interface PublicAudioState {
  speakerOn: boolean;
  micOn: boolean;
  micLoading: boolean;
  activeSpeakers: number;
  error: string;
}

type StateListener = (state: PublicAudioState) => void;
type MusicListener = (payload: PublicMusicPayload) => void;

const CHANNEL_NAME = 'dpn-public-audio';
const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

let initialized = false;
let myPeerId = '';
let myNickname = 'Pejuang';
let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
let subscribed = false;
let localMicStream: MediaStream | null = null;
const peerConnections = new Map<string, RTCPeerConnection>();
const audioEls = new Map<string, HTMLAudioElement>();
const remoteSpeakerIds = new Set<string>();
const stateListeners = new Set<StateListener>();
const musicListeners = new Set<MusicListener>();

const state: PublicAudioState = {
  speakerOn: false,
  micOn: false,
  micLoading: false,
  activeSpeakers: 0,
  error: '',
};

function notifyState() {
  state.activeSpeakers = remoteSpeakerIds.size + (state.micOn ? 1 : 0);
  const snapshot = { ...state };
  stateListeners.forEach((fn) => fn(snapshot));
}

function getPeerId(): string {
  if (!myPeerId) {
    myPeerId = `${getOrCreateUserId()}-pub-${Math.random().toString(36).slice(2, 6)}`;
  }
  return myPeerId;
}

function sendSignal(event: string, payload: Record<string, unknown>) {
  if (!channel || !subscribed) return;
  channel.send({ type: 'broadcast', event, payload }).catch(() => {});
}

function cleanupPeer(peerId: string) {
  const pc = peerConnections.get(peerId);
  if (pc) {
    pc.close();
    peerConnections.delete(peerId);
  }
  const el = audioEls.get(peerId);
  if (el) {
    el.pause();
    el.srcObject = null;
    el.remove();
    audioEls.delete(peerId);
  }
  remoteSpeakerIds.delete(peerId);
  notifyState();
}

function cleanupAllPeers() {
  Array.from(peerConnections.keys()).forEach((id) => cleanupPeer(id));
  remoteSpeakerIds.clear();
  notifyState();
}

function getOrCreatePeerConnection(remoteId: string): RTCPeerConnection {
  const existing = peerConnections.get(remoteId);
  if (existing) return existing;

  const pc = new RTCPeerConnection(RTC_CONFIG);

  if (localMicStream) {
    localMicStream.getTracks().forEach((track) => {
      pc.addTrack(track, localMicStream!);
    });
  }

  pc.onicecandidate = (e) => {
    if (e.candidate) {
      sendSignal('pub_ice', {
        targetId: remoteId,
        fromId: getPeerId(),
        candidate: e.candidate.toJSON(),
      });
    }
  };

  pc.ontrack = (e) => {
    if (!state.speakerOn) return;
    const stream = e.streams[0];
    if (!stream) return;
    let el = audioEls.get(remoteId);
    if (!el) {
      el = document.createElement('audio');
      el.autoplay = true;
      el.setAttribute('data-dpn-public-audio', remoteId);
      document.body.appendChild(el);
      audioEls.set(remoteId, el);
    }
    el.srcObject = stream;
    el.muted = !state.speakerOn;
    void el.play().catch(() => {});
    remoteSpeakerIds.add(remoteId);
    notifyState();
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
      cleanupPeer(remoteId);
    }
  };

  peerConnections.set(remoteId, pc);
  return pc;
}

async function sendOfferTo(remoteId: string) {
  if (!localMicStream || remoteId === getPeerId()) return;
  try {
    const pc = getOrCreatePeerConnection(remoteId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSignal('pub_offer', {
      targetId: remoteId,
      fromId: getPeerId(),
      sdp: offer,
    });
  } catch {
    // ignore transient negotiation errors
  }
}

function ensureChannel() {
  if (initialized || !supabase) return;
  initialized = true;
  const uid = getPeerId();

  const ch = supabase.channel(CHANNEL_NAME, {
    config: { broadcast: { self: false } },
  });

  ch.on('broadcast', { event: 'pub_listener_join' }, ({ payload }) => {
    const p = payload as { userId?: string };
    if (p?.userId && p.userId !== uid && state.micOn && localMicStream) {
      void sendOfferTo(p.userId);
    }
  })
    .on('broadcast', { event: 'pub_speaker_join' }, ({ payload }) => {
      const p = payload as { userId?: string };
      if (p?.userId && p.userId !== uid && state.speakerOn) {
        sendSignal('pub_listener_join', { userId: uid, nickname: myNickname });
      }
    })
    .on('broadcast', { event: 'pub_offer' }, async ({ payload }) => {
      const p = payload as { targetId?: string; fromId?: string; sdp?: RTCSessionDescriptionInit };
      if (!state.speakerOn || p?.targetId !== uid || !p.fromId || !p.sdp) return;
      try {
        const pc = getOrCreatePeerConnection(p.fromId);
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal('pub_answer', {
          targetId: p.fromId,
          fromId: uid,
          sdp: answer,
        });
      } catch {
        // ignore
      }
    })
    .on('broadcast', { event: 'pub_answer' }, async ({ payload }) => {
      const p = payload as { targetId?: string; fromId?: string; sdp?: RTCSessionDescriptionInit };
      if (p?.targetId !== uid || !p.fromId || !p.sdp) return;
      const pc = peerConnections.get(p.fromId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
      } catch {
        // ignore
      }
    })
    .on('broadcast', { event: 'pub_ice' }, async ({ payload }) => {
      const p = payload as { targetId?: string; fromId?: string; candidate?: RTCIceCandidateInit };
      if (p?.targetId !== uid || !p.fromId || !p.candidate) return;
      const pc = peerConnections.get(p.fromId);
      if (!pc) return;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(p.candidate));
      } catch {
        // ignore
      }
    })
    .on('broadcast', { event: 'pub_speaker_leave' }, ({ payload }) => {
      const p = payload as { userId?: string };
      if (p?.userId) cleanupPeer(p.userId);
    })
    .on('broadcast', { event: 'pub_music' }, ({ payload }) => {
      const p = payload as PublicMusicPayload;
      if (!p?.videoId || p.senderId === uid) return;
      if (!state.speakerOn) return;
      musicListeners.forEach((fn) => fn(p));
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        subscribed = true;
        if (state.speakerOn) {
          sendSignal('pub_listener_join', { userId: uid, nickname: myNickname });
        }
      }
    });

  channel = ch;
}

export function getPublicAudioState(): PublicAudioState {
  return { ...state };
}

export function subscribePublicAudioState(fn: StateListener): () => void {
  stateListeners.add(fn);
  fn({ ...state });
  return () => stateListeners.delete(fn);
}

export function subscribePublicMusic(fn: MusicListener): () => void {
  musicListeners.add(fn);
  return () => musicListeners.delete(fn);
}

export function togglePublicSpeaker(nickname?: string): void {
  if (nickname) myNickname = nickname;
  state.error = '';

  if (state.speakerOn) {
    state.speakerOn = false;
    audioEls.forEach((el) => {
      el.muted = true;
    });
    if (!state.micOn) {
      cleanupAllPeers();
    }
    notifyState();
    return;
  }

  ensureChannel();
  state.speakerOn = true;
  audioEls.forEach((el) => {
    el.muted = false;
    void el.play().catch(() => {});
  });
  sendSignal('pub_listener_join', { userId: getPeerId(), nickname: myNickname });
  notifyState();
}

export async function togglePublicMic(nickname?: string): Promise<void> {
  if (nickname) myNickname = nickname;
  state.error = '';

  if (state.micOn) {
    state.micOn = false;
    if (localMicStream) {
      localMicStream.getTracks().forEach((t) => t.stop());
      localMicStream = null;
    }
    sendSignal('pub_speaker_leave', { userId: getPeerId() });
    if (!state.speakerOn) {
      cleanupAllPeers();
    }
    notifyState();
    return;
  }

  if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    state.error = 'Browser tidak mendukung akses mikrofon.';
    notifyState();
    return;
  }

  ensureChannel();
  state.micLoading = true;
  notifyState();

  try {
    localMicStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    state.micOn = true;
    // Automatically enable listening when turning on public mic so user can participate smoothly
    sendSignal('pub_speaker_join', { userId: getPeerId(), nickname: myNickname });
    // Also announce to any existing peers already connected
    peerConnections.forEach((_pc, remoteId) => {
      void sendOfferTo(remoteId);
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      state.error = 'Izin mikrofon ditolak browser. Izinkan di pengaturan situs lalu coba lagi.';
    } else if (name === 'NotFoundError') {
      state.error = 'Perangkat mikrofon tidak ditemukan.';
    } else {
      state.error = 'Gagal membuka mic public.';
    }
  } finally {
    state.micLoading = false;
    notifyState();
  }
}

export function broadcastPublicMusic(track: Omit<PublicMusicPayload, 'senderId' | 'senderName'>, senderName?: string): void {
  ensureChannel();
  sendSignal('pub_music', {
    ...track,
    senderName: senderName || myNickname || 'Pejuang',
    senderId: getPeerId(),
  });
}

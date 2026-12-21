'use client';

import { supabase } from './supabase';
import { getOrCreateUserId } from './gameLogic';
import { createCleanMicStream, type CleanMicResult } from './voiceAudioFilter';
import { claimAudioShareRoute, releaseAudioShareRoute } from './audioShareRoute';
import { getAudioIceServers } from './audioRtc';

export interface OnlineUser {
  userId: string;
  nickname: string;
  micOn: boolean;
  speakerOn: boolean;
  playingTitle?: string;
}

export interface PublicAudioState {
  speakerOn: boolean;
  micOn: boolean;
  micLoading: boolean;
  musicSharingOn: boolean;
  activeSpeakers: number;
  onlineUsers: OnlineUser[];
  error: string;
}

type StateListener = (state: PublicAudioState) => void;

const CHANNEL_NAME = 'dpn-public-audio';
const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

let initialized = false;
let myPeerId = '';
let myNickname = 'Pejuang';
let myPlayingTitle = '';
let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
let subscribed = false;
let cleanMic: CleanMicResult | null = null;
let sharedAudioStream: MediaStream | null = null;
const peerConnections = new Map<string, RTCPeerConnection>();
const pendingIceCandidates = new Map<string, RTCIceCandidateInit[]>();
const pendingOffers = new Set<string>();
const offersInFlight = new Set<string>();
const audioEls = new Map<string, HTMLAudioElement>();
const sharedAudioTracks = new Set<MediaStreamTrack>();
const remoteSpeakerIds = new Set<string>();
const announcedUsers = new Map<string, OnlineUser>();
const stateListeners = new Set<StateListener>();

const state: PublicAudioState = {
  speakerOn: false,
  micOn: false,
  micLoading: false,
  musicSharingOn: false,
  activeSpeakers: 0,
  onlineUsers: [],
  error: '',
};

function notifyState() {
  state.activeSpeakers = remoteSpeakerIds.size + (state.micOn ? 1 : 0);
  const snapshot: PublicAudioState = {
    ...state,
    onlineUsers: [...state.onlineUsers],
  };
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

function trackMyPresence() {
  if (!channel || !subscribed) return;
  channel
    .track({
      userId: getPeerId(),
      nickname: myNickname || 'Pejuang',
      micOn: state.micOn,
      speakerOn: state.speakerOn,
      playingTitle: myPlayingTitle || undefined,
    })
    .catch(() => {});
}

function announceRemoteUser(update: Partial<OnlineUser> & Pick<OnlineUser, 'userId'>) {
  const existing = announcedUsers.get(update.userId) ?? state.onlineUsers.find((user) => user.userId === update.userId);
  const announced: OnlineUser = {
    userId: update.userId,
    nickname: update.nickname?.trim() || existing?.nickname || 'Pejuang',
    micOn: update.micOn ?? existing?.micOn ?? false,
    speakerOn: update.speakerOn ?? existing?.speakerOn ?? false,
    playingTitle: update.playingTitle ?? existing?.playingTitle,
  };
  announcedUsers.set(announced.userId, announced);
  const byId = new Map(state.onlineUsers.map((user) => [user.userId, user]));
  byId.set(announced.userId, announced);
  state.onlineUsers = Array.from(byId.values());
  notifyState();
}

function requestPublicRoster(targetId?: string) {
  sendSignal('pub_presence_request', { userId: getPeerId(), targetId });
}

export function getMyPublicPeerId(): string {
  return getPeerId();
}

function syncOnlineUsersFromPresence() {
  if (!channel) return;
  const raw = channel.presenceState() as Record<string, Array<Partial<OnlineUser>>>;
  const byId = new Map<string, OnlineUser>();
  Object.values(raw).forEach((metas) => {
    if (!Array.isArray(metas)) return;
    metas.forEach((m) => {
      if (!m?.userId) return;
      byId.set(m.userId, {
        userId: m.userId,
        nickname: typeof m.nickname === 'string' && m.nickname.trim() ? m.nickname.trim() : 'Pejuang',
        micOn: Boolean(m.micOn),
        speakerOn: Boolean(m.speakerOn),
        playingTitle: typeof m.playingTitle === 'string' && m.playingTitle ? m.playingTitle : undefined,
      });
    });
  });
  announcedUsers.forEach((announced, userId) => {
    const presenceUser = byId.get(userId);
    byId.set(userId, presenceUser
      ? {
          ...presenceUser,
          ...announced,
          playingTitle: presenceUser.playingTitle ?? announced.playingTitle,
        }
      : announced);
  });
  state.onlineUsers = Array.from(byId.values()).sort((a, b) => {
    if (a.userId === getPeerId()) return -1;
    if (b.userId === getPeerId()) return 1;
    if (a.micOn !== b.micOn) return a.micOn ? -1 : 1;
    return a.nickname.localeCompare(b.nickname, 'id');
  });
  notifyState();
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
  pendingIceCandidates.delete(peerId);
  pendingOffers.delete(peerId);
  offersInFlight.delete(peerId);
  notifyState();
}

async function applyRelayConfiguration(pc: RTCPeerConnection): Promise<void> {
  const relayServers = await getAudioIceServers();
  if (pc.signalingState !== 'closed' && relayServers?.length) {
    pc.setConfiguration({ ...RTC_CONFIG, iceServers: relayServers });
    state.error = '';
    notifyState();
  } else if (!relayServers) {
    state.error = 'Relay audio belum tersambung. Periksa METERED_APP_NAME dan METERED_API_KEY di Vercel.';
    notifyState();
  }
}

async function flushPendingIceCandidates(peerId: string, pc: RTCPeerConnection) {
  const pending = pendingIceCandidates.get(peerId) ?? [];
  pendingIceCandidates.delete(peerId);
  for (const candidate of pending) {
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // A stale candidate can be discarded; the remaining candidates may still connect.
    }
  }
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

  if (cleanMic?.stream) {
    cleanMic.stream.getTracks().forEach((track) => {
      pc.addTrack(track, cleanMic!.stream);
    });
  }
  if (sharedAudioStream) {
    sharedAudioStream.getAudioTracks().forEach((track) => pc.addTrack(track, sharedAudioStream!));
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
    const stream = e.streams[0] ?? new MediaStream([e.track]);
    let el = audioEls.get(remoteId);
    if (!el) {
      el = document.createElement('audio');
      el.autoplay = true;
      el.setAttribute('playsinline', 'true');
      el.volume = 0.85;
      el.setAttribute('data-dpn-public-audio', remoteId);
      document.body.appendChild(el);
      audioEls.set(remoteId, el);
    }
    el.srcObject = stream;
    // Start silently first so mobile browsers can attach the remote stream before
    // the listener unmutes it with the Sound button.
    el.muted = true;
    void el.play().then(() => {
      el!.muted = !state.speakerOn;
      if (state.speakerOn) {
        state.error = '';
        notifyState();
      }
    }).catch(() => {
      state.error = 'Browser memblokir audio. Tekan Sound Public sekali lagi untuk mengaktifkannya.';
      notifyState();
    });
    remoteSpeakerIds.add(remoteId);
    notifyState();
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') {
      state.error = '';
      notifyState();
    }
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
      if (pc.connectionState === 'failed') {
        state.error = 'Audio gagal tersambung antarjaringan. Periksa konfigurasi relay audio gratis di server, lalu coba lagi.';
        notifyState();
      }
      cleanupPeer(remoteId);
    }
  };

  // A mic can be enabled while an offer/answer exchange is still in progress.
  // Remember that negotiation and retry as soon as the connection is stable.
  pc.onsignalingstatechange = () => {
    if (pc.signalingState === 'stable' && pendingOffers.has(remoteId)) {
      pendingOffers.delete(remoteId);
      void sendOfferTo(remoteId);
    }
  };

  peerConnections.set(remoteId, pc);
  return pc;
}

async function sendOfferTo(remoteId: string) {
  if ((!cleanMic?.stream && !sharedAudioStream) || remoteId === getPeerId()) return;
  const existingPc = peerConnections.get(remoteId);
  if (existingPc && (existingPc.connectionState === 'failed' || existingPc.connectionState === 'closed' || existingPc.connectionState === 'disconnected')) {
    cleanupPeer(remoteId);
  }
  const pc = getOrCreatePeerConnection(remoteId);
  if (offersInFlight.has(remoteId) || pc.signalingState !== 'stable') {
    pendingOffers.add(remoteId);
    return;
  }
  offersInFlight.add(remoteId);
  try {
    await applyRelayConfiguration(pc);
    if (pc.signalingState !== 'stable') {
      pendingOffers.add(remoteId);
      return;
    }
    const senders = pc.getSenders();
    const attachTrack = async (track: MediaStreamTrack, stream: MediaStream) => {
      if (senders.some((sender) => sender.track?.id === track.id)) return;
      const existingAudioTransceiver = pc
        .getTransceivers()
        .find((t) => t.receiver.track?.kind === 'audio' && (!t.sender.track || t.sender.track.readyState === 'ended'));
      if (existingAudioTransceiver) {
        existingAudioTransceiver.direction = 'sendrecv';
        try {
          await existingAudioTransceiver.sender.replaceTrack(track);
          if (typeof existingAudioTransceiver.sender.setStreams === 'function') {
            existingAudioTransceiver.sender.setStreams(stream);
          }
        } catch {
          pc.addTrack(track, stream);
        }
      } else {
        pc.addTrack(track, stream);
      }
    };
    for (const track of cleanMic?.stream.getTracks() ?? []) {
      await attachTrack(track, cleanMic!.stream);
    }
    for (const track of sharedAudioStream?.getAudioTracks() ?? []) {
      await attachTrack(track, sharedAudioStream!);
    }
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSignal('pub_offer', {
      targetId: remoteId,
      fromId: getPeerId(),
      sdp: offer,
    });
  } catch {
    if (pc.signalingState !== 'stable') pendingOffers.add(remoteId);
  } finally {
    offersInFlight.delete(remoteId);
    if (pendingOffers.has(remoteId) && pc.signalingState === 'stable') {
      pendingOffers.delete(remoteId);
      window.setTimeout(() => void sendOfferTo(remoteId), 0);
    }
  }
}

function ensureChannel() {
  if (initialized || !supabase) return;
  initialized = true;
  const uid = getPeerId();

  const ch = supabase.channel(CHANNEL_NAME, {
    config: {
      broadcast: { self: false },
      presence: { key: uid },
    },
  });

  ch.on('presence', { event: 'sync' }, syncOnlineUsersFromPresence)
    .on('presence', { event: 'join' }, () => {
      syncOnlineUsersFromPresence();
      requestPublicRoster();
      // Presence is the fallback for a speaker announcement sent while a
      // mobile browser was still joining the Realtime channel.
      if (state.speakerOn) {
        const raw = ch.presenceState() as Record<string, Array<Partial<OnlineUser>>>;
        Object.values(raw).flat().forEach((user) => {
          if (user.userId && user.userId !== uid && user.micOn) {
            sendSignal('pub_listener_join', { userId: uid, nickname: myNickname });
          }
        });
      }
    })
    .on('presence', { event: 'leave' }, ({ leftPresences }) => {
      (leftPresences as Array<Partial<OnlineUser>>).forEach((presence) => {
        if (presence.userId) announcedUsers.delete(presence.userId);
      });
      syncOnlineUsersFromPresence();
    })
    .on('broadcast', { event: 'pub_listener_join' }, ({ payload }) => {
      const p = payload as { userId?: string };
      if (p?.userId && p.userId !== uid) {
        announceRemoteUser({ userId: p.userId, speakerOn: true });
        if ((state.micOn && cleanMic?.stream) || sharedAudioStream) {
          void sendOfferTo(p.userId);
        }
      }
    })
    .on('broadcast', { event: 'pub_listener_leave' }, ({ payload }) => {
      const p = payload as { userId?: string };
      if (p?.userId && p.userId !== uid) announceRemoteUser({ userId: p.userId, speakerOn: false });
    })
    .on('broadcast', { event: 'pub_presence_request' }, ({ payload }) => {
      const request = payload as { userId?: string; targetId?: string };
      if (!request?.userId || request.userId === uid || (request.targetId && request.targetId !== uid)) return;
      sendSignal('pub_presence_reply', {
        targetId: request.userId,
        userId: uid,
        nickname: myNickname,
        micOn: state.micOn,
        speakerOn: state.speakerOn,
        playingTitle: myPlayingTitle || undefined,
      });
    })
    .on('broadcast', { event: 'pub_presence_reply' }, ({ payload }) => {
      const reply = payload as Partial<OnlineUser> & { targetId?: string };
      if (reply?.targetId === uid && reply.userId && reply.userId !== uid) {
        announceRemoteUser(reply as Partial<OnlineUser> & Pick<OnlineUser, 'userId'>);
      }
    })
    .on('broadcast', { event: 'pub_speaker_join' }, ({ payload }) => {
      const p = payload as { userId?: string; nickname?: string };
      if (p?.userId && p.userId !== uid && state.speakerOn) {
        announceRemoteUser({ userId: p.userId, nickname: p.nickname, micOn: true });
        sendSignal('pub_listener_join', { userId: uid, nickname: myNickname });
      } else if (p?.userId && p.userId !== uid) {
        announceRemoteUser({ userId: p.userId, nickname: p.nickname, micOn: true });
      }
    })
    .on('broadcast', { event: 'pub_offer' }, async ({ payload }) => {
      const p = payload as { targetId?: string; fromId?: string; sdp?: RTCSessionDescriptionInit };
      if (p?.targetId !== uid || !p.fromId || !p.sdp) return;
      const answerWithFreshPc = async () => {
        cleanupPeer(p.fromId!);
        const fresh = getOrCreatePeerConnection(p.fromId!);
        await applyRelayConfiguration(fresh);
        await fresh.setRemoteDescription(new RTCSessionDescription(p.sdp!));
        await flushPendingIceCandidates(p.fromId!, fresh);
        const answer = await fresh.createAnswer();
        await fresh.setLocalDescription(answer);
        sendSignal('pub_answer', { targetId: p.fromId, fromId: uid, sdp: answer });
      };
      try {
        const pc = getOrCreatePeerConnection(p.fromId);
        if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed' ||
          pc.connectionState === 'disconnected' ||
          pc.signalingState !== 'stable'
        ) {
          await answerWithFreshPc();
          return;
        }
        await applyRelayConfiguration(pc);
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        await flushPendingIceCandidates(p.fromId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal('pub_answer', { targetId: p.fromId, fromId: uid, sdp: answer });
      } catch {
        try {
          await answerWithFreshPc();
        } catch {
          // ignore
        }
      }
    })
    .on('broadcast', { event: 'pub_answer' }, async ({ payload }) => {
      const p = payload as { targetId?: string; fromId?: string; sdp?: RTCSessionDescriptionInit };
      if (p?.targetId !== uid || !p.fromId || !p.sdp) return;
      const pc = peerConnections.get(p.fromId);
      if (!pc) return;
      try {
        await applyRelayConfiguration(pc);
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        await flushPendingIceCandidates(p.fromId, pc);
      } catch {
        // ignore
      }
    })
    .on('broadcast', { event: 'pub_ice' }, async ({ payload }) => {
      const p = payload as { targetId?: string; fromId?: string; candidate?: RTCIceCandidateInit };
      if (p?.targetId !== uid || !p.fromId || !p.candidate) return;
      const pc = peerConnections.get(p.fromId);
      if (!pc) return;
      if (!pc.remoteDescription) {
        const pending = pendingIceCandidates.get(p.fromId) ?? [];
        pending.push(p.candidate);
        pendingIceCandidates.set(p.fromId, pending);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(p.candidate));
      } catch {
        // ignore
      }
    })
    .on('broadcast', { event: 'pub_speaker_leave' }, ({ payload }) => {
      const p = payload as { userId?: string };
      if (p?.userId) {
        announceRemoteUser({ userId: p.userId, micOn: false });
        cleanupPeer(p.userId);
      }
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        subscribed = true;
        trackMyPresence();
        requestPublicRoster();
        if (state.micOn || sharedAudioStream) {
          sendSignal('pub_speaker_join', { userId: uid, nickname: myNickname });
        } else if (state.speakerOn) {
          sendSignal('pub_listener_join', { userId: uid, nickname: myNickname });
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        subscribed = false;
        state.error = 'Koneksi audio realtime terputus. Buka kembali Sound Public untuk menyambungkan lagi.';
        notifyState();
        if (status === 'CLOSED' && channel === ch) {
          channel = null;
          initialized = false;
        }
      }
    });

  channel = ch;
}

export function ensurePublicPresence(nickname?: string): void {
  if (nickname && nickname.trim()) {
    myNickname = nickname.trim();
  }
  ensureChannel();
  trackMyPresence();
}

/** Publishes only a text status. It never sends a video ID or playback command. */
export function setMyPlayingTitle(title: string): void {
  myPlayingTitle = title.trim().slice(0, 120);
  trackMyPresence();
}

export function getPublicAudioState(): PublicAudioState {
  return { ...state, onlineUsers: [...state.onlineUsers] };
}

export function subscribePublicAudioState(fn: StateListener): () => void {
  stateListeners.add(fn);
  fn({ ...state, onlineUsers: [...state.onlineUsers] });
  return () => stateListeners.delete(fn);
}

export function togglePublicSpeaker(nickname?: string): void {
  if (nickname) myNickname = nickname;
  state.error = '';

  if (state.speakerOn) {
    state.speakerOn = false;
    sendSignal('pub_listener_leave', { userId: getPeerId() });
    audioEls.forEach((el) => {
      el.muted = true;
    });
    if (!state.micOn) {
      cleanupAllPeers();
    }
    trackMyPresence();
    notifyState();
    return;
  }

  ensureChannel();
  state.speakerOn = true;
  audioEls.forEach((el) => {
    el.muted = false;
    void el.play().then(() => {
      state.error = '';
      notifyState();
    }).catch(() => {
      state.error = 'Browser memblokir audio. Tekan Sound Public sekali lagi untuk mengizinkan suara.';
      notifyState();
    });
  });
  trackMyPresence();
  sendSignal('pub_listener_join', { userId: getPeerId(), nickname: myNickname });
  notifyState();
}

export async function togglePublicMic(nickname?: string): Promise<void> {
  if (nickname) myNickname = nickname;
  state.error = '';

  if (state.micOn) {
    state.micOn = false;
    cleanMic?.cleanup();
    cleanMic = null;
    if (!sharedAudioStream) sendSignal('pub_speaker_leave', { userId: getPeerId() });
    if (!state.speakerOn) {
      cleanupAllPeers();
    }
    trackMyPresence();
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
    let rawStream: MediaStream;
    try {
      rawStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: { ideal: true },
          noiseSuppression: { ideal: true },
          autoGainControl: { ideal: true },
          channelCount: { ideal: 1 },
        },
      });
    } catch (constraintErr) {
      const name = constraintErr instanceof Error ? constraintErr.name : '';
      if (name !== 'OverconstrainedError' && name !== 'TypeError') throw constraintErr;
      rawStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    }
    const micTrack = rawStream.getAudioTracks()[0];
    if (!micTrack) {
      rawStream.getTracks().forEach((track) => track.stop());
      throw new Error('Perangkat tidak mengirim track audio.');
    }
    if (micTrack.getSettings().echoCancellation === false) {
      try {
        await micTrack.applyConstraints({ echoCancellation: { exact: true } });
      } catch {
        rawStream.getTracks().forEach((track) => track.stop());
        throw new Error('Peredam gema tidak tersedia. Gunakan headset atau aktifkan echo cancellation di perangkat agar mic tidak berdengung.');
      }
      if (micTrack.getSettings().echoCancellation === false) {
        rawStream.getTracks().forEach((track) => track.stop());
        throw new Error('Peredam gema tidak tersedia. Gunakan headset atau aktifkan echo cancellation di perangkat agar mic tidak berdengung.');
      }
    }
    micTrack.contentHint = 'speech';
    cleanMic = await createCleanMicStream(rawStream);
    state.micOn = true;
    trackMyPresence();
    sendSignal('pub_speaker_join', { userId: getPeerId(), nickname: myNickname });
    const listeningPeers = new Set([
      ...peerConnections.keys(),
      ...state.onlineUsers.filter((user) => user.userId !== getPeerId() && user.speakerOn).map((user) => user.userId),
    ]);
    listeningPeers.forEach((remoteId) => void sendOfferTo(remoteId));
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      state.error = 'Izin mikrofon ditolak browser. Izinkan di pengaturan situs lalu coba lagi.';
    } else if (name === 'NotFoundError') {
      state.error = 'Perangkat mikrofon tidak ditemukan.';
    } else if (err instanceof Error && /peredam gema/i.test(err.message)) {
      state.error = err.message;
    } else {
      state.error = 'Gagal membuka mic public.';
    }
  } finally {
    state.micLoading = false;
    notifyState();
  }
}

/** Captures the current browser tab/system audio after an explicit user gesture. */
export async function togglePublicMusicShare(): Promise<void> {
  state.error = '';
  if (sharedAudioStream) {
    const stoppedTracks = [...sharedAudioTracks];
    sharedAudioStream.getTracks().forEach((track) => track.stop());
    sharedAudioStream = null;
    sharedAudioTracks.clear();
    releaseAudioShareRoute('public');
    state.musicSharingOn = false;
    peerConnections.forEach((pc, remoteId) => {
      pc.getSenders().filter((sender) => sender.track && stoppedTracks.some((track) => track.id === sender.track?.id)).forEach((sender) => pc.removeTrack(sender));
      if (state.micOn) void sendOfferTo(remoteId);
    });
    if (!state.micOn) sendSignal('pub_speaker_leave', { userId: getPeerId() });
    trackMyPresence();
    notifyState();
    return;
  }
  if (!navigator.mediaDevices?.getDisplayMedia) {
    state.error = 'Browser tidak mendukung berbagi audio tab. Gunakan Chrome atau Edge terbaru.';
    notifyState();
    return;
  }
  if (!claimAudioShareRoute('public')) {
    state.error = 'Audio sedang dibagikan ke Sound Room. Hentikan pembagian Room dulu untuk memakai Sound Public.';
    notifyState();
    return;
  }
  try {
    const captured = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    captured.getVideoTracks().forEach((track) => track.stop());
    const audioTracks = captured.getAudioTracks();
    if (!audioTracks.length) {
      captured.getTracks().forEach((track) => track.stop());
      releaseAudioShareRoute('public');
      state.error = 'Pilih tab YouTube dan aktifkan “Bagikan audio tab” pada dialog browser.';
      notifyState();
      return;
    }
    sharedAudioStream = new MediaStream(audioTracks);
    audioTracks.forEach((track) => sharedAudioTracks.add(track));
    state.musicSharingOn = true;
    audioTracks[0].addEventListener('ended', () => {
      const endedTracks = [...sharedAudioTracks];
      sharedAudioStream = null;
      sharedAudioTracks.clear();
      releaseAudioShareRoute('public');
      state.musicSharingOn = false;
      peerConnections.forEach((pc, remoteId) => {
        pc.getSenders().filter((sender) => sender.track && endedTracks.some((track) => track.id === sender.track?.id)).forEach((sender) => pc.removeTrack(sender));
        if (state.micOn) void sendOfferTo(remoteId);
      });
      if (!state.micOn) sendSignal('pub_speaker_leave', { userId: getPeerId() });
      trackMyPresence();
      notifyState();
    }, { once: true });
    trackMyPresence();
    sendSignal('pub_speaker_join', { userId: getPeerId(), nickname: myNickname });
    peerConnections.forEach((_pc, remoteId) => void sendOfferTo(remoteId));
  } catch (err) {
    releaseAudioShareRoute('public');
    const name = err instanceof Error ? err.name : '';
    state.error = name === 'NotAllowedError' ? 'Berbagi audio dibatalkan.' : 'Gagal mengambil audio tab.';
  }
  notifyState();
}

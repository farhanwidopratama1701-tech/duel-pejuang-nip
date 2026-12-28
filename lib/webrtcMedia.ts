'use client';

import { getAudioIceServers } from './audioRtc';

export const DEFAULT_RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  iceCandidatePoolSize: 2,
};

/**
 * Deterministic glare tie-breaker: when both devices negotiate at the same time
 * (e.g. laptop + HP both have mic ON), the polite peer rolls back instead of
 * tearing down the connection.
 */
export function isPolitePeer(myId: string, remoteId: string): boolean {
  return myId.localeCompare(remoteId) < 0;
}

/**
 * Mobile networks briefly enter 'disconnected' during Wi-Fi/cellular jitter or
 * screen wake. Only treat 'failed' and 'closed' as fatal.
 */
export function isFatalConnectionState(state: RTCPeerConnectionState): boolean {
  return state === 'failed' || state === 'closed';
}

export async function applyTurnRelayConfig(pc: RTCPeerConnection): Promise<boolean> {
  if (pc.signalingState === 'closed') return false;
  const iceServers = await getAudioIceServers();
  if (!iceServers?.length || (pc.signalingState as RTCSignalingState) === 'closed') return false;
  try {
    pc.setConfiguration({ ...DEFAULT_RTC_CONFIG, iceServers });
    return true;
  } catch {
    return false;
  }
}

export async function queueOrAddIceCandidate(
  pc: RTCPeerConnection | undefined,
  pendingMap: Map<string, RTCIceCandidateInit[]>,
  peerId: string,
  candidate: RTCIceCandidateInit
): Promise<boolean> {
  if (!pc || !pc.remoteDescription || pc.signalingState === 'closed') {
    const list = pendingMap.get(peerId) ?? [];
    list.push(candidate);
    if (list.length > 64) list.shift();
    pendingMap.set(peerId, list);
    return false;
  }
  try {
    await pc.addIceCandidate(new RTCIceCandidate(candidate));
    return true;
  } catch {
    return false;
  }
}

export async function flushIceCandidates(
  pc: RTCPeerConnection,
  pendingMap: Map<string, RTCIceCandidateInit[]>,
  peerId: string
): Promise<number> {
  const list = pendingMap.get(peerId);
  if (!list?.length) return 0;
  pendingMap.delete(peerId);
  let applied = 0;
  for (const candidate of list) {
    if (pc.signalingState === 'closed') break;
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
      applied += 1;
    } catch {
      // Ignore stale candidate from a superseded negotiation.
    }
  }
  return applied;
}

export interface AcquiredMicStream {
  stream: MediaStream;
  track: MediaStreamTrack;
  echoCancellationActive: boolean;
  headsetWarning?: string;
}

/**
 * Shared microphone capture for both Room and Public audio (laptop + HP).
 * Applies echoCancellation, noiseSuppression, and autoGainControl.
 * Unlike the old strict guard, does NOT hard-block mobile devices that report
 * echoCancellation as unspecified/false — instead returns a headset warning.
 */
export async function acquireMicStream(): Promise<AcquiredMicStream> {
  if (typeof window === 'undefined' || !window.isSecureContext) {
    throw new Error('Mikrofon memerlukan koneksi aman HTTPS.');
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Browser ini tidak mendukung akses mikrofon.');
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: { ideal: true },
        noiseSuppression: { ideal: true },
        autoGainControl: { ideal: true },
        channelCount: { ideal: 1 },
      },
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name !== 'OverconstrainedError' && name !== 'TypeError') throw err;
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  }

  const track = stream.getAudioTracks()[0];
  if (!track) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('Perangkat tidak mengirim track audio.');
  }
  track.contentHint = 'speech';

  let ecActive = track.getSettings?.().echoCancellation !== false;
  if (!ecActive && typeof track.applyConstraints === 'function') {
    try {
      await track.applyConstraints({ echoCancellation: true, noiseSuppression: true, autoGainControl: true });
      ecActive = track.getSettings?.().echoCancellation !== false;
    } catch {
      // Keep mic usable on mobile/headset devices while warning the user.
      ecActive = false;
    }
  }

  return {
    stream,
    track,
    echoCancellationActive: ecActive,
    headsetWarning: ecActive
      ? undefined
      : 'Peredam gema perangkat tidak aktif. Gunakan headset agar suara tidak berdengung/ngingting.',
  };
}

export function describeMicError(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Izin mikrofon ditolak browser. Izinkan Mikrofon di pengaturan situs lalu coba lagi.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Perangkat mikrofon tidak ditemukan.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Mikrofon sedang digunakan aplikasi lain (mis. Meet/Zoom/WhatsApp). Tutup lalu coba lagi.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Gagal membuka mikrofon.';
}

export async function attachTrackToPeer(
  pc: RTCPeerConnection,
  track: MediaStreamTrack,
  stream: MediaStream
): Promise<boolean> {
  if (pc.signalingState === 'closed' || track.readyState === 'ended') return false;
  const senders = pc.getSenders();
  if (senders.some((s) => s.track?.id === track.id)) return false;

  const reusable = pc
    .getTransceivers()
    .find((t) => t.receiver.track?.kind === track.kind && (!t.sender.track || t.sender.track.readyState === 'ended'));

  if (reusable) {
    reusable.direction = 'sendrecv';
    try {
      await reusable.sender.replaceTrack(track);
      if (typeof reusable.sender.setStreams === 'function') {
        reusable.sender.setStreams(stream);
      }
      return true;
    } catch {
      pc.addTrack(track, stream);
      return true;
    }
  }

  pc.addTrack(track, stream);
  return true;
}

export async function removeSpecificTracksFromPeer(
  pc: RTCPeerConnection,
  trackIds: ReadonlySet<string>
): Promise<boolean> {
  if (pc.signalingState === 'closed' || trackIds.size === 0) return false;
  let changed = false;
  for (const sender of pc.getSenders()) {
    if (sender.track && trackIds.has(sender.track.id)) {
      try {
        await sender.replaceTrack(null);
        changed = true;
      } catch {
        try {
          pc.removeTrack(sender);
          changed = true;
        } catch {
          // ignore
        }
      }
    }
  }
  return changed;
}

export async function attachAndPlayRemoteAudio(
  el: HTMLAudioElement,
  stream: MediaStream,
  shouldUnmute: boolean
): Promise<'playing' | 'autoplay_blocked'> {
  if (el.srcObject !== stream) {
    el.srcObject = stream;
  }
  el.autoplay = true;
  el.setAttribute('playsinline', 'true');
  el.volume = 0.85;
  el.muted = !shouldUnmute;

  try {
    await el.play();
    return 'playing';
  } catch {
    if (shouldUnmute) {
      // Retry muted so mobile browsers keep the decoded media pipeline warm until tap.
      el.muted = true;
      try {
        await el.play();
      } catch {
        // ignore
      }
      return 'autoplay_blocked';
    }
    return 'autoplay_blocked';
  }
}

export async function attachAndPlayRemoteVideo(
  el: HTMLVideoElement,
  stream: MediaStream | null
): Promise<boolean> {
  if (el.srcObject !== stream) {
    el.srcObject = stream;
  }
  if (!stream) return false;
  // Screen-share video is always muted; audio travels on the separate room audio pipeline
  // to prevent mobile autoplay blocks and double-audio feedback.
  el.muted = true;
  el.playsInline = true;
  el.autoplay = true;
  try {
    await el.play();
    return true;
  } catch {
    return false;
  }
}

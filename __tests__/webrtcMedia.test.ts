import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_RTC_CONFIG,
  describeMicError,
  flushIceCandidates,
  isFatalConnectionState,
  isPolitePeer,
  queueOrAddIceCandidate,
  removeSpecificTracksFromPeer,
} from '../lib/webrtcMedia';

describe('webrtcMedia shared pipeline helpers', () => {
  it('exposes a baseline STUN config with candidate pooling', () => {
    expect(DEFAULT_RTC_CONFIG.iceServers?.length).toBeGreaterThan(0);
    expect(DEFAULT_RTC_CONFIG.iceCandidatePoolSize).toBe(2);
  });

  it('deterministically picks exactly one polite peer for glare resolution', () => {
    expect(isPolitePeer('device-a', 'device-b')).toBe(true);
    expect(isPolitePeer('device-b', 'device-a')).toBe(false);
    expect(isPolitePeer('hp-123', 'laptop-999')).toBe(true);
    expect(isPolitePeer('laptop-999', 'hp-123')).toBe(false);
  });

  it('treats transient disconnected state as non-fatal for mobile networks', () => {
    expect(isFatalConnectionState('new')).toBe(false);
    expect(isFatalConnectionState('connecting')).toBe(false);
    expect(isFatalConnectionState('connected')).toBe(false);
    expect(isFatalConnectionState('disconnected')).toBe(false);
    expect(isFatalConnectionState('failed')).toBe(true);
    expect(isFatalConnectionState('closed')).toBe(true);
  });

  it('queues ICE candidates until remoteDescription exists, then flushes in order', async () => {
    const origIce = globalThis.RTCIceCandidate;
    // Minimal stub for Node test environment
    globalThis.RTCIceCandidate = class {
      candidate: string;
      constructor(init: RTCIceCandidateInit) {
        this.candidate = init.candidate ?? '';
      }
    } as unknown as typeof RTCIceCandidate;

    try {
      const pending = new Map<string, RTCIceCandidateInit[]>();
      const added: string[] = [];
      const pcBefore = {
        remoteDescription: null,
        signalingState: 'have-remote-offer',
        addIceCandidate: vi.fn(async (c: { candidate: string }) => {
          added.push(c.candidate);
        }),
      } as unknown as RTCPeerConnection;

      const queued1 = await queueOrAddIceCandidate(pcBefore, pending, 'peer-1', { candidate: 'cand-1' });
      const queued2 = await queueOrAddIceCandidate(pcBefore, pending, 'peer-1', { candidate: 'cand-2' });
      expect(queued1).toBe(false);
      expect(queued2).toBe(false);
      expect(pending.get('peer-1')).toHaveLength(2);
      expect(added).toEqual([]);

      const pcReady = {
        remoteDescription: { type: 'offer', sdp: 'v=0' },
        signalingState: 'stable',
        addIceCandidate: vi.fn(async (c: { candidate: string }) => {
          added.push(c.candidate);
        }),
      } as unknown as RTCPeerConnection;

      const applied = await flushIceCandidates(pcReady, pending, 'peer-1');
      expect(applied).toBe(2);
      expect(added).toEqual(['cand-1', 'cand-2']);
      expect(pending.has('peer-1')).toBe(false);

      const direct = await queueOrAddIceCandidate(pcReady, pending, 'peer-1', { candidate: 'cand-3' });
      expect(direct).toBe(true);
      expect(added).toEqual(['cand-1', 'cand-2', 'cand-3']);
    } finally {
      globalThis.RTCIceCandidate = origIce;
    }
  });

  it('removes only matching track IDs so muting mic keeps shared music alive', async () => {
    const micSender = {
      track: { id: 'mic-1' },
      replaceTrack: vi.fn(async () => undefined),
    };
    const musicSender = {
      track: { id: 'music-1' },
      replaceTrack: vi.fn(async () => undefined),
    };
    const pc = {
      signalingState: 'stable',
      getSenders: () => [micSender, musicSender],
      removeTrack: vi.fn(),
    } as unknown as RTCPeerConnection;

    const changed = await removeSpecificTracksFromPeer(pc, new Set(['mic-1']));
    expect(changed).toBe(true);
    expect(micSender.replaceTrack).toHaveBeenCalledWith(null);
    expect(musicSender.replaceTrack).not.toHaveBeenCalled();
  });

  it('maps microphone errors to clear Indonesian messages', () => {
    const denied = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
    const missing = Object.assign(new Error('No mic'), { name: 'NotFoundError' });
    const busy = Object.assign(new Error('Busy'), { name: 'NotReadableError' });

    expect(describeMicError(denied)).toContain('Izin mikrofon ditolak');
    expect(describeMicError(missing)).toContain('tidak ditemukan');
    expect(describeMicError(busy)).toContain('digunakan aplikasi lain');
  });
});

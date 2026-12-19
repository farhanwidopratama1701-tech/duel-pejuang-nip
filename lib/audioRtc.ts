'use client';

let cachedIceServers: RTCIceServer[] | null = null;
let cachedAt = 0;
let request: Promise<RTCIceServer[] | null> | null = null;

/** Gets short-lived TURN ICE servers from the app backend; provider keys stay server-side. */
export function getAudioIceServers(): Promise<RTCIceServer[] | null> {
  if (cachedIceServers && Date.now() - cachedAt < 50 * 60_000) {
    return Promise.resolve(cachedIceServers);
  }
  if (request) return request;

  request = fetch('/api/public-audio/ice-servers', { cache: 'no-store' })
    .then(async (response) => {
      const payload = (await response.json()) as {
        iceServers?: RTCIceServer[];
        error?: string;
      };
      if (!response.ok || !Array.isArray(payload.iceServers) || payload.iceServers.length === 0) {
        throw new Error(payload.error || 'Relay audio belum tersedia.');
      }
      cachedIceServers = payload.iceServers;
      cachedAt = Date.now();
      return cachedIceServers;
    })
    .catch(() => null)
    .finally(() => {
      request = null;
    });

  return request;
}

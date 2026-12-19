'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Headphones,
  Loader2,
  Mic,
  MicOff,
  Minimize2,
  Music2,
  Pause,
  Play,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  broadcastPublicMusic,
  clearMySharedMusic,
  ensurePublicPresence,
  getMyPublicPeerId,
  getPublicAudioState,
  setMyPlayingTitle,
  subscribePublicAudioState,
  subscribePublicMusic,
  subscribePublicMusicRequest,
  togglePublicMic,
  togglePublicSpeaker,
  type PublicAudioState,
} from '@/lib/publicAudio';

interface SavedTrack {
  videoId: string;
  title: string;
  author: string;
  thumbnail: string;
  url: string;
}

interface StoredMusicState {
  currentTrack: SavedTrack | null;
  recentTracks: SavedTrack[];
  volume: number;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  loadVideoById: (
    videoIdOrOpts: string | { videoId: string; startSeconds?: number }
  ) => void;
  cueVideoById: (
    videoIdOrOpts: string | { videoId: string; startSeconds?: number }
  ) => void;
  getCurrentTime?: () => number;
  seekTo?: (seconds: number, allowSeekAhead?: boolean) => void;
  destroy: () => void;
  getPlayerState?: () => number;
}

interface YTWindow extends Window {
  YT?: {
    Player: new (
      el: HTMLElement | string,
      opts: {
        videoId?: string;
        width?: string | number;
        height?: string | number;
        playerVars?: Record<string, string | number>;
        events?: {
          onReady?: () => void;
          onStateChange?: (e: { data: number }) => void;
          onError?: (e: { data: number }) => void;
        };
      }
    ) => YTPlayerInstance;
  };
  onYouTubeIframeAPIReady?: () => void;
}

const STORAGE_KEY = 'dpn_music_player_v1';

export function extractYouTubeVideoId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;

  try {
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0] ?? '';
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host.endsWith('youtube.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (markerIdx >= 0 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

function readStoredMusicState(): StoredMusicState {
  if (typeof window === 'undefined') {
    return { currentTrack: null, recentTracks: [], volume: 65 };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { currentTrack: null, recentTracks: [], volume: 65 };
    const parsed = JSON.parse(raw) as Partial<StoredMusicState>;
    return {
      currentTrack: parsed.currentTrack?.videoId ? parsed.currentTrack : null,
      recentTracks: Array.isArray(parsed.recentTracks) ? parsed.recentTracks.slice(0, 6) : [],
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(100, parsed.volume)) : 65,
    };
  } catch {
    return { currentTrack: null, recentTracks: [], volume: 65 };
  }
}

function writeStoredMusicState(state: StoredMusicState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  const win = window as YTWindow;
  if (win.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      resolve();
    };
    if (!document.getElementById('dpn-youtube-iframe-api')) {
      const script = document.createElement('script');
      script.id = 'dpn-youtube-iframe-api';
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  });
  return ytApiPromise;
}

async function fetchYouTubeMeta(videoId: string): Promise<SavedTrack> {
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const fallback: SavedTrack = {
    videoId,
    title: `Video YouTube (${videoId})`,
    author: 'YouTube',
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    url: canonicalUrl,
  };
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
      html?: string;
    };
    const htmlTitleMatch = data.html?.match(/title="([^"]+)"/i);
    const resolvedTitle = data.title?.trim() || htmlTitleMatch?.[1]?.trim() || fallback.title;
    return {
      videoId,
      title: resolvedTitle,
      author: data.author_name?.trim() || fallback.author,
      thumbnail: data.thumbnail_url || fallback.thumbnail,
      url: canonicalUrl,
    };
  } catch {
    return fallback;
  }
}

interface FloatingMusicPlayerProps {
  fullscreen?: boolean;
  nickname?: string;
}

export default function FloatingMusicPlayer({ fullscreen = false, nickname = 'Pejuang' }: FloatingMusicPlayerProps) {
  const [expanded, setExpanded] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [currentTrack, setCurrentTrack] = useState<SavedTrack | null>(null);
  const [recentTracks, setRecentTracks] = useState<SavedTrack[]>([]);
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(65);
  const [muted, setMuted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sharedByLabel, setSharedByLabel] = useState('');
  const [playerReady, setPlayerReady] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [showOnline, setShowOnline] = useState(false);
  const [pubAudio, setPubAudio] = useState<PublicAudioState>(() => getPublicAudioState());

  const iframeHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const pendingVideoRef = useRef<{ videoId: string; autoplay: boolean; startSeconds?: number } | null>(null);
  const playerReadyRef = useRef(false);
  const currentTrackRef = useRef<SavedTrack | null>(null);
  const isPlayingRef = useRef(false);
  const isListenerModeRef = useRef(false);

  useEffect(() => {
    playerReadyRef.current = playerReady;
  }, [playerReady]);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Auto-join global online presence so everyone can see who is online realtime
  useEffect(() => {
    ensurePublicPresence(nickname || 'Pejuang');
    return subscribePublicAudioState(setPubAudio);
  }, [nickname]);

  // Hydrate saved state on mount
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const saved = readStoredMusicState();
      setCurrentTrack(saved.currentTrack);
      setRecentTracks(saved.recentTracks);
      setVolume(saved.volume);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Allow header Musik YT button to toggle the floating panel
  useEffect(() => {
    const onToggle = () => setExpanded((prev) => !prev);
    window.addEventListener('dpn-toggle-yt-music', onToggle);
    return () => window.removeEventListener('dpn-toggle-yt-music', onToggle);
  }, []);

  // Listen for music shared over Sound Public (no mic required!) — syncs live timestamp!
  useEffect(() => {
    return subscribePublicMusic((payload) => {
      const track: SavedTrack = {
        videoId: payload.videoId,
        title: payload.title,
        author: payload.author,
        thumbnail: payload.thumbnail,
        url: `https://www.youtube.com/watch?v=${payload.videoId}`,
      };
      const elapsed =
        payload.updatedAt && payload.isPlaying
          ? Math.max(0, (Date.now() - payload.updatedAt) / 1000)
          : 0;
      const targetSeconds = Math.max(0, (payload.currentTime ?? 0) + elapsed);

      isListenerModeRef.current = true;
      setErrorMsg('');
      setSharedByLabel(`Dari ${payload.senderName} (Sound Public)`);
      const sameVideo = currentTrackRef.current?.videoId === track.videoId;
      setCurrentTrack(track);
      setRecentTracks((prev) => {
        const filtered = prev.filter((item) => item.videoId !== track.videoId);
        return [track, ...filtered].slice(0, 6);
      });
      const p = playerRef.current;
      if (p && playerReadyRef.current) {
        if (!payload.isPlaying) {
          p.pauseVideo();
        } else if (sameVideo) {
          const cur = p.getCurrentTime?.() ?? 0;
          if (Math.abs(cur - targetSeconds) > 3.5) {
            p.seekTo?.(targetSeconds, true);
          }
          p.playVideo();
        } else {
          p.loadVideoById({ videoId: track.videoId, startSeconds: Math.floor(targetSeconds) });
        }
      } else {
        pendingVideoRef.current = {
          videoId: track.videoId,
          autoplay: payload.isPlaying,
          startSeconds: Math.floor(targetSeconds),
        };
      }
    });
  }, []);

  // Re-broadcast active track + live timestamp when a new listener turns on Sound Public later
  useEffect(() => {
    return subscribePublicMusicRequest(() => {
      const track = currentTrackRef.current;
      if (!track || !isPlayingRef.current || isListenerModeRef.current) return;
      broadcastPublicMusic(
        {
          videoId: track.videoId,
          title: track.title,
          author: track.author,
          thumbnail: track.thumbnail,
          isPlaying: true,
          currentTime: playerRef.current?.getCurrentTime?.() ?? 0,
        },
        nickname || 'Pejuang'
      );
    });
  }, [nickname]);

  // Keep shared playback timestamp fresh every 5s while acting as the host DJ
  useEffect(() => {
    if (!isPlaying || !currentTrack || sharedByLabel) return;
    const timer = window.setInterval(() => {
      const track = currentTrackRef.current;
      if (!track || !isPlayingRef.current || isListenerModeRef.current) return;
      broadcastPublicMusic(
        {
          videoId: track.videoId,
          title: track.title,
          author: track.author,
          thumbnail: track.thumbnail,
          isPlaying: true,
          currentTime: playerRef.current?.getCurrentTime?.() ?? 0,
        },
        nickname || 'Pejuang'
      );
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isPlaying, currentTrack, sharedByLabel, nickname]);

  // Persist changes
  useEffect(() => {
    if (!hydrated) return;
    writeStoredMusicState({ currentTrack, recentTracks, volume });
  }, [currentTrack, recentTracks, volume, hydrated]);

  // Mount YouTube IFrame Player once a track exists
  useEffect(() => {
    if (!currentTrack || playerRef.current || !iframeHostRef.current) return;
    let cancelled = false;
    const initialVideoId = currentTrack.videoId;

    void loadYouTubeIframeApi().then(() => {
      if (cancelled || !iframeHostRef.current || playerRef.current) return;
      const win = window as YTWindow;
      if (!win.YT?.Player) return;

      playerRef.current = new win.YT.Player(iframeHostRef.current, {
        videoId: initialVideoId,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: pendingVideoRef.current?.autoplay ? 1 : 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            setPlayerReady(true);
            playerRef.current?.setVolume(muted ? 0 : volume);
            if (pendingVideoRef.current) {
              const { videoId, autoplay, startSeconds } = pendingVideoRef.current;
              pendingVideoRef.current = null;
              const opts = { videoId, startSeconds: startSeconds ?? 0 };
              if (autoplay) {
                playerRef.current?.loadVideoById(opts);
              } else {
                playerRef.current?.cueVideoById(opts);
              }
            }
          },
          onStateChange: (e) => {
            // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
            if (e.data === 1) {
              setIsPlaying(true);
              setErrorMsg('');
              const active = currentTrackRef.current;
              if (active && !isListenerModeRef.current) {
                setMyPlayingTitle(active.title);
                broadcastPublicMusic(
                  {
                    videoId: active.videoId,
                    title: active.title,
                    author: active.author,
                    thumbnail: active.thumbnail,
                    isPlaying: true,
                    currentTime: playerRef.current?.getCurrentTime?.() ?? 0,
                  },
                  nickname || 'Pejuang'
                );
              }
            } else if (e.data === 2 || e.data === 0) {
              setIsPlaying(false);
              if (!isListenerModeRef.current) {
                setMyPlayingTitle('');
                clearMySharedMusic();
              }
            }
          },
          onError: (e) => {
            setIsPlaying(false);
            if (e.data === 101 || e.data === 150) {
              setErrorMsg('Video ini tidak mengizinkan diputar di luar YouTube. Coba link lain ya.');
            } else if (e.data === 100) {
              setErrorMsg('Video tidak ditemukan atau bersifat privat.');
            } else {
              setErrorMsg('Gagal memutar video YouTube. Periksa link lalu coba lagi.');
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.videoId]);

  // Sync volume & mute
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !playerReady) return;
    if (muted || volume === 0) {
      p.mute();
    } else {
      p.unMute();
      p.setVolume(volume);
    }
  }, [volume, muted, playerReady]);

  const handleLoadTrack = useCallback(
    async (input: string) => {
      const videoId = extractYouTubeVideoId(input);
      if (!videoId) {
        setErrorMsg('Link YouTube tidak valid. Contoh: https://youtu.be/... atau youtube.com/watch?v=...');
        return;
      }
      setErrorMsg('');
      setIsLoadingMeta(true);
      const track = await fetchYouTubeMeta(videoId);
      setIsLoadingMeta(false);

      isListenerModeRef.current = false;
      setCurrentTrack(track);
      setSharedByLabel('');
      setRecentTracks((prev) => {
        const filtered = prev.filter((item) => item.videoId !== track.videoId);
        return [track, ...filtered].slice(0, 6);
      });
      setUrlInput('');

      if (playerRef.current && playerReady) {
        playerRef.current.loadVideoById(track.videoId);
      } else {
        pendingVideoRef.current = { videoId: track.videoId, autoplay: true, startSeconds: 0 };
      }

      broadcastPublicMusic(
        {
          videoId: track.videoId,
          title: track.title,
          author: track.author,
          thumbnail: track.thumbnail,
          isPlaying: true,
          currentTime: 0,
        },
        nickname || 'Pejuang'
      );
    },
    [nickname, playerReady]
  );

  const tuneInToSharedUser = useCallback(
    (u: PublicAudioState['onlineUsers'][number]) => {
      const st = u.sharedTrack;
      if (!st?.videoId) return;
      const elapsed = st.isPlaying && st.updatedAt ? Math.max(0, (Date.now() - st.updatedAt) / 1000) : 0;
      const targetSeconds = Math.max(0, (st.currentTime ?? 0) + elapsed);
      const track: SavedTrack = {
        videoId: st.videoId,
        title: st.title,
        author: st.author,
        thumbnail: st.thumbnail,
        url: `https://www.youtube.com/watch?v=${st.videoId}`,
      };
      isListenerModeRef.current = true;
      setErrorMsg('');
      setSharedByLabel(`Dari ${u.nickname} (Sound Public)`);
      const sameVideo = currentTrackRef.current?.videoId === track.videoId;
      setCurrentTrack(track);
      setRecentTracks((prev) => {
        const filtered = prev.filter((item) => item.videoId !== track.videoId);
        return [track, ...filtered].slice(0, 6);
      });
      const p = playerRef.current;
      if (p && playerReadyRef.current) {
        if (sameVideo) {
          p.seekTo?.(targetSeconds, true);
          p.playVideo();
        } else {
          p.loadVideoById({ videoId: track.videoId, startSeconds: Math.floor(targetSeconds) });
        }
      } else {
        pendingVideoRef.current = {
          videoId: track.videoId,
          autoplay: true,
          startSeconds: Math.floor(targetSeconds),
        };
      }
    },
    []
  );

  const togglePlayPause = () => {
    const p = playerRef.current;
    if (!p || !currentTrack) return;
    const nextPlaying = !isPlaying;
    if (isPlaying) {
      p.pauseVideo();
      if (!isListenerModeRef.current) {
        clearMySharedMusic();
      }
    } else {
      setErrorMsg('');
      p.playVideo();
    }
    if (!isListenerModeRef.current) {
      broadcastPublicMusic(
        {
          videoId: currentTrack.videoId,
          title: currentTrack.title,
          author: currentTrack.author,
          thumbnail: currentTrack.thumbnail,
          isPlaying: nextPlaying,
          currentTime: p.getCurrentTime?.() ?? 0,
        },
        nickname || 'Pejuang'
      );
    }
  };

  const handleStopAndClear = () => {
    try {
      playerRef.current?.pauseVideo();
      playerRef.current?.destroy();
    } catch {
      // ignore
    }
    playerRef.current = null;
    setPlayerReady(false);
    setIsPlaying(false);
    setCurrentTrack(null);
    setSharedByLabel('');
    clearMySharedMusic();
    setErrorMsg('');
  };

  const bottomOffsetClass = fullscreen
    ? 'bottom-[calc(7rem+env(safe-area-inset-bottom))] lg:bottom-5'
    : 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5';

  return (
    <div
      className={`fixed left-4 ${
        fullscreen ? 'lg:left-5' : 'lg:left-[17rem]'
      } ${bottomOffsetClass} z-40 flex flex-col items-start gap-2 max-w-[calc(100vw-2rem)]`}
    >
      {/* Keep YouTube player mounted so music never stops when navigating or minimizing */}
      <div
        className={`w-[320px] sm:w-[356px] max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-[24px] border border-line bg-surface shadow-2xl shadow-slate-950/20 ${
          expanded ? 'block' : 'pointer-events-none fixed -left-[9999px] top-0 opacity-0 w-px h-px overflow-hidden'
        }`}
        aria-hidden={!expanded}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-inverse text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Music2 className="w-4 h-4 text-secondary flex-shrink-0" />
            <span className="font-display font-bold text-sm truncate">Musik Belajar</span>
            {isPlaying && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 text-[10px] font-bold">
                Live
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Perkecil pemutar musik"
              className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            {currentTrack && (
              <button
                type="button"
                onClick={handleStopAndClear}
                aria-label="Hentikan dan hapus lagu aktif"
                className="w-7 h-7 rounded-lg hover:bg-rose-500/30 text-rose-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-3.5 flex flex-col gap-3">
          {/* Paste URL form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleLoadTrack(urlInput);
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste link YouTube di sini..."
              className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 rounded-xl border border-line bg-surface-2/60 text-xs text-ink placeholder:text-ink-2 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={isLoadingMeta || !urlInput.trim()}
              className="min-h-[38px] px-3 rounded-xl bg-primary hover:bg-inverse disabled:opacity-50 text-on-primary font-display font-bold text-xs flex items-center gap-1 cursor-pointer flex-shrink-0"
            >
              {isLoadingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Putar'}
            </button>
          </form>

          {errorMsg && (
            <p className="text-[11px] font-semibold text-danger bg-danger-soft border border-danger/25 rounded-xl px-2.5 py-1.5 leading-snug">
              {errorMsg}
            </p>
          )}

          {sharedByLabel && !isPlaying && (
            <p className="text-[11px] font-semibold text-on-primary-soft bg-primary-soft border border-primary/25 rounded-xl px-2.5 py-1.5 leading-snug">
              Lagu masuk dari Sound Public. Jika belum berbunyi di HP, tekan tombol <strong>Putar</strong>.
            </p>
          )}

          {/* Embedded YouTube Player (required by YouTube ToS) */}
          {currentTrack && (
            <div className="flex flex-col gap-2">
              <div className="w-full aspect-video rounded-xl overflow-hidden bg-slate-950 border border-line">
                <div ref={iframeHostRef} className="w-full h-full" />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-xs text-ink truncate">
                    {currentTrack.title}
                  </p>
                  <p className="text-[11px] text-ink-2 truncate">
                    {sharedByLabel ? `${currentTrack.author} · ${sharedByLabel}` : currentTrack.author}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Jeda musik' : 'Putar musik'}
                  className="w-9 h-9 rounded-full bg-primary hover:bg-inverse text-on-primary flex items-center justify-center flex-shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
              </div>

              {/* Volume */}
              <div className="flex items-center gap-2 pt-1 border-t border-line/70">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Nyalakan suara musik' : 'Bisukan musik'}
                  className="text-ink-2 hover:text-ink cursor-pointer"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setVolume(next);
                    if (next > 0 && muted) setMuted(false);
                  }}
                  aria-label="Volume musik"
                  className="flex-1 h-1.5 accent-primary cursor-pointer"
                />
                <span className="text-[10px] font-mono text-ink-2 w-8 text-right tabular-nums">
                  {muted ? 0 : volume}%
                </span>
              </div>
            </div>
          )}

          {/* Recent Tracks */}
          {recentTracks.length > 0 && (
            <div className="flex flex-col gap-1.5 pt-1 border-t border-line/70">
              <p className="text-[10px] font-bold uppercase tracking-wider text-ink-2">
                Riwayat Lagu
              </p>
              <div className="max-h-28 overflow-y-auto flex flex-col gap-1">
                {recentTracks.map((track) => {
                  const active = currentTrack?.videoId === track.videoId;
                  return (
                    <div
                      key={track.videoId}
                      className={`flex items-center gap-2 rounded-xl px-2 py-1.5 border transition-colors ${
                        active
                          ? 'bg-primary-soft border-primary/25'
                          : 'bg-surface-2/50 border-transparent hover:border-line'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleLoadTrack(track.videoId)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-[11px] font-bold text-ink truncate">{track.title}</p>
                        <p className="text-[10px] text-ink-2 truncate">{track.author}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRecentTracks((prev) => prev.filter((x) => x.videoId !== track.videoId))
                        }
                        aria-label={`Hapus ${track.title}`}
                        className="p-1 rounded-lg text-ink-2 hover:text-danger cursor-pointer flex-shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!currentTrack && recentTracks.length === 0 && (
            <p className="text-[11px] text-ink-2 leading-relaxed">
              Salin link lagu/lofi dari YouTube lalu tempel di atas. Judul otomatis terdeteksi dan suara
              tetap jalan saat kamu pindah halaman atau masuk Teman &amp; Ruang.
            </p>
          )}

          {/* Public Audio & Realtime Online Users */}
          <div className="flex flex-col gap-2 pt-2 border-t border-line/70">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                {pubAudio.onlineUsers.length} Online Realtime
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => togglePublicSpeaker(nickname || 'Pejuang')}
                  aria-pressed={pubAudio.speakerOn}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer border transition-colors ${
                    pubAudio.speakerOn
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-surface-2 border-line text-ink-2 hover:text-ink'
                  }`}
                >
                  <Headphones className="w-3 h-3" />
                  Sound
                </button>
                <button
                  type="button"
                  disabled={pubAudio.micLoading}
                  onClick={() => void togglePublicMic(nickname || 'Pejuang')}
                  aria-pressed={pubAudio.micOn}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer border transition-colors disabled:opacity-60 ${
                    pubAudio.micOn
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-surface-2 border-line text-ink-2 hover:text-ink'
                  }`}
                >
                  {pubAudio.micLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : pubAudio.micOn ? (
                    <Mic className="w-3 h-3" />
                  ) : (
                    <MicOff className="w-3 h-3" />
                  )}
                  Mic
                </button>
              </div>
            </div>

            {pubAudio.error && (
              <p className="text-[10px] font-semibold text-danger bg-danger-soft border border-danger/20 rounded-lg px-2 py-1">
                {pubAudio.error}
              </p>
            )}

            {pubAudio.onlineUsers.length > 0 && (
              <div className="max-h-24 overflow-y-auto flex flex-col gap-1">
                {pubAudio.onlineUsers.map((u) => {
                  const isMe = u.userId === getMyPublicPeerId();
                  return (
                    <div
                      key={u.userId}
                      className="flex items-center justify-between gap-2 rounded-lg bg-surface-2/50 px-2 py-1 text-[11px]"
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                        <span className="font-semibold text-ink truncate">
                          {u.nickname}
                          {isMe ? ' (Kamu)' : ''}
                        </span>
                      </div>
                      {!isMe && u.sharedTrack?.videoId ? (
                        <button
                          type="button"
                          onClick={() => tuneInToSharedUser(u)}
                          className="text-[10px] font-bold text-primary hover:underline flex-shrink-0 cursor-pointer"
                        >
                          Dengar
                        </button>
                      ) : (
                        <span className="text-[10px] font-semibold text-ink-2 flex-shrink-0">
                          {u.micOn ? 'Mic Aktif' : u.speakerOn ? 'Mendengar' : u.playingTitle ? 'Putar lagu' : 'Online'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsed Online Popover */}
      {!expanded && showOnline && (
        <div className="w-[260px] max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-surface shadow-xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-ink">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {pubAudio.onlineUsers.length} Pejuang Online
            </span>
            <button
              type="button"
              onClick={() => setShowOnline(false)}
              aria-label="Tutup daftar online"
              className="w-6 h-6 rounded-md hover:bg-surface-2 flex items-center justify-center text-ink-2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="max-h-36 overflow-y-auto flex flex-col gap-1">
            {pubAudio.onlineUsers.map((u) => {
              const isMe = u.userId === getMyPublicPeerId();
              return (
                <div
                  key={u.userId}
                  className="flex items-center justify-between gap-2 rounded-xl bg-surface-2/60 px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-ink truncate leading-tight">
                      {u.nickname}
                      {isMe ? ' (Kamu)' : ''}
                    </p>
                    {u.playingTitle && (
                      <p className="text-[10px] text-ink-2 truncate">♪ {u.playingTitle}</p>
                    )}
                  </div>
                  {!isMe && u.sharedTrack?.videoId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowOnline(false);
                        setExpanded(true);
                        tuneInToSharedUser(u);
                      }}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary text-on-primary flex-shrink-0 cursor-pointer hover:bg-inverse"
                    >
                      Dengar
                    </button>
                  ) : (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 ${
                        u.micOn
                          ? 'bg-emerald-100 text-emerald-800'
                          : u.speakerOn
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-surface text-ink-2 border border-line'
                      }`}
                    >
                      {u.micOn ? 'Mic' : u.speakerOn ? 'Dengar' : 'Online'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5 pt-1 border-t border-line">
            <button
              type="button"
              onClick={() => togglePublicSpeaker(nickname || 'Pejuang')}
              aria-pressed={pubAudio.speakerOn}
              className={`flex-1 inline-flex items-center justify-center gap-1 min-h-[32px] rounded-full text-[11px] font-bold cursor-pointer border transition-colors ${
                pubAudio.speakerOn
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : 'bg-surface-2 border-line text-ink hover:bg-primary-soft'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              {pubAudio.speakerOn ? 'Dengar Aktif' : 'Sound Public'}
            </button>
            <button
              type="button"
              disabled={pubAudio.micLoading}
              onClick={() => void togglePublicMic(nickname || 'Pejuang')}
              aria-pressed={pubAudio.micOn}
              className={`flex-1 inline-flex items-center justify-center gap-1 min-h-[32px] rounded-full text-[11px] font-bold cursor-pointer border transition-colors disabled:opacity-60 ${
                pubAudio.micOn
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : 'bg-surface-2 border-line text-ink hover:bg-primary-soft'
              }`}
            >
              {pubAudio.micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              {pubAudio.micOn ? 'Mic Aktif' : 'Mic Public'}
            </button>
          </div>
        </div>
      )}

      {/* Collapsed Floating Pills: Music + Online Count */}
      {!expanded && (
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-full border border-line bg-surface/95 backdrop-blur-md shadow-lg shadow-slate-950/15 px-2 py-1.5 max-w-[200px] sm:max-w-[250px]">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="flex items-center gap-2 min-w-0 px-1.5 py-0.5 text-left cursor-pointer"
              aria-label="Buka pemutar musik YouTube"
            >
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                  isPlaying ? 'bg-primary text-on-primary' : 'bg-primary-soft text-on-primary-soft'
                }`}
              >
                <Music2 className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-display font-bold text-ink truncate">
                {currentTrack ? currentTrack.title : 'Musik'}
              </span>
            </button>
            {currentTrack && (
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Jeda musik' : 'Putar musik'}
                className="w-7 h-7 rounded-full bg-surface-2 hover:bg-primary-soft text-ink flex items-center justify-center flex-shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowOnline((s) => !s)}
            aria-label={`Lihat ${pubAudio.onlineUsers.length} pengguna online`}
            aria-expanded={showOnline}
            className={`inline-flex items-center gap-1.5 rounded-full border backdrop-blur-md shadow-lg shadow-slate-950/15 px-3 py-2 text-xs font-display font-bold cursor-pointer transition-colors ${
              pubAudio.activeSpeakers > 0
                ? 'border-emerald-300 bg-emerald-50/95 text-emerald-800'
                : 'border-line bg-surface/95 text-ink hover:bg-surface-2'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <Users className="w-3.5 h-3.5" />
            <span className="tabular-nums">{pubAudio.onlineUsers.length}</span>
          </button>
        </div>
      )}
    </div>
  );
}

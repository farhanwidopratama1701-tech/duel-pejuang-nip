'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Globe,
  Lock,
  Mic,
  MicOff,
  Send,
  X,
  Users,
  BookOpen,
  UserPlus,
  Search,
  CheckCircle2,
  XCircle,
  Loader2,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Kategori, Question } from '@/lib/types';
import { supabase } from '@/lib/supabase';
import { getOrCreateUserId, isPlayableQuestion } from '@/lib/gameLogic';
import { generateTryoutRoomCode } from '@/lib/tryoutLogic';
import {
  subscribeOpenRooms,
  startOpenRoomPublisher,
  type OpenRoomListing,
} from '@/lib/openRoomsSupabase';
import {
  loadFriendNetwork,
  lookupFriendById,
  sendFriendRequest,
  respondToFriendRequest,
  type FriendNetwork,
  type FriendLookupResult,
} from '@/lib/friendsSupabase';
import PlayerAvatar from '../PlayerAvatar';
import RoomInvitePicker from '../RoomInvitePicker';
import RichMathText, { renderMathInline } from '../RichMathText';

interface StudyRoomLobbyProps {
  nickname: string;
  questions: Question[];
  initialJoinCode?: string;
  onInitialJoinCodeConsumed?: () => void;
  onBack: () => void;
}

type Participant = {
  userId: string;
  nickname: string;
  isHost?: boolean;
  isCoHost?: boolean;
  isReady?: boolean;
  answerState?: 'waiting' | 'answered';
};

type ChatMessage = {
  id: string;
  userId: string;
  nickname: string;
  text: string;
  at: number;
};

type LobbyTab = 'rooms' | 'friends';
type TopicFilter = 'ALL' | Kategori;

const TOPIC_OPTIONS: { id: TopicFilter; label: string }[] = [
  { id: 'ALL', label: 'Semua SKD' },
  { id: 'TWK', label: 'TWK' },
  { id: 'TIU', label: 'TIU' },
  { id: 'TKP', label: 'TKP' },
];

export default function StudyRoomLobby({
  nickname,
  questions,
  initialJoinCode = '',
  onInitialJoinCodeConsumed,
  onBack,
}: StudyRoomLobbyProps) {
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('rooms');
  const [mode, setMode] = useState<'choose' | 'waiting' | 'exam'>('choose');
  const [roomCode, setRoomCode] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [isCoHost, setIsCoHost] = useState(false);
  const [maxParticipants, setMaxParticipants] = useState(20);
  const [isPublic, setIsPublic] = useState(true);
  const [topicFilter, setTopicFilter] = useState<TopicFilter>('ALL');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [openRooms, setOpenRooms] = useState<OpenRoomListing[]>([]);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [answerState, setAnswerState] = useState<Record<string, string>>({});
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [micEnabled, setMicEnabled] = useState(false);
  const [voiceMode, setVoiceMode] = useState<'open' | 'push-to-talk'>('open');

  // Friends network state
  const [friendNetwork, setFriendNetwork] = useState<FriendNetwork>({ friends: [], requests: [] });
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsError, setFriendsError] = useState('');
  const [friendNotice, setFriendNotice] = useState('');
  const [searchId, setSearchId] = useState('');
  const [searchingFriend, setSearchingFriend] = useState(false);
  const [lookupResult, setLookupResult] = useState<FriendLookupResult | null>(null);
  const [lookupEmpty, setLookupEmpty] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [busyRequestId, setBusyRequestId] = useState('');

  const channelRef = useRef<RealtimeChannel | null>(null);
  const chatIdRef = useRef(0);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const publisherRef = useRef<ReturnType<typeof startOpenRoomPublisher> | null>(null);
  const userIdRef = useRef('');
  const participantsRef = useRef<Participant[]>([]);
  const modeRef = useRef(mode);
  const hostIdRef = useRef('');
  const autoJoinCodeRef = useRef('');

  const playableQuestions = useMemo(() => {
    const base = questions.filter(isPlayableQuestion);
    if (topicFilter === 'ALL') return base;
    const filtered = base.filter((q) => q.kategori === topicFilter);
    return filtered.length > 0 ? filtered : base;
  }, [questions, topicFilter]);

  const currentQuestion = playableQuestions[currentIndex] ?? null;

  const topicCounts = useMemo(() => {
    const base = questions.filter(isPlayableQuestion);
    return {
      ALL: base.length,
      TWK: base.filter((q) => q.kategori === 'TWK').length,
      TIU: base.filter((q) => q.kategori === 'TIU').length,
      TKP: base.filter((q) => q.kategori === 'TKP').length,
    };
  }, [questions]);

  useEffect(() => {
    userIdRef.current = `${getOrCreateUserId()}-${Math.random().toString(36).slice(2, 6)}`;
  }, []);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    if (mode !== 'choose' || !supabase) return;
    return subscribeOpenRooms('study', setOpenRooms);
  }, [mode]);

  const refreshFriends = useCallback(async () => {
    setFriendsLoading(true);
    setFriendsError('');
    try {
      const data = await loadFriendNetwork();
      setFriendNetwork(data);
    } catch (err) {
      setFriendsError(err instanceof Error ? err.message : 'Gagal memuat daftar teman.');
    } finally {
      setFriendsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === 'choose' && lobbyTab === 'friends') {
      void refreshFriends();
    }
  }, [mode, lobbyTab, refreshFriends]);

  useEffect(() => {
    return () => {
      publisherRef.current?.stop();
      channelRef.current?.unsubscribe();
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      peerConnectionsRef.current.forEach((pc) => pc.close());
      peerConnectionsRef.current.clear();
      audioElementsRef.current.clear();
    };
  }, []);

  const handleLookupFriend = async () => {
    const raw = searchId.trim();
    if (!raw) return;
    setSearchingFriend(true);
    setFriendsError('');
    setFriendNotice('');
    setLookupResult(null);
    setLookupEmpty(false);
    try {
      const found = await lookupFriendById(raw);
      if (found) {
        setLookupResult(found);
      } else {
        setLookupEmpty(true);
      }
    } catch (err) {
      setFriendsError(err instanceof Error ? err.message : 'Pencarian akun gagal.');
    } finally {
      setSearchingFriend(false);
    }
  };

  const handleSendFriendRequest = async (target: FriendLookupResult) => {
    setSendingRequest(true);
    setFriendsError('');
    setFriendNotice('');
    try {
      await sendFriendRequest(target.userId);
      setFriendNotice(`Permintaan teman terkirim ke ${target.nickname}!`);
      setLookupResult(null);
      setSearchId('');
      await refreshFriends();
    } catch (err) {
      setFriendsError(err instanceof Error ? err.message : 'Gagal mengirim permintaan teman.');
    } finally {
      setSendingRequest(false);
    }
  };

  const handleRespondRequest = async (requestId: string, accept: boolean) => {
    setBusyRequestId(requestId);
    setFriendsError('');
    setFriendNotice('');
    try {
      await respondToFriendRequest(requestId, accept);
      setFriendNotice(accept ? 'Permintaan teman diterima!' : 'Permintaan teman ditolak.');
      await refreshFriends();
    } catch (err) {
      setFriendsError(err instanceof Error ? err.message : 'Gagal memproses permintaan teman.');
    } finally {
      setBusyRequestId('');
    }
  };

  const send = (event: string, payload: unknown) =>
    channelRef.current?.send({ type: 'broadcast', event, payload });

  const ensurePeerConnection = (peerUserId: string, initiator: boolean) => {
    if (!channelRef.current) return null;
    const existing = peerConnectionsRef.current.get(peerUserId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    peerConnectionsRef.current.set(peerUserId, pc);
    localStreamRef.current?.getTracks().forEach((track) => pc.addTrack(track, localStreamRef.current!));
    pc.ontrack = (event) => {
      const stream = event.streams[0];
      let audio = audioElementsRef.current.get(peerUserId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audioElementsRef.current.set(peerUserId, audio);
      }
      audio.srcObject = stream;
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        send('voice_ice', {
          targetUserId: peerUserId,
          fromUserId: userIdRef.current,
          candidate: event.candidate,
        });
      }
    };
    if (initiator) {
      void pc.createOffer().then((offer) => {
        void pc.setLocalDescription(offer).then(() => {
          send('voice_offer', {
            targetUserId: peerUserId,
            fromUserId: userIdRef.current,
            offer,
          });
        });
      });
    }
    return pc;
  };

  const toggleMicrophone = async () => {
    if (micEnabled) {
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      setMicEnabled(false);
      peerConnectionsRef.current.forEach((pc) => pc.close());
      peerConnectionsRef.current.clear();
      audioElementsRef.current.clear();
      send('voice_left', { userId: userIdRef.current });
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Browser tidak mendukung microphone room.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      localStreamRef.current = stream;
      setMicEnabled(true);
      send('voice_join', { userId: userIdRef.current, nickname });
    } catch {
      setError('Akses microphone ditolak atau perangkat microphone tidak tersedia.');
    }
  };

  const attachRoomEvents = (channel: RealtimeChannel, uid: string) => {
    channel
      .on('broadcast', { event: 'room_state' }, ({ payload }) => {
        const state = payload as {
          hostId: string;
          participants: Participant[];
          currentIndex: number;
          revealed: boolean;
        };
        hostIdRef.current = state.hostId;
        participantsRef.current = state.participants;
        setParticipants(state.participants);
        setCurrentIndex(state.currentIndex ?? 0);
        setRevealed(Boolean(state.revealed));
      })
      .on('broadcast', { event: 'participant_join' }, ({ payload }) => {
        const participant = payload as Participant;
        setParticipants((prev) => {
          const next = prev.some((p) => p.userId === participant.userId)
            ? prev.map((p) => (p.userId === participant.userId ? { ...p, ...participant } : p))
            : [...prev, participant];
          participantsRef.current = next;
          if (participant.userId !== uid && uid === hostIdRef.current) {
            send('room_state', {
              hostId: hostIdRef.current,
              participants: next,
              currentIndex,
              revealed,
            });
          }
          return next;
        });
      })
      .on('broadcast', { event: 'participant_leave' }, ({ payload }) => {
        const { userId } = payload as { userId: string };
        setParticipants((prev) => {
          const next = prev.filter((p) => p.userId !== userId);
          participantsRef.current = next;
          return next;
        });
      })
      .on('broadcast', { event: 'room_rejected' }, ({ payload }) => {
        const rejection = payload as { userId: string; reason: string };
        if (rejection.userId === uid) {
          setError(rejection.reason);
          setMode('choose');
          channel.unsubscribe();
        }
      })
      .on('broadcast', { event: 'study_answer' }, ({ payload }) => {
        const answer = payload as { userId: string; option: string; index: number };
        setAnswerState((prev) => ({ ...prev, [answer.userId]: answer.option }));
        setParticipants((prev) =>
          prev.map((p) => (p.userId === answer.userId ? { ...p, answerState: 'answered' } : p))
        );
      })
      .on('broadcast', { event: 'study_next' }, ({ payload }) => {
        const next = payload as { currentIndex: number; revealed: boolean };
        setCurrentIndex(next.currentIndex);
        setRevealed(next.revealed);
        setSelectedOption(null);
        setAnswerState({});
        setParticipants((prev) => prev.map((p) => ({ ...p, answerState: 'waiting' })));
      })
      .on('broadcast', { event: 'study_reveal' }, () => setRevealed(true))
      .on('broadcast', { event: 'chat_message' }, ({ payload }) => {
        setChat((prev) => [...prev, payload as ChatMessage].slice(-100));
      })
      .on('broadcast', { event: 'emote' }, ({ payload }) => {
        setChat((prev) =>
          [
            ...prev,
            {
              id: `emote-${++chatIdRef.current}`,
              userId: 'emote',
              nickname: (payload as { nickname: string }).nickname,
              text: (payload as { emote: string }).emote,
              at: 0,
            },
          ].slice(-100)
        );
      })
      .on('broadcast', { event: 'voice_join' }, ({ payload }) => {
        const peer = payload as { userId: string };
        if (peer.userId !== uid && micEnabled) {
          ensurePeerConnection(peer.userId, true);
        }
      })
      .on('broadcast', { event: 'voice_offer' }, ({ payload }) => {
        const offer = payload as {
          targetUserId: string;
          fromUserId: string;
          offer: RTCSessionDescriptionInit;
        };
        if (offer.targetUserId !== uid || !localStreamRef.current) return;
        const pc = ensurePeerConnection(offer.fromUserId, false);
        if (!pc) return;
        void pc.setRemoteDescription(offer.offer).then(() => {
          void pc.createAnswer().then((answer) => {
            void pc.setLocalDescription(answer).then(() => {
              send('voice_answer', {
                targetUserId: offer.fromUserId,
                fromUserId: uid,
                answer,
              });
            });
          });
        });
      })
      .on('broadcast', { event: 'voice_answer' }, ({ payload }) => {
        const answer = payload as {
          targetUserId: string;
          fromUserId: string;
          answer: RTCSessionDescriptionInit;
        };
        if (answer.targetUserId !== uid) return;
        const pc = peerConnectionsRef.current.get(answer.fromUserId);
        if (pc) void pc.setRemoteDescription(answer.answer);
      })
      .on('broadcast', { event: 'voice_ice' }, ({ payload }) => {
        const ice = payload as {
          targetUserId: string;
          fromUserId: string;
          candidate: RTCIceCandidateInit;
        };
        if (ice.targetUserId !== uid) return;
        const pc = peerConnectionsRef.current.get(ice.fromUserId);
        if (pc) void pc.addIceCandidate(ice.candidate);
      })
      .on('broadcast', { event: 'voice_left' }, ({ payload }) => {
        const peer = payload as { userId: string };
        const pc = peerConnectionsRef.current.get(peer.userId);
        pc?.close();
        peerConnectionsRef.current.delete(peer.userId);
        audioElementsRef.current.get(peer.userId)?.remove();
        audioElementsRef.current.delete(peer.userId);
      })
      .on('broadcast', { event: 'room_closed' }, () => {
        setError('Room ditutup oleh host.');
        setMode('choose');
        channel.unsubscribe();
      });
  };

  const handleCreate = () => {
    if (!supabase) {
      setError('Study Room memerlukan koneksi Supabase.');
      return;
    }
    if (playableQuestions.length === 0) {
      setError('Belum ada soal yang bisa dimainkan pada paket ini.');
      return;
    }
    const uid = userIdRef.current || getOrCreateUserId();
    const code = generateTryoutRoomCode();
    const me: Participant = {
      userId: uid,
      nickname,
      isHost: true,
      isReady: true,
    };
    hostIdRef.current = uid;
    setRoomCode(code);
    setIsHost(true);
    setIsCoHost(true);
    setParticipants([me]);
    setMode('waiting');
    setError('');

    const channel = supabase.channel(`study-room-${code}`, {
      config: { presence: { key: uid } },
    });
    channelRef.current = channel;
    attachRoomEvents(channel, uid);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        send('room_state', {
          hostId: uid,
          participants: [me],
          currentIndex: 0,
          revealed: false,
        });
      }
    });

    if (isPublic) {
      publisherRef.current = startOpenRoomPublisher({
        kind: 'study',
        roomCode: code,
        hostUserId: uid,
        hostName: nickname || 'Host',
        playerCount: 1,
        maxPlayers: maxParticipants,
      });
    }
  };

  const handleJoin = useCallback((codeOverride?: string) => {
    if (!supabase) {
      setError('Study Room memerlukan koneksi Supabase.');
      return;
    }
    const code = (codeOverride ?? joinInput).trim().toUpperCase();
    if (!code) {
      setError('Masukkan kode room.');
      return;
    }
    const uid = userIdRef.current || getOrCreateUserId();
    const me: Participant = {
      userId: uid,
      nickname,
      isReady: true,
    };
    setRoomCode(code);
    setIsHost(false);
    setIsCoHost(false);
    setError('');
    setMode('waiting');

    const channel = supabase.channel(`study-room-${code}`);
    channelRef.current = channel;
    attachRoomEvents(channel, uid);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        send('participant_join', me);
        send('room_sync_request', { userId: uid });
      }
    });
  }, [joinInput, nickname]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const code = initialJoinCode.trim().toUpperCase();
    if (!code || autoJoinCodeRef.current === code) return;
    const timer = window.setTimeout(() => {
      autoJoinCodeRef.current = code;
      setJoinInput(code);
      handleJoin(code);
      onInitialJoinCodeConsumed?.();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialJoinCode, handleJoin, onInitialJoinCodeConsumed]);

  const handleAnswer = (option: string) => {
    if (!currentQuestion || revealed) return;
    setSelectedOption(option);
    send('study_answer', {
      userId: userIdRef.current,
      nickname,
      option,
      index: currentIndex,
    });
  };

  const canControlRoom = isHost || isCoHost;

  const revealAnswer = () => {
    if (!canControlRoom) return;
    setRevealed(true);
    send('study_reveal', { currentIndex });
  };

  const nextQuestion = () => {
    if (!canControlRoom) return;
    const nextIndex = Math.min(currentIndex + 1, playableQuestions.length - 1);
    setCurrentIndex(nextIndex);
    setSelectedOption(null);
    setRevealed(false);
    setAnswerState({});
    setParticipants((prev) => prev.map((p) => ({ ...p, answerState: 'waiting' })));
    send('study_next', { currentIndex: nextIndex, revealed: false });
  };

  const handleCloseRoom = () => {
    if (!isHost) return;
    send('room_closed', { hostId: userIdRef.current });
    publisherRef.current?.stop();
    channelRef.current?.unsubscribe();
    setMode('choose');
  };

  const handleLeave = () => {
    send('participant_leave', { userId: userIdRef.current });
    channelRef.current?.unsubscribe();
    setMode('choose');
  };

  const handleChat = () => {
    const text = chatDraft.trim();
    if (!text) return;
    const message: ChatMessage = {
      id: `chat-${++chatIdRef.current}`,
      userId: userIdRef.current,
      nickname,
      text,
      at: 0,
    };
    setChat((prev) => [...prev, message].slice(-100));
    send('chat_message', message);
    setChatDraft('');
  };

  const sendEmote = (emote: string) => {
    send('emote', { nickname, emote });
  };

  const copyCode = () => {
    navigator.clipboard?.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // =========================================================
  // LOBBY MODE: TEMAN & RUANG (ZEST LIGHT MODE)
  // =========================================================
  if (mode === 'choose') {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali"
              className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-[32px] font-bold text-ink leading-tight truncate">
                Teman &amp; Ruang
              </h1>
              <p className="text-xs sm:text-sm text-ink-2 mt-0.5 truncate">
                Diskusi soal bareng realtime &amp; kelola jaringan pejuangmu
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success-soft text-on-success-soft text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
            {openRooms.length} room terbuka
          </span>
        </header>

        {/* Segmented Control Tabs */}
        <div
          role="tablist"
          aria-label="Pilih tampilan sosial"
          className="inline-grid grid-cols-2 gap-1.5 p-1.5 rounded-full bg-surface-2 border border-line w-full sm:max-w-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={lobbyTab === 'rooms'}
            onClick={() => setLobbyTab('rooms')}
            className={`flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
              lobbyTab === 'rooms' ? 'bg-primary text-on-primary' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Ruang Belajar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lobbyTab === 'friends'}
            onClick={() => setLobbyTab('friends')}
            className={`flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
              lobbyTab === 'friends' ? 'bg-primary text-on-primary' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Users className="w-4 h-4" />
            Daftar Teman
            {friendNetwork.requests.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-danger text-on-danger text-[10px] font-bold leading-none">
                {friendNetwork.requests.length}
              </span>
            )}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[16px] border border-danger/30 bg-danger-soft px-4 py-3 text-xs sm:text-sm font-semibold text-on-danger-soft"
          >
            {error}
          </div>
        )}

        {/* TAB 1: RUANG BELAJAR */}
        {lobbyTab === 'rooms' && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.9fr] gap-4 items-start">
              {/* Create Room Card */}
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[24px] border border-line bg-surface p-5 sm:p-6 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[11px] font-semibold">
                      <Sparkles className="w-3 h-3" />
                      Buat Room Baru
                    </span>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-ink mt-2 leading-tight">
                      Diskusi Soal Bareng
                    </h2>
                    <p className="text-xs sm:text-sm text-ink-2 mt-0.5">
                      Satu soal, jawab bersama, bahas langsung lewat chat atau suara.
                    </p>
                  </div>
                </div>

                {/* Fokus Materi */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-ink">Fokus Materi Soal</span>
                  <div className="flex flex-wrap gap-2">
                    {TOPIC_OPTIONS.map((opt) => {
                      const active = topicFilter === opt.id;
                      const count = topicCounts[opt.id];
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTopicFilter(opt.id)}
                          className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-background border-line text-ink-2 hover:bg-surface-2 hover:text-ink'
                          }`}
                        >
                          {opt.label}{' '}
                          <span className={`tabular-nums ${active ? 'opacity-85' : 'text-ink-2/75'}`}>
                            ({count.toLocaleString('id-ID')})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Maks Peserta */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <span className="block text-xs font-semibold text-ink">Maks. Peserta</span>
                    <span className="text-[11px] text-ink-2">Kapasitas anggota ruang</span>
                  </div>
                  <div className="flex gap-1.5">
                    {[10, 20, 50].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMaxParticipants(n)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                          maxParticipants === n
                            ? 'border-primary bg-primary-soft text-on-primary-soft'
                            : 'border-line bg-background text-ink-2 hover:bg-surface-2 hover:text-ink'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Visibilitas */}
                <button
                  type="button"
                  onClick={() => setIsPublic((v) => !v)}
                  className="flex min-h-[48px] items-center justify-between rounded-[16px] border border-line bg-background hover:bg-surface-2 px-4 py-2.5 text-xs font-semibold text-ink transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {isPublic ? (
                      <span className="w-8 h-8 rounded-full bg-success-soft text-success flex items-center justify-center">
                        <Globe className="h-4 w-4" />
                      </span>
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-surface-2 text-ink-2 flex items-center justify-center">
                        <Lock className="h-4 w-4" />
                      </span>
                    )}
                    <span className="text-left">
                      <span className="block text-sm font-semibold text-ink">
                        Room {isPublic ? 'Publik' : 'Privat'}
                      </span>
                      <span className="text-[11px] font-medium text-ink-2">
                        {isPublic ? 'Tampil di daftar room terbuka' : 'Hanya bisa masuk via kode'}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      isPublic ? 'bg-success-soft text-on-success-soft' : 'bg-surface-2 text-ink-2'
                    }`}
                  >
                    {isPublic ? 'Terlihat' : 'Kode saja'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={playableQuestions.length === 0}
                  className="min-h-[48px] rounded-full bg-primary hover:bg-inverse px-5 font-semibold text-sm text-on-primary transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Buat Room Belajar
                </button>
              </motion.section>

              {/* Right Column: Join with Code + Stats */}
              <div className="flex flex-col gap-4">
                <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-ink">
                      Gabung dengan Kode
                    </h2>
                    <p className="text-xs text-ink-2 mt-0.5">
                      Masukkan kode room dari teman atau host.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={joinInput}
                      onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinInput.trim()) handleJoin();
                      }}
                      maxLength={8}
                      placeholder="KODE ROOM"
                      className="min-h-[46px] min-w-0 flex-1 rounded-full border border-line bg-background px-4 font-mono-tabular text-sm font-semibold uppercase tracking-[0.18em] text-ink placeholder:text-ink-2/60 outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => handleJoin()}
                      disabled={!joinInput.trim()}
                      className="min-h-[46px] rounded-full bg-inverse hover:bg-primary px-5 text-sm font-semibold text-on-inverse transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Masuk
                    </button>
                  </div>
                </section>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[20px] border border-line bg-surface p-4">
                    <p className="text-xs font-medium text-ink-2">Soal Siap</p>
                    <p className="font-display text-2xl font-bold text-ink tabular-nums mt-1">
                      {playableQuestions.length.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[11px] text-ink-2 mt-0.5">
                      {topicFilter === 'ALL' ? 'Semua kategori' : `Fokus ${topicFilter}`}
                    </p>
                  </div>
                  <div className="rounded-[20px] border border-line bg-surface p-4">
                    <p className="text-xs font-medium text-ink-2">Room Aktif</p>
                    <p className="font-display text-2xl font-bold text-primary tabular-nums mt-1">
                      {openRooms.length}
                    </p>
                    <p className="text-[11px] text-ink-2 mt-0.5">Siap bergabung</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Open Rooms List */}
            <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Room Terbuka</h2>
                  <p className="text-xs text-ink-2">
                    Langsung masuk ke ruang belajar publik yang sedang aktif.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-surface-2 text-ink-2 text-xs font-semibold tabular-nums">
                  {openRooms.length}
                </span>
              </div>

              {openRooms.length === 0 ? (
                <div className="rounded-[18px] bg-background border border-dashed border-line py-8 px-4 text-center">
                  <Globe className="w-7 h-7 text-ink-2/60 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-ink">Belum ada room publik yang aktif</p>
                  <p className="text-xs text-ink-2 mt-1">
                    Jadilah yang pertama membuat room belajar publik &amp; ajak temanmu bergabung!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {openRooms.map((room) => (
                    <button
                      key={room.roomCode}
                      type="button"
                      onClick={() => handleJoin(room.roomCode)}
                      className="flex min-h-[68px] items-center justify-between gap-3 rounded-[18px] border border-line bg-background hover:bg-surface-2 hover:border-primary/40 px-4 py-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar nickname={room.hostName} size="sm" />
                        <div className="min-w-0">
                          <span className="block text-sm font-semibold text-ink truncate">
                            {room.hostName}
                          </span>
                          <span className="text-xs text-ink-2 tabular-nums">
                            {room.playerCount}/{room.maxPlayers} peserta ·{' '}
                            <span className="font-mono-tabular font-semibold text-ink">
                              {room.roomCode}
                            </span>
                          </span>
                        </div>
                      </div>
                      <span className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold shrink-0">
                        Masuk
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* TAB 2: DAFTAR TEMAN */}
        {lobbyTab === 'friends' && (
          <div className="flex flex-col gap-4">
            {/* Add Friend Card */}
            <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-primary" />
                    Tambah Teman
                  </h2>
                  <p className="text-xs text-ink-2 mt-0.5">
                    Cari pejuang lain menggunakan ID Akun mereka untuk berteman &amp; undang ke room.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshFriends()}
                  aria-label="Muat ulang daftar teman"
                  className="w-9 h-9 rounded-full bg-surface-2 hover:bg-primary-soft text-ink flex items-center justify-center transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${friendsLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-ink-2 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && searchId.trim()) void handleLookupFriend();
                    }}
                    placeholder="Masukkan ID Akun teman..."
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-full border border-line bg-background text-sm text-ink placeholder:text-ink-2/60 outline-none focus:border-primary"
                  />
                </div>
                <button
                  type="button"
                  disabled={!searchId.trim() || searchingFriend}
                  onClick={() => void handleLookupFriend()}
                  className="min-h-[44px] px-5 rounded-full bg-primary hover:bg-inverse text-on-primary text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40"
                >
                  {searchingFriend ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Cari'}
                </button>
              </div>

              {lookupResult && (
                <div className="flex items-center justify-between gap-3 rounded-[16px] border border-primary/30 bg-primary-soft/50 p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar nickname={lookupResult.nickname} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{lookupResult.nickname}</p>
                      <p className="text-xs text-ink-2">Akun ditemukan</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sendingRequest}
                    onClick={() => void handleSendFriendRequest(lookupResult)}
                    className="px-4 py-2 rounded-full bg-primary hover:bg-inverse text-on-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {sendingRequest ? 'Mengirim…' : 'Tambah Teman'}
                  </button>
                </div>
              )}

              {lookupEmpty && (
                <p className="text-xs font-medium text-ink-2 bg-background border border-line rounded-xl px-3.5 py-2.5">
                  ID akun tidak ditemukan. Pastikan huruf dan angka sudah sesuai.
                </p>
              )}

              {friendNotice && (
                <div className="rounded-xl bg-success-soft border border-success/25 px-3.5 py-2.5 text-xs font-semibold text-on-success-soft">
                  {friendNotice}
                </div>
              )}

              {friendsError && (
                <div className="rounded-xl bg-warning-soft border border-warning/30 px-3.5 py-2.5 text-xs font-semibold text-on-warning-soft">
                  {friendsError}
                </div>
              )}
            </section>

            {/* Pending Friend Requests */}
            {friendNetwork.requests.length > 0 && (
              <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
                <h2 className="font-display text-base font-bold text-ink">
                  Permintaan Pertemanan ({friendNetwork.requests.length})
                </h2>
                <div className="flex flex-col gap-2">
                  {friendNetwork.requests.map((req) => (
                    <div
                      key={req.requestId}
                      className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-background p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar nickname={req.peerNickname} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">{req.peerNickname}</p>
                          <p className="text-xs text-ink-2">Ingin berteman denganmu</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyRequestId === req.requestId}
                          onClick={() => void handleRespondRequest(req.requestId, true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-success text-on-success text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Terima
                        </button>
                        <button
                          type="button"
                          disabled={busyRequestId === req.requestId}
                          onClick={() => void handleRespondRequest(req.requestId, false)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-2 hover:bg-danger-soft text-ink-2 hover:text-on-danger-soft text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Tolak
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Friends List */}
            <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-ink">
                  Teman Saya ({friendNetwork.friends.length})
                </h2>
              </div>

              {friendsLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  Memuat daftar teman…
                </div>
              ) : friendNetwork.friends.length === 0 ? (
                <div className="rounded-[18px] bg-background border border-dashed border-line py-8 px-4 text-center">
                  <Users className="w-7 h-7 text-ink-2/60 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-ink">Belum ada teman yang terhubung</p>
                  <p className="text-xs text-ink-2 mt-1">
                    Cari ID akun teman di atas (pastikan kamu sudah masuk akun lewat menu Profil).
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {friendNetwork.friends.map((friend) => (
                    <div
                      key={friend.userId}
                      className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-background p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar nickname={friend.nickname} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">{friend.nickname}</p>
                          <p className="text-[11px] text-ink-2">
                            Berteman sejak{' '}
                            {new Date(friend.friendedAt).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLobbyTab('rooms')}
                        className="px-3 py-1.5 rounded-full bg-primary-soft hover:bg-primary text-on-primary-soft hover:text-on-primary text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        Ajak Belajar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    );
  }

  // =========================================================
  // WAITING & EXAM ROOM (ZEST LIGHT MODE + RICH MATH TEXT)
  // =========================================================
  const allAnswered =
    participants.length > 0 && participants.every((p) => p.answerState === 'answered');

  return (
    <div className="flex min-h-[calc(100dvh-6.5rem)] flex-col gap-4 md:min-h-0">
      {/* Room Header */}
      <div className="flex min-h-[60px] items-center justify-between gap-3 rounded-[20px] border border-line bg-surface px-4 py-2.5">
        <button
          type="button"
          onClick={handleLeave}
          aria-label="Keluar dari room"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-2 text-ink hover:bg-primary-soft transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="text-center min-w-0">
          <p className="text-[11px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-primary">
            ROOM {roomCode}
          </p>
          <p className="text-xs font-semibold text-ink-2 tabular-nums">
            {participants.length}/{maxParticipants} peserta · Soal {currentIndex + 1}/
            {playableQuestions.length}
          </p>
        </div>
        {canControlRoom && isHost ? (
          <button
            type="button"
            onClick={handleCloseRoom}
            className="rounded-full bg-danger-soft hover:bg-danger hover:text-on-danger px-3.5 py-1.5 text-xs font-semibold text-on-danger-soft transition-colors cursor-pointer"
          >
            Tutup
          </button>
        ) : (
          <div className="w-12" />
        )}
      </div>

      <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px] items-start">
        {mode === 'waiting' ? (
          <div className="flex flex-col gap-4 rounded-[24px] border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-success">
                  Lobby Peserta
                </p>
                <p className="text-xs text-ink-2 mt-0.5">
                  Bagikan kode ruang agar teman bisa bergabung kapan saja.
                </p>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="flex min-h-[40px] items-center gap-2 rounded-full border border-line bg-surface-2 hover:bg-primary-soft px-4 text-xs font-mono-tabular font-semibold text-ink transition-colors cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Tersalin!' : roomCode}
              </button>
            </div>

            {isHost && (
              <RoomInvitePicker
                roomKind="study"
                roomCode={roomCode}
                isHost={isHost}
                playerCount={participants.length}
                maxPlayers={maxParticipants}
              />
            )}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {participants.map((p) => (
                <div
                  key={p.userId}
                  className="flex min-w-0 items-center gap-2.5 rounded-[16px] border border-line bg-background p-2.5"
                >
                  <PlayerAvatar nickname={p.nickname} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">{p.nickname}</p>
                    {p.isHost && (
                      <p className="flex items-center gap-1 text-[10px] font-semibold text-warning">
                        <Crown className="h-3 w-3" /> Host
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {canControlRoom && (
              <button
                type="button"
                onClick={() => {
                  setMode('exam');
                  send('study_started', { currentIndex: 0 });
                }}
                className="min-h-[48px] rounded-full bg-primary hover:bg-inverse font-semibold text-sm text-on-primary transition-colors cursor-pointer"
              >
                Mulai Diskusi
              </button>
            )}
          </div>
        ) : currentQuestion ? (
          <div className="flex flex-col gap-4 rounded-[24px] border border-line bg-surface p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <span className="px-2.5 py-1 rounded-full bg-primary-soft text-on-primary-soft">
                {currentQuestion.kategori} · {currentQuestion.subkategori}
              </span>
              <span
                className={`tabular-nums ${allAnswered ? 'text-success' : 'text-warning'}`}
              >
                {Object.keys(answerState).length}/{participants.length} menjawab
              </span>
            </div>

            <div className="text-sm sm:text-base font-medium leading-relaxed text-ink">
              <RichMathText text={currentQuestion.pertanyaan} />
            </div>

            <div className="flex flex-col gap-2">
              {(['A', 'B', 'C', 'D', 'E'] as const).map((key) => {
                const text = currentQuestion.pilihan[key];
                if (!text) return null;
                const chosen = selectedOption === key;
                const correct = revealed && currentQuestion.jawaban === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={Boolean(selectedOption) || revealed}
                    onClick={() => handleAnswer(key)}
                    className={`min-h-[48px] rounded-[16px] border px-4 py-2.5 text-left text-xs sm:text-sm transition-colors cursor-pointer disabled:cursor-default flex items-start gap-2.5 ${
                      correct
                        ? 'border-success bg-success-soft text-on-success-soft font-semibold'
                        : chosen
                          ? 'border-2 border-primary bg-primary-soft/60 text-on-primary-soft font-semibold'
                          : 'border-line bg-background hover:bg-surface-2 text-ink font-medium'
                    }`}
                  >
                    <span className="font-bold flex-shrink-0">{key}.</span>
                    <span className="flex-1 leading-relaxed">
                      {renderMathInline(text, `sr-opt-${currentQuestion.id}-${key}`)}
                    </span>
                  </button>
                );
              })}
            </div>

            {revealed && currentQuestion.pembahasan && (
              <div className="rounded-[16px] border border-success/30 bg-success-soft/60 p-4 text-xs sm:text-sm leading-relaxed text-on-success-soft">
                <span className="font-bold block mb-1">Pembahasan:</span>
                <RichMathText text={currentQuestion.pembahasan} />
              </div>
            )}

            {canControlRoom && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={revealAnswer}
                  disabled={revealed}
                  className="min-h-[44px] rounded-full bg-warning-soft hover:opacity-90 text-xs font-semibold text-on-warning-soft disabled:opacity-40 cursor-pointer"
                >
                  Tampilkan Jawaban
                </button>
                <button
                  type="button"
                  onClick={nextQuestion}
                  disabled={currentIndex >= playableQuestions.length - 1}
                  className="min-h-[44px] rounded-full bg-primary hover:bg-inverse text-xs font-semibold text-on-primary disabled:opacity-40 cursor-pointer"
                >
                  Soal Berikutnya
                </button>
              </div>
            )}
          </div>
        ) : null}

        {/* Discussion & Voice Sidebar */}
        <aside className="flex flex-col gap-3 rounded-[24px] border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-sm font-bold text-ink">Diskusi</p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVoiceMode((v) => (v === 'open' ? 'push-to-talk' : 'open'))}
                className="rounded-full border border-line bg-background p-2 text-ink-2 hover:text-ink cursor-pointer"
                title={`Mode: ${voiceMode === 'open' ? 'Mic bebas' : 'Push to talk'}`}
              >
                {micEnabled ? (
                  <Mic className="h-3.5 w-3.5 text-success" />
                ) : (
                  <MicOff className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void toggleMicrophone()}
                className={`rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                  micEnabled
                    ? 'bg-success-soft text-on-success-soft'
                    : 'bg-surface-2 text-ink-2 hover:text-ink'
                }`}
              >
                {micEnabled ? 'Matikan' : 'Aktifkan'}
              </button>
            </div>
          </div>

          <div className="flex max-h-56 min-h-[140px] flex-col gap-1.5 overflow-y-auto rounded-[16px] bg-background border border-line p-3">
            {chat.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-2">Belum ada pesan diskusi</p>
            ) : (
              chat.map((m) => (
                <div key={m.id} className="text-xs text-ink leading-snug">
                  <span className="font-semibold text-primary">{m.nickname}: </span>
                  {m.text}
                </div>
              ))
            )}
          </div>

          <div className="flex gap-1.5">
            {['👍', '😂', '💡', '🔥', '👏'].map((emote) => (
              <button
                key={emote}
                type="button"
                onClick={() => sendEmote(emote)}
                className="flex-1 rounded-full border border-line bg-background hover:bg-surface-2 py-1.5 text-sm transition-colors cursor-pointer"
              >
                {emote}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleChat();
              }}
              placeholder="Tulis diskusi..."
              className="min-h-[42px] min-w-0 flex-1 rounded-full border border-line bg-background px-3.5 text-xs text-ink placeholder:text-ink-2/60 outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={handleChat}
              aria-label="Kirim pesan"
              className="w-10 h-10 rounded-full bg-primary hover:bg-inverse text-on-primary flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

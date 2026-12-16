'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Copy, Crown, Globe, Lock, Mic, MicOff, Send, X } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Question } from '@/lib/types';
import { supabase } from '@/lib/supabase';
import { getOrCreateUserId } from '@/lib/gameLogic';
import { generateTryoutRoomCode } from '@/lib/tryoutLogic';
import { isPlayableQuestion } from '@/lib/gameLogic';
import { subscribeOpenRooms, startOpenRoomPublisher, type OpenRoomListing } from '@/lib/openRoomsSupabase';
import PlayerAvatar from '../PlayerAvatar';
import RoomInvitePicker from '../RoomInvitePicker';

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

export default function StudyRoomLobby({
  nickname,
  questions,
  initialJoinCode = '',
  onInitialJoinCodeConsumed,
  onBack,
}: StudyRoomLobbyProps) {
  const [mode, setMode] = useState<'choose' | 'waiting' | 'exam'>('choose');
  const [roomCode, setRoomCode] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [isCoHost, setIsCoHost] = useState(false);
  const [maxParticipants, setMaxParticipants] = useState(20);
  const [isPublic, setIsPublic] = useState(true);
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

  const playableQuestions = questions.filter(isPlayableQuestion);
  const currentQuestion = playableQuestions[currentIndex] ?? null;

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
        setParticipants((prev) => prev.map((p) => p.userId === answer.userId ? { ...p, answerState: 'answered' } : p));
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
        setChat((prev) => [...prev, {
          id: `emote-${++chatIdRef.current}`,
          userId: 'emote',
          nickname: (payload as { nickname: string }).nickname,
          text: (payload as { emote: string }).emote,
          at: 0,
        }].slice(-100));
      })
      .on('broadcast', { event: 'voice_join' }, ({ payload }) => {
        const peer = payload as { userId: string };
        if (peer.userId !== uid && micEnabled) {
          ensurePeerConnection(peer.userId, true);
        }
      })
      .on('broadcast', { event: 'voice_offer' }, ({ payload }) => {
        const offer = payload as { targetUserId: string; fromUserId: string; offer: RTCSessionDescriptionInit };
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
        const answer = payload as { targetUserId: string; fromUserId: string; answer: RTCSessionDescriptionInit };
        if (answer.targetUserId !== uid) return;
        const pc = peerConnectionsRef.current.get(answer.fromUserId);
        if (pc) void pc.setRemoteDescription(answer.answer);
      })
      .on('broadcast', { event: 'voice_ice' }, ({ payload }) => {
        const ice = payload as { targetUserId: string; fromUserId: string; candidate: RTCIceCandidateInit };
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

  const handleJoin = (codeOverride?: string) => {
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

    const channel = supabase.channel(`study-room-${code}`);
    channelRef.current = channel;
    attachRoomEvents(channel, uid);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        send('participant_join', me);
        send('room_sync_request', { userId: uid });
      }
    });
  };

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

  if (mode === 'choose') {
    return (
      <div className="flex min-h-[calc(100dvh-6.5rem)] flex-col gap-4 p-4 pb-24 md:min-h-0 md:p-6">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-[#18233d] text-slate-200">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-sky-400">Ruang Belajar Room</p>
            <h1 className="font-display text-lg font-black text-white">Diskusi Soal Bareng</h1>
          </div>
        </div>
        {error && <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-bold text-rose-200">{error}</div>}

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid gap-3 rounded-2xl border border-sky-400/20 bg-[#131c31] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Maks. peserta</span>
            <div className="flex gap-1.5">
              {[10, 20, 50].map((n) => (
                <button key={n} type="button" onClick={() => setMaxParticipants(n)} className={`rounded-lg border px-3 py-2 text-xs font-black ${maxParticipants === n ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300' : 'border-slate-700 text-slate-300'}`}>{n}</button>
              ))}
            </div>
          </div>
          <button type="button" onClick={() => setIsPublic((v) => !v)} className="flex min-h-11 items-center justify-between rounded-xl border border-slate-700 bg-[#18233d] px-3 text-xs font-bold text-slate-200">
            <span className="flex items-center gap-2">{isPublic ? <Globe className="h-4 w-4 text-emerald-300" /> : <Lock className="h-4 w-4 text-slate-400" />} Room {isPublic ? 'Publik' : 'Privat'}</span>
            <span>{isPublic ? 'Terlihat' : 'Kode saja'}</span>
          </button>
          <button type="button" onClick={handleCreate} disabled={playableQuestions.length === 0} className="min-h-12 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-4 font-display font-black text-white disabled:opacity-50">
            Buat Room Belajar
          </button>
        </motion.div>

        <div className="grid gap-2 rounded-2xl border border-slate-700 bg-[#131c31] p-4">
          <p className="text-xs font-black uppercase tracking-[0.12em] text-slate-400">Gabung dengan kode</p>
          <div className="flex gap-2">
            <input value={joinInput} onChange={(e) => setJoinInput(e.target.value.toUpperCase())} maxLength={8} placeholder="KODE ROOM" className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#18233d] px-3 font-display text-sm font-black uppercase tracking-[0.18em] text-white outline-none focus:border-sky-400" />
            <button type="button" onClick={() => handleJoin()} disabled={!joinInput.trim()} className="min-h-11 rounded-xl border-b-4 border-sky-700 bg-sky-500 px-4 text-sm font-black text-white disabled:opacity-40">Masuk</button>
          </div>
        </div>

        {openRooms.length > 0 && (
          <div className="grid gap-2">
            <p className="text-xs font-black uppercase tracking-[0.12em] text-slate-400">Room terbuka</p>
            {openRooms.map((room) => (
              <button key={room.roomCode} type="button" onClick={() => handleJoin(room.roomCode)} className="flex min-h-14 items-center justify-between rounded-xl border border-slate-700 bg-[#131c31] px-4 text-left">
                <span><span className="block text-sm font-black text-white">{room.hostName}</span><span className="text-[11px] font-bold text-slate-400">{room.playerCount}/{room.maxPlayers} peserta · {room.roomCode}</span></span>
                <span className="text-xs font-black text-sky-300">Masuk</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const allAnswered = participants.length > 0 && participants.every((p) => p.answerState === 'answered');

  return (
    <div className="flex min-h-[calc(100dvh-6.5rem)] flex-col bg-[#0b1120] md:min-h-0">
      <div className="flex min-h-16 items-center justify-between border-b border-slate-800 px-4 py-3">
        <button type="button" onClick={handleLeave} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-[#18233d] text-slate-200"><X className="h-4 w-4" /></button>
        <div className="text-center">
          <p className="text-[9px] font-black uppercase tracking-[0.16em] text-sky-400">ROOM {roomCode}</p>
          <p className="text-xs font-black text-white">{participants.length}/{maxParticipants} peserta · Soal {currentIndex + 1}/{playableQuestions.length}</p>
        </div>
        {canControlRoom && isHost ? (
          <button type="button" onClick={handleCloseRoom} className="rounded-lg border border-rose-500/40 px-2 py-1.5 text-[10px] font-black text-rose-300">Tutup</button>
        ) : <div className="w-12" />}
      </div>

      <div className="grid flex-1 gap-3 p-3 md:grid-cols-[minmax(0,1fr)_280px]">
        {mode === 'waiting' ? (
          <div className="grid content-start gap-3 rounded-2xl border border-slate-700 bg-[#131c31] p-4">
            <div className="flex items-center justify-between">
              <div><p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-300">Lobby peserta</p><p className="text-xs text-slate-400">Peserta bisa bergabung kapan saja.</p></div>
              <button type="button" onClick={copyCode} className="flex min-h-10 items-center gap-2 rounded-xl border border-slate-700 px-3 text-xs font-black text-slate-200">{copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}{copied ? 'Tersalin' : roomCode}</button>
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
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {participants.map((p) => (
                <div key={p.userId} className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-700 bg-[#18233d] p-2">
                  <PlayerAvatar nickname={p.nickname} size="sm" />
                  <div className="min-w-0"><p className="truncate text-xs font-black text-white">{p.nickname}</p>{p.isHost && <p className="flex items-center gap-1 text-[9px] font-bold text-amber-300"><Crown className="h-3 w-3" /> Host</p>}</div>
                </div>
              ))}
            </div>
            {canControlRoom && <button type="button" onClick={() => { setMode('exam'); send('study_started', { currentIndex: 0 }); }} className="min-h-12 rounded-xl border-b-4 border-sky-700 bg-sky-500 font-display font-black text-white">Mulai Diskusi</button>}
          </div>
        ) : currentQuestion ? (
          <div className="grid content-start gap-3 rounded-2xl border border-slate-700 bg-[#131c31] p-3 sm:p-4">
            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">
              <span>{currentQuestion.kategori} · {currentQuestion.subkategori}</span>
              <span className={allAnswered ? 'text-emerald-300' : 'text-amber-300'}>{Object.keys(answerState).length}/{participants.length} menjawab</span>
            </div>
            <h2 className="whitespace-pre-line text-sm font-bold leading-relaxed text-white sm:text-base">{currentQuestion.pertanyaan}</h2>
            <div className="grid gap-2">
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
                    className={`min-h-12 rounded-xl border px-3 text-left text-xs font-bold transition sm:text-sm ${correct ? 'border-emerald-400 bg-emerald-500 text-white' : chosen ? 'border-sky-400 bg-sky-500/20 text-sky-100' : 'border-slate-700 bg-[#18233d] text-slate-200'}`}
                  >
                    <span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/10 font-black">{key}</span>{text}
                  </button>
                );
              })}
            </div>
            {revealed && currentQuestion.pembahasan && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-100"><span className="font-black">Pembahasan:</span> {currentQuestion.pembahasan}</div>
            )}
            {canControlRoom && (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={revealAnswer} disabled={revealed} className="min-h-11 rounded-xl border border-amber-500/40 bg-amber-500/15 text-xs font-black text-amber-200 disabled:opacity-50">Tampilkan Jawaban</button>
                <button type="button" onClick={nextQuestion} disabled={currentIndex >= playableQuestions.length - 1} className="min-h-11 rounded-xl border-b-4 border-sky-700 bg-sky-500 text-xs font-black text-white disabled:opacity-50">Soal Berikutnya</button>
              </div>
            )}
          </div>
        ) : null}

        <aside className="grid max-h-[520px] content-start gap-2 rounded-2xl border border-slate-700 bg-[#131c31] p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-white">Diskusi</p>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setVoiceMode((v) => v === 'open' ? 'push-to-talk' : 'open')} className="rounded-lg border border-slate-700 p-2 text-slate-300" title={`Mode: ${voiceMode === 'open' ? 'Mic bebas' : 'Push to talk'}`}>
                {micEnabled ? <Mic className="h-4 w-4 text-emerald-300" /> : <MicOff className="h-4 w-4" />}
              </button>
              <button type="button" onClick={() => void toggleMicrophone()} className="rounded-lg border border-slate-700 px-2 py-1 text-[10px] font-black text-slate-300">{micEnabled ? 'Matikan' : 'Aktifkan'}</button>
            </div>
          </div>
          <div className="flex max-h-44 flex-col gap-1 overflow-y-auto rounded-xl bg-[#0b1120] p-2">
            {chat.length === 0 ? <p className="py-4 text-center text-[10px] font-bold text-slate-500">Belum ada pesan</p> : chat.map((m) => (
              <div key={m.id} className="text-[11px] text-slate-300"><span className="font-black text-sky-300">{m.nickname}: </span>{m.text}</div>
            ))}
          </div>
          <div className="flex gap-1">
            {['👍', '😂', '💡', '🔥', '👏'].map((emote) => <button key={emote} type="button" onClick={() => sendEmote(emote)} className="flex-1 rounded-lg border border-slate-700 bg-[#18233d] py-1 text-sm">{emote}</button>)}
          </div>
          <div className="flex gap-2">
            <input value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleChat(); }} placeholder="Tulis diskusi..." className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#18233d] px-2 text-xs text-white outline-none" />
            <button type="button" onClick={handleChat} className="w-10 rounded-lg bg-sky-500 text-white"><Send className="mx-auto h-4 w-4" /></button>
          </div>
        </aside>
      </div>
    </div>
  );
}

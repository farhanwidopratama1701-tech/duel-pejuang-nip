'use client';

import { requestedRoomRecovery, type TryoutRoomRecovery } from '@/lib/roomRecovery';
import {
  fetchTryoutRoomSync,
  getStableTryoutUserId,
  makeTryoutSessionEpoch,
  saveTryoutRoomSessionToServer,
} from '@/lib/tryoutRoomSync';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Copy, Check, Crown, Users, Loader2, Play, Shield, X, AlertCircle, Globe, Lock } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { subscribeOpenRooms, startOpenRoomPublisher, type OpenRoomListing } from '@/lib/openRoomsSupabase';
import {
  formatSourceShortageMessage,
  generateTryoutRoomCode,
  getAvailableStockForPilarSource,
  validateSkdSourceSelection,
} from '@/lib/tryoutLogic';
import { getOrCreateUserId } from '@/lib/gameLogic';
import { loadSkdOverview, lookupQuestions } from '@/lib/skdClient';
import { toTryoutQuestions } from '@/lib/questionBankClient';
import { startTryoutExamWithMetaFromServer } from '@/lib/tryoutSupabase';
import { detectDevice } from '@/lib/presenceSupabase';
import {
  TRYOUT_MODE_INFO,
  TRYOUT_PILAR_SOURCE_INFO,
  type TryoutMode,
  type TryoutParticipant,
  type TryoutPilarSource,
  type TryoutQuestion,
  type TryoutSourceSelection,
  type TryoutSourceStockMatrix,
} from '@/lib/tryoutTypes';
import type { RealtimeChannel } from '@supabase/supabase-js';
import PlayerAvatar from '../PlayerAvatar';
import RoomInvitePicker from '../RoomInvitePicker';

interface TryoutRoomLobbyProps {
  nickname: string;
  initialJoinCode?: string;
  onInitialJoinCodeConsumed?: () => void;
  onStartExam: (
    questions: TryoutQuestion[],
    roomCode: string,
    channel: RealtimeChannel,
    userId: string,
    isHost: boolean,
    participants: TryoutParticipant[],
    startedAtMs?: number,
    durationSeconds?: number
  ) => void;
  onBack: () => void;
}

type LobbyMode = 'choose' | 'waiting' | 'joining';

export default function TryoutRoomLobby({
  nickname,
  initialJoinCode = '',
  onInitialJoinCodeConsumed,
  onStartExam,
  onBack,
}: TryoutRoomLobbyProps) {
  const [mode, setMode] = useState<LobbyMode>('choose');
  const [roomCode, setRoomCode] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [participants, setParticipants] = useState<TryoutParticipant[]>([]);
  const [copied, setCopied] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [maxP, setMaxP] = useState(10);
  const [error, setError] = useState('');
  const [myUserId, setMyUserId] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isStartingExam, setIsStartingExam] = useState(false);
  const [roomExamMode, setRoomExamMode] = useState<TryoutMode>('full');
  const durationSeconds = TRYOUT_MODE_INFO[roomExamMode].durationSeconds;
  const expectedQuestionCount = TRYOUT_MODE_INFO[roomExamMode].composition.TOTAL;
  const [sourceSelection, setSourceSelection] = useState<TryoutSourceSelection>({ TWK: 'model-lama', TIU: 'model-lama', TKP: 'model-lama' });
  const [sourceStock, setSourceStock] = useState<TryoutSourceStockMatrix | null>(null);
  const [openTryoutRooms, setOpenTryoutRooms] = useState<OpenRoomListing[]>([]);
  const [isPublicRoom, setIsPublicRoom] = useState(true);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const publisherRef = useRef<ReturnType<typeof startOpenRoomPublisher> | null>(null);
  const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const participantsRef = useRef<TryoutParticipant[]>([]);
  const maxPRef = useRef(maxP);
  const handingOffChannelRef = useRef(false);
  const actionLockRef = useRef(false);
  const autoJoinCodeRef = useRef('');

  const clearPendingTimeout = () => {
    if (connectTimeoutRef.current) {
      clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    maxPRef.current = maxP;
  }, [maxP]);

  // Generate tab-stable userId outside render so reconnects/refreshes keep the same identity.
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setMyUserId(getStableTryoutUserId(getOrCreateUserId()));
    });
    loadSkdOverview()
      .then((overview) => {
        if (active && overview.sourceStock) {
          setSourceStock(overview.sourceStock);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Cleanup channel on unmount unless handed off to TryoutRoomExamView
  useEffect(() => {
    return () => {
      clearPendingTimeout();
      publisherRef.current?.stop();
      if (!handingOffChannelRef.current) {
        channelRef.current?.unsubscribe();
      }
    };
  }, []);

  // Subscribe open tryout rooms in choose view
  useEffect(() => {
    if (mode !== 'choose' || !supabase) return;
    return subscribeOpenRooms('tryout', (rooms) => {
      setOpenTryoutRooms(rooms);
    });
  }, [mode]);

  // Publish open tryout room when host is in waiting room & toggled public
  useEffect(() => {
    if (mode !== 'waiting' || !isHost || !isPublicRoom || !roomCode || !myUserId || isStartingExam) {
      publisherRef.current?.stop();
      publisherRef.current = null;
      return;
    }
    const pub = startOpenRoomPublisher({
      kind: 'tryout',
      roomCode,
      hostUserId: myUserId,
      hostName: 'Host',
      playerCount: 1,
      maxPlayers: maxP,
    });
    publisherRef.current = pub;
    return () => {
      pub.stop();
      if (publisherRef.current === pub) {
        publisherRef.current = null;
      }
    };
  }, [mode, isHost, isPublicRoom, roomCode, myUserId, maxP, isStartingExam]);

  useEffect(() => {
    publisherRef.current?.update({ hostName: nickname || 'Host', playerCount: participants.length });
  }, [nickname, participants.length, mode, isHost, isPublicRoom, roomCode, myUserId, maxP, isStartingExam]);

  const ensureClientUserId = () => {
    if (myUserId) return myUserId;
    const generated = getStableTryoutUserId(getOrCreateUserId());
    setMyUserId(generated);
    return generated;
  };

  // ── Buat Room ──────────────────────────────────────────
  const handleCreateRoom = (recovery?: TryoutRoomRecovery) => {
    if (actionLockRef.current || isCreating || isJoining) return;
    if (!supabase) {
      setError('Fitur Tryout Bareng memerlukan koneksi ke server Supabase.');
      return;
    }

    actionLockRef.current = true;
    clearPendingTimeout();
    channelRef.current?.unsubscribe();
    channelRef.current = null;

    const uid = ensureClientUserId();
    const code = recovery?.roomCode ?? generateTryoutRoomCode();
    handingOffChannelRef.current = false;
    setRoomCode(code);
    setIsHost(true);
    setError('');
    setIsCreating(true);

    const me: TryoutParticipant = {
      userId: uid,
      nickname,
      isReady: false,
      isSubmitted: false,
      answeredCount: 0,
      deviceType: detectDevice(),
    };
    participantsRef.current = [me];
    setParticipants([me]);

    const channel = supabase.channel(`tryout-room-${code}`, {
      config: { presence: { key: uid } },
    });
    channelRef.current = channel;

    let subscribed = false;
    connectTimeoutRef.current = setTimeout(() => {
      if (!subscribed) {
        if (supabase) void supabase.removeChannel(channel).catch(() => {});
        else void channel.unsubscribe();
        channelRef.current = null;
        actionLockRef.current = false;
        setIsCreating(false);
        setError('Waktu koneksi habis saat membuat room. Periksa jaringan lalu coba lagi.');
      }
    }, 6000);

    channel
      .on('broadcast', { event: 'participant_join' }, ({ payload }) => {
        const p = payload as TryoutParticipant;
        const curr = participantsRef.current;
        const exists = curr.some((x) => x.userId === p.userId);
        if (!exists && curr.length >= maxPRef.current) {
          channel.send({
            type: 'broadcast',
            event: 'room_rejected',
            payload: { userId: p.userId, reason: 'Room sudah penuh!' },
          });
          return;
        }
        const nextList = exists
          ? curr.map((x) => (x.userId === p.userId ? { ...x, ...p } : x))
          : [...curr, p];
        participantsRef.current = nextList;
        setParticipants(nextList);

        // Kirim daftar peserta lengkap saat ini ke yang baru masuk
        channel.send({
          type: 'broadcast',
          event: 'room_state',
          payload: {
            hostId: uid,
            maxParticipants: maxPRef.current,
            participants: nextList,
          },
        });
      })
      .on('broadcast', { event: 'participant_ready' }, ({ payload }) => {
        const { userId, isReady } = payload as { userId: string; isReady: boolean };
        setParticipants((prev) => {
          const next = prev.map((p) => (p.userId === userId ? { ...p, isReady } : p));
          participantsRef.current = next;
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
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          subscribed = true;
          clearPendingTimeout();
          actionLockRef.current = false;
          setIsCreating(false);
          if (recovery) {
            handingOffChannelRef.current = true;
            const roster = [...(recovery.participants ?? []).filter(p => p.userId !== uid), me];
            participantsRef.current = roster;
            onStartExam(recovery.questions, code, channel, uid, true, roster, recovery.startedAtMs, recovery.durationSeconds);
            return;
          }
          setMode('waiting');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          subscribed = true;
          clearPendingTimeout();
          if (supabase) void supabase.removeChannel(channel).catch(() => {});
          else void channel.unsubscribe();
          channelRef.current = null;
          actionLockRef.current = false;
          setIsCreating(false);
          setError('Gagal membuat room tryout. Coba ulangi beberapa saat lagi.');
        }
      });
  };

  // ── Gabung Room ────────────────────────────────────────
  const handleJoinRoom = (overrideCode?: string) => {
    if (actionLockRef.current || isCreating || isJoining) return;
    const code = (overrideCode ?? joinInput).trim().toUpperCase();
    if (!code) {
      setError('Masukkan kode room terlebih dahulu.');
      return;
    }
    if (!supabase) {
      setError('Fitur Tryout Bareng memerlukan koneksi ke server Supabase.');
      return;
    }

    actionLockRef.current = true;
    clearPendingTimeout();
    channelRef.current?.unsubscribe();
    channelRef.current = null;

    const recovering = requestedRoomRecovery('tryout-room', code);
    const uid = ensureClientUserId();
    handingOffChannelRef.current = false;
    setRoomCode(code);
    setIsHost(false);
    setError('');
    setIsJoining(true);

    const me: TryoutParticipant = {
      userId: uid,
      nickname,
      isReady: false,
      isSubmitted: false,
      answeredCount: 0,
      deviceType: detectDevice(),
    };
    participantsRef.current = [me];

    const channel = supabase.channel(`tryout-room-${code}`, {
      config: { presence: { key: uid } },
    });
    channelRef.current = channel;

    let joined = false;
    const resumeFromServerFallback = async () => {
      if (joined) return false;
      try {
        const sync = await fetchTryoutRoomSync(code);
        const sess = sync.session;
        if (sess && sess.questionIds.length > 0 && sess.startedAtMs > 0) {
          const qs = await lookupQuestions(sess.questionIds);
          const byId = new Map(toTryoutQuestions(qs).map((q) => [q.id, q]));
          const selected = sess.questionIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
          if (selected.length === sess.questionIds.length) {
            joined = true;
            clearPendingTimeout();
            actionLockRef.current = false;
            setIsJoining(false);
            handingOffChannelRef.current = true;
            onStartExam(
              selected,
              code,
              channel,
              uid,
              sess.hostUserId === uid,
              sess.participants.length ? sess.participants : participantsRef.current,
              sess.startedAtMs,
              sess.durationSeconds
            );
            return true;
          }
        }
      } catch {
        // Fallback to local recovery below.
      }
      if (recovering?.kind === 'tryout-room' && recovering.questions.length > 0) {
        joined = true;
        clearPendingTimeout();
        actionLockRef.current = false;
        setIsJoining(false);
        handingOffChannelRef.current = true;
        onStartExam(
          recovering.questions,
          code,
          channel,
          uid,
          recovering.isHost,
          recovering.participants?.length ? recovering.participants : [me],
          recovering.startedAtMs,
          recovering.durationSeconds
        );
        return true;
      }
      return false;
    };

    connectTimeoutRef.current = setTimeout(() => {
      void resumeFromServerFallback().then((resumed) => {
        if (resumed || joined) return;
        channel.unsubscribe();
        channelRef.current = null;
        actionLockRef.current = false;
        setIsJoining(false);
        setMode('choose');
        setError(`Room "${code}" tidak ditemukan atau host belum siap. Periksa kembali kode room.`);
      });
    }, 6000);

    channel
      .on('broadcast', { event: 'room_state' }, ({ payload }) => {
        joined = true;
        clearPendingTimeout();
        actionLockRef.current = false;
        setIsJoining(false);
        setMode('waiting');
        const { maxParticipants, participants: remoteList } = payload as {
          hostId: string;
          maxParticipants: number;
          participants?: TryoutParticipant[];
        };
        setMaxP(maxParticipants);
        if (Array.isArray(remoteList) && remoteList.length > 0) {
          const merged = remoteList.some((x) => x.userId === uid) ? remoteList : [...remoteList, me];
          participantsRef.current = merged;
          setParticipants(merged);
        } else {
          setParticipants([me]);
        }
      })
      .on('broadcast', { event: 'room_rejected' }, ({ payload }) => {
        const { userId, reason } = payload as { userId: string; reason: string };
        if (userId === uid) {
          joined = true;
          clearPendingTimeout();
          channelRef.current?.unsubscribe();
          channelRef.current = null;
          actionLockRef.current = false;
          setIsJoining(false);
          setMode('choose');
          setError(reason || 'Gagal bergabung ke room.');
        }
      })
      .on('broadcast', { event: 'participant_join' }, ({ payload }) => {
        const p = payload as TryoutParticipant;
        setParticipants((prev) => {
          if (prev.find((x) => x.userId === p.userId)) return prev;
          const next = [...prev, p];
          participantsRef.current = next;
          return next;
        });
      })
      .on('broadcast', { event: 'participant_ready' }, ({ payload }) => {
        const { userId, isReady } = payload as { userId: string; isReady: boolean };
        setParticipants((prev) => {
          const next = prev.map((p) => (p.userId === userId ? { ...p, isReady } : p));
          participantsRef.current = next;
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
      .on('broadcast', { event: 'participant_kicked' }, ({ payload }) => {
        const { userId } = payload as { userId: string };
        if (userId === uid) {
          clearPendingTimeout();
          channelRef.current?.unsubscribe();
          channelRef.current = null;
          actionLockRef.current = false;
          setIsJoining(false);
          setMode('choose');
          setError('Kamu dikeluarkan oleh host dari room ini.');
        } else {
          setParticipants((prev) => {
            const next = prev.filter((p) => p.userId !== userId);
            participantsRef.current = next;
            return next;
          });
        }
      })
      .on('broadcast', { event: 'exam_start' }, ({ payload }) => {
        joined = true;
        clearPendingTimeout();
        actionLockRef.current = false;
        setIsJoining(false);
        const { questionIds, participants: roster, startedAtMs, durationSeconds: remoteDuration } = payload as {
          questionIds: string[];
          participants?: TryoutParticipant[];
          startedAtMs?: number;
          durationSeconds?: number;
        };
        void lookupQuestions(questionIds).then((questions) => {
          const byId = new Map(toTryoutQuestions(questions).map((q) => [q.id, q]));
          const selected = questionIds.flatMap((id) => byId.has(id) ? [byId.get(id)!] : []);
          if (selected.length !== questionIds.length) throw new Error('Soal sesi tidak lengkap.');
          handingOffChannelRef.current = true;
          onStartExam(selected, code, channel, uid, false,
            roster && roster.length > 0 ? roster : participantsRef.current, startedAtMs, remoteDuration);
        }).catch(() => setError('Gagal memuat soal sesi. Coba gabung kembali.'));
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          channel.send({
            type: 'broadcast',
            event: 'participant_join',
            payload: me,
          });
          setParticipants([me]);
          if (recovering) {
            channel.send({ type: 'broadcast', event: 'exam_resume_request', payload: { userId: uid } });
            void resumeFromServerFallback();
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          void resumeFromServerFallback().then((resumed) => {
            if (resumed || joined) return;
            joined = true;
            clearPendingTimeout();
            channel.unsubscribe();
            channelRef.current = null;
            actionLockRef.current = false;
            setIsJoining(false);
            setMode('choose');
            setError('Gagal terhubung ke room tryout. Periksa jaringan lalu coba lagi.');
          });
        }
      });
  };

  useEffect(() => {
    const code = initialJoinCode.trim().toUpperCase();
    if (!code || autoJoinCodeRef.current === code) return;
    const timer = window.setTimeout(() => {
      autoJoinCodeRef.current = code;
      setJoinInput(code);
      const recovery = requestedRoomRecovery('tryout-room', code);
      if (recovery?.kind === 'tryout-room' && recovery.isHost) handleCreateRoom(recovery);
      else handleJoinRoom(code);
      if (new URLSearchParams(window.location.search).has('pulihkan')) window.history.replaceState({}, '', window.location.pathname);
      onInitialJoinCodeConsumed?.();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialJoinCode, handleJoinRoom, onInitialJoinCodeConsumed]);

  // ── Toggle Siap ────────────────────────────────────────
  const handleToggleReady = () => {
    const uid = ensureClientUserId();
    const me = participants.find((p) => p.userId === uid);
    if (!me) return;
    const newReady = !me.isReady;
    setParticipants((prev) => {
      const next = prev.map((p) => (p.userId === uid ? { ...p, isReady: newReady } : p));
      participantsRef.current = next;
      return next;
    });
    channelRef.current?.send({
      type: 'broadcast',
      event: 'participant_ready',
      payload: { userId: uid, isReady: newReady },
    });
  };

  const roomStockValidation = roomExamMode === 'full' && sourceStock
    ? validateSkdSourceSelection(sourceStock, 'full', 'all', sourceSelection)
    : { ok: true, shortages: [] };
  const hasRoomShortage = roomStockValidation.shortages.length > 0;
  const roomShortageText = formatSourceShortageMessage(roomStockValidation.shortages);

  // ── Host Mulai ──────────────────────────────────────────
  const handleHostStart = async () => {
    if (actionLockRef.current || isStartingExam || !channelRef.current) return;
    if (hasRoomShortage) {
      setError(roomShortageText);
      return;
    }
    actionLockRef.current = true;
    setIsStartingExam(true);
    const uid = ensureClientUserId();
    let selected: TryoutQuestion[];
    try {
      const serverRes = await startTryoutExamWithMetaFromServer(
        uid,
        roomExamMode,
        'all',
        undefined,
        roomExamMode === 'skb-prakom-irittech' ? 'irittech' : 'all',
        roomExamMode === 'full' ? sourceSelection : undefined
      );
      if (!serverRes.questions || serverRes.questions.length !== expectedQuestionCount) {
        throw new Error(serverRes.error || `Paket tidak lengkap (${serverRes.questions?.length ?? 0}/${expectedQuestionCount} soal).`);
      }
      const exam = serverRes.questions;
      const questions = await lookupQuestions(exam.map((q) => q.id));
      const byId = new Map(toTryoutQuestions(questions).map((q) => [q.id, q]));
      selected = exam.flatMap((q) => byId.has(q.id) ? [byId.get(q.id)!] : []);
      if (selected.length !== exam.length || !channelRef.current) throw new Error('Soal tidak lengkap.');
    } catch (err) {
      actionLockRef.current = false;
      setIsStartingExam(false);
      setError(err instanceof Error && err.message ? err.message : 'Gagal menyiapkan paket soal. Periksa koneksi lalu coba lagi.');
      return;
    }

    actionLockRef.current = true;
    setIsStartingExam(true);
    setError('');
    publisherRef.current?.stop();
    publisherRef.current = null;

    const questionIds = selected.map((q) => q.id);
    const startedAtMs = Date.now();
    const roster = participantsRef.current.length > 0 ? participantsRef.current : participants;

    void saveTryoutRoomSessionToServer({
      roomCode,
      sessionEpoch: makeTryoutSessionEpoch(startedAtMs),
      hostUserId: uid,
      questionIds,
      startedAtMs,
      durationSeconds,
      participants: roster,
      status: 'active',
    });

    channelRef.current.send({
      type: 'broadcast',
      event: 'exam_start',
      payload: { questionIds, participants: roster, startedAtMs, durationSeconds },
    });

    handingOffChannelRef.current = true;
    onStartExam(selected, roomCode, channelRef.current, uid, true, roster, startedAtMs, durationSeconds);
  };

  // ── Kick peserta (host only) ───────────────────────────
  const handleKick = (userId: string) => {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'participant_kicked',
      payload: { userId },
    });
    setParticipants((prev) => {
      const next = prev.filter((p) => p.userId !== userId);
      participantsRef.current = next;
      return next;
    });
  };

  const myState = participants.find((p) => p.userId === myUserId);
  const allReady = participants.length >= 2 && participants.every((p) => p.isReady);

  const handleCopy = () => {
    navigator.clipboard.writeText(roomCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // ── View: Pilih mode ────────────────────────────────────
  if (mode === 'choose') {
    return (
      <div className="bg-background md:bg-surface md:rounded-[24px] md:border md:border-line overflow-x-clip">
        <div className="bg-surface-2/70 border-b border-line px-4 py-3">
          <div className="flex items-center gap-3 max-w-xl mx-auto">
            <motion.button
              type="button"
              onClick={() => {
                clearPendingTimeout();
                channelRef.current?.unsubscribe();
                channelRef.current = null;
                actionLockRef.current = false;
                onBack();
              }}
              aria-label="Kembali ke Tryout"
              className="w-11 h-11 rounded-xl border border-line bg-surface-2 text-ink hover:bg-surface-2 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
              whileTap={{ scale: 0.94 }}
            >
              <ArrowLeft className="w-5 h-5" />
            </motion.button>
            <div>
              <h1 className="font-display font-black text-ink text-lg">👥 Tryout Bareng</h1>
              <p className="text-xs text-ink-2 font-semibold">Ujian sinkron, hasil bareng</p>
            </div>
          </div>
        </div>

        <div className="max-w-xl mx-auto px-4 py-5 pb-6 flex flex-col gap-4">
          {error && (
            <div role="alert" className="bg-rose-500/15 border border-rose-500/40 rounded-2xl p-3 text-xs sm:text-sm font-bold text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
              <span className="flex-1">{error}</span>
            </div>
          )}

          {/* Info cara kerja */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-surface rounded-2xl border border-emerald-500/30 p-4 text-ink">
            <h2 className="font-display font-black text-sm text-emerald-700 mb-2">ℹ️ Cara Kerja</h2>
            {['Host buat room → dapat kode → bagikan ke teman', 'Semua peserta klik Siap → host mulai ujian', 'Soal sama, timer bersamaan, dikerjakan sendiri', 'Setelah semua submit → leaderboard muncul bersama'].map((s, i) => (
              <p key={i} className="text-xs sm:text-sm text-ink-2 font-semibold flex gap-2 mb-1">
                <span className="text-emerald-400 font-black">{i + 1}.</span>{s}
              </p>
            ))}
          </motion.div>

          {/* Maks peserta */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="bg-surface rounded-2xl border border-line p-4">
            <label className="font-display font-extrabold text-ink-2 text-xs uppercase tracking-wider block mb-2.5">
              Maks. Peserta Room
            </label>
            <div className="flex gap-2">
              {[2, 5, 10, 20, 50].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={isCreating || isJoining}
                  onClick={() => setMaxP(n)}
                  className={`flex-1 min-h-[44px] py-2 rounded-xl border font-display font-black text-sm transition-all cursor-pointer disabled:opacity-50 ${
                    maxP === n
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                      : 'border-line bg-surface-2 text-ink-2 hover:border-slate-500'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-surface rounded-2xl border border-line p-4">
            <p className="font-display font-extrabold text-ink-2 text-xs uppercase tracking-wider mb-2">Paket &amp; Durasi Ujian</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {([
                { mode: 'full' as TryoutMode, title: 'Tryout SKD Penuh', meta: '110 soal · 100 menit' },
                { mode: 'skb-prakom-irittech' as TryoutMode, title: 'SKB Prakom · Irit Tech ID', meta: `${sourceStock?.iritTechCount ?? 90} soal · 90 menit` },
              ]).map((opt) => {
                const active = roomExamMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setRoomExamMode(opt.mode);
                      setError('');
                    }}
                    className={`rounded-xl border p-2.5 text-left cursor-pointer transition-all ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/15 text-ink'
                        : 'border-line bg-background text-ink-2 hover:bg-surface-2'
                    }`}
                  >
                    <p className="font-display font-black text-xs">{opt.title}</p>
                    <p className="text-[11px] font-semibold text-ink-2 mt-0.5">{opt.meta}</p>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-ink-2">Timer dimulai bersamaan saat host memulai tryout.</p>
          </motion.div>

          {roomExamMode === 'full' ? (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="bg-surface rounded-2xl border border-line p-4">
              <label className="font-display font-extrabold text-ink-2 text-xs uppercase tracking-wider block mb-1.5">Sumber Soal per Subtes</label>
              <p className="mb-3 text-[11px] text-ink-2">Pilihan host dipakai identik untuk semua peserta: 30 TWK, 35 TIU, 45 TKP.</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['TWK', 'TIU', 'TKP'] as const).map((pilar) => {
                  const needed = TRYOUT_MODE_INFO.full.composition[pilar];
                  const curSrc = sourceSelection[pilar];
                  const curAvail = sourceStock ? getAvailableStockForPilarSource(sourceStock, pilar, curSrc) : null;
                  const isShort = curAvail !== null && curAvail < needed;
                  return (
                    <label key={pilar} className="min-w-0">
                      <span className="mb-1 block text-[11px] font-bold text-ink">{pilar} (butuh {needed})</span>
                      <select
                        value={curSrc}
                        onChange={(event) => {
                          setError('');
                          setSourceSelection((current) => ({ ...current, [pilar]: event.target.value as TryoutPilarSource }));
                        }}
                        className={`w-full rounded-lg border bg-background px-2 py-2 text-[11px] font-semibold text-ink ${isShort ? 'border-rose-500' : 'border-line'}`}
                      >
                        {(['model-lama', 'yudi', 'mixed', 'tegar'] as const).map((srcKey) => {
                          const info = TRYOUT_PILAR_SOURCE_INFO[srcKey];
                          const avail = sourceStock ? getAvailableStockForPilarSource(sourceStock, pilar, srcKey) : null;
                          const short = avail !== null && avail < needed;
                          return (
                            <option key={srcKey} value={srcKey} disabled={short && srcKey !== curSrc}>
                              {info.shortLabel}{avail !== null ? (short ? ` (${avail} — kurang ${needed - avail})` : ` (${avail.toLocaleString('id-ID')})`) : ''}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                  );
                })}
              </div>
              {hasRoomShortage && (
                <div role="alert" className="mt-2.5 rounded-xl border border-rose-500/50 bg-rose-500/10 p-2.5 text-[11px] font-semibold text-rose-800">
                  {roomShortageText}
                </div>
              )}
              <p className="mt-2 text-[10px] text-ink-2">Saat ujian, nomor tetap TWK 1–30, TIU 31–65, lalu TKP 66–110.</p>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="bg-surface rounded-2xl border border-amber-500/40 p-4">
              <p className="font-display font-extrabold text-amber-800 text-xs uppercase tracking-wider mb-1">SKB Prakom · Irit Tech ID</p>
              <p className="text-[11px] text-ink-2 leading-relaxed">
                Seluruh peserta room menerima tepat {sourceStock?.iritTechCount ?? 90} soal SKB Pranata Komputer dari Irit Tech ID dengan urutan identik.
                Soal SKB Prakom terpisah total dari paket SKD.
              </p>
            </motion.div>
          )}

          {/* Tombol buat / gabung */}
          <motion.button
            type="button"
            onClick={() => handleCreateRoom()}
            disabled={isCreating || isJoining || hasRoomShortage}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14 }}
            className="flex items-center gap-4 w-full px-5 py-4 bg-emerald-500 hover:bg-emerald-400 text-white rounded-2xl border-b-[5px] border-emerald-700 active:border-b-0 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
            whileTap={{ scale: 0.98 }}
          >
            <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center text-2xl flex-shrink-0">
              {isCreating ? <Loader2 className="w-6 h-6 animate-spin text-ink" /> : '🏠'}
            </div>
            <div className="text-left flex-1 min-w-0">
              <p className="font-display font-black text-lg leading-tight">{isCreating ? 'Menyiapkan Room…' : 'Buat Room'}</p>
              <p className="text-emerald-50/90 text-xs sm:text-sm font-semibold mt-0.5">
                {isCreating ? 'Menghubungkan ke server realtime…' : 'Jadi host, bagikan kode ke teman'}
              </p>
            </div>
          </motion.button>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex gap-2">
            <input
              value={joinInput}
              onChange={(e) => {
                setJoinInput(e.target.value.toUpperCase());
                if (error) setError('');
              }}
              placeholder="Kode (mis: TRY123)"
              maxLength={8}
              disabled={isCreating || isJoining}
              className="flex-1 min-w-0 border border-line rounded-xl px-3 py-3 font-display font-extrabold text-xs sm:text-sm text-ink focus:outline-none focus:border-sky-400 uppercase tracking-wider sm:tracking-widest bg-background disabled:opacity-60"
            />
            <motion.button
              type="button"
              onClick={() => handleJoinRoom()}
              disabled={!joinInput.trim() || isCreating || isJoining}
              className="bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-white font-display font-black px-5 min-h-[44px] rounded-xl border-b-4 border-sky-700 active:border-b-0 transition-all flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed flex-shrink-0"
              whileTap={{ scale: 0.96 }}
            >
              {isJoining ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Masuk…
                </>
              ) : (
                'Masuk'
              )}
            </motion.button>
          </motion.div>

          {/* Open Tryout Rooms */}
          {supabase && (
            <div className="rounded-2xl border border-line bg-surface p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="flex items-center gap-1.5 text-[11px] font-display font-extrabold uppercase tracking-wider text-emerald-700">
                  <Globe className="w-3.5 h-3.5" />
                  Room Tryout Terbuka ({openTryoutRooms.length})
                </span>
                <span className="text-[10px] font-bold text-ink-2/75">Realtime</span>
              </div>
              {openTryoutRooms.length === 0 ? (
                <p className="text-xs text-ink-2">
                  Belum ada room tryout terbuka. Buat room baru agar teman lain bisa langsung ikut!
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {openTryoutRooms.slice(0, 6).map((room) => (
                    <div
                      key={room.roomCode}
                      className="flex items-center justify-between gap-2 rounded-xl bg-background border border-line px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-display font-extrabold text-ink truncate">
                          Room {room.hostName}
                        </p>
                        <p className="text-[10px] text-ink-2">
                          Kode {room.roomCode} · {room.playerCount}/{room.maxPlayers} peserta
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isCreating || isJoining}
                        onClick={() => handleJoinRoom(room.roomCode)}
                        className="min-h-[36px] px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-white font-display font-black text-xs flex-shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        Masuk
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── View: Ruang Tunggu ──────────────────────────────────
  return (
    <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 bg-background md:bg-surface md:rounded-[24px] md:border md:border-line overflow-x-clip">
      {/* Header */}
      <div className="bg-surface-2/70 border-b border-line px-4 py-3">
        <div className="flex items-center gap-3 max-w-xl mx-auto">
          <motion.button
            type="button"
            onClick={() => {
              clearPendingTimeout();
              actionLockRef.current = false;
              setIsStartingExam(false);
              channelRef.current?.send({ type: 'broadcast', event: 'participant_leave', payload: { userId: myUserId } });
              channelRef.current?.unsubscribe();
              channelRef.current = null;
              setMode('choose');
              setParticipants([]);
            }}
            aria-label="Kembali ke pilihan room"
            className="w-11 h-11 rounded-xl border border-line bg-surface-2 text-ink hover:bg-surface-2 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
            whileTap={{ scale: 0.94 }}
          >
            <ArrowLeft className="w-5 h-5" />
          </motion.button>
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-black text-ink text-lg">Ruang Tunggu</h1>
            <p className="text-xs text-ink-2 font-semibold">{isHost ? '👑 Kamu adalah host' : '🎯 Menunggu host memulai'}</p>
          </div>
          <div className="flex items-center gap-1 text-sm font-bold text-ink-2 tabular-nums">
            <Users className="w-4 h-4 text-sky-400" />
            {participants.length}/{maxP}
          </div>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-4 pb-6 flex flex-col gap-4">
        {error && (
          <div role="alert" className="bg-rose-500/15 border border-rose-500/40 rounded-2xl p-3 text-xs sm:text-sm font-bold text-rose-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
            <span className="flex-1">{error}</span>
          </div>
        )}

        {/* Kode room */}
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="bg-surface rounded-2xl border border-emerald-500/40 p-4 text-center">
          <p className="text-emerald-700 text-xs font-extrabold uppercase tracking-wider mb-1">KODE ROOM</p>
          <p className="text-4xl font-display font-black text-ink tracking-widest mb-3">{roomCode}</p>
          <button
            type="button"
            onClick={handleCopy}
            className={`flex items-center gap-2 mx-auto px-4 min-h-[44px] py-2 rounded-xl border font-display font-bold text-sm transition-all cursor-pointer ${
              copied ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : 'border-line bg-surface-2 text-ink hover:border-slate-500'
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Tersalin!' : 'Salin Kode'}
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => setIsPublicRoom((v) => !v)}
              className={`mt-2.5 inline-flex items-center gap-1.5 px-3 min-h-[36px] py-1.5 rounded-xl border text-[11px] font-display font-extrabold cursor-pointer ${
                isPublicRoom
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-line bg-background text-ink-2'
              }`}
            >
              {isPublicRoom ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {isPublicRoom ? 'Room Terbuka (Publik)' : 'Room Privat (Khusus Kode)'}
            </button>
          )}
        </motion.div>

        {isHost && (
          <RoomInvitePicker
            roomKind="tryout"
            roomCode={roomCode}
            isHost={isHost}
            playerCount={participants.length}
            maxPlayers={maxP}
          />
        )}

        {/* Daftar peserta */}
        <div className="bg-surface rounded-2xl border border-line overflow-hidden">
          <div className="px-4 py-3 border-b border-line bg-surface-2/70 flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" />
            <h3 className="font-display font-black text-ink text-sm">Peserta ({participants.length})</h3>
          </div>

          <AnimatePresence>
            {participants.map((p, i) => (
              <motion.div
                key={p.userId}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center gap-3 px-4 py-3 border-b border-line last:border-0"
              >
                {/* Avatar */}
                <PlayerAvatar
                  nickname={p.nickname}
                  tone={p.userId === myUserId ? 'indigo' : 'slate'}
                  size="sm"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-ink text-sm truncate">{p.nickname}</span>
                    {p.deviceType && (
                      <span
                        title={p.deviceType === 'mobile' ? 'HP (Mobile)' : 'Web Desktop'}
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                          p.deviceType === 'mobile'
                            ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                            : 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                        }`}
                      >
                        {p.deviceType === 'mobile' ? '📱' : '💻'}
                      </span>
                    )}
                    {i === 0 && <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400 flex-shrink-0" />}
                    {p.userId === myUserId && <span className="text-xs text-ink-2">(kamu)</span>}
                  </div>
                </div>
                {/* Status ready */}
                <span className={`text-xs font-black px-2 py-1 rounded-lg flex-shrink-0 ${p.isReady ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-surface-2 text-ink-2 border border-line'}`}>
                  {p.isReady ? '✅ Siap' : '⏳ Belum'}
                </span>
                {/* Kick button (host only, bukan diri sendiri) */}
                {isHost && p.userId !== myUserId && (
                  <button
                    type="button"
                    aria-label={`Keluarkan ${p.nickname}`}
                    onClick={() => handleKick(p.userId)}
                    className="w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-300 hover:bg-rose-500/25 transition-colors flex-shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {participants.length === 1 && (
            <div className="px-4 py-6 text-center">
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: 'linear' }} className="inline-block mb-2">
                <Loader2 className="w-7 h-7 text-ink-2/75" />
              </motion.div>
              <p className="text-sm text-ink-2 font-semibold">Menunggu peserta lain...</p>
            </div>
          )}
        </div>

        {/* Tombol Siap */}
        <motion.button
          type="button"
          onClick={handleToggleReady}
          className={`w-full min-h-[44px] py-3.5 font-display font-black text-base rounded-2xl transition-all cursor-pointer ${
            myState?.isReady
              ? 'bg-surface-2 border border-line text-ink hover:bg-primary-soft'
              : 'bg-emerald-500 hover:bg-emerald-400 text-white border-b-4 border-emerald-700 active:border-b-0'
          }`}
          whileTap={{ y: 3 }}
        >
          <span className="flex items-center justify-center gap-2">
            <Shield className="w-5 h-5" />
            {myState?.isReady ? '✅ Siap — Batalkan' : 'Saya Siap!'}
          </span>
        </motion.button>

        {/* Host: Mulai Ujian */}
        {isHost && (
          <AnimatePresence>
            {allReady && (
              <motion.button
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                type="button"
                disabled={isStartingExam}
                onClick={handleHostStart}
                className="w-full min-h-[44px] py-4 bg-sky-500 hover:bg-sky-400 text-white font-display font-black text-base rounded-2xl border-b-4 border-sky-700 active:border-b-0 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                whileTap={{ scale: 0.97 }}
              >
                <span className="flex items-center justify-center gap-2">
                  {isStartingExam ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                  {isStartingExam ? 'Memulai ujian…' : `Mulai Ujian! (${participants.length} peserta)`}
                </span>
              </motion.button>
            )}
            {!allReady && participants.length >= 2 && (
              <p className="text-center text-sm text-ink-2 font-semibold">
                ⏳ Tunggu semua peserta klik Siap...
              </p>
            )}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

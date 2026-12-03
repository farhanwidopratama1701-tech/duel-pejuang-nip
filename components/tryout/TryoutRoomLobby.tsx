'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Copy, Check, Crown, Users, Loader2, Play, Shield, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { generateTryoutRoomCode, shuffleArray } from '@/lib/tryoutLogic';
import { isPlayableQuestion, getOrCreateUserId } from '@/lib/gameLogic';
import { detectDevice } from '@/lib/presenceSupabase';
import { SOAL_COMPOSITION, type TryoutParticipant, type TryoutQuestion } from '@/lib/tryoutTypes';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface TryoutRoomLobbyProps {
  nickname: string;
  onStartExam: (
    questions: TryoutQuestion[],
    roomCode: string,
    channel: RealtimeChannel,
    userId: string,
    isHost: boolean,
    participants: TryoutParticipant[],
    startedAtMs?: number
  ) => void;
  onBack: () => void;
  allQuestions: TryoutQuestion[];
}

type LobbyMode = 'choose' | 'waiting' | 'joining';

export default function TryoutRoomLobby({
  nickname,
  onStartExam,
  onBack,
  allQuestions,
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
  const channelRef = useRef<RealtimeChannel | null>(null);
  const participantsRef = useRef<TryoutParticipant[]>([]);
  const maxPRef = useRef(maxP);
  const handingOffChannelRef = useRef(false);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    maxPRef.current = maxP;
  }, [maxP]);

  // Generate unique per-tab userId outside render to keep render pure
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const suffix = Math.random().toString(36).slice(2, 6);
      setMyUserId(`${getOrCreateUserId()}-${suffix}`);
    });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup channel on unmount unless handed off to TryoutRoomExamView
  useEffect(() => {
    return () => {
      if (!handingOffChannelRef.current) {
        channelRef.current?.unsubscribe();
      }
    };
  }, []);

  const ensureClientUserId = () => {
    if (myUserId) return myUserId;
    const generated = `${getOrCreateUserId()}-${Math.random().toString(36).slice(2, 6)}`;
    setMyUserId(generated);
    return generated;
  };

  // ── Buat Room ──────────────────────────────────────────
  const handleCreateRoom = () => {
    if (!supabase) return;
    const uid = ensureClientUserId();
    const code = generateTryoutRoomCode();
    handingOffChannelRef.current = false;
    setRoomCode(code);
    setIsHost(true);
    setError('');
    setMode('waiting');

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
      .subscribe();
  };

  // ── Gabung Room ────────────────────────────────────────
  const handleJoinRoom = () => {
    if (!supabase || !joinInput.trim()) return;
    const uid = ensureClientUserId();
    const code = joinInput.trim().toUpperCase();
    handingOffChannelRef.current = false;
    setRoomCode(code);
    setIsHost(false);
    setMode('waiting');
    setError('');

    const me: TryoutParticipant = {
      userId: uid,
      nickname,
      isReady: false,
      isSubmitted: false,
      answeredCount: 0,
      deviceType: detectDevice(),
    };
    participantsRef.current = [me];

    const channel = supabase.channel(`tryout-room-${code}`);
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'room_state' }, ({ payload }) => {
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
        }
      })
      .on('broadcast', { event: 'room_rejected' }, ({ payload }) => {
        const { userId, reason } = payload as { userId: string; reason: string };
        if (userId === uid) {
          channelRef.current?.unsubscribe();
          channelRef.current = null;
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
          channelRef.current?.unsubscribe();
          channelRef.current = null;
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
        const { questionIds, participants: roster, startedAtMs } = payload as {
          questionIds: string[];
          participants?: TryoutParticipant[];
          startedAtMs?: number;
        };
        const playablePool = allQuestions.filter(isPlayableQuestion);
        const byId = new Map(playablePool.map((q) => [q.id, q]));
        const selected = questionIds
          .map((id) => byId.get(id))
          .filter((q): q is TryoutQuestion => !!q);
        handingOffChannelRef.current = true;
        onStartExam(
          selected,
          code,
          channel,
          uid,
          false,
          roster && roster.length > 0 ? roster : participantsRef.current,
          startedAtMs
        );
      })
      .subscribe(() => {
        // Umumkan ke semua bahwa kita join
        channel.send({
          type: 'broadcast',
          event: 'participant_join',
          payload: me,
        });
        setParticipants([me]);
      });
  };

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

  // ── Host Mulai ──────────────────────────────────────────
  const handleHostStart = () => {
    if (!channelRef.current) return;
    const uid = ensureClientUserId();
    const playable = allQuestions.filter(isPlayableQuestion);
    const twk = shuffleArray(playable.filter((q) => q.kategori === 'TWK')).slice(0, SOAL_COMPOSITION.TWK);
    const tiu = shuffleArray(playable.filter((q) => q.kategori === 'TIU')).slice(0, SOAL_COMPOSITION.TIU);
    const tkp = shuffleArray(playable.filter((q) => q.kategori === 'TKP')).slice(0, SOAL_COMPOSITION.TKP);
    const selected = [...twk, ...tiu, ...tkp];
    const questionIds = selected.map((q) => q.id);
    const startedAtMs = Date.now();
    const roster = participantsRef.current.length > 0 ? participantsRef.current : participants;

    channelRef.current.send({
      type: 'broadcast',
      event: 'exam_start',
      payload: { questionIds, participants: roster, startedAtMs },
    });

    handingOffChannelRef.current = true;
    onStartExam(selected, roomCode, channelRef.current, uid, true, roster, startedAtMs);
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
      <div className="min-h-full rounded-3xl overflow-hidden bg-gradient-to-b from-emerald-50 to-teal-50">
        <div className="bg-white border-b-2 border-slate-900 shadow-[0_3px_0px_0px_#0f172a] px-4 py-3">
          <div className="flex items-center gap-3 max-w-xl mx-auto">
            <motion.button onClick={onBack} aria-label="Kembali" className="w-9 h-9 rounded-xl border-2 border-slate-900 bg-slate-100 flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-0.5 active:shadow-none transition-all" whileTap={{ scale: 0.9 }}>
              <ArrowLeft className="w-5 h-5" />
            </motion.button>
            <div>
              <h1 className="font-black text-slate-900 text-xl">👥 Tryout Bareng</h1>
              <p className="text-xs text-slate-500 font-semibold">Ujian sinkron, hasil bareng</p>
            </div>
          </div>
        </div>

        <div className="max-w-xl mx-auto px-4 py-6 flex flex-col gap-4">
          {error && (
            <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-3 text-sm font-bold text-red-700">
              ⚠️ {error}
            </div>
          )}

          {/* Info cara kerja */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-emerald-600 rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-4 text-white">
            <h2 className="font-black text-base mb-2">ℹ️ Cara Kerja</h2>
            {['Host buat room → dapat kode → bagikan ke teman', 'Semua peserta klik Siap → host mulai ujian', 'Soal sama, timer bersamaan, dikerjakan sendiri', 'Setelah semua submit → leaderboard muncul bersama'].map((s, i) => (
              <p key={i} className="text-sm text-white/90 font-semibold flex gap-2 mb-1">
                <span className="text-white/60">{i + 1}.</span>{s}
              </p>
            ))}
          </motion.div>

          {/* Maks peserta */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white rounded-2xl border-2 border-slate-200 p-4">
            <label className="font-black text-slate-900 text-sm block mb-2">Maks. Peserta Room</label>
            <div className="flex gap-2">
              {[2, 5, 10, 20, 50].map((n) => (
                <button key={n} onClick={() => setMaxP(n)} className={`flex-1 py-2 rounded-xl border-2 font-black text-sm transition-all ${maxP === n ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-600'}`}>
                  {n}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Tombol buat / gabung */}
          <motion.button onClick={handleCreateRoom} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex items-center gap-4 w-full px-5 py-4 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-2xl border-2 border-slate-900 shadow-[5px_5px_0px_0px_#0f172a] active:translate-y-1 active:shadow-[2px_2px_0px_0px_#0f172a] transition-all" whileTap={{ scale: 0.98 }}>
            <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center text-2xl">🏠</div>
            <div className="text-left flex-1">
              <p className="font-black text-lg">Buat Room</p>
              <p className="text-white/80 text-sm font-semibold">Jadi host, bagikan kode ke teman</p>
            </div>
          </motion.button>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="flex gap-2">
            <input
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
              placeholder="Kode Room (mis: TRY-X7K)"
              maxLength={8}
              className="flex-1 border-2 border-slate-900 rounded-xl px-3 py-3 font-bold text-slate-900 focus:outline-none focus:border-emerald-500 uppercase tracking-widest bg-white shadow-[2px_2px_0px_0px_#0f172a]"
            />
            <motion.button onClick={handleJoinRoom} disabled={!joinInput.trim()} className="bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white font-black px-5 rounded-xl border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all" whileTap={{ scale: 0.96 }}>
              Masuk
            </motion.button>
          </motion.div>
        </div>
      </div>
    );
  }

  // ── View: Ruang Tunggu ──────────────────────────────────
  return (
    <div className="min-h-full rounded-3xl overflow-hidden bg-gradient-to-b from-emerald-50 to-teal-50">
      {/* Header */}
      <div className="bg-white border-b-2 border-slate-900 shadow-[0_3px_0px_0px_#0f172a] px-4 py-3">
        <div className="flex items-center gap-3 max-w-xl mx-auto">
          <motion.button
            onClick={() => {
              channelRef.current?.send({ type: 'broadcast', event: 'participant_leave', payload: { userId: myUserId } });
              channelRef.current?.unsubscribe();
              setMode('choose');
              setParticipants([]);
            }}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl border-2 border-slate-900 bg-slate-100 flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-0.5 transition-all"
            whileTap={{ scale: 0.9 }}
          >
            <ArrowLeft className="w-5 h-5" />
          </motion.button>
          <div className="flex-1">
            <h1 className="font-black text-slate-900 text-xl">Ruang Tunggu</h1>
            <p className="text-xs text-slate-500 font-semibold">{isHost ? '👑 Kamu adalah host' : '🎯 Menunggu host memulai'}</p>
          </div>
          <div className="flex items-center gap-1 text-sm font-bold text-slate-600">
            <Users className="w-4 h-4" />
            {participants.length}/{maxP}
          </div>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-4 flex flex-col gap-4">

        {/* Kode room */}
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-emerald-600 rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-4 text-center">
          <p className="text-white/70 text-xs font-bold mb-1">KODE ROOM</p>
          <p className="text-4xl font-black text-white tracking-widest mb-3">{roomCode}</p>
          <button onClick={handleCopy} className={`flex items-center gap-2 mx-auto px-4 py-2 rounded-xl border-2 font-bold text-sm transition-all ${copied ? 'border-white bg-white text-emerald-700' : 'border-white/50 bg-white/20 text-white hover:bg-white/30'}`}>
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Tersalin!' : 'Salin Kode'}
          </button>
        </motion.div>

        {/* Daftar peserta */}
        <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-[3px_3px_0px_0px_#cbd5e1] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-500" />
            <h3 className="font-black text-slate-900 text-sm">Peserta ({participants.length})</h3>
          </div>

          <AnimatePresence>
            {participants.map((p, i) => (
              <motion.div
                key={p.userId}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center gap-3 px-4 py-3 border-b border-slate-50 last:border-0"
              >
                {/* Avatar */}
                <div className={`w-9 h-9 rounded-xl border-2 border-slate-900 flex items-center justify-center font-black text-white text-sm flex-shrink-0 ${p.userId === myUserId ? 'bg-indigo-500' : 'bg-slate-500'}`}>
                  {p.nickname.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-900 text-sm truncate">{p.nickname}</span>
                    {p.deviceType && (
                      <span
                        title={p.deviceType === 'mobile' ? 'HP (Mobile)' : 'Web Desktop'}
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded border border-slate-200 ${
                          p.deviceType === 'mobile' ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600'
                        }`}
                      >
                        {p.deviceType === 'mobile' ? '📱' : '💻'}
                      </span>
                    )}
                    {i === 0 && <Crown className="w-3.5 h-3.5 text-yellow-500 fill-yellow-400 flex-shrink-0" />}
                    {p.userId === myUserId && <span className="text-xs text-slate-400">(kamu)</span>}
                  </div>
                </div>
                {/* Status ready */}
                <span className={`text-xs font-black px-2 py-1 rounded-lg flex-shrink-0 ${p.isReady ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                  {p.isReady ? '✅ Siap' : '⏳ Belum'}
                </span>
                {/* Kick button (host only, bukan diri sendiri) */}
                {isHost && p.userId !== myUserId && (
                  <button onClick={() => handleKick(p.userId)} className="w-7 h-7 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-red-400 hover:bg-red-100 transition-colors flex-shrink-0">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {participants.length === 1 && (
            <div className="px-4 py-6 text-center">
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: 'linear' }} className="inline-block mb-2">
                <Loader2 className="w-8 h-8 text-slate-300" />
              </motion.div>
              <p className="text-sm text-slate-400 font-semibold">Menunggu peserta lain...</p>
            </div>
          )}
        </div>

        {/* Tombol Siap */}
        <motion.button
          onClick={handleToggleReady}
          className={`w-full py-4 font-black text-lg rounded-2xl border-2 border-slate-900 transition-all active:translate-y-1 active:shadow-none ${
            myState?.isReady
              ? 'bg-slate-200 text-slate-600 shadow-[3px_3px_0px_0px_#0f172a]'
              : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-[4px_4px_0px_0px_#0f172a]'
          }`}
          whileTap={{ y: 4 }}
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
                onClick={handleHostStart}
                className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-black text-lg rounded-2xl border-2 border-slate-900 shadow-[5px_5px_0px_0px_#0f172a] active:translate-y-1 active:shadow-[2px_2px_0px_0px_#0f172a] transition-all"
                whileTap={{ scale: 0.97 }}
              >
                <span className="flex items-center justify-center gap-2">
                  <Play className="w-5 h-5" />
                  Mulai Ujian! ({participants.length} peserta)
                </span>
              </motion.button>
            )}
            {!allReady && participants.length >= 2 && (
              <p className="text-center text-sm text-slate-500 font-semibold">
                ⏳ Tunggu semua peserta klik Siap...
              </p>
            )}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

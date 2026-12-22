'use client';

import { motion } from 'framer-motion';
import { Copy, Check, Swords, ArrowLeftRight, Bot, Users, Link2, Loader2, Globe, Lock, Shield, Clock } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { startOpenRoomPublisher } from '@/lib/openRoomsSupabase';
import { getArenaRoomReadySummary } from '@/lib/gameLogic';
import { playSound } from '@/lib/soundEffects';
import RoomInvitePicker from './RoomInvitePicker';
import PlayerAvatar from './PlayerAvatar';
import {
  BattleMode,
  BATTLE_MODE_INFO,
  FORMASI_INFO,
  ARENA_FOCUS_OPTIONS,
  ARENA_QUESTION_TIME_OPTIONS,
  DEFAULT_ARENA_QUESTION_SECONDS,
  type ArenaQuestionFocus,
  RoomMember,
  TeamId,
} from '@/lib/types';

interface WaitingRoomProps {
  roomCode: string;
  battleMode: BattleMode;
  arenaFocus?: ArenaQuestionFocus;
  questionSeconds?: number;
  members: RoomMember[];
  myUserId: string;
  isHost: boolean;
  onSwitchTeam: (targetTeam: TeamId) => void;
  onToggleReady?: () => void;
  onChangeQuestionSeconds?: (seconds: number) => void;
  onStartMatch: (fillWithBots: boolean) => void;
  onCancel: () => void;
}

export default function WaitingRoom({
  roomCode,
  battleMode,
  arenaFocus = 'all',
  questionSeconds = DEFAULT_ARENA_QUESTION_SECONDS,
  members,
  myUserId,
  isHost,
  onSwitchTeam,
  onToggleReady,
  onChangeQuestionSeconds,
  onStartMatch,
  onCancel,
}: WaitingRoomProps) {
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [startingMode, setStartingMode] = useState<'none' | 'normal' | 'bots'>('none');
  const [isPublicRoom, setIsPublicRoom] = useState(true);
  const startLockRef = useRef(false);
  const publisherRef = useRef<ReturnType<typeof startOpenRoomPublisher> | null>(null);
  const latestListingRef = useRef({ hostName: '', playerCount: 0 });

  const triggerStart = (fillWithBots: boolean) => {
    if (startLockRef.current) return;
    startLockRef.current = true;
    publisherRef.current?.stop();
    publisherRef.current = null;
    setStartingMode(fillWithBots ? 'bots' : 'normal');
    playSound('click');
    onStartMatch(fillWithBots);
  };

  useEffect(() => {
    playSound('click');
  }, []);

  const modeInfo = BATTLE_MODE_INFO[battleMode];
  const teamSize = modeInfo.teamSize;
  const teamA = members.filter((m) => m.team === 'A');
  const teamB = members.filter((m) => m.team === 'B');
  const me = members.find((m) => m.userId === myUserId);
  const myTeam: TeamId = me?.team ?? 'A';
  const otherTeam: TeamId = myTeam === 'A' ? 'B' : 'A';
  const otherTeamCount = otherTeam === 'A' ? teamA.length : teamB.length;
  const canSwitchTeam = otherTeamCount < teamSize;

  const totalHuman = members.length;
  const totalSlots = teamSize * 2;
  const isFull = totalHuman >= totalSlots && teamA.length === teamSize && teamB.length === teamSize;
  const emptySlots = Math.max(0, totalSlots - totalHuman);
  const hostName = me?.nickname || members[0]?.nickname || 'Host';
  const { readyHumanCount, totalHumans, allHumansReady } = getArenaRoomReadySummary(members);
  const amIReady = Boolean(me?.isReady);
  const readyGateBlocked = Boolean(onToggleReady) && !allHumansReady;

  useEffect(() => {
    if (!isHost || !isPublicRoom || startingMode !== 'none') {
      publisherRef.current?.stop();
      publisherRef.current = null;
      return;
    }
    const pub = startOpenRoomPublisher({
      kind: 'arena',
      roomCode,
      hostUserId: myUserId,
      hostName: latestListingRef.current.hostName,
      battleMode,
      playerCount: latestListingRef.current.playerCount,
      maxPlayers: totalSlots,
    });
    publisherRef.current = pub;
    return () => {
      pub.stop();
      if (publisherRef.current === pub) {
        publisherRef.current = null;
      }
    };
  }, [isHost, isPublicRoom, startingMode, roomCode, myUserId, battleMode, totalSlots]);

  // Keep the existing publication alive as players join or change names.
  // Recreating it on each member update emits a close event, which can make
  // other devices briefly remove the room from the public list.
  useEffect(() => {
    latestListingRef.current = { hostName, playerCount: totalHuman };
    publisherRef.current?.update({ hostName, playerCount: totalHuman });
  }, [hostName, totalHuman]);

  const handleCopy = () => {
    navigator.clipboard.writeText(roomCode).then(() => {
      playSound('correct');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleCopyInviteLink = async () => {
    const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`;
    playSound('click');
    try {
      await navigator.clipboard.writeText(inviteUrl);
      playSound('correct');
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2200);
    } catch {
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Mabar Duel Pejuang NIP',
            text: `Gabung Room ${modeInfo.label} (${roomCode}) di Duel Pejuang NIP!`,
            url: inviteUrl,
          });
        } catch {
          // user cancelled share sheet
        }
      }
    }
  };

  const renderTeamColumn = (teamId: TeamId, list: RoomMember[], accent: 'sky' | 'rose') => (
    <div className="bg-[#0b1120] border border-slate-800 rounded-2xl p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <span
          className={`font-display font-black text-xs uppercase tracking-wider ${
            accent === 'sky' ? 'text-sky-400' : 'text-rose-400'
          }`}
        >
          Tim {teamId}
        </span>
        <span className="text-[10px] font-bold text-slate-400">
          {list.length}/{teamSize}
        </span>
      </div>

      {Array.from({ length: teamSize }).map((_, idx) => {
        const m = list[idx];
        if (!m) {
          return (
            <div
              key={`empty-${teamId}-${idx}`}
              className="h-11 rounded-xl border border-dashed border-slate-700/80 flex items-center justify-center text-[11px] font-bold text-slate-500"
            >
              Menunggu…
            </div>
          );
        }
        const isMe = m.userId === myUserId;
        const memberReady = m.isBot || Boolean(m.isReady);
        return (
          <div
            key={m.userId}
            className={`h-11 rounded-xl px-2.5 flex items-center gap-2 border ${
              isMe
                ? 'bg-sky-500/15 border-sky-400/60'
                : 'bg-[#131c31] border-slate-800'
            }`}
          >
            <PlayerAvatar
              nickname={m.nickname}
              isBot={m.isBot}
              tone={accent === 'sky' ? 'sky' : 'rose'}
              size="xs"
            />
            <div className="min-w-0 flex-1">
              <p className="font-display font-extrabold text-xs text-white truncate">
                {m.nickname}
                {isMe ? ' (kamu)' : ''}
              </p>
              <p className="text-[10px] font-semibold text-slate-400 truncate">
                {FORMASI_INFO[m.formasi].label}
              </p>
            </div>
            <span
              className={`text-[9px] font-display font-black px-1.5 py-0.5 rounded border flex-shrink-0 ${
                memberReady
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'bg-[#18233d] border-slate-700 text-slate-400'
              }`}
            >
              {memberReady ? '✅ Siap' : '⏳'}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] bg-[#0b1120]">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm bg-[#131c31] border border-slate-800 rounded-3xl p-5 flex flex-col gap-4"
      >
        {/* Header + Room Code */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] font-display font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30">
                <Users className="w-3 h-3" />
                Room {modeInfo.label}
              </span>
              {arenaFocus !== 'all' && (
                <span className="inline-flex items-center text-[10px] font-display font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  {ARENA_FOCUS_OPTIONS.find((f) => f.id === arenaFocus)?.short ?? arenaFocus}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[10px] font-display font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 tabular-nums">
                <Clock className="w-3 h-3" />
                {questionSeconds}d/soal
              </span>
            </div>
            <h2 className="font-display font-black text-xl text-white mt-1">
              Lobi Mabar ({totalHuman}/{totalSlots})
            </h2>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={handleCopy}
              className={`px-3 py-2 rounded-xl border-b-4 active:border-b-0 flex items-center gap-1.5 font-display font-black text-xs cursor-pointer ${
                copied
                  ? 'bg-emerald-500 border-emerald-700 text-white'
                  : 'bg-[#18233d] border-slate-900 text-amber-400 hover:bg-slate-800'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Disalin' : roomCode}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyInviteLink}
              className={`px-2.5 py-1 rounded-lg border text-[10px] font-display font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                linkCopied
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-[#0b1120] border-slate-700 text-sky-300 hover:border-sky-400/60'
              }`}
            >
              {linkCopied ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              <span>{linkCopied ? 'Link Disalin!' : 'Salin Link Mabar'}</span>
            </button>
          </div>
        </div>

        {/* Public / Private Visibility Toggle (Host only) */}
        {isHost && (
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setIsPublicRoom((v) => !v);
            }}
            className={`w-full min-h-[40px] px-3 py-2 rounded-xl border flex items-center justify-between text-xs font-display font-extrabold cursor-pointer transition-colors ${
              isPublicRoom
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                : 'bg-[#0b1120] border-slate-700 text-slate-300'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {isPublicRoom ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {isPublicRoom ? 'Room Terbuka (Tampil di Lobi)' : 'Room Privat (Khusus Kode/Link)'}
            </span>
            <span className="text-[10px] underline">{isPublicRoom ? 'Ubah Privat' : 'Buka ke Publik'}</span>
          </button>
        )}

        {isHost && (
          <RoomInvitePicker
            roomKind="arena"
            roomCode={roomCode}
            isHost={isHost}
            playerCount={totalHuman}
            maxPlayers={totalSlots}
          />
        )}

        {/* Pengaturan Waktu Soal (Host bisa atur, Guest melihat info sync) */}
        {isHost && onChangeQuestionSeconds ? (
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-2.5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-display font-extrabold uppercase tracking-wider text-slate-400">
                <Clock className="w-3 h-3 text-sky-400" />
                Waktu Soal (Host)
              </span>
              <span className="text-[10px] font-bold text-amber-300 tabular-nums">{questionSeconds} detik / soal</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {ARENA_QUESTION_TIME_OPTIONS.map((sec) => {
                const active = questionSeconds === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    disabled={startingMode !== 'none'}
                    aria-pressed={active}
                    onClick={() => {
                      playSound('click');
                      onChangeQuestionSeconds(sec);
                    }}
                    className={`min-h-[32px] py-1 rounded-lg border font-display font-black text-xs tabular-nums transition-colors cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#131c31] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {sec}d
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] px-3 py-2 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-400 font-bold">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              Waktu per Soal (Diatur Host)
            </span>
            <span className="font-display font-black text-amber-300 tabular-nums">{questionSeconds} detik</span>
          </div>
        )}

        {/* Team A vs Team B Roster */}
        <div className="grid grid-cols-2 gap-2.5">
          {renderTeamColumn('A', teamA, 'sky')}
          {renderTeamColumn('B', teamB, 'rose')}
        </div>

        {/* Switch Team & Tombol Siap / Batalkan Siap (seperti Ruang Tryout) */}
        <div className="flex flex-col gap-2">
          {battleMode !== '1v1' && (
            <button
              type="button"
              disabled={!canSwitchTeam}
              onClick={() => {
                playSound('click');
                onSwitchTeam(otherTeam);
              }}
              className="w-full py-2.5 rounded-xl bg-[#18233d] hover:bg-[#1f2d4f] border border-slate-700 text-xs font-display font-extrabold text-slate-200 flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
              Pindah ke Tim {otherTeam}
            </button>
          )}

          {onToggleReady && (
            <motion.button
              type="button"
              disabled={startingMode !== 'none'}
              whileTap={startingMode === 'none' ? { y: 3 } : undefined}
              onClick={() => {
                playSound('click');
                onToggleReady();
              }}
              className={`w-full min-h-[44px] py-3 rounded-2xl font-display font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 ${
                amIReady
                  ? 'bg-[#18233d] hover:bg-[#1f2d4f] border border-slate-600 text-slate-100'
                  : 'bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 active:border-b-0 text-white'
              }`}
            >
              <Shield className="w-4 h-4" />
              {amIReady ? '✅ Siap — Batalkan' : 'Saya Siap!'}
            </motion.button>
          )}
        </div>

        {/* Host Start Controls vs Guest Status */}
        <div className="flex flex-col gap-2">
          {isHost ? (
            <>
              {readyGateBlocked && (
                <p className="text-center text-[11px] font-bold text-amber-300">
                  ⏳ Menunggu semua peserta klik Saya Siap! ({readyHumanCount}/{totalHumans} siap)
                </p>
              )}
              {isFull ? (
                <motion.button
                  disabled={startingMode !== 'none' || readyGateBlocked}
                  whileTap={startingMode === 'none' && !readyGateBlocked ? { y: 4 } : undefined}
                  onClick={() => triggerStart(false)}
                  className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 border-b-[5px] border-emerald-700 active:border-b-0 rounded-2xl font-display font-black text-sm text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {startingMode === 'normal' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Swords className="w-4 h-4" />}
                  {startingMode === 'normal' ? 'MEMULAI PERTANDINGAN…' : 'MULAI PERTANDINGAN'}
                </motion.button>
              ) : (
                <>
                  {teamA.length > 0 && teamB.length > 0 && (
                    <motion.button
                      disabled={startingMode !== 'none' || readyGateBlocked}
                      whileTap={startingMode === 'none' && !readyGateBlocked ? { y: 4 } : undefined}
                      onClick={() => triggerStart(false)}
                      className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 active:border-b-0 rounded-2xl font-display font-black text-xs text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {startingMode === 'normal' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Swords className="w-4 h-4" />}
                      {startingMode === 'normal' ? 'MEMULAI DUEL…' : `MULAI SEKARANG (${teamA.length}v${teamB.length})`}
                    </motion.button>
                  )}

                  <motion.button
                    disabled={startingMode !== 'none' || readyGateBlocked}
                    whileTap={startingMode === 'none' && !readyGateBlocked ? { y: 4 } : undefined}
                    onClick={() => triggerStart(true)}
                    className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 border-b-[5px] border-amber-700 active:border-b-0 rounded-2xl font-display font-black text-xs text-slate-950 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {startingMode === 'bots' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
                    {startingMode === 'bots' ? 'MENYIAPKAN BOT & ARENA…' : `MULAI + ISI BOT (${emptySlots} SLOT KOSONG)`}
                  </motion.button>
                </>
              )}
            </>
          ) : (
            <div className="py-3 px-4 rounded-2xl bg-[#0b1120] border border-slate-800 text-center">
              <p className="font-display font-extrabold text-xs text-sky-400">
                {amIReady
                  ? `Menunggu Host memulai mabar… (${readyHumanCount}/${totalHumans} siap)`
                  : 'Klik "Saya Siap!" dulu agar Host dapat memulai'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Kamu bisa pindah tim atau batalkan status siap kapan saja
              </p>
            </div>
          )}

          <button
            onClick={() => {
              playSound('click');
              onCancel();
            }}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            Keluar Room
          </button>
        </div>
      </motion.div>
    </div>
  );
}

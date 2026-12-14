'use client';

import { useEffect, useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bot,
  Users,
  AlertTriangle,
  Loader2,
  Swords,
  Plus,
  LogIn,
  Pencil,
  Zap,
  Globe,
  Clock,
} from 'lucide-react';
import { subscribeOpenRooms, type OpenRoomListing } from '@/lib/openRoomsSupabase';
import {
  PlayerProfile,
  FORMASI_INFO,
  BotDifficulty,
  BOT_DIFFICULTY_INFO,
  BattleMode,
  BATTLE_MODE_INFO,
  ARENA_FOCUS_OPTIONS,
  ARENA_QUESTION_TIME_OPTIONS,
  DEFAULT_ARENA_QUESTION_SECONDS,
  type ArenaMatchSnapshot,
  type ArenaQuestionFocus,
} from '@/lib/types';
import { getDueReviewQueueIds } from '@/lib/studyReview';
import { isSupabaseConfigured } from '@/lib/supabase';
import { generateRoomCode, getInitialHp, validateNickname, NICKNAME_MAX_LENGTH } from '@/lib/gameLogic';
import { FORMASI_TO_ROLE, HERO_ROLE_META } from '@/lib/heroModels';
import { playSound } from '@/lib/soundEffects';
import RankBadge from './RankBadge';
import PlayerAvatar from './PlayerAvatar';

const HeroShowcaseScene = dynamic(() => import('./HeroShowcaseScene'));

interface LobbyViewProps {
  profile: PlayerProfile;
  onProfileChange: (p: PlayerProfile) => void;
  onOpenProfile: () => void;
  onStartBot: (
    difficulty: BotDifficulty,
    mode: BattleMode,
    focus?: ArenaQuestionFocus,
    questionSeconds?: number
  ) => void;
  onCreateRoom: (
    code: string,
    mode: BattleMode,
    focus?: ArenaQuestionFocus,
    questionSeconds?: number
  ) => void;
  onJoinRoom: (code: string) => void;
  onQuickMatch?: (
    mode: BattleMode,
    focus?: ArenaQuestionFocus,
    questionSeconds?: number
  ) => void;
  onBack: () => void;
  isCreatingRoom?: boolean;
  createRoomError?: string;
  onClearCreateError?: () => void;
  isJoiningRoom?: boolean;
  joinRoomError?: string;
  onClearJoinError?: () => void;
  isStartingBot?: boolean;
  isQuickMatching?: boolean;
  initialBotDifficulty?: BotDifficulty;
  initialBattleMode?: BattleMode;
  initialFocus?: ArenaQuestionFocus;
  initialQuestionSeconds?: number;
  initialJoinCode?: string;
  resumableMabarSession?: ArenaMatchSnapshot | null;
  onDismissResumableMabar?: () => void;
}

export default function LobbyView({
  profile,
  onProfileChange,
  onOpenProfile,
  onStartBot,
  onCreateRoom,
  onJoinRoom,
  onQuickMatch,
  onBack,
  isCreatingRoom = false,
  createRoomError = '',
  onClearCreateError,
  isJoiningRoom = false,
  joinRoomError = '',
  onClearJoinError,
  isStartingBot = false,
  isQuickMatching = false,
  initialBotDifficulty = 'pns',
  initialBattleMode = '1v1',
  initialFocus = 'all',
  initialQuestionSeconds = DEFAULT_ARENA_QUESTION_SECONDS,
  initialJoinCode = '',
  resumableMabarSession = null,
  onDismissResumableMabar,
}: LobbyViewProps) {
  const [modeTab, setModeTab] = useState<'bot' | 'pvp'>('pvp');
  const [battleMode, setBattleMode] = useState<BattleMode>(initialBattleMode);
  const [arenaFocus, setArenaFocus] = useState<ArenaQuestionFocus>(initialFocus);
  const [questionSeconds, setQuestionSeconds] = useState<number>(initialQuestionSeconds);
  const [reviewQueueCount, setReviewQueueCount] = useState(0);
  const [joinCodeDraft, setJoinCodeDraft] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState<string>('');
  const [nicknameError, setNicknameError] = useState('');
  const [joinError, setJoinError] = useState('');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>(initialBotDifficulty);
  const [openRooms, setOpenRooms] = useState<OpenRoomListing[]>([]);
  const nicknameInputRef = useRef<HTMLInputElement>(null);
  const actionLockRef = useRef(false);

  const hasSavedNickname = Boolean(profile.nickname.trim());
  const joinCode = joinCodeDraft ?? initialJoinCode.toUpperCase();
  const effectiveNicknameInput = hasSavedNickname ? profile.nickname : nicknameDraft;
  const isBusy = isCreatingRoom || isJoiningRoom || isStartingBot || isQuickMatching;

  useEffect(() => {
    Promise.resolve().then(() => {
      setReviewQueueCount(getDueReviewQueueIds({ includeBookmarked: true }).length);
    });
    if (!isSupabaseConfigured) return;
    return subscribeOpenRooms('arena', (rooms) => {
      setOpenRooms(rooms);
    });
  }, []);

  const validateNicknameForRoom = (actionLabel: string): string | null => {
    const raw = effectiveNicknameInput;
    if (!raw.trim()) {
      setNicknameError(`Isi nickname dulu sebelum ${actionLabel}!`);
      nicknameInputRef.current?.focus();
      return null;
    }
    const check = validateNickname(raw);
    if (!check.valid) {
      setNicknameError(check.error ?? 'Nickname tidak valid.');
      nicknameInputRef.current?.focus();
      return null;
    }
    setNicknameError('');
    if (check.normalized !== profile.nickname) {
      onProfileChange({ ...profile, nickname: check.normalized });
    }
    return check.normalized;
  };

  const handleCreateRoom = () => {
    if (isBusy || actionLockRef.current) return;
    playSound('click');
    onClearCreateError?.();
    onClearJoinError?.();
    if (!validateNicknameForRoom('membuat room')) return;
    actionLockRef.current = true;
    setTimeout(() => {
      actionLockRef.current = false;
    }, 600);
    onCreateRoom(generateRoomCode(), battleMode, arenaFocus, questionSeconds);
  };

  const handleJoinRoom = () => {
    if (isBusy || actionLockRef.current) return;
    playSound('click');
    onClearCreateError?.();
    if (!validateNicknameForRoom('gabung room')) return;
    const code = joinCode.trim().toUpperCase();
    if (!code || code.length < 3) {
      setJoinError('Kode room minimal 3 karakter');
      return;
    }
    setJoinError('');
    onClearJoinError?.();
    actionLockRef.current = true;
    setTimeout(() => {
      actionLockRef.current = false;
    }, 600);
    onJoinRoom(code);
  };

  const handleStartBotClick = () => {
    if (isBusy || actionLockRef.current) return;
    playSound('click');
    if (!hasSavedNickname && nicknameDraft.trim()) {
      const check = validateNickname(nicknameDraft);
      if (!check.valid) {
        setNicknameError(check.error ?? 'Nickname tidak valid.');
        nicknameInputRef.current?.focus();
        return;
      }
      setNicknameError('');
      onProfileChange({ ...profile, nickname: check.normalized });
    }
    actionLockRef.current = true;
    setTimeout(() => {
      actionLockRef.current = false;
    }, 600);
    onStartBot(botDifficulty, battleMode, arenaFocus, questionSeconds);
  };

  const handleQuickMatchClick = () => {
    if (!onQuickMatch || isBusy || actionLockRef.current) return;
    playSound('click');
    if (!hasSavedNickname && nicknameDraft.trim()) {
      const check = validateNickname(nicknameDraft);
      if (!check.valid) {
        setNicknameError(check.error ?? 'Nickname tidak valid.');
        nicknameInputRef.current?.focus();
        return;
      }
      setNicknameError('');
      onProfileChange({ ...profile, nickname: check.normalized });
    }
    actionLockRef.current = true;
    setTimeout(() => {
      actionLockRef.current = false;
    }, 600);
    onQuickMatch(battleMode, arenaFocus, questionSeconds);
  };

  const handleJoinOpenRoom = (code: string) => {
    if (isBusy || actionLockRef.current) return;
    playSound('click');
    onClearCreateError?.();
    onClearJoinError?.();
    if (!validateNicknameForRoom('gabung room')) return;
    actionLockRef.current = true;
    setTimeout(() => {
      actionLockRef.current = false;
    }, 600);
    onJoinRoom(code);
  };

  const selectedRoleInfo = FORMASI_INFO[profile.selectedFormasi];
  const selectedRoleMeta = HERO_ROLE_META[FORMASI_TO_ROLE[profile.selectedFormasi]];
  const selectedInitialHp = getInitialHp(profile.selectedFormasi);

  return (
    <div className="flex flex-col gap-3.5 p-4 pb-5 md:p-6 bg-[#0b1120]/80 backdrop-blur-[2px] md:bg-[#11192c]/88 md:rounded-3xl md:border md:border-slate-800/90">
      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              onBack();
            }}
            aria-label="Kembali"
            className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display font-black text-lg text-white leading-none">Arena Mabar</h1>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5">Pilih mode tim &amp; mulai pertandingan</p>
          </div>
        </div>
        <RankBadge points={profile.rankPoints} size="sm" />
      </div>

      {/* ── 2-Column Desktop Anti-Scroll Grid ── */}
      <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start">
        {/* Left column: Active Player & Role Summary (editing is separated into ProfileModal) */}
        <div className="flex flex-col gap-3.5 min-w-0">
          <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Identitas &amp; Role Aktif
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  playSound('click');
                  onOpenProfile();
                }}
                className="inline-flex items-center gap-1 text-[11px] font-display font-extrabold px-2.5 py-1 rounded-lg bg-[#18233d] hover:bg-[#223052] border border-slate-700 text-sky-300 cursor-pointer disabled:opacity-40"
              >
                <Pencil className="w-3 h-3" />
                Ubah Profil &amp; Role
              </button>
            </div>

            {hasSavedNickname ? (
              <div className="flex items-center gap-3 rounded-xl bg-[#0b1120]/80 border border-slate-800 p-3">
                <PlayerAvatar nickname={profile.nickname} size="md" />
                <div className="flex-1 min-w-0">
                  <p className="font-display font-black text-sm text-white truncate">{profile.nickname}</p>
                  <p className="text-xs font-black text-amber-400 tabular-nums mt-0.5">{profile.rankPoints} RP</p>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="lobby-nickname" className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Nickname Pejuang
                  </label>
                  <span className="text-xs font-black text-amber-400 tabular-nums whitespace-nowrap flex-shrink-0">
                    {profile.rankPoints} RP
                  </span>
                </div>
                <input
                  id="lobby-nickname"
                  ref={nicknameInputRef}
                  value={nicknameDraft}
                  onChange={(e) => {
                    setNicknameDraft(e.target.value);
                    if (nicknameError && e.target.value.trim()) setNicknameError('');
                  }}
                  placeholder="Tulis nickname kamu..."
                  maxLength={NICKNAME_MAX_LENGTH}
                  disabled={isBusy}
                  className={`w-full px-3.5 py-2 rounded-xl bg-[#0b1120] text-white font-bold text-sm border focus:outline-none transition-colors ${
                    nicknameError ? 'border-red-500' : 'border-slate-700 focus:border-sky-400'
                  }`}
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Opsional untuk Latihan Bot · wajib untuk Mabar Online
                </p>
                {nicknameError && (
                  <p role="alert" className="text-xs font-bold text-red-400 mt-1">
                    {nicknameError}
                  </p>
                )}
              </div>
            )}

            {/* Active Role Read-Only Preview */}
            <div className="flex items-center gap-3 rounded-xl bg-[#0b1120]/80 border border-slate-800 p-2.5">
              <HeroShowcaseScene
                formasi={profile.selectedFormasi}
                compact
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg bg-[#111a2e] border border-slate-700/70 flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${selectedRoleMeta.badgeClass}`}>
                    {selectedRoleMeta.codename}
                  </span>
                  <span className="text-[10px] font-extrabold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-md tabular-nums">
                    {selectedInitialHp} HP
                  </span>
                </div>
                <p className="font-display font-extrabold text-xs text-white leading-tight">
                  Formasi {selectedRoleInfo.label}
                </p>
                <p className="text-[11px] font-semibold text-slate-300 mt-0.5 leading-snug">
                  {selectedRoleInfo.detailDesc}
                </p>
              </div>
            </div>
          </div>

          {/* ── Ukuran Tim (1v1 / Duo 2v2 / Trio 3v3) di kolom kiri agar tinggi kiri/kanan seimbang ── */}
          <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-3.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
              Mode Pertandingan
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['1v1', '2v2', '3v3'] as BattleMode[]).map((m) => {
                const info = BATTLE_MODE_INFO[m];
                const active = battleMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      playSound('click');
                      setBattleMode(m);
                    }}
                    className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer disabled:opacity-60 min-w-0 ${
                      active
                        ? 'bg-sky-500/15 border-sky-400'
                        : 'bg-[#18233d]/60 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <p className={`font-display font-black text-sm ${active ? 'text-sky-400' : 'text-white'}`}>
                      {info.short}
                    </p>
                    <p className="text-[11px] font-bold text-slate-300 leading-tight mt-0.5 truncate">
                      {info.label.replace(`${info.short} `, '').replace(` ${info.short}`, '')}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{info.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right column: Fokus Soal & Matchmaking */}
        <div className="flex flex-col gap-3.5 min-w-0">

          {/* ── Fokus Soal Duel ── */}
          <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Fokus Materi Soal
              </p>
              <span className="text-[10px] font-bold text-sky-300">
                {ARENA_FOCUS_OPTIONS.find((f) => f.id === arenaFocus)?.desc}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {ARENA_FOCUS_OPTIONS.map((opt) => {
                const active = arenaFocus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      playSound('click');
                      setArenaFocus(opt.id);
                    }}
                    className={`min-h-[38px] px-2 py-1.5 rounded-xl border text-center transition-colors cursor-pointer disabled:opacity-60 ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#18233d]/60 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <p className="font-display font-extrabold text-[11px] leading-tight">
                      {opt.short}
                      {opt.id === 'review' && reviewQueueCount > 0 ? ` (${reviewQueueCount})` : ''}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-800/80">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-sky-400" />
                  Waktu per Soal
                </span>
                <span className="text-[10px] font-bold text-amber-300 tabular-nums">
                  {questionSeconds} detik / soal
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {ARENA_QUESTION_TIME_OPTIONS.map((sec) => {
                  const active = questionSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      disabled={isBusy}
                      aria-pressed={active}
                      onClick={() => {
                        playSound('click');
                        setQuestionSeconds(sec);
                      }}
                      className={`min-h-[36px] py-1.5 rounded-xl border font-display font-black text-xs tabular-nums transition-colors cursor-pointer disabled:opacity-60 ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-[#18233d]/60 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {sec}d
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Quick Match (1-Tap) + Tab Switcher ── */}
          <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-3.5 flex flex-col gap-3">
            {onQuickMatch && (
              <motion.button
                type="button"
                disabled={isBusy}
                onClick={handleQuickMatchClick}
                whileTap={!isBusy ? { y: 3 } : undefined}
                className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 border-b-4 border-orange-700 active:border-b-0 flex items-center justify-center gap-2 text-slate-950 font-display font-black text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isQuickMatching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    MENCARI LAWAN {BATTLE_MODE_INFO[battleMode].short}…
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 fill-slate-950" />
                    MAIN CEPAT ({BATTLE_MODE_INFO[battleMode].short})
                  </>
                )}
              </motion.button>
            )}

            <div className="grid grid-cols-2 gap-1.5 bg-[#0b1120] p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  playSound('click');
                  setModeTab('pvp');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg font-display font-extrabold text-xs transition-all cursor-pointer disabled:opacity-60 ${
                  modeTab === 'pvp' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
                Mabar Room
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  playSound('click');
                  setModeTab('bot');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg font-display font-extrabold text-xs transition-all cursor-pointer disabled:opacity-60 ${
                  modeTab === 'bot' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Bot className="w-4 h-4" />
                Latihan Bot
              </button>
            </div>

            {modeTab === 'pvp' ? (
              <div className="flex flex-col gap-2.5">
                {resumableMabarSession && isSupabaseConfigured && (
                  <div
                    data-testid="mabar-resume-banner"
                    className="rounded-xl border border-emerald-500/45 bg-emerald-500/10 p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-[11px] font-black uppercase tracking-wider text-emerald-300">
                          Duel Mabar Sedang Berjalan
                        </p>
                        <p className="text-xs text-slate-200 font-bold mt-0.5">
                          Room <span className="font-black text-amber-300">{resumableMabarSession.roomCode}</span> ·{' '}
                          {BATTLE_MODE_INFO[resumableMabarSession.mode]?.short ?? resumableMabarSession.mode} · Soal{' '}
                          {resumableMabarSession.currentQIndex + 1}/{resumableMabarSession.questionOrder.length}
                        </p>
                      </div>
                      {onDismissResumableMabar && (
                        <button
                          type="button"
                          onClick={onDismissResumableMabar}
                          disabled={isBusy}
                          className="text-[11px] font-bold text-slate-400 hover:text-slate-200 underline flex-shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          Abaikan
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (!validateNicknameForRoom('gabung ulang ke duel')) return;
                        playSound('click');
                        setJoinError('');
                        onClearJoinError?.();
                        onJoinRoom(resumableMabarSession.roomCode);
                      }}
                      className="w-full min-h-[38px] py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 active:border-b-0 text-slate-950 font-display font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isJoiningRoom ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          MENYAMBUNG KE DUEL…
                        </>
                      ) : (
                        <>
                          <LogIn className="w-3.5 h-3.5" />
                          MASUK KEMBALI KE PERTANDINGAN
                        </>
                      )}
                    </button>
                  </div>
                )}

                {!isSupabaseConfigured && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                    <span>Mabar Room butuh konfigurasi Supabase. Gunakan tab Latihan Bot untuk main {battleMode} langsung!</span>
                  </div>
                )}

                <motion.button
                  type="button"
                  onClick={handleCreateRoom}
                  disabled={!isSupabaseConfigured || isBusy}
                  whileTap={isSupabaseConfigured && !isBusy ? { y: 4 } : undefined}
                  className="w-full py-3.5 px-4 bg-sky-500 hover:bg-sky-400 border-b-[5px] border-sky-700 active:border-b-0 rounded-2xl flex items-center justify-center gap-2 text-white font-display font-black text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isCreatingRoom ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      MENYIAPKAN ROOM…
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      BUAT ROOM {BATTLE_MODE_INFO[battleMode].label.toUpperCase()}
                    </>
                  )}
                </motion.button>

                <div className="flex gap-2">
                  <input
                    value={joinCode}
                    onChange={(e) => {
                      setJoinCodeDraft(e.target.value.toUpperCase());
                      setJoinError('');
                      onClearJoinError?.();
                    }}
                    placeholder="Kode (mis: NIP8)"
                    maxLength={6}
                    disabled={isBusy || !isSupabaseConfigured}
                    className="min-w-0 flex-1 px-3 py-2.5 rounded-xl bg-[#0b1120] text-white font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider sm:tracking-widest border border-slate-700 focus:outline-none focus:border-amber-400 disabled:opacity-50"
                  />
                  <motion.button
                    type="button"
                    onClick={handleJoinRoom}
                    disabled={isBusy || !isSupabaseConfigured}
                    whileTap={isSupabaseConfigured && !isBusy ? { y: 3 } : undefined}
                    className="flex-shrink-0 px-4 bg-amber-500 hover:bg-amber-400 border-b-4 border-amber-700 active:border-b-0 rounded-xl text-slate-950 font-display font-black text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isJoiningRoom ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                    {isJoiningRoom ? 'Gabung…' : 'Gabung'}
                  </motion.button>
                </div>

                {initialJoinCode && (
                  <p className="text-[11px] font-bold text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-xl px-3 py-2">
                    Undangan Room <span className="font-black text-amber-300">{initialJoinCode}</span> siap — pastikan nickname terisi lalu tekan Gabung!
                  </p>
                )}

                {/* Direktori Room Terbuka */}
                {isSupabaseConfigured && (
                  <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="flex items-center gap-1.5 text-[11px] font-display font-extrabold uppercase tracking-wider text-emerald-300">
                        <Globe className="w-3.5 h-3.5" />
                        Room Terbuka ({openRooms.length})
                      </span>
                      <span className="text-[10px] font-bold text-slate-500">Realtime</span>
                    </div>
                    {openRooms.length === 0 ? (
                      <p className="text-[11px] text-slate-400">
                        Belum ada room terbuka aktif. Buat room baru atau tekan Main Cepat!
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto">
                        {openRooms.slice(0, 6).map((room) => (
                          <div
                            key={room.roomCode}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[#131c31] border border-slate-800 px-2.5 py-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-display font-extrabold text-white truncate">
                                {room.hostName}{' '}
                                <span className="text-[10px] font-black text-amber-300">
                                  ({room.battleMode ?? '1v1'})
                                </span>
                              </p>
                              <p className="text-[10px] text-slate-400">
                                Kode {room.roomCode} · {room.playerCount}/{room.maxPlayers} pemain
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleJoinOpenRoom(room.roomCode)}
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-white font-display font-black text-xs flex-shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              Gabung
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {(joinError || joinRoomError || createRoomError) && (
                  <div
                    role="alert"
                    className="text-xs font-bold text-red-300 bg-red-500/15 border border-red-500/40 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <span>{joinError || joinRoomError || createRoomError}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setJoinError('');
                        onClearJoinError?.();
                        onClearCreateError?.();
                      }}
                      className="text-[11px] font-black text-red-200 underline flex-shrink-0 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-3 gap-2">
                  {(['magang', 'pns', 'eselon'] as BotDifficulty[]).map((lvl) => {
                    const info = BOT_DIFFICULTY_INFO[lvl];
                    const active = botDifficulty === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          playSound('click');
                          setBotDifficulty(lvl);
                        }}
                        className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer disabled:opacity-60 ${
                          active
                            ? 'bg-amber-500/15 border-amber-400'
                            : 'bg-[#18233d]/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <p className={`text-[10px] font-black ${active ? 'text-amber-400' : 'text-slate-400'}`}>
                          {info.tag}
                        </p>
                        <p className="font-display font-extrabold text-xs text-white mt-0.5">
                          {info.label.replace('Bot ', '')}
                        </p>
                        <p className="text-[11px] font-bold text-emerald-400 mt-0.5">+{info.rewardRp} RP</p>
                      </button>
                    );
                  })}
                </div>

                <motion.button
                  type="button"
                  disabled={isBusy}
                  onClick={handleStartBotClick}
                  whileTap={!isBusy ? { y: 4 } : undefined}
                  className="w-full py-3.5 px-4 bg-emerald-500 hover:bg-emerald-400 border-b-[5px] border-emerald-700 active:border-b-0 rounded-2xl flex items-center justify-center gap-2.5 text-white font-display font-black text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isStartingBot ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      MENYIAPKAN ARENA…
                    </>
                  ) : (
                    <>
                      <Swords className="w-5 h-5" />
                      MULAI {BATTLE_MODE_INFO[battleMode].short} VS {BOT_DIFFICULTY_INFO[botDifficulty].label.toUpperCase()}
                    </>
                  )}
                </motion.button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

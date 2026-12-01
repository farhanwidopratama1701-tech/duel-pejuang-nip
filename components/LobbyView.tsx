'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bot,
  Users,
  Zap,
  Shield,
  Heart,
  AlertTriangle,
  Loader2,
  Swords,
  Plus,
  LogIn,
} from 'lucide-react';
import {
  PlayerProfile,
  Formasi,
  FORMASI_INFO,
  BotDifficulty,
  BOT_DIFFICULTY_INFO,
  BattleMode,
  BATTLE_MODE_INFO,
} from '@/lib/types';
import { isSupabaseConfigured } from '@/lib/supabase';
import { generateRoomCode, getInitialHp } from '@/lib/gameLogic';
import { FORMASI_TO_ROLE, HERO_ROLE_META } from '@/lib/heroModels';
import { playSound } from '@/lib/soundEffects';
import RankBadge from './RankBadge';
import HeroShowcaseScene from './HeroShowcaseScene';

interface LobbyViewProps {
  profile: PlayerProfile;
  onProfileChange: (p: PlayerProfile) => void;
  onStartBot: (difficulty: BotDifficulty, mode: BattleMode) => void;
  onCreateRoom: (code: string, mode: BattleMode) => void;
  onJoinRoom: (code: string) => void;
  onBack: () => void;
  isJoiningRoom?: boolean;
  joinRoomError?: string;
  onClearJoinError?: () => void;
  initialBotDifficulty?: BotDifficulty;
  initialBattleMode?: BattleMode;
  initialJoinCode?: string;
}

const ROLE_UI: Record<Formasi, { tag: string; color: string; activeBg: string; icon: typeof Zap }> = {
  cumlaude: {
    tag: 'Burst',
    color: 'text-amber-400',
    activeBg: 'bg-amber-500/15 border-amber-400',
    icon: Zap,
  },
  umum: {
    tag: 'Tank',
    color: 'text-sky-400',
    activeBg: 'bg-sky-500/15 border-sky-400',
    icon: Shield,
  },
  daerah: {
    tag: 'Support',
    color: 'text-emerald-400',
    activeBg: 'bg-emerald-500/15 border-emerald-400',
    icon: Heart,
  },
};

export default function LobbyView({
  profile,
  onProfileChange,
  onStartBot,
  onCreateRoom,
  onJoinRoom,
  onBack,
  isJoiningRoom = false,
  joinRoomError = '',
  onClearJoinError,
  initialBotDifficulty = 'pns',
  initialBattleMode = '1v1',
  initialJoinCode = '',
}: LobbyViewProps) {
  const [modeTab, setModeTab] = useState<'bot' | 'pvp'>('pvp');
  const [battleMode, setBattleMode] = useState<BattleMode>(initialBattleMode);
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [nicknameInput, setNicknameInput] = useState(profile.nickname);
  const [nicknameError, setNicknameError] = useState('');
  const [joinError, setJoinError] = useState('');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>(initialBotDifficulty);
  const nicknameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(initialJoinCode.toUpperCase());
      setModeTab('pvp');
    }
  }, [initialJoinCode]);

  useEffect(() => {
    setNicknameInput(profile.nickname);
  }, [profile.nickname]);

  const handleNicknameChange = (val: string) => {
    setNicknameInput(val);
    if (nicknameError && val.trim()) setNicknameError('');
    onProfileChange({ ...profile, nickname: val.trim() });
  };

  const handleNicknameBlur = () => {
    const trimmed = nicknameInput.trim();
    setNicknameInput(trimmed);
    onProfileChange({ ...profile, nickname: trimmed });
  };

  const handleFormasiSelect = (f: Formasi) => {
    playSound('click');
    onProfileChange({ ...profile, selectedFormasi: f });
  };

  const validateNicknameForRoom = (actionLabel: string): string | null => {
    const nick = nicknameInput.trim();
    if (!nick) {
      setNicknameError(`Isi nickname dulu sebelum ${actionLabel}!`);
      nicknameInputRef.current?.focus();
      return null;
    }
    setNicknameError('');
    if (nick !== profile.nickname) {
      onProfileChange({ ...profile, nickname: nick });
    }
    return nick;
  };

  const handleCreateRoom = () => {
    playSound('click');
    if (!validateNicknameForRoom('membuat room')) return;
    onCreateRoom(generateRoomCode(), battleMode);
  };

  const handleJoinRoom = () => {
    playSound('click');
    if (!validateNicknameForRoom('gabung room')) return;
    const code = joinCode.trim().toUpperCase();
    if (!code || code.length < 3) {
      setJoinError('Kode room minimal 3 karakter');
      return;
    }
    setJoinError('');
    onClearJoinError?.();
    onJoinRoom(code);
  };

  const selectedRoleInfo = FORMASI_INFO[profile.selectedFormasi];
  const selectedRoleMeta = HERO_ROLE_META[FORMASI_TO_ROLE[profile.selectedFormasi]];
  const selectedInitialHp = getInitialHp(profile.selectedFormasi);

  return (
    <div className="min-h-[calc(100vh-4rem)] md:min-h-0 flex flex-col gap-3.5 p-4 md:p-5 bg-[#0b1120]/80 backdrop-blur-[2px] md:bg-[#11192c]/88 md:rounded-3xl md:border md:border-slate-800/90">
      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              playSound('click');
              onBack();
            }}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display font-black text-lg text-white leading-none">Arena Mabar</h1>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5">Pilih role, ukuran tim & room</p>
          </div>
        </div>
        <RankBadge points={profile.rankPoints} size="sm" />
      </div>

      {/* ── 2-Column Desktop Anti-Scroll Grid ── */}
      <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start">
        <div className="flex flex-col gap-3.5 min-w-0">
          {/* ── Compact Player Input Strip ── */}
          <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-3.5">
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor="lobby-nickname" className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Nickname Pejuang
          </label>
          <span className="text-xs font-black text-amber-400 tabular-nums">{profile.rankPoints} RP</span>
        </div>
        <input
          id="lobby-nickname"
          ref={nicknameInputRef}
          value={nicknameInput}
          onChange={(e) => handleNicknameChange(e.target.value)}
          onBlur={handleNicknameBlur}
          placeholder="Tulis nickname kamu..."
          maxLength={20}
          className={`w-full px-3.5 py-2 rounded-xl bg-[#0b1120] text-white font-bold text-sm border focus:outline-none transition-colors ${
            nicknameError ? 'border-red-500' : 'border-slate-700 focus:border-sky-400'
          }`}
        />
        {nicknameError && <p className="text-xs font-bold text-red-400 mt-1.5">{nicknameError}</p>}
      </div>

      {/* ── Formasi / Role Picker ── */}
      <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-3.5">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
          Pilih Formasi (Role)
        </p>
        <div className="grid grid-cols-3 gap-2">
          {(Object.entries(FORMASI_INFO) as [Formasi, typeof FORMASI_INFO[Formasi]][]).map(([key, info]) => {
            const isSelected = profile.selectedFormasi === key;
            const ui = ROLE_UI[key];
            const Icon = ui.icon;
            return (
              <motion.button
                key={key}
                type="button"
                onClick={() => handleFormasiSelect(key)}
                whileTap={{ scale: 0.96 }}
                className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1 ${
                  isSelected
                    ? ui.activeBg
                    : 'bg-[#18233d]/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className={`w-4 h-4 ${ui.color}`} strokeWidth={2.5} />
                  <span className={`text-[10px] font-black uppercase ${ui.color}`}>{ui.tag}</span>
                </div>
                <p className="font-display font-extrabold text-xs text-white leading-tight truncate">
                  {key === 'daerah' ? 'Daerah' : info.label}
                </p>
              </motion.button>
            );
          })}
        </div>
        <div className="mt-2.5 flex items-center gap-3 rounded-xl bg-[#0b1120]/80 border border-slate-800 p-2.5">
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
              {selectedRoleInfo.label}
            </p>
            <p className="text-[11px] font-semibold text-slate-300 mt-0.5 leading-snug">
              {selectedRoleInfo.detailDesc}
            </p>
          </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3.5 min-w-0">
        {/* ── Ukuran Tim (1v1 / Duo 2v2 / Trio 3v3) ── */}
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
                onClick={() => {
                  playSound('click');
                  setBattleMode(m);
                }}
                className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-500/15 border-sky-400'
                    : 'bg-[#18233d]/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <p className={`font-display font-black text-sm ${active ? 'text-sky-400' : 'text-white'}`}>
                  {info.short}
                </p>
                <p className="text-[11px] font-bold text-slate-300 leading-tight mt-0.5">
                  {info.label.replace(`${info.short} `, '').replace(` ${info.short}`, '')}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">{info.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Tab Switcher: Mabar Room vs Lawan Bot ── */}
      <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-3.5 flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-1.5 bg-[#0b1120] p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setModeTab('pvp');
            }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg font-display font-extrabold text-xs transition-all cursor-pointer ${
              modeTab === 'pvp' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            Mabar Room
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setModeTab('bot');
            }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg font-display font-extrabold text-xs transition-all cursor-pointer ${
              modeTab === 'bot' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bot className="w-4 h-4" />
            Latihan Bot
          </button>
        </div>

        {modeTab === 'pvp' ? (
          <div className="flex flex-col gap-2.5">
            {!isSupabaseConfigured && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <span>Mabar Room butuh konfigurasi Supabase. Gunakan tab Latihan Bot untuk main {battleMode} langsung!</span>
              </div>
            )}

            <motion.button
              type="button"
              onClick={handleCreateRoom}
              disabled={!isSupabaseConfigured}
              whileTap={isSupabaseConfigured ? { y: 4 } : undefined}
              className="w-full py-3.5 px-4 bg-sky-500 hover:bg-sky-400 border-b-[5px] border-sky-700 active:border-b-0 rounded-2xl flex items-center justify-center gap-2 text-white font-display font-black text-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              BUAT ROOM {BATTLE_MODE_INFO[battleMode].label.toUpperCase()}
            </motion.button>

            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  setJoinError('');
                  onClearJoinError?.();
                }}
                placeholder="KODE ROOM (MIS: NIP8)"
                maxLength={6}
                disabled={isJoiningRoom || !isSupabaseConfigured}
                className="min-w-0 flex-1 px-3.5 py-2.5 rounded-xl bg-[#0b1120] text-white font-display font-extrabold text-sm uppercase tracking-widest border border-slate-700 focus:outline-none focus:border-amber-400 disabled:opacity-50"
              />
              <motion.button
                type="button"
                onClick={handleJoinRoom}
                disabled={isJoiningRoom || !isSupabaseConfigured}
                whileTap={isSupabaseConfigured ? { y: 3 } : undefined}
                className="flex-shrink-0 px-4 bg-amber-500 hover:bg-amber-400 border-b-4 border-amber-700 active:border-b-0 rounded-xl text-slate-950 font-display font-black text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isJoiningRoom ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                {isJoiningRoom ? 'Cek...' : 'Gabung'}
              </motion.button>
            </div>

            {initialJoinCode && (
              <p className="text-[11px] font-bold text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-xl px-3 py-2">
                Undangan Room <span className="font-black text-amber-300">{initialJoinCode}</span> siap — isi nickname lalu tekan Gabung!
              </p>
            )}

            {(joinError || joinRoomError) && (
              <p className="text-xs font-bold text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
                {joinError || joinRoomError}
              </p>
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
                    onClick={() => {
                      playSound('click');
                      setBotDifficulty(lvl);
                    }}
                    className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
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
              onClick={() => {
                playSound('click');
                const nick = nicknameInput.trim();
                if (nick && nick !== profile.nickname) {
                  onProfileChange({ ...profile, nickname: nick });
                }
                onStartBot(botDifficulty, battleMode);
              }}
              whileTap={{ y: 4 }}
              className="w-full py-3.5 px-4 bg-emerald-500 hover:bg-emerald-400 border-b-[5px] border-emerald-700 active:border-b-0 rounded-2xl flex items-center justify-center gap-2.5 text-white font-display font-black text-sm cursor-pointer"
            >
              <Swords className="w-5 h-5" />
              MULAI {BATTLE_MODE_INFO[battleMode].short} VS {BOT_DIFFICULTY_INFO[botDifficulty].label.toUpperCase()}
            </motion.button>
          </div>
        )}
        </div>
      </div>
    </div>
    </div>
  );
}

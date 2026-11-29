'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, AlertTriangle, Loader2 } from 'lucide-react';
import { PlayerProfile, Formasi, FORMASI_INFO, BotDifficulty, BOT_DIFFICULTY_INFO } from '@/lib/types';
import { isSupabaseConfigured } from '@/lib/supabase';
import { generateRoomCode } from '@/lib/gameLogic';
import { playSound } from '@/lib/soundEffects';
import { THEME as T } from '@/lib/theme';
import RankBadge from './RankBadge';

interface LobbyViewProps {
  profile: PlayerProfile;
  onProfileChange: (p: PlayerProfile) => void;
  onStartBot: (difficulty: BotDifficulty) => void;
  onCreateRoom: (code: string) => void;
  onJoinRoom: (code: string) => void;
  onBack: () => void;
  isJoiningRoom?: boolean;
  joinRoomError?: string;
  onClearJoinError?: () => void;
  initialBotDifficulty?: BotDifficulty;
}

const FORMASI_TAGS: Record<Formasi, { tag: string; color: string }> = {
  cumlaude: { tag: 'ATK+', color: T.red },
  umum: { tag: 'BAL', color: T.ink },
  daerah: { tag: 'HEAL', color: T.teal },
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
}: LobbyViewProps) {
  const [joinCode, setJoinCode] = useState('');
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [nicknameInput, setNicknameInput] = useState(profile.nickname);
  const [nicknameError, setNicknameError] = useState('');
  const [joinError, setJoinError] = useState('');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>(initialBotDifficulty);
  const nicknameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNicknameInput(profile.nickname);
  }, [profile.nickname]);

  // Simpan nickname langsung saat mengetik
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
      setNicknameError(`Masukkan nickname dulu sebelum ${actionLabel}!`);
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
    const code = generateRoomCode();
    onCreateRoom(code);
  };

  const handleJoinRoom = () => {
    playSound('click');
    if (!validateNicknameForRoom('bergabung ke room')) return;
    const code = joinCode.trim().toUpperCase();
    if (!code || code.length < 3) {
      setJoinError('Masukkan kode room yang valid (minimal 3 karakter)');
      return;
    }
    setJoinError('');
    onClearJoinError?.();
    onJoinRoom(code);
  };

  return (
    <div
      className="min-h-screen md:min-h-[calc(100vh-3rem)] md:rounded-3xl p-5 flex flex-col items-center"
      style={{ backgroundColor: T.paper }}
    >
      {/* ── Editorial Top Header ── */}
      <div
        className="w-full max-w-sm flex items-center justify-between pb-4 mb-5"
        style={{ borderBottom: `1.5px solid ${T.line}` }}
      >
        <div className="flex items-center gap-3">
          <motion.button
            onClick={() => {
              playSound('click');
              onBack();
            }}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl border-2 bg-white flex items-center justify-center transition-transform cursor-pointer"
            style={{
              borderColor: T.ink,
              boxShadow: `2px 2px 0 0 ${T.ink}`,
            }}
            whileTap={{ x: 2, y: 2, boxShadow: '0 0 0 0' }}
          >
            <ArrowLeft className="w-4 h-4" style={{ color: T.ink }} />
          </motion.button>
          <div>
            <p
              className="text-[11px] font-bold uppercase tracking-[0.18em]"
              style={{ color: T.muted, fontFamily: 'var(--font-syne)' }}
            >
              Persiapan Duel
            </p>
            <h1
              className="text-xl font-black leading-none"
              style={{ color: T.ink, fontFamily: 'var(--font-syne)', letterSpacing: '-0.02em' }}
            >
              ARENA SKD
            </h1>
          </div>
        </div>

        <RankBadge points={profile.rankPoints} size="sm" />
      </div>

      {/* ── Profile Card (sharp-ish card with subtle offset) ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-sm bg-white p-4 mb-4"
        style={{
          border: `2px solid ${T.ink}`,
          borderRadius: '16px',
          boxShadow: `3px 3px 0 0 ${T.ink}`,
        }}
      >
        <div className="flex items-center justify-between mb-2">
          <label
            htmlFor="lobby-nickname"
            className="text-[11px] font-black uppercase tracking-[0.16em]"
            style={{ color: T.muted, fontFamily: 'var(--font-syne)' }}
          >
            01 · Identitas Pejuang
          </label>
          <span className="text-xs font-bold" style={{ color: T.muted }}>
            {profile.rankPoints} pts
          </span>
        </div>

        <input
          id="lobby-nickname"
          ref={nicknameInputRef}
          value={nicknameInput}
          onChange={(e) => handleNicknameChange(e.target.value)}
          onBlur={handleNicknameBlur}
          placeholder="Tulis nickname kamu..."
          maxLength={20}
          className="w-full px-3.5 py-2.5 font-extrabold text-base focus:outline-none transition-colors"
          style={{
            backgroundColor: T.paper,
            color: T.ink,
            border: `2px solid ${nicknameError ? T.red : T.line}`,
            borderRadius: '10px',
          }}
        />
        {nicknameError && (
          <p className="text-xs font-bold mt-1.5" style={{ color: T.red }}>
            {nicknameError}
          </p>
        )}
      </motion.div>

      {/* ── Formasi Selection ── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.06, duration: 0.25 }}
        className="w-full max-w-sm bg-white p-4 mb-5"
        style={{
          border: `2px solid ${T.ink}`,
          borderRadius: '14px',
          boxShadow: `3px 3px 0 0 ${T.ink}`,
        }}
      >
        <p
          className="text-[11px] font-black uppercase tracking-[0.16em] mb-3"
          style={{ color: T.muted, fontFamily: 'var(--font-syne)' }}
        >
          02 · Pilih Formasi
        </p>

        <div className="flex flex-col gap-2">
          {(Object.entries(FORMASI_INFO) as [Formasi, typeof FORMASI_INFO[Formasi]][]).map(([key, info]) => {
            const isSelected = profile.selectedFormasi === key;
            const meta = FORMASI_TAGS[key];
            return (
              <motion.button
                key={key}
                onClick={() => handleFormasiSelect(key)}
                className="flex items-center gap-3 p-3 text-left transition-all cursor-pointer"
                style={{
                  backgroundColor: isSelected ? T.paper : T.card,
                  border: `2px solid ${isSelected ? meta.color : T.line}`,
                  borderRadius: isSelected ? '14px' : '10px',
                  boxShadow: isSelected ? `3px 3px 0 0 ${meta.color}` : 'none',
                }}
                whileTap={{ scale: 0.985 }}
              >
                <span
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-[11px] flex-shrink-0"
                  style={{
                    backgroundColor: isSelected ? meta.color : T.paper,
                    color: isSelected ? '#ffffff' : T.ink,
                    border: `1.5px solid ${isSelected ? meta.color : T.line}`,
                    fontFamily: 'var(--font-syne)',
                  }}
                >
                  {meta.tag}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-black text-sm"
                      style={{ color: T.ink, fontFamily: 'var(--font-syne)' }}
                    >
                      {info.label}
                    </span>
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                      style={{ backgroundColor: T.line, color: T.ink }}
                    >
                      {info.desc}
                    </span>
                  </div>
                  <p className="text-xs mt-0.5 leading-snug" style={{ color: T.muted }}>
                    {info.detailDesc}
                  </p>
                </div>

                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black flex-shrink-0"
                  style={{
                    backgroundColor: isSelected ? meta.color : 'transparent',
                    color: '#ffffff',
                    border: isSelected ? 'none' : `1.5px solid ${T.line}`,
                  }}
                >
                  {isSelected ? '✓' : ''}
                </span>
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      {/* ── Supabase Warning ── */}
      {!isSupabaseConfigured && (
        <div
          className="w-full max-w-sm p-3.5 mb-4"
          style={{
            backgroundColor: '#fef6e6',
            border: `2px solid ${T.amber}`,
            borderRadius: '12px',
          }}
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: T.amberDark }} />
            <div>
              <p className="font-black text-xs" style={{ color: T.ink }}>
                Multiplayer Belum Aktif
              </p>
              <p className="text-xs mt-0.5 leading-snug" style={{ color: T.muted }}>
                Latihan vs Bot BKN tetap aktif dan full gameplay.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Level Lawan Bot ── */}
      <div
        className="w-full max-w-sm bg-white p-3.5 mb-4"
        style={{
          border: `2px solid ${T.ink}`,
          borderRadius: '14px',
          boxShadow: `3px 3px 0 0 ${T.ink}`,
        }}
      >
        <p
          className="text-[11px] font-black uppercase tracking-[0.16em] mb-2"
          style={{ color: T.muted, fontFamily: 'var(--font-syne)' }}
        >
          03 · Level Bot BKN
        </p>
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
                className="p-2 text-left transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? T.ink : T.paper,
                  color: active ? '#ffffff' : T.ink,
                  border: `2px solid ${active ? T.ink : T.line}`,
                  borderRadius: '10px',
                }}
              >
                <p className="text-[9px] font-black tracking-wider opacity-75" style={{ fontFamily: 'var(--font-syne)' }}>
                  {info.tag}
                </p>
                <p className="text-xs font-black leading-tight mt-0.5" style={{ fontFamily: 'var(--font-syne)' }}>
                  {info.label.replace('Bot ', '')}
                </p>
                <p className="text-[10px] opacity-75 mt-0.5">+{info.rewardRp} RP</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Action Buttons (varied weight, radius, shadow) ── */}
      <div className="w-full max-w-sm flex flex-col gap-2.5">
        {/* Primary CTA: vs Bot */}
        <motion.button
          onClick={() => {
            playSound('click');
            const nick = nicknameInput.trim();
            if (nick && nick !== profile.nickname) {
              onProfileChange({ ...profile, nickname: nick });
            }
            onStartBot(botDifficulty);
          }}
          className="w-full flex items-center gap-4 px-5 py-4 text-left text-white font-black cursor-pointer"
          style={{
            backgroundColor: T.red,
            border: `2px solid ${T.redDark}`,
            borderRadius: '20px',
            boxShadow: `4px 4px 0 0 ${T.redDark}`,
          }}
          whileTap={{ x: 4, y: 4, boxShadow: '0 0 0 0' }}
        >
          <span
            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0"
            style={{ backgroundColor: 'rgba(255,255,255,0.18)', fontFamily: 'var(--font-syne)' }}
          >
            BOT
          </span>
          <div className="flex-1">
            <p className="text-base leading-tight" style={{ fontFamily: 'var(--font-syne)' }}>
              Lawan {BOT_DIFFICULTY_INFO[botDifficulty].label}
            </p>
            <p className="text-xs font-semibold opacity-80">
              {BOT_DIFFICULTY_INFO[botDifficulty].desc} · Akurasi {Math.round(BOT_DIFFICULTY_INFO[botDifficulty].accuracy * 100)}%
            </p>
          </div>
          <span className="text-lg opacity-60" style={{ fontFamily: 'var(--font-syne)' }}>→</span>
        </motion.button>

        {/* Secondary 1v1 Multiplayer */}
        <div className="grid grid-cols-2 gap-2.5">
          <motion.button
            onClick={handleCreateRoom}
            disabled={!isSupabaseConfigured}
            className="flex flex-col items-start p-3.5 text-white font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              backgroundColor: T.ink,
              border: '2px solid #000000',
              borderRadius: '14px',
              boxShadow: '3px 3px 0 0 #000000',
            }}
            whileTap={isSupabaseConfigured ? { x: 3, y: 3, boxShadow: '0 0 0 0' } : undefined}
          >
            <span className="text-[10px] uppercase tracking-widest opacity-60 mb-1" style={{ fontFamily: 'var(--font-syne)' }}>
              1v1 · Host
            </span>
            <span className="text-sm leading-tight" style={{ fontFamily: 'var(--font-syne)' }}>
              Buat Room →
            </span>
          </motion.button>

          <motion.button
            onClick={() => {
              playSound('click');
              setShowJoinInput(!showJoinInput);
            }}
            disabled={!isSupabaseConfigured}
            className="flex flex-col items-start p-3.5 text-white font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              backgroundColor: T.teal,
              border: `2px solid ${T.tealDark}`,
              borderRadius: '14px',
              boxShadow: `3px 3px 0 0 ${T.tealDark}`,
            }}
            whileTap={isSupabaseConfigured ? { x: 3, y: 3, boxShadow: '0 0 0 0' } : undefined}
          >
            <span className="text-[10px] uppercase tracking-widest opacity-75 mb-1" style={{ fontFamily: 'var(--font-syne)' }}>
              1v1 · Tamu
            </span>
            <span className="text-sm leading-tight" style={{ fontFamily: 'var(--font-syne)' }}>
              Gabung Room →
            </span>
          </motion.button>
        </div>

        {/* Join room drawer */}
        {showJoinInput && isSupabaseConfigured && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white p-3 flex flex-col gap-2"
            style={{
              border: `2px solid ${T.ink}`,
              borderRadius: '12px',
              boxShadow: `2px 2px 0 0 ${T.ink}`,
            }}
          >
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  setJoinError('');
                  onClearJoinError?.();
                }}
                placeholder="KODE (MIS: NIP8)"
                maxLength={6}
                disabled={isJoiningRoom}
                className="flex-1 px-3 py-2.5 font-black uppercase tracking-widest focus:outline-none disabled:opacity-60"
                style={{
                  backgroundColor: T.paper,
                  color: T.ink,
                  border: `2px solid ${T.line}`,
                  borderRadius: '10px',
                  fontFamily: 'var(--font-syne)',
                }}
              />
              <button
                onClick={handleJoinRoom}
                disabled={isJoiningRoom}
                className="px-4 font-black text-sm text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: T.ink,
                  borderRadius: '10px',
                  fontFamily: 'var(--font-syne)',
                }}
              >
                {isJoiningRoom ? <><Loader2 className="w-4 h-4 animate-spin" /> Cek</> : 'Masuk'}
              </button>
            </div>
            {(joinError || joinRoomError) && (
              <p className="text-xs font-bold px-2 py-1 rounded" style={{ color: T.red, backgroundColor: '#fdecec' }}>
                {joinError || joinRoomError}
              </p>
            )}
          </motion.div>
        )}
      </div>

      {/* Footer note */}
      <p className="mt-auto pt-5 text-xs font-semibold text-center" style={{ color: T.muted }}>
        Jawab cepat, kumpulkan energi, habisi HP lawan.
      </p>
    </div>
  );
}

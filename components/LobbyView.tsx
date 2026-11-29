'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Bot, LogIn, Home, AlertTriangle, Info, ArrowLeft, Loader2 } from 'lucide-react';
import { PlayerProfile, Formasi, FORMASI_INFO } from '@/lib/types';
import { isSupabaseConfigured } from '@/lib/supabase';
import { generateRoomCode } from '@/lib/gameLogic';
import RankBadge from './RankBadge';

interface LobbyViewProps {
  profile: PlayerProfile;
  onProfileChange: (p: PlayerProfile) => void;
  onStartBot: () => void;
  onCreateRoom: (code: string) => void;
  onJoinRoom: (code: string) => void;
  onBack: () => void;
  isJoiningRoom?: boolean;
  joinRoomError?: string;
  onClearJoinError?: () => void;
}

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
}: LobbyViewProps) {
  const [joinCode, setJoinCode] = useState('');
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [nicknameInput, setNicknameInput] = useState(profile.nickname);
  const [nicknameError, setNicknameError] = useState('');
  const [joinError, setJoinError] = useState('');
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
    if (!validateNicknameForRoom('membuat room')) return;
    const code = generateRoomCode();
    onCreateRoom(code);
  };

  const handleJoinRoom = () => {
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
    <div className="min-h-screen bg-gradient-to-b from-indigo-100 to-sky-100 p-4 flex flex-col items-center">
      {/* Header dengan back button */}
      <div className="w-full max-w-sm flex items-center gap-3 mb-4 mt-2">
        <motion.button
          onClick={onBack}
          aria-label="Kembali"
          className="w-9 h-9 rounded-xl border-2 border-slate-900 bg-white flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-0.5 active:shadow-none transition-all"
          whileTap={{ scale: 0.9 }}
        >
          <ArrowLeft className="w-5 h-5 text-slate-900" />
        </motion.button>
        <div>
          <h1 className="text-xl font-black text-slate-900 leading-tight" style={{ fontFamily: 'var(--font-syne)' }}>
            ⚔️ Duel Pejuang NIP
          </h1>
          <p className="text-slate-600 font-semibold text-xs">Buktikan kamu layak lolos SKD!</p>
        </div>
      </div>

      {/* Profile card */}
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="w-full max-w-sm bg-white rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-4 mb-4"
      >
        <h2 className="font-black text-slate-900 mb-3">👤 Profil Pejuang</h2>
        <div className="mb-3">
          <label htmlFor="lobby-nickname" className="text-xs font-bold text-slate-600 mb-1 block">NICKNAME</label>
          <input
            id="lobby-nickname"
            ref={nicknameInputRef}
            value={nicknameInput}
            onChange={(e) => handleNicknameChange(e.target.value)}
            onBlur={handleNicknameBlur}
            placeholder="Masukkan nickname..."
            maxLength={20}
            className={`w-full border-2 rounded-xl px-3 py-2 font-bold text-slate-900 focus:outline-none bg-slate-50 ${
              nicknameError ? 'border-red-500 focus:border-red-500' : 'border-slate-900 focus:border-indigo-500'
            }`}
          />
          {nicknameError && (
            <p className="text-xs font-bold text-red-600 mt-1.5">⚠️ {nicknameError}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-600">RANK:</span>
          <RankBadge points={profile.rankPoints} size="sm" showPoints />
        </div>
      </motion.div>

      {/* Formasi selection */}
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="w-full max-w-sm bg-white rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-4 mb-4"
      >
        <h2 className="font-black text-slate-900 mb-3">🎖️ Pilih Formasi</h2>
        <div className="flex flex-col gap-2">
          {(Object.entries(FORMASI_INFO) as [Formasi, typeof FORMASI_INFO[Formasi]][]).map(([key, info]) => {
            const isSelected = profile.selectedFormasi === key;
            return (
              <motion.button
                key={key}
                onClick={() => handleFormasiSelect(key)}
                className={`flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all active:translate-y-0.5 ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50 shadow-[3px_3px_0px_0px_#6366f1]'
                    : 'border-slate-900 bg-slate-50 shadow-[2px_2px_0px_0px_#0f172a] hover:bg-slate-100'
                }`}
                whileTap={{ y: 2 }}
              >
                <span className="text-2xl flex-shrink-0">{info.icon}</span>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-slate-900 text-sm">{info.label}</span>
                    <span className="text-xs bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-semibold">{info.desc}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{info.detailDesc}</p>
                </div>
                {isSelected && (
                  <span className="text-indigo-600 font-black text-lg flex-shrink-0">✓</span>
                )}
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      {/* Supabase warning */}
      {!isSupabaseConfigured && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="w-full max-w-sm bg-yellow-50 rounded-2xl border-2 border-yellow-400 shadow-[3px_3px_0px_0px_#ca8a04] p-4 mb-4"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="text-yellow-600 w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-black text-yellow-800 text-sm">Mode Multiplayer Tidak Aktif</p>
              <p className="text-yellow-700 text-xs mt-1">
                Tambahkan <code className="bg-yellow-200 px-1 rounded">NEXT_PUBLIC_SUPABASE_URL</code> dan <code className="bg-yellow-200 px-1 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di file <code className="bg-yellow-200 px-1 rounded">.env.local</code> untuk mengaktifkan Duel 1v1.
              </p>
              <p className="text-yellow-600 text-xs mt-1">Mode Latihan vs Bot tetap bisa dimainkan. 🤖</p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Action buttons */}
      <div className="w-full max-w-sm flex flex-col gap-3">
        {/* Bot mode */}
        <motion.button
          onClick={() => {
            const nick = nicknameInput.trim();
            if (nick && nick !== profile.nickname) {
              onProfileChange({ ...profile, nickname: nick });
            }
            onStartBot();
          }}
          className="flex items-center justify-center gap-3 w-full py-4 bg-emerald-400 hover:bg-emerald-500 text-white font-black text-lg rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
          whileTap={{ y: 4 }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <Bot className="w-6 h-6" />
          Latihan vs Bot BKN
        </motion.button>

        {/* Multiplayer buttons */}
        <div className="grid grid-cols-2 gap-3">
          <motion.button
            onClick={handleCreateRoom}
            disabled={!isSupabaseConfigured}
            className="flex items-center justify-center gap-2 py-4 bg-indigo-500 hover:bg-indigo-600 text-white font-black rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-y-0 disabled:shadow-[4px_4px_0px_0px_#0f172a]"
            whileTap={isSupabaseConfigured ? { y: 4 } : {}}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Home className="w-5 h-5" />
            Buat Room
          </motion.button>

          <motion.button
            onClick={() => setShowJoinInput(!showJoinInput)}
            disabled={!isSupabaseConfigured}
            className="flex items-center justify-center gap-2 py-4 bg-pink-500 hover:bg-pink-600 text-white font-black rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-y-0 disabled:shadow-[4px_4px_0px_0px_#0f172a]"
            whileTap={isSupabaseConfigured ? { y: 4 } : {}}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
          >
            <LogIn className="w-5 h-5" />
            Gabung Room
          </motion.button>
        </div>

        {showJoinInput && isSupabaseConfigured && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="flex flex-col gap-2"
          >
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  setJoinError('');
                  onClearJoinError?.();
                }}
                placeholder="Kode Room (mis: NIP8)"
                maxLength={6}
                disabled={isJoiningRoom}
                className="flex-1 border-2 border-slate-900 rounded-xl px-3 py-3 font-bold text-slate-900 focus:outline-none focus:border-pink-500 uppercase tracking-widest disabled:opacity-60"
              />
              <button
                onClick={handleJoinRoom}
                disabled={isJoiningRoom}
                className="bg-pink-500 text-white font-black px-4 rounded-xl border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none disabled:opacity-60 flex items-center gap-1.5"
              >
                {isJoiningRoom ? <><Loader2 className="w-4 h-4 animate-spin" /> Cek...</> : 'Masuk'}
              </button>
            </div>
            {(joinError || joinRoomError) && (
              <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                ⚠️ {joinError || joinRoomError}
              </p>
            )}
          </motion.div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-6 text-center text-xs text-slate-600 flex items-center gap-1">
        <Info className="w-3 h-3" />
        <span>Jawab soal SKD, kuras HP lawan, menangkan duel!</span>
      </div>
    </div>
  );
}

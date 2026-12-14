'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Copy, Download, Heart, KeyRound, Loader2, Shield, Upload, UserCheck, X, Zap } from 'lucide-react';
import {
  FORMASI_INFO,
  type Formasi,
  type PlayerProfile,
} from '@/lib/types';
import {
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  getInitialHp,
  getOrCreateUserId,
  saveProfileSettings,
} from '@/lib/gameLogic';
import { FORMASI_TO_ROLE, HERO_ROLE_META } from '@/lib/heroModels';
import { checkNicknameAvailability, upsertArenaLeaderboard } from '@/lib/leaderboardSupabase';
import { exportProfileBackupCode, importProfileBackupCode } from '@/lib/profileTransfer';
import { playSound } from '@/lib/soundEffects';
import PlayerAvatar from './PlayerAvatar';
import RankBadge from './RankBadge';

interface ProfileModalProps {
  profile: PlayerProfile;
  onSave: (nextProfile: PlayerProfile, syncNotice?: string) => void;
  onRestoreProfile?: (nextProfile: PlayerProfile, syncNotice: string) => void;
  onClose: () => void;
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

export default function ProfileModal({ profile, onSave, onRestoreProfile, onClose }: ProfileModalProps) {
  const [draftNickname, setDraftNickname] = useState(profile.nickname);
  const [draftFormasi, setDraftFormasi] = useState<Formasi>(profile.selectedFormasi);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showTransferPanel, setShowTransferPanel] = useState(false);
  const [exportedCode, setExportedCode] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);
  const [importCodeInput, setImportCodeInput] = useState('');
  const [importError, setImportError] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const savingLockRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const sessionId = typeof window !== 'undefined' ? getOrCreateUserId() : '';
  const shortSessionId = sessionId ? sessionId.slice(0, 8) : 'lokal';
  const hasExistingNickname = Boolean(profile.nickname.trim());

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingLockRef.current) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingLockRef.current) return;

    savingLockRef.current = true;
    setIsSaving(true);
    setErrorMsg('');

    try {
      const myUid = getOrCreateUserId();
      const result = await saveProfileSettings({
        currentProfile: profile,
        draftNickname,
        draftFormasi,
        userId: myUid,
        checkAvailability: checkNicknameAvailability,
        syncProfile: upsertArenaLeaderboard,
      });

      if (!result.ok || !result.nextProfile) {
        playSound('wrong');
        setErrorMsg(result.error ?? 'Nickname tidak valid.');
        savingLockRef.current = false;
        setIsSaving(false);
        inputRef.current?.focus();
        return;
      }

      playSound('correct');
      onSave(result.nextProfile, result.syncNotice);
    } catch {
      playSound('wrong');
      setErrorMsg('Gagal menyimpan profil. Silakan coba lagi.');
      savingLockRef.current = false;
      setIsSaving(false);
    }
  };

  const selectedRoleInfo = FORMASI_INFO[draftFormasi];
  const selectedRoleMeta = HERO_ROLE_META[FORMASI_TO_ROLE[draftFormasi]];
  const selectedHp = getInitialHp(draftFormasi);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-slate-700 bg-[#131c31] p-5 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-display font-black uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
              <UserCheck className="w-3 h-3" />
              Pengaturan Profil
            </span>
            <h2 id="profile-modal-title" className="font-display font-black text-xl text-white mt-1.5 leading-tight">
              Atur Nickname &amp; Role
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Perubahan berlaku konsisten di Beranda, Arena, Tryout, dan Leaderboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isSaving) {
                playSound('click');
                onClose();
              }
            }}
            disabled={isSaving}
            aria-label="Tutup dialog profil"
            className="w-9 h-9 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer disabled:opacity-40 flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Identity Preview Card */}
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800 p-3.5 mb-4">
          <div className="flex items-center gap-3">
            <PlayerAvatar nickname={draftNickname} size="md" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="font-display font-black text-sm text-white truncate">
                  {draftNickname.trim() || 'Pejuang Tamu'}
                </p>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                    hasExistingNickname
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {hasExistingNickname ? 'Profil Tersimpan' : 'Mode Tamu'}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <RankBadge points={profile.rankPoints} size="sm" showPoints />
                <span className="text-[10px] font-bold text-slate-500">Sesi: {shortSessionId}</span>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2.5 leading-snug">
            Nilai RP ({profile.rankPoints} RP) terikat pada sesi browser ini dan tidak akan hilang saat mengganti nama.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Nickname Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="profile-nickname-input" className="text-xs font-display font-extrabold uppercase tracking-wider text-slate-300">
                Nickname Pejuang
              </label>
              <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                {draftNickname.trim().length}/{NICKNAME_MAX_LENGTH}
              </span>
            </div>
            <input
              id="profile-nickname-input"
              ref={inputRef}
              type="text"
              value={draftNickname}
              onChange={(e) => {
                setDraftNickname(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Contoh: pejuang_nip26"
              maxLength={NICKNAME_MAX_LENGTH}
              disabled={isSaving}
              className={`w-full px-3.5 py-2.5 rounded-xl bg-[#0b1120] text-white font-bold text-sm border focus:outline-none transition-colors ${
                errorMsg ? 'border-red-500' : 'border-slate-700 focus:border-sky-400'
              }`}
            />
            <p className="text-[11px] text-slate-400 mt-1.5">
              Aturan: {NICKNAME_MIN_LENGTH}–{NICKNAME_MAX_LENGTH} karakter (huruf, angka, spasi, titik, _, atau -).
              {hasExistingNickname ? ` Saat ini: "${profile.nickname}".` : ''}
            </p>
          </div>

          {/* Role / Formasi Picker */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-display font-extrabold uppercase tracking-wider text-slate-300">
                Formasi (Role Duel)
              </span>
              <span className="text-[11px] font-bold text-emerald-300 tabular-nums">{selectedHp} HP</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.entries(FORMASI_INFO) as [Formasi, (typeof FORMASI_INFO)[Formasi]][]).map(([key, info]) => {
                const isSelected = draftFormasi === key;
                const ui = ROLE_UI[key];
                const Icon = ui.icon;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      playSound('click');
                      setDraftFormasi(key);
                    }}
                    className={`min-w-0 px-2 py-2 sm:p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1 ${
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
                  </button>
                );
              })}
            </div>
            <div className="mt-2 rounded-xl bg-[#0b1120]/80 border border-slate-800 px-3 py-2">
              <div className="flex items-center gap-2 mb-0.5">
                <span className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded border ${selectedRoleMeta.badgeClass}`}>
                  {selectedRoleMeta.codename}
                </span>
                <span className="text-xs font-display font-extrabold text-white">{selectedRoleInfo.label}</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">{selectedRoleInfo.detailDesc}</p>
            </div>
          </div>

          {/* Error Feedback */}
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-red-500/15 border border-red-500/40 px-3 py-2.5 text-xs font-bold text-red-200"
            >
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                playSound('click');
                onClose();
              }}
              className="flex-1 py-3 rounded-xl bg-[#18233d] hover:bg-[#1f2d4f] border border-slate-700 text-slate-200 font-display font-extrabold text-sm cursor-pointer disabled:opacity-40"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving || isRestoring}
              className="flex-[1.4] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 active:border-b-0 text-white font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Menyimpan…
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Simpan
                </>
              )}
            </button>
          </div>
        </form>

        {/* Backup & Pindah Perangkat */}
        <div className="mt-4 pt-4 border-t border-slate-800">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setShowTransferPanel((v) => !v);
            }}
            className="w-full min-h-[44px] flex items-center justify-between rounded-xl bg-[#0b1120] hover:bg-[#10192f] border border-slate-800 px-3.5 py-2.5 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2 text-xs font-display font-extrabold text-sky-300">
              <KeyRound className="w-4 h-4" />
              Backup &amp; Pindah Perangkat (Kode Sesi)
            </span>
            <span className="text-[11px] font-bold text-slate-400">
              {showTransferPanel ? 'Tutup' : 'Buka'}
            </span>
          </button>

          {showTransferPanel && (
            <div className="mt-2.5 rounded-2xl bg-[#0b1120] border border-slate-800 p-3.5 flex flex-col gap-3">
              <div>
                <p className="text-[11px] font-bold text-slate-300 mb-2">
                  Simpan progres (RP, nickname, formasi, bookmark, materi lemah) ke kode untuk dipulihkan di HP/browser lain.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      const code = exportProfileBackupCode({
                        userId: sessionId || undefined,
                        profile,
                      });
                      setExportedCode(code);
                      setCopySuccess(false);
                      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                        navigator.clipboard.writeText(code).then(() => setCopySuccess(true)).catch(() => {});
                      }
                    }}
                    className="flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-display font-extrabold text-xs cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Buat &amp; Salin Kode
                  </button>
                  {exportedCode && (
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                          navigator.clipboard.writeText(exportedCode).then(() => setCopySuccess(true)).catch(() => {});
                        }
                      }}
                      className="flex items-center gap-1 min-h-[40px] px-2.5 py-2 rounded-xl bg-[#18233d] border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copySuccess ? 'Tersalin!' : 'Salin'}
                    </button>
                  )}
                </div>
                {exportedCode && (
                  <textarea
                    readOnly
                    value={exportedCode}
                    rows={2}
                    aria-label="Kode backup profil"
                    onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                    className="mt-2 w-full rounded-xl bg-[#11192c] border border-slate-700 px-2.5 py-2 text-[11px] font-mono text-emerald-300 select-all focus:outline-none"
                  />
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-800">
                <label htmlFor="profile-restore-code" className="block text-[11px] font-display font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                  Pulihkan dari Kode Backup
                </label>
                <div className="flex gap-2">
                  <input
                    id="profile-restore-code"
                    type="text"
                    value={importCodeInput}
                    onChange={(e) => {
                      setImportCodeInput(e.target.value);
                      if (importError) setImportError('');
                    }}
                    placeholder="Tempel kode DPN1-..."
                    disabled={isRestoring}
                    className="flex-1 min-w-0 rounded-xl bg-[#11192c] border border-slate-700 px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isRestoring || !importCodeInput.trim()}
                    onClick={async () => {
                      if (isRestoring) return;
                      setIsRestoring(true);
                      setImportError('');
                      try {
                        const res = await importProfileBackupCode(importCodeInput);
                        if (!res.ok) {
                          playSound('wrong');
                          setImportError(res.error);
                          setIsRestoring(false);
                          return;
                        }
                        playSound('correct');
                        if (onRestoreProfile) {
                          onRestoreProfile(res.profile, res.notice);
                        } else {
                          onSave(res.profile, res.notice);
                        }
                      } catch {
                        playSound('wrong');
                        setImportError('Terjadi kesalahan saat memulihkan kode backup.');
                        setIsRestoring(false);
                      }
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-display font-black text-xs flex items-center gap-1.5 cursor-pointer flex-shrink-0"
                  >
                    {isRestoring ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    Pulihkan
                  </button>
                </div>
                {importError && (
                  <p role="alert" className="mt-1.5 text-[11px] font-bold text-rose-300">
                    {importError}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

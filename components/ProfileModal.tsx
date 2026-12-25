'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Copy, Download, Heart, KeyRound, Loader2, LogOut, Shield, Upload, UserCheck, UserPlus, Users, X, Zap } from 'lucide-react';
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
import { getInternalAccountAuthStatus, supabase } from '@/lib/supabase';
import { linkGuestIdentity, syncLinkedAccountProgress } from '@/lib/accountProgress';
import {
  createInternalAuthEmail,
  isValidAccountId,
  isValidAccountPin,
  normalizeAccountId,
} from '@/lib/accountIdentity';
import {
  loadFriendNetwork,
  lookupFriendById,
  respondToFriendRequest,
  sendFriendRequest,
  type FriendLookupResult,
  type FriendNetwork,
} from '@/lib/friendsSupabase';
import type { User } from '@supabase/supabase-js';
import PlayerAvatar from './PlayerAvatar';
import RankBadge from './RankBadge';

interface ProfileModalProps {
  embedded?: boolean;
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

export default function ProfileModal({ profile, onSave, onRestoreProfile, onClose, embedded = false }: ProfileModalProps) {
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
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [authBusy, setAuthBusy] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authAccountId, setAuthAccountId] = useState('');
  const [authPin, setAuthPin] = useState('');
  const [confirmAuthPin, setConfirmAuthPin] = useState('');
  const [authError, setAuthError] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [friendNetwork, setFriendNetwork] = useState<(FriendNetwork & { accountId: string }) | null>(null);
  const [friendNetworkError, setFriendNetworkError] = useState<{ accountId: string; message: string } | null>(null);
  const [friendAccountId, setFriendAccountId] = useState('');
  const [friendLookupResult, setFriendLookupResult] = useState<FriendLookupResult | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendError, setFriendError] = useState('');
  const [friendMessage, setFriendMessage] = useState('');
  const savingLockRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const sessionId = typeof window !== 'undefined' ? getOrCreateUserId() : '';
  const shortSessionId = sessionId ? sessionId.slice(0, 8) : 'lokal';
  const hasExistingNickname = Boolean(profile.nickname.trim());

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (!embedded && e.key === 'Escape' && !savingLockRef.current) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, embedded]);

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setAuthUser(session?.user ?? null);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(`Gagal membaca status akun: ${error.message}`);
      setAuthUser(data.session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const refreshFriendNetwork = useCallback(async (accountId: string): Promise<boolean> => {
    try {
      const network = await loadFriendNetwork();
      setFriendNetwork({ accountId, ...network });
      setFriendNetworkError(null);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memuat jaringan teman.';
      setFriendNetworkError({ accountId, message });
      return false;
    }
  }, []);

  const authenticatedUserId = authUser?.id;
  useEffect(() => {
    if (!authenticatedUserId) return;
    let active = true;
    const loadNetwork = async () => {
      try {
        const network = await loadFriendNetwork();
        if (active) {
          setFriendNetwork({ accountId: authenticatedUserId, ...network });
          setFriendNetworkError(null);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Gagal memuat jaringan teman.';
        if (active) setFriendNetworkError({ accountId: authenticatedUserId, message });
      }
    };
    void loadNetwork();
    return () => {
      active = false;
    };
  }, [authenticatedUserId]);

  const handleFriendLookup = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!authUser || friendBusy) return;
    setFriendBusy(true);
    setFriendError('');
    setFriendMessage('');
    setFriendLookupResult(null);
    try {
      const result = await lookupFriendById(friendAccountId);
      setFriendLookupResult(result);
      if (!result) setFriendMessage('Akun dengan ID tersebut tidak ditemukan.');
    } catch (error) {
      setFriendError(error instanceof Error ? error.message : 'Pencarian akun gagal.');
    } finally {
      setFriendBusy(false);
    }
  };

  const handleSendFriendRequest = async () => {
    if (!authUser || !friendLookupResult || friendBusy) return;
    setFriendBusy(true);
    setFriendError('');
    setFriendMessage('');
    try {
      await sendFriendRequest(friendLookupResult.userId);
      setFriendMessage(`Permintaan teman dikirim ke ${friendLookupResult.nickname}.`);
      setFriendLookupResult(null);
      setFriendAccountId('');
      await refreshFriendNetwork(authUser.id);
    } catch (error) {
      setFriendError(error instanceof Error ? error.message : 'Permintaan teman gagal dikirim.');
    } finally {
      setFriendBusy(false);
    }
  };

  const handleFriendRequestResponse = async (requestId: string, accept: boolean) => {
    if (!authUser || friendBusy) return;
    setFriendBusy(true);
    setFriendError('');
    setFriendMessage('');
    try {
      await respondToFriendRequest(requestId, accept);
      setFriendMessage(accept ? 'Permintaan diterima. Teman ditambahkan.' : 'Permintaan ditolak.');
      await refreshFriendNetwork(authUser.id);
    } catch (error) {
      setFriendError(error instanceof Error ? error.message : 'Permintaan teman gagal diproses.');
    } finally {
      setFriendBusy(false);
    }
  };

  const handleAccountAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || authBusy) return;
    const accountId = normalizeAccountId(authAccountId);
    if (!isValidAccountId(accountId)) {
      setAuthError('ID akun harus 3–20 karakter: huruf, angka, _ atau -.');
      return;
    }
    if (!isValidAccountPin(authPin)) {
      setAuthError('PIN harus terdiri dari 6–12 angka.');
      return;
    }
    if (authMode === 'register' && authPin !== confirmAuthPin) {
      setAuthError('Konfirmasi PIN belum cocok.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    setAuthMessage('');
    try {
      if (authMode === 'register') {
        const authStatus = await getInternalAccountAuthStatus();
        if (authStatus === 'confirmation-required') {
          throw new Error(
            'Pendaftaran ID/PIN belum tersedia: Supabase masih mewajibkan konfirmasi email, sementara email akun internal tidak memiliki kotak masuk. Admin perlu mengaktifkan auto-confirm email di Supabase Auth sebelum pendaftaran dapat digunakan.'
          );
        }
        if (authStatus !== 'ready') {
          throw new Error('Konfigurasi pendaftaran belum bisa diverifikasi. Coba lagi beberapa saat lagi.');
        }
      }

      const email = createInternalAuthEmail(accountId);
      let user: User;
      if (authMode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: authPin,
          options: { data: { account_id: accountId } },
        });
        if (error) {
          const errorMessage = error.message.toLowerCase();
          if (
            error.code === 'user_already_exists'
            || error.code === 'email_exists'
            || errorMessage.includes('already registered')
            || errorMessage.includes('duplicate key')
            || errorMessage.includes('unique constraint')
          ) {
            throw new Error('ID tersebut sudah digunakan. Pilih ID lain.');
          }
          throw new Error(`Pendaftaran gagal: ${error.message}`);
        }
        if (!data.user) throw new Error('Pendaftaran berhasil tetapi data akun tidak ditemukan.');
        if (!data.session) {
          throw new Error(
            'Supabase tidak memberikan sesi login. Akun belum bisa dipakai; hubungi admin untuk memeriksa konfirmasi email.'
          );
        }
        user = data.user;
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password: authPin,
        });
        if (error) {
          if (error.code === 'invalid_credentials' || error.message.toLowerCase().includes('invalid login credentials')) {
            throw new Error('ID atau PIN salah.');
          }
          throw new Error(`Login gagal: ${error.message}`);
        }
        if (!data.user) throw new Error('Login berhasil tetapi data akun tidak ditemukan.');
        user = data.user;
      }

      const currentGuestId = getOrCreateUserId();
      const linkedGuestId = await linkGuestIdentity(currentGuestId);
      if (linkedGuestId !== currentGuestId) {
        localStorage.setItem('dpn_user_id', linkedGuestId);
      }
      await syncLinkedAccountProgress(true, [currentGuestId]);
      setAuthUser(user);
      setAuthPin('');
      setConfirmAuthPin('');
      setAuthAccountId('');
      setAuthMessage('Akun berhasil masuk dan progres ditautkan. Memuat ulang profil…');
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menautkan akun.';
      setAuthError(message);
      if (message.includes('sudah tertaut ke akun lain')) {
        try {
          const { error: signOutError } = await supabase.auth.signOut();
          if (signOutError) {
            setAuthError(`${message} Sesi akun juga gagal ditutup: ${signOutError.message}`);
          } else {
            setAuthUser(null);
          }
        } catch (signOutError) {
          const signOutMessage =
            signOutError instanceof Error ? signOutError.message : 'kesalahan tidak diketahui';
          setAuthError(`${message} Sesi akun juga gagal ditutup: ${signOutMessage}`);
        }
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase || authBusy) return;
    setAuthBusy(true);
    setAuthError('');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw new Error(error.message);
      setAuthUser(null);
      setAuthAccountId('');
      setAuthPin('');
      setConfirmAuthPin('');
      setAuthMessage('Anda keluar. Progres yang sudah tersinkron tetap tersimpan di akun.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Terjadi kesalahan saat keluar.';
      setAuthError(`Gagal keluar dari akun: ${message}`);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRetryAccountSync = async () => {
    if (!authUser || authBusy) return;
    setAuthBusy(true);
    setAuthError('');
    setAuthMessage('');
    try {
      const currentGuestId = getOrCreateUserId();
      const linkedGuestId = await linkGuestIdentity(currentGuestId);
      if (linkedGuestId !== currentGuestId) {
        localStorage.setItem('dpn_user_id', linkedGuestId);
      }
      await syncLinkedAccountProgress(true, [currentGuestId]);
      setAuthMessage('Progres berhasil disinkronkan. Memuat ulang profil…');
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menyinkronkan progres.';
      setAuthError(message);
    } finally {
      setAuthBusy(false);
    }
  };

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
  const activeFriendNetwork =
    authUser && friendNetwork?.accountId === authUser.id ? friendNetwork : null;
  const activeFriendNetworkError =
    authUser && friendNetworkError?.accountId === authUser.id ? friendNetworkError.message : '';
  const incomingFriendRequests =
    activeFriendNetwork?.requests.filter((request) => request.recipientId === authUser?.id) ?? [];
  const outgoingFriendRequests =
    activeFriendNetwork?.requests.filter((request) => request.senderId === authUser?.id) ?? [];
  const lookupResultIsFriend = Boolean(
    friendLookupResult &&
      activeFriendNetwork?.friends.some((friend) => friend.userId === friendLookupResult.userId)
  );
  const lookupResultHasRequest = Boolean(
    friendLookupResult &&
      activeFriendNetwork?.requests.some(
        (request) =>
          request.senderId === friendLookupResult.userId ||
          request.recipientId === friendLookupResult.userId
      )
  );

  return (
    <div
      role={embedded ? undefined : 'dialog'}
      aria-modal={embedded ? undefined : true}
      aria-labelledby="profile-modal-title"
      className={embedded ? 'w-full' : 'fixed inset-0 z-[60] flex items-center justify-center bg-inverse/50 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm'}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className={embedded ? 'w-full rounded-md border border-line bg-surface p-5 sm:p-6' : 'stitch-app w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-md border-2 border-line bg-surface p-5 sm:p-6 shadow-[4px_4px_0_#172033]'}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-display font-black uppercase tracking-wider text-amber-800 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
              <UserCheck className="w-3 h-3" />
              Pengaturan Profil
            </span>
            <h2 id="profile-modal-title" className="font-display font-black text-xl text-ink mt-1.5 leading-tight">
              Atur Nickname &amp; Role
            </h2>
            <p className="text-xs text-ink-2 mt-0.5">
              Perubahan berlaku konsisten di Beranda, Arena, Tryout, dan Leaderboard.
            </p>
            {!embedded && <Link href="/profil" className="mt-2 inline-block text-xs font-bold text-primary underline">Buka halaman profil</Link>}
          </div>
          {!embedded && <button
            type="button"
            onClick={() => {
              if (!isSaving) {
                playSound('click');
                onClose();
              }
            }}
            disabled={isSaving}
            aria-label="Tutup dialog profil"
            className="w-9 h-9 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink-2 hover:text-ink cursor-pointer disabled:opacity-40 flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>}
        </div>

        {/* Identity Preview Card */}
        <div className="rounded-2xl bg-background border border-line p-3.5 mb-4">
          <div className="flex items-center gap-3">
            <PlayerAvatar nickname={draftNickname} size="md" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="font-display font-black text-sm text-ink truncate">
                  {draftNickname.trim() || 'Pejuang Tamu'}
                </p>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                    hasExistingNickname
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700'
                      : 'bg-surface-2 border-line text-ink-2'
                  }`}
                >
                  {hasExistingNickname ? 'Profil Tersimpan' : 'Mode Tamu'}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <RankBadge points={profile.rankPoints} size="sm" showPoints />
                <span className="text-[10px] font-bold text-ink-2/75">Sesi: {shortSessionId}</span>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-ink-2 mt-2.5 leading-snug">
            Nilai RP ({profile.rankPoints} RP) terikat pada sesi ini. Buat akun ID + PIN untuk membawa progres ke perangkat lain.
          </p>
        </div>

        <section aria-labelledby="account-link-title" className="mb-4 rounded-2xl bg-background border border-line p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 id="account-link-title" className="text-xs font-display font-extrabold text-ink">
                Akun &amp; Sinkronisasi Progres
              </h3>
              <p className="mt-1 text-[11px] leading-snug text-ink-2">
                Gunakan ID dan PIN untuk masuk atau membuat akun. Tidak perlu email.
              </p>
            </div>
            {authUser && (
              <span className="flex-shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-700">
                Akun aktif
              </span>
            )}
          </div>

          {!supabase ? (
            <p role="alert" className="mt-3 text-[11px] font-bold text-amber-800">
              Fitur akun belum tersedia karena konfigurasi Supabase belum dipasang.
            </p>
          ) : authLoading ? (
            <p className="mt-3 flex items-center gap-2 text-[11px] text-ink-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memeriksa sesi akun…
            </p>
          ) : authUser ? (
            <div className="mt-3">
              <p className="text-[11px] font-bold text-ink">
                ID akun: {typeof authUser.user_metadata.account_id === 'string' ? authUser.user_metadata.account_id : 'tidak tersedia'}
              </p>
              <button
                type="button"
                onClick={() => void handleRetryAccountSync()}
                disabled={authBusy}
                className="mt-2 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-primary-soft hover:bg-primary hover:text-on-primary px-4 py-2 text-xs font-semibold text-on-primary-soft transition-colors disabled:opacity-50 cursor-pointer"
              >
                {authBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                Sinkronkan progres sekarang
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={authBusy}
                className="mt-2 inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs font-bold text-ink hover:text-ink disabled:opacity-50"
              >
                {authBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
                Keluar dari akun
              </button>
            </div>
          ) : (
            <form onSubmit={handleAccountAuth} className="mt-3 flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError('');
                    setAuthMessage('');
                    setConfirmAuthPin('');
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-bold ${
                    authMode === 'login' ? 'bg-primary text-on-primary shadow-sm' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                    setAuthMessage('');
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-bold ${
                    authMode === 'register' ? 'bg-primary text-on-primary shadow-sm' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  Daftar
                </button>
              </div>
              <label htmlFor="account-id" className="text-[11px] font-bold text-ink-2">ID akun</label>
              <input
                id="account-id"
                type="text"
                autoComplete="username"
                required
                maxLength={20}
                value={authAccountId}
                onChange={(event) => setAuthAccountId(event.target.value)}
                disabled={authBusy}
                placeholder="contoh: pejuang_123"
                className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-2/75 focus:border-sky-400 focus:outline-none disabled:opacity-60"
              />
              <label htmlFor="account-pin" className="text-[11px] font-bold text-ink-2">PIN (6–12 angka)</label>
              <input
                id="account-pin"
                type="password"
                inputMode="numeric"
                autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                maxLength={12}
                value={authPin}
                onChange={(event) => setAuthPin(event.target.value)}
                disabled={authBusy}
                placeholder="Masukkan PIN"
                className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm tracking-[0.2em] text-ink placeholder:tracking-normal placeholder:text-ink-2/75 focus:border-sky-400 focus:outline-none disabled:opacity-60"
              />
              {authMode === 'register' && (
                <>
                  <label htmlFor="confirm-account-pin" className="text-[11px] font-bold text-ink-2">Ulangi PIN</label>
                  <input
                    id="confirm-account-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    maxLength={12}
                    value={confirmAuthPin}
                    onChange={(event) => setConfirmAuthPin(event.target.value)}
                    disabled={authBusy}
                    placeholder="Ulangi PIN"
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm tracking-[0.2em] text-ink placeholder:tracking-normal placeholder:text-ink-2/75 focus:border-sky-400 focus:outline-none disabled:opacity-60"
                  />
                </>
              )}
              <p className="text-[10px] leading-snug text-ink-2/75">
                ID 3–20 karakter (huruf, angka, _ atau -). PIN hanya untuk masuk dan tidak bisa dipulihkan.
              </p>
              {authError && (
                <p role="alert" className="flex items-start gap-1.5 text-[11px] font-bold text-rose-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {authError}
                </p>
              )}
              {authMessage && (
                <p role="status" className="text-[11px] font-bold text-emerald-700">{authMessage}</p>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="mt-1 flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary hover:bg-inverse px-4 py-2.5 text-xs sm:text-sm font-semibold text-on-primary transition-colors disabled:opacity-50 cursor-pointer"
              >
                {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : authMode === 'register' ? <UserPlus className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
                {authBusy ? 'Memproses…' : authMode === 'register' ? 'Daftar & tautkan progres' : 'Masuk & sinkronkan progres'}
              </button>
            </form>
          )}
          {authError && authUser && (
            <p role="alert" className="mt-2 flex items-start gap-1.5 text-[11px] font-bold text-rose-700">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {authError}
            </p>
          )}
          {authMessage && authUser && (
            <p role="status" className="mt-2 text-[11px] font-bold text-emerald-700">{authMessage}</p>
          )}
        </section>

        {authUser && supabase && (
          <section aria-labelledby="friends-title" className="mb-4 rounded-2xl bg-background border border-line p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 id="friends-title" className="flex items-center gap-2 text-xs font-display font-extrabold text-ink">
                <Users className="h-4 w-4 text-sky-700" />
                Teman
              </h3>
              <span className="text-[10px] font-bold text-ink-2">
                {activeFriendNetwork?.friends.length ?? 0} teman
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-ink-2">
              Cari teman menggunakan ID akun yang mereka pilih saat mendaftar.
            </p>

            <form onSubmit={handleFriendLookup} className="mt-3 flex gap-2">
              <input
                type="text"
                required
                autoComplete="off"
                maxLength={20}
                value={friendAccountId}
                onChange={(event) => setFriendAccountId(event.target.value)}
                disabled={friendBusy}
                aria-label="ID teman"
                placeholder="ID teman"
                className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs text-ink placeholder:text-ink-2/75 focus:border-sky-400 focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={friendBusy}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-primary hover:bg-inverse px-4 py-2 text-xs font-semibold text-on-primary transition-colors disabled:opacity-50 cursor-pointer"
              >
                {friendBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Users className="h-3.5 w-3.5" />}
                Cari
              </button>
            </form>

            {friendLookupResult && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2.5">
                <span className="min-w-0 truncate text-xs font-bold text-ink">{friendLookupResult.nickname}</span>
                <button
                  type="button"
                  onClick={() => void handleSendFriendRequest()}
                  disabled={friendBusy || lookupResultIsFriend || lookupResultHasRequest}
                  className="inline-flex min-h-[36px] flex-shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-500/25 disabled:opacity-50"
                >
                  {friendBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
                  {lookupResultIsFriend ? 'Sudah teman' : lookupResultHasRequest ? 'Ada permintaan' : 'Tambah'}
                </button>
              </div>
            )}

            {friendError && (
              <p role="alert" className="mt-2 flex items-start gap-1.5 text-[11px] font-bold text-rose-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {friendError}
              </p>
            )}
            {friendMessage && (
              <p role="status" className="mt-2 text-[11px] font-bold text-emerald-700">{friendMessage}</p>
            )}
            {activeFriendNetwork && activeFriendNetworkError && (
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-rose-800">
                <p role="alert">{activeFriendNetworkError}</p>
                <button
                  type="button"
                  onClick={() => void refreshFriendNetwork(authUser.id)}
                  className="flex-shrink-0 font-bold underline underline-offset-2"
                >
                  Muat ulang
                </button>
              </div>
            )}

            {!activeFriendNetwork ? (
              activeFriendNetworkError ? (
                <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5">
                  <p role="alert" className="text-[11px] text-rose-800">{activeFriendNetworkError}</p>
                  <button
                    type="button"
                    onClick={() => void refreshFriendNetwork(authUser.id)}
                    className="mt-1 text-[11px] font-bold text-rose-900 underline underline-offset-2"
                  >
                    Coba muat ulang
                  </button>
                </div>
              ) : (
                <p className="mt-3 text-[11px] text-ink-2">Memuat daftar teman…</p>
              )
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                {incomingFriendRequests.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-amber-800">
                      Permintaan masuk
                    </p>
                    <ul className="flex flex-col gap-1.5">
                      {incomingFriendRequests.map((request) => (
                        <li key={request.requestId} className="flex items-center justify-between gap-2 rounded-xl bg-surface px-2.5 py-2">
                          <span className="min-w-0 truncate text-xs font-bold text-ink">{request.peerNickname}</span>
                          <div className="flex flex-shrink-0 gap-1.5">
                            <button
                              type="button"
                              disabled={friendBusy}
                              onClick={() => void handleFriendRequestResponse(request.requestId, true)}
                              aria-label={`Terima permintaan dari ${request.peerNickname}`}
                              className="min-h-[34px] rounded-lg bg-emerald-500/20 px-2 text-[10px] font-bold text-emerald-800 disabled:opacity-50"
                            >
                              Terima
                            </button>
                            <button
                              type="button"
                              disabled={friendBusy}
                              onClick={() => void handleFriendRequestResponse(request.requestId, false)}
                              aria-label={`Tolak permintaan dari ${request.peerNickname}`}
                              className="min-h-[34px] rounded-lg bg-rose-500/15 px-2 text-[10px] font-bold text-rose-800 disabled:opacity-50"
                            >
                              Tolak
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeFriendNetwork.friends.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-ink-2">Daftar teman</p>
                    <ul className="flex flex-col gap-1.5">
                      {activeFriendNetwork.friends.map((friend) => (
                        <li key={friend.userId} className="rounded-xl bg-surface px-2.5 py-2 text-xs font-bold text-ink">
                          {friend.nickname}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {outgoingFriendRequests.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-ink-2">
                      Menunggu jawaban
                    </p>
                    <ul className="flex flex-col gap-1.5">
                      {outgoingFriendRequests.map((request) => (
                        <li key={request.requestId} className="rounded-xl bg-surface px-2.5 py-2 text-xs text-ink-2">
                          {request.peerNickname}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeFriendNetwork.friends.length === 0 &&
                  incomingFriendRequests.length === 0 &&
                  outgoingFriendRequests.length === 0 && (
                    <p className="text-[11px] text-ink-2/75">Belum ada teman atau permintaan.</p>
                  )}
              </div>
            )}
          </section>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Nickname Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="profile-nickname-input" className="text-xs font-display font-extrabold uppercase tracking-wider text-ink-2">
                Nickname Pejuang
              </label>
              <span className="text-[11px] font-bold text-ink-2 tabular-nums">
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
              className={`w-full px-3.5 py-2.5 rounded-xl bg-background text-ink font-bold text-sm border focus:outline-none transition-colors ${
                errorMsg ? 'border-red-500' : 'border-line focus:border-sky-400'
              }`}
            />
            <p className="text-[11px] text-ink-2 mt-1.5">
              Aturan: {NICKNAME_MIN_LENGTH}–{NICKNAME_MAX_LENGTH} karakter (huruf, angka, spasi, titik, _, atau -).
              {hasExistingNickname ? ` Saat ini: "${profile.nickname}".` : ''}
            </p>
          </div>

          {/* Role / Formasi Picker */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-display font-extrabold uppercase tracking-wider text-ink-2">
                Formasi (Role Duel)
              </span>
              <span className="text-[11px] font-bold text-emerald-700 tabular-nums">{selectedHp} HP</span>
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
                        : 'bg-surface-2/70 border-line hover:border-line'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={`w-4 h-4 ${ui.color}`} strokeWidth={2.5} />
                      <span className={`text-[10px] font-black uppercase ${ui.color}`}>{ui.tag}</span>
                    </div>
                    <p className="font-display font-extrabold text-xs text-ink leading-tight truncate">
                      {key === 'daerah' ? 'Daerah' : info.label}
                    </p>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 rounded-xl bg-background border border-line px-3 py-2">
              <div className="flex items-center gap-2 mb-0.5">
                <span className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded border ${selectedRoleMeta.badgeClass}`}>
                  {selectedRoleMeta.codename}
                </span>
                <span className="text-xs font-display font-extrabold text-ink">{selectedRoleInfo.label}</span>
              </div>
              <p className="text-[11px] text-ink-2 leading-snug">{selectedRoleInfo.detailDesc}</p>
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
              className="flex-1 py-3 rounded-full bg-surface-2 hover:bg-primary-soft text-ink font-semibold text-sm cursor-pointer disabled:opacity-40 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving || isRestoring}
              className="flex-[1.4] py-3 rounded-full bg-primary hover:bg-inverse text-on-primary font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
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
        <div className="mt-4 pt-4 border-t border-line">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setShowTransferPanel((v) => !v);
            }}
            className="w-full min-h-[44px] flex items-center justify-between rounded-xl bg-background hover:bg-surface-2 border border-line px-3.5 py-2.5 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2 text-xs font-display font-extrabold text-sky-700">
              <KeyRound className="w-4 h-4" />
              Backup &amp; Pindah Perangkat (Kode Sesi)
            </span>
            <span className="text-[11px] font-bold text-ink-2">
              {showTransferPanel ? 'Tutup' : 'Buka'}
            </span>
          </button>

          {showTransferPanel && (
            <div className="mt-2.5 rounded-2xl bg-background border border-line p-3.5 flex flex-col gap-3">
              <div>
                <p className="text-[11px] font-bold text-ink-2 mb-2">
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
                    className="flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-800 font-display font-extrabold text-xs cursor-pointer"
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
                      className="flex items-center gap-1 min-h-[40px] px-2.5 py-2 rounded-xl bg-surface-2 border border-line text-ink font-bold text-xs cursor-pointer"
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
                    className="mt-2 w-full rounded-xl bg-surface border border-line px-2.5 py-2 text-[11px] font-mono text-emerald-700 select-all focus:outline-none"
                  />
                )}
              </div>

              <div className="pt-2.5 border-t border-line">
                <label htmlFor="profile-restore-code" className="block text-[11px] font-display font-extrabold uppercase tracking-wider text-ink-2 mb-1.5">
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
                    className="flex-1 min-w-0 rounded-xl bg-surface border border-line px-3 py-2 text-xs font-mono text-ink placeholder:text-ink-2/75 focus:border-amber-400 focus:outline-none"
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
                        if (authUser) {
                          localStorage.setItem('dpn_user_id', sessionId);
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
                  <p role="alert" className="mt-1.5 text-[11px] font-bold text-rose-700">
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

'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { Swords, Target, Trophy, BookOpen, Camera, Music, Volume2, VolumeX, Flame, CheckCircle2, Gift, GraduationCap, Pencil, Box, Gamepad2 } from 'lucide-react';
import { PlayerProfile, TIER_RANKS, FORMASI_INFO } from '@/lib/types';
import { getTierRank } from '@/lib/gameLogic';
import { FORMASI_TO_ROLE, HERO_ROLE_META } from '@/lib/heroModels';
import { useLite3dMode, setLite3dMode } from '@/lib/displayPrefs';
import {
  DAILY_MISSIONS,
  loadDailyMissions,
  loadStudyStreak,
  getMissionProgress,
  claimDailyMissionReward,
  type DailyMissionId,
  type DailyMissionState,
  type StudyStreakState,
} from '@/lib/dailyMissions';
import RankBadge from './RankBadge';
import PlayerAvatar from './PlayerAvatar';
import { playSound, isSoundMuted, setSoundMuted, isBgmMuted, setBgmMuted } from '@/lib/soundEffects';

const HeroShowcaseScene = dynamic(() => import('./HeroShowcaseScene'));

interface MainMenuProps {
  profile: PlayerProfile;
  onPlay: () => void;
  onOpenProfile: () => void;
  onStudy?: () => void;
  onGuide: () => void;
  onLeaderboard: () => void;
  onTryout: () => void;
  onArcade: () => void;
  onPhotobooth?: () => void;
  onClaimMission?: (missionId: DailyMissionId, rewardRp: number) => void;
}

const emptySubscribe = () => () => {};

export default function MainMenu({
  profile,
  onPlay,
  onOpenProfile,
  onStudy,
  onGuide,
  onLeaderboard,
  onTryout,
  onArcade,
  onPhotobooth,
  onClaimMission,
}: MainMenuProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const lite3d = useLite3dMode();
  const [muted, setMuted] = useState(false);
  const [bgmMuted, setBgmMutedState] = useState(false);
  const [dailyState, setDailyState] = useState<DailyMissionState | null>(null);
  const [studyStreak, setStudyStreak] = useState<StudyStreakState | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setMuted(isSoundMuted());
      setBgmMutedState(isBgmMuted());
      setDailyState(loadDailyMissions());
      setStudyStreak(loadStudyStreak());
    });
    return () => {
      active = false;
    };
  }, []);

  const hasNickname = Boolean(profile.nickname.trim());
  const activeFormasi = mounted ? profile.selectedFormasi : 'umum';
  const activeRoleMeta = HERO_ROLE_META[FORMASI_TO_ROLE[activeFormasi]];
  const points = mounted ? profile.rankPoints : 0;
  const tier = getTierRank(points);
  const tierInfo = TIER_RANKS[tier];
  const nextTierTarget = tierInfo.max === Infinity ? points : tierInfo.max + 1;
  const progressPct =
    tierInfo.max === Infinity
      ? 100
      : points <= tierInfo.min
        ? 0
        : Math.min(100, Math.max(4, Math.round(((points - tierInfo.min) / (nextTierTarget - tierInfo.min)) * 100)));

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playSound('click');
  };

  const toggleBgm = () => {
    const next = !bgmMuted;
    setBgmMutedState(next);
    setBgmMuted(next);
    if (!next && !muted) playSound('click');
  };

  return (
    <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 flex flex-col gap-4 p-4 md:p-5 bg-[#0b1120]/80 backdrop-blur-[2px] md:bg-[#11192c]/88 md:rounded-3xl md:border md:border-slate-800/90">
      {/* ── Top Bar ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 border-b-4 border-emerald-700 flex items-center justify-center text-white">
            <Swords className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="font-display font-black text-lg text-white leading-none tracking-tight">
              Duel Pejuang NIP
            </h1>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5">SKD CPNS Battle Arena</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setLite3dMode(!lite3d);
            }}
            aria-label={lite3d ? 'Aktifkan tampilan Hero 3D' : 'Aktifkan mode hemat kuota 2D'}
            aria-pressed={!lite3d}
            title={lite3d ? 'Mode 2D Hemat Kuota (klik untuk aktifkan 3D)' : 'Mode 3D Aktif (klik untuk Hemat Kuota 2D)'}
            className={`w-11 h-11 rounded-xl bg-[#18233d] border flex flex-col items-center justify-center transition-colors cursor-pointer ${
              lite3d ? 'border-slate-700 text-slate-400 hover:text-slate-200' : 'border-violet-500/40 text-violet-300 hover:text-violet-200'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span className="text-[9px] font-display font-black leading-none mt-0.5">{lite3d ? '2D' : '3D'}</span>
          </button>
          <button
            type="button"
            onClick={toggleBgm}
            aria-label={bgmMuted || muted ? 'Aktifkan musik BGM' : 'Bisukan musik BGM'}
            aria-pressed={!bgmMuted && !muted}
            title={bgmMuted || muted ? 'Musik BGM: Nonaktif' : 'Musik BGM: Aktif'}
            className={`relative w-11 h-11 rounded-xl bg-[#18233d] border flex items-center justify-center transition-colors cursor-pointer ${
              bgmMuted || muted ? 'border-slate-700 text-slate-500' : 'border-sky-500/40 text-sky-400 hover:text-sky-300'
            }`}
          >
            <Music className="w-4 h-4" />
            {(bgmMuted || muted) && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute w-5 h-0.5 bg-red-400 rotate-45 rounded-full"
              />
            )}
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Aktifkan suara efek' : 'Bisukan suara efek'}
            aria-pressed={!muted}
            title={muted ? 'Efek Suara: Nonaktif' : 'Efek Suara: Aktif'}
            className={`w-11 h-11 rounded-xl bg-[#18233d] border flex items-center justify-center transition-colors cursor-pointer ${
              muted ? 'border-red-500/40 text-red-400' : 'border-emerald-500/40 text-emerald-400 hover:text-emerald-300'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* ── Hero Player Rank Card + Live 3D Showcase (opens Profile settings, NOT Mabar) ── */}
      <motion.button
        type="button"
        onClick={() => {
          playSound('click');
          onOpenProfile();
        }}
        aria-label={mounted && hasNickname ? `Atur profil ${profile.nickname}` : 'Atur Nickname dan Role'}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden w-full text-left bg-gradient-to-br from-[#131c31] via-[#152039] to-[#0f172a] hover:from-[#17223b] hover:to-[#131c31] border border-slate-700/80 rounded-2xl p-2 sm:p-3.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
      >
        <div className="flex items-stretch gap-2 sm:gap-3">
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-0.5 sm:gap-2.5">
            <div className="flex items-center gap-2.5">
              {/* Shield Avatar */}
              <div className="relative flex-shrink-0">
                <PlayerAvatar
                  nickname={mounted ? profile.nickname : ''}
                  size="md"
                  className="!h-9 !w-9 sm:!h-11 sm:!w-11"
                />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#131c31] ${
                    mounted && hasNickname ? 'bg-emerald-400' : 'bg-slate-400'
                  }`}
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="font-display font-black text-sm sm:text-base text-white truncate">
                    {mounted && hasNickname ? profile.nickname : 'Pejuang Tamu'}
                  </p>
                  {mounted && profile.winStreak >= 2 && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded-full flex-shrink-0">
                      <Flame className="w-3 h-3" />
                      {profile.winStreak}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                  <RankBadge points={points} size="sm" />
                  <span className="text-[10px] sm:text-[11px] font-extrabold text-amber-400 tabular-nums">{points} RP</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-display font-extrabold px-2 py-0.5 rounded-lg border ${
                  mounted && hasNickname
                    ? 'bg-[#18233d] border-slate-600 text-sky-300'
                    : 'bg-amber-400 border-amber-500 text-slate-950'
                }`}
              >
                <Pencil className="w-3 h-3" />
                {mounted && hasNickname ? (
                  <>
                    <span className="sm:hidden">Edit Profil</span>
                    <span className="hidden sm:inline">Ubah Profil</span>
                  </>
                ) : 'Atur Nickname'}
              </span>
              <span className={`inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-md border ${activeRoleMeta.badgeClass}`}>
                {FORMASI_INFO[activeFormasi].label} · {activeRoleMeta.codename}
              </span>
              <span className="hidden sm:inline text-[10px] font-bold text-slate-400">
                {mounted && hasNickname ? 'Profil aktif' : 'Sesi tamu lokal'}
              </span>
            </div>

            {/* Tier Progress Bar */}
            <div>
              <div className="flex justify-between text-[9px] sm:text-[10px] font-bold text-slate-400 mb-1">
                <span>Progress Rank</span>
                <span className="tabular-nums">
                  {tierInfo.max === Infinity ? 'Maksimal!' : `${points} / ${nextTierTarget} RP`}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
              </div>
            </div>
          </div>

          {/* Looping 3D Hero Preview */}
          <div className="w-[76px] sm:w-[114px] h-[88px] sm:h-[120px] flex-shrink-0 rounded-xl bg-[#0b1120]/80 border border-slate-700/70 relative overflow-hidden">
            {mounted && (
              <HeroShowcaseScene
                formasi={activeFormasi}
                compact
                className="w-full h-full"
              />
            )}
            <span
              aria-label={activeRoleMeta.specialty}
              title={activeRoleMeta.specialty}
              className="pointer-events-none absolute bottom-1 inset-x-1 text-center text-[9px] font-display font-black uppercase tracking-wider text-slate-300/90 truncate"
            >
              <span className="sm:hidden">{activeRoleMeta.codename}</span>
              <span className="hidden sm:inline">{activeRoleMeta.specialty}</span>
            </span>
          </div>
        </div>
      </motion.button>

      {/* ── Primary learning actions ── */}
      <section aria-label="Aksi utama" className="grid grid-cols-2 gap-3">
        {onStudy && (
          <motion.button
            type="button"
            onClick={() => {
              playSound('click');
              onStudy();
            }}
            whileTap={{ y: 3 }}
            className="bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 active:border-b-0 rounded-2xl p-3 text-left text-white transition-colors cursor-pointer flex flex-col justify-between min-h-[112px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" strokeWidth={2.5} />
            </div>
            <div className="mt-2">
              <p className="font-display font-black text-sm leading-tight">Ruang Belajar SKD</p>
              <p className="text-[10px] font-bold text-emerald-50/90 mt-0.5">Materi &amp; latihan soal</p>
            </div>
          </motion.button>
        )}

        <motion.button
          type="button"
          onClick={() => {
            playSound('click');
            onTryout();
          }}
          whileTap={{ y: 3 }}
          className="bg-sky-500 hover:bg-sky-400 border-b-4 border-sky-700 active:border-b-0 rounded-2xl p-3 text-left text-white transition-colors cursor-pointer flex flex-col justify-between min-h-[112px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
            <Target className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <div className="mt-2">
            <p className="font-display font-black text-sm leading-tight">Tryout CAT</p>
            <p className="text-[10px] font-bold text-sky-50/90 mt-0.5">110 soal · 100 mnt</p>
          </div>
        </motion.button>
      </section>

      {/* ── Secondary actions ── */}
      <div className="grid grid-cols-2 gap-3">
        <motion.button
          type="button"
          onClick={() => {
            playSound('click');
            onPlay();
          }}
          whileTap={{ y: 3 }}
          aria-label="Mulai Mabar: Duel 1v1, Duo 2v2, Trio 3v3, atau Lawan Bot"
          className="bg-[#18233d] hover:bg-[#1e2c4c] border border-emerald-500/35 border-b-4 border-b-slate-950 active:border-b rounded-2xl p-4 text-left text-white transition-colors cursor-pointer flex flex-col justify-between min-h-[112px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-400/15 flex items-center justify-center">
            <Swords className="w-5 h-5 text-emerald-300" strokeWidth={2.5} />
          </div>
          <div className="mt-3">
            <p className="font-display font-black text-base leading-tight">Mabar</p>
            <p className="text-[11px] font-bold text-slate-300 mt-0.5">Duel, duo, trio, atau bot</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => {
            playSound('click');
            onLeaderboard();
          }}
          whileTap={{ y: 3 }}
          className="bg-amber-500 hover:bg-amber-400 border-b-4 border-amber-700 active:border-b-0 rounded-2xl p-4 text-left text-slate-950 transition-colors cursor-pointer flex flex-col justify-between min-h-[112px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <Trophy className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <div className="mt-3">
            <p className="font-display font-black text-base leading-tight">Leaderboard</p>
            <p className="text-[11px] font-extrabold text-slate-900/75 mt-0.5">Ranking Pejuang</p>
          </div>
        </motion.button>
      </div>

      <motion.button
        type="button"
        onClick={() => {
          playSound('click');
          onArcade();
        }}
        whileTap={{ y: 2 }}
        aria-label="Buka Game Center: empat mode kuis dan tiga mini-game"
        className="group relative flex min-h-20 items-center justify-between gap-3 overflow-hidden rounded-2xl border border-violet-400/35 bg-gradient-to-r from-violet-500/20 via-[#18233d] to-sky-500/15 px-4 py-3 text-left text-white transition hover:border-violet-300/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
      >
        <div className="pointer-events-none absolute -right-4 -top-8 h-28 w-28 rounded-full border border-white/5 bg-white/[0.03] transition-transform duration-300 group-hover:scale-125" aria-hidden="true" />
        <div className="relative flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-violet-300/20 bg-violet-400/15 text-violet-200">
            <Gamepad2 className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-sm font-black">Game Center</span>
            <span className="mt-0.5 block text-[10px] font-bold text-slate-300">4 mode kuis · 3 mini-game</span>
          </span>
        </div>
        <span className="relative inline-flex flex-shrink-0 items-center gap-1 text-[11px] font-black text-violet-200">
          Main <Target className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </motion.button>

      {/* ── Utility Row ── */}
      <div className="grid grid-cols-2 gap-3">
        <motion.button
          onClick={() => {
            playSound('click');
            onGuide();
          }}
          whileTap={{ y: 2 }}
          className="bg-[#18233d] hover:bg-[#1e2c4c] border border-slate-700 border-b-4 border-b-slate-900 active:border-b rounded-2xl px-3.5 py-3 flex items-center gap-2.5 text-left text-slate-100 cursor-pointer"
        >
          <BookOpen className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <div className="min-w-0">
            <p className="font-display font-extrabold text-sm leading-tight truncate">Panduan</p>
            <p className="text-[10px] font-semibold text-slate-400 truncate">Skill & Role</p>
          </div>
        </motion.button>

        <motion.button
          onClick={() => {
            playSound('click');
            onPhotobooth?.();
          }}
          whileTap={{ y: 2 }}
          className="bg-[#18233d] hover:bg-[#1e2c4c] border border-slate-700 border-b-4 border-b-slate-900 active:border-b rounded-2xl px-3.5 py-3 flex items-center gap-2.5 text-left text-slate-100 cursor-pointer"
        >
          <Camera className="w-4 h-4 text-violet-400 flex-shrink-0" />
          <div className="min-w-0">
            <p className="font-display font-extrabold text-sm leading-tight truncate">Wall Foto</p>
            <p className="text-[10px] font-semibold text-slate-400 truncate">Galeri Pejuang</p>
          </div>
        </motion.button>
      </div>

      {/* ── Misi SKD Harian (Retention Loop) ── */}
      {mounted && dailyState && (
        <div className="bg-[#131c31]/90 border border-slate-800 rounded-2xl p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-extrabold uppercase tracking-wider text-amber-300">
              <Gift className="w-3.5 h-3.5 text-amber-400" />
              Misi SKD Harian
            </span>
            <div className="flex items-center gap-2">
              {studyStreak && (
                <span className="inline-flex items-center gap-1 text-[10px] font-display font-black px-2 py-0.5 rounded-full bg-orange-500/15 border border-orange-400/35 text-orange-300 tabular-nums">
                  <Flame className="w-3 h-3 text-orange-400" />
                  Streak {studyStreak.streakDays} Hari · {Math.min(studyStreak.todaySolved, studyStreak.dailyGoal)}/{studyStreak.dailyGoal} soal
                </span>
              )}
              <span className="text-[10px] font-bold text-slate-400">Reset tiap hari</span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {DAILY_MISSIONS.map((m) => {
              const prog = Math.min(getMissionProgress(dailyState, m.id), m.target);
              const done = prog >= m.target;
              const isClaimed = dailyState.claimed[m.id];
              const pct = Math.round((prog / m.target) * 100);
              return (
                <div
                  key={m.id}
                  className={`rounded-xl border p-2.5 flex flex-col justify-between gap-1.5 ${
                    isClaimed
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : done
                        ? 'bg-amber-500/10 border-amber-400/50'
                        : 'bg-[#0b1120]/70 border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <p className="text-[11px] font-extrabold text-white leading-snug">{m.label}</p>
                    <span className="text-[10px] font-black text-slate-400 tabular-nums flex-shrink-0">
                      {prog}/{m.target}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isClaimed ? 'bg-emerald-400' : done ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {isClaimed ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" />
                      Diklaim (+{m.rewardRp} RP)
                    </span>
                  ) : done ? (
                    <button
                      type="button"
                      onClick={() => {
                        const res = claimDailyMissionReward(m.id as DailyMissionId);
                        if (res.rewardRp > 0) {
                          playSound('win');
                          setDailyState(res.state);
                          onClaimMission?.(m.id as DailyMissionId, res.rewardRp);
                        }
                      }}
                      className="w-full py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-[10px] cursor-pointer"
                    >
                      Klaim +{m.rewardRp} RP
                    </button>
                  ) : (
                    <span className="text-[10px] font-bold text-amber-300/80">Hadiah +{m.rewardRp} RP</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tautan SEO Publik (SSR crawlable ke Hub Bank Soal, Materi, & Info Tryout CAT) */}
      <nav
        aria-label="Sumber Belajar Publik"
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-2 pt-1 text-[11px] font-bold text-slate-400"
      >
        <Link href="/latihan-soal" className="hover:text-sky-300 transition-colors">
          Direktori 85.000 Soal CASN
        </Link>
        <span aria-hidden="true" className="text-slate-700">•</span>
        <Link href="/materi" className="hover:text-emerald-300 transition-colors">
          14 Modul Materi SKD
        </Link>
        <span aria-hidden="true" className="text-slate-700">•</span>
        <Link href="/panduan" className="hover:text-violet-300 transition-colors">
          Panduan Strategi SKD
        </Link>
        <span aria-hidden="true" className="text-slate-700">•</span>
        <Link href="/tryout-cat-cpns" className="hover:text-amber-300 transition-colors">
          Passing Grade Tryout CAT
        </Link>
      </nav>
    </div>
  );
}

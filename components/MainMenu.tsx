'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { Swords, Target, Trophy, BookOpen, Camera, Music, Volume2, VolumeX, Flame, CheckCircle2, Gift, GraduationCap, Pencil, Box, ArrowUpRight, Sparkles } from 'lucide-react';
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
    <div className="flex flex-col gap-3 sm:gap-4 p-3.5 sm:p-5 bg-[#0b1120]/80 backdrop-blur-[2px] md:bg-[#11192c]/88 md:rounded-3xl md:border md:border-slate-800/90">
      {/* ── Top Bar ── */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 border-b-4 border-emerald-700 flex items-center justify-center text-white flex-shrink-0">
            <Swords className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-black text-base sm:text-lg text-white leading-none tracking-tight truncate">
              Duel Pejuang NIP
            </h1>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5 truncate">SKD CPNS Battle Arena</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setLite3dMode(!lite3d);
            }}
            aria-label={lite3d ? 'Aktifkan tampilan Hero 3D' : 'Aktifkan mode hemat kuota 2D'}
            aria-pressed={!lite3d}
            title={lite3d ? 'Mode 2D Hemat Kuota (klik untuk aktifkan 3D)' : 'Mode 3D Aktif (klik untuk Hemat Kuota 2D)'}
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#18233d] border flex flex-col items-center justify-center transition-colors cursor-pointer ${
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
            className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#18233d] border flex items-center justify-center transition-colors cursor-pointer ${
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
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#18233d] border flex items-center justify-center transition-colors cursor-pointer ${
              muted ? 'border-red-500/40 text-red-400' : 'border-emerald-500/40 text-emerald-400 hover:text-emerald-300'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* ── Profile Strip (Compact above Hero for fast keyboard flow & clear mobile fold) ── */}
      <motion.button
        type="button"
        onClick={() => {
          playSound('click');
          onOpenProfile();
        }}
        aria-label={mounted && hasNickname ? `Atur profil ${profile.nickname}` : 'Atur Nickname dan Role'}
        whileTap={{ y: 1 }}
        className="flex w-full items-center gap-2.5 sm:gap-3 rounded-2xl border border-slate-700/80 bg-[#131c31]/95 px-3 py-2 text-left transition hover:border-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:px-4 sm:py-2.5 cursor-pointer"
      >
        <div className="relative shrink-0">
          <PlayerAvatar nickname={mounted ? profile.nickname : ''} size="md" className="!h-9 !w-9 sm:!h-10 sm:!w-10" />
          <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full border-2 border-[#131c31] ${mounted && hasNickname ? 'bg-emerald-400' : 'bg-slate-400'}`} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="max-w-[10rem] sm:max-w-[14rem] truncate font-display text-xs sm:text-sm font-black text-white">
              {mounted && hasNickname ? profile.nickname : 'Pejuang Tamu'}
            </span>
            <RankBadge points={points} size="sm" />
            <span className="text-[10px] font-extrabold tabular-nums text-amber-300 whitespace-nowrap">{points} RP</span>
            {mounted && profile.winStreak >= 2 && (
              <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-black text-amber-200">
                <Flame className="h-3 w-3" /> {profile.winStreak}
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </div>
            <span className="shrink-0 text-[9px] font-bold text-slate-400 tabular-nums">
              {tierInfo.max === Infinity ? 'Maks rank' : `${points}/${nextTierTarget} RP`}
            </span>
          </div>
        </div>
        <span
          title={activeRoleMeta.specialty}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-extrabold ${activeRoleMeta.badgeClass}`}
        >
          <span>{activeRoleMeta.codename}</span>
          <span className="hidden md:inline">· {activeRoleMeta.specialty}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[10px] font-black text-slate-200">
          <Pencil className="h-3 w-3" />
          <span className="hidden sm:inline">{mounted && hasNickname ? 'Edit' : 'Atur'}</span>
        </span>
      </motion.button>

      {/* ── Hero Showcase Card (Clean split layout on all viewports, zero text clipping) ── */}
      <motion.section
        aria-labelledby="home-hero-heading"
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        className="relative isolate overflow-hidden rounded-2xl sm:rounded-[1.6rem] border border-sky-300/20 bg-[#101a2d] p-3.5 sm:p-6 shadow-[0_24px_70px_-38px_rgba(16,185,129,0.45)]"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_40%,rgba(14,165,233,0.22),transparent_42%),radial-gradient(ellipse_at_90%_88%,rgba(16,185,129,0.16),transparent_48%),linear-gradient(125deg,#111b30_15%,rgba(17,27,48,0.92)_58%,rgba(17,27,48,0.45)_100%)]" />
        <div className="pointer-events-none absolute -right-10 top-6 h-48 w-48 rounded-full border border-sky-200/10 sm:h-64 sm:w-64" />
        <div className="pointer-events-none absolute -right-2 top-14 h-32 w-32 rounded-full border border-emerald-200/10 sm:h-48 sm:w-48" />

        <div className="relative z-10 grid grid-cols-[1fr_104px] sm:grid-cols-[1.2fr_0.85fr] items-center gap-2.5 sm:gap-5">
          <div className="min-w-0">
            <span className="mb-1.5 sm:mb-2.5 inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border border-amber-300/25 bg-amber-300/10 px-2.5 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.12em] text-amber-200">
              <Sparkles className="h-3 w-3 flex-shrink-0" /> Arena Persiapan CPNS
            </span>
            <h2
              id="home-hero-heading"
              className="font-display text-[clamp(1.28rem,4.5vw,2.2rem)] font-black leading-[1.08] tracking-tight text-white max-w-[16ch]"
            >
              Satu langkah lebih dekat jadi ASN.
            </h2>
            <p className="mt-1.5 sm:mt-2.5 max-w-[34ch] text-[11px] sm:text-sm font-semibold leading-snug text-slate-300">
              Belajar terarah, simulasi CAT resmi, dan bangun rank bersama pejuang lain.
            </p>
          </div>

          <div className="relative h-[108px] sm:h-[210px] w-full rounded-2xl border border-slate-700/40 bg-[#0d1527]/55 overflow-hidden">
            {mounted && <HeroShowcaseScene formasi={activeFormasi} compact className="h-full w-full sm:hidden" />}
            {mounted && <HeroShowcaseScene formasi={activeFormasi} className="hidden sm:block h-full w-full" />}
            <span className="pointer-events-none absolute right-2.5 top-2.5 hidden items-center gap-1.5 rounded-full border border-emerald-200/25 bg-slate-950/60 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.14em] text-emerald-100 backdrop-blur-md sm:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
              3D Hero
            </span>
            <span className={`pointer-events-none absolute bottom-2 right-2 hidden rounded-full border bg-slate-950/65 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider backdrop-blur-md sm:inline-flex ${activeRoleMeta.badgeClass}`}>
              {FORMASI_INFO[activeFormasi].label} · {activeRoleMeta.codename}
            </span>
          </div>
        </div>

        {/* Hero Primary CTAs (Full width row, crisp readability on all viewports) */}
        <div aria-label="Aksi utama" className="relative z-10 mt-3 sm:mt-4 grid grid-cols-2 gap-2 sm:gap-3">
          {onStudy && (
            <button
              type="button"
              onClick={() => {
                playSound('click');
                onStudy();
              }}
              className="inline-flex min-h-[52px] sm:min-h-[56px] min-w-0 items-center justify-between gap-2 rounded-xl border-b-4 border-emerald-800 bg-emerald-400 px-3 py-2 text-left text-slate-950 shadow-lg shadow-emerald-950/25 transition hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-4 cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-2">
                <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" strokeWidth={2.5} />
                <span className="min-w-0">
                  <span className="block truncate font-display text-xs sm:text-sm font-black leading-tight">
                    Ruang Belajar SKD
                  </span>
                  <span className="block truncate text-[10px] font-bold text-emerald-950/80">
                    Materi &amp; 85.000 soal
                  </span>
                </span>
              </span>
              <ArrowUpRight className="hidden h-4 w-4 shrink-0 sm:block" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playSound('click');
              onTryout();
            }}
            className="inline-flex min-h-[52px] sm:min-h-[56px] min-w-0 items-center justify-between gap-2 rounded-xl border-b-4 border-sky-800 bg-sky-500 px-3 py-2 text-left text-white shadow-lg shadow-sky-950/25 transition hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-4 cursor-pointer"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Target className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" strokeWidth={2.5} />
              <span className="min-w-0">
                <span className="block truncate font-display text-xs sm:text-sm font-black leading-tight">
                  Tryout CAT
                </span>
                <span className="block truncate text-[10px] font-bold text-sky-50/85">
                  Simulasi 110 soal
                </span>
              </span>
            </span>
            <ArrowUpRight className="hidden h-4 w-4 shrink-0 sm:block" />
          </button>
        </div>
      </motion.section>

      {/* ── Secondary actions ── */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <motion.button
          type="button"
          onClick={() => {
            playSound('click');
            onPlay();
          }}
          whileTap={{ y: 3 }}
          aria-label="Mulai Mabar: Duel 1v1, Duo 2v2, Trio 3v3, atau Lawan Bot"
          className="bg-[#18233d] hover:bg-[#1e2c4c] border border-emerald-500/35 border-b-4 border-b-slate-950 active:border-b rounded-2xl p-3.5 sm:p-4 text-left text-white transition-colors cursor-pointer flex flex-col justify-between min-h-[96px] sm:min-h-[112px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-400/15 flex items-center justify-center">
            <Swords className="w-5 h-5 text-emerald-300" strokeWidth={2.5} />
          </div>
          <div className="mt-2 sm:mt-3">
            <p className="font-display font-black text-sm sm:text-base leading-tight">Mabar</p>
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
          className="bg-amber-500 hover:bg-amber-400 border-b-4 border-amber-700 active:border-b-0 rounded-2xl p-3.5 sm:p-4 text-left text-slate-950 transition-colors cursor-pointer flex flex-col justify-between min-h-[96px] sm:min-h-[112px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <Trophy className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <div className="mt-2 sm:mt-3">
            <p className="font-display font-black text-sm sm:text-base leading-tight">Leaderboard</p>
            <p className="text-[11px] font-extrabold text-slate-900/75 mt-0.5">Ranking Pejuang</p>
          </div>
        </motion.button>
      </div>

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

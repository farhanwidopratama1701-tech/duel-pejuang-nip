'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import {
  Swords,
  Target,
  Trophy,
  BookOpen,
  Camera,
  Music,
  Volume2,
  VolumeX,
  Flame,
  CheckCircle2,
  Gift,
  GraduationCap,
  Pencil,
  Box,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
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

  const streakDays = mounted && studyStreak ? studyStreak.streakDays : 0;
  const todaySolved = mounted && studyStreak ? Math.min(studyStreak.todaySolved, studyStreak.dailyGoal) : 0;
  const dailyGoal = mounted && studyStreak ? studyStreak.dailyGoal : 20;
  const dailyGoalPct = dailyGoal > 0 ? Math.min(100, Math.round((todaySolved / dailyGoal) * 100)) : 0;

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
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* ── Header Bar (Zest) ── */}
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-[32px] font-bold tracking-tight text-ink leading-tight truncate">
            Beranda
          </h1>
          <p className="text-xs sm:text-sm text-ink-2 truncate mt-0.5">
            {mounted && hasNickname
              ? `Selamat datang kembali, ${profile.nickname}`
              : 'Persiapan SKD CPNS & Arena Duel 2026'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setLite3dMode(!lite3d);
            }}
            aria-label={lite3d ? 'Aktifkan tampilan Hero 3D' : 'Aktifkan mode hemat kuota 2D'}
            aria-pressed={!lite3d}
            title={lite3d ? 'Mode 2D Hemat Kuota (klik untuk aktifkan 3D)' : 'Mode 3D Aktif (klik untuk Hemat Kuota 2D)'}
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface border flex flex-col items-center justify-center transition-colors cursor-pointer ${
              lite3d
                ? 'border-line text-ink-2 hover:bg-surface-2 hover:text-ink'
                : 'border-primary/40 bg-primary-soft text-on-primary-soft'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span className="text-[9px] font-bold leading-none mt-0.5">{lite3d ? '2D' : '3D'}</span>
          </button>
          <button
            type="button"
            onClick={toggleBgm}
            aria-label={bgmMuted || muted ? 'Aktifkan musik BGM' : 'Bisukan musik BGM'}
            aria-pressed={!bgmMuted && !muted}
            title={bgmMuted || muted ? 'Musik BGM: Nonaktif' : 'Musik BGM: Aktif'}
            className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface border flex items-center justify-center transition-colors cursor-pointer ${
              bgmMuted || muted
                ? 'border-line text-ink-2 hover:bg-surface-2'
                : 'border-tertiary/50 text-ink bg-surface hover:bg-surface-2'
            }`}
          >
            <Music className="w-4 h-4" />
            {(bgmMuted || muted) && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute w-5 h-0.5 bg-danger rotate-45 rounded-full"
              />
            )}
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Aktifkan suara efek' : 'Bisukan suara efek'}
            aria-pressed={!muted}
            title={muted ? 'Efek Suara: Nonaktif' : 'Efek Suara: Aktif'}
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface border flex items-center justify-center transition-colors cursor-pointer ${
              muted
                ? 'border-danger/30 bg-danger-soft text-on-danger-soft'
                : 'border-line text-ink hover:bg-surface-2'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* ── Hero Showcase Card (Hybrid: Zest Surface + Deep Navy 3D Hero Frame) ── */}
      <motion.section
        aria-labelledby="home-hero-heading"
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        className="bg-surface border border-line rounded-[24px] p-4 sm:p-6 flex flex-col gap-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-[1.25fr_0.9fr] items-center gap-5">
          <div className="min-w-0 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft text-on-primary-soft px-3 py-1 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5" />
                Arena Persiapan CPNS
              </span>
              <button
                type="button"
                aria-label={`Atur profil ${mounted && hasNickname ? profile.nickname : 'pejuang'}`}
                onClick={() => {
                  playSound('click');
                  onOpenProfile();
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 hover:bg-primary-soft px-2.5 py-1 text-xs font-semibold text-ink transition-colors cursor-pointer"
              >
                <PlayerAvatar nickname={mounted ? profile.nickname : ''} size="sm" className="!h-5 !w-5" />
                <span className="max-w-[9rem] truncate">
                  {mounted && hasNickname ? profile.nickname : 'Atur Profil'}
                </span>
                <Pencil className="h-3 w-3 text-ink-2" />
              </button>
            </div>

            <h2
              id="home-hero-heading"
              className="font-display text-2xl sm:text-[34px] font-bold leading-[1.12] tracking-tight text-ink max-w-[18ch]"
            >
              Satu langkah lebih dekat jadi ASN.
            </h2>

            <p className="text-sm sm:text-base text-ink-2 leading-relaxed max-w-[44ch]">
              Belajar terarah dengan 85.000 soal SKD, simulasi Tryout CAT resmi, dan naikkan rank lewat duel 1v1 maupun tim.
            </p>

            {/* Primary CTAs — Zest pill buttons */}
            <div aria-label="Aksi utama" className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  onTryout();
                }}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-primary hover:bg-inverse text-on-primary px-5 py-2.5 text-sm font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <Target className="h-4 w-4 shrink-0" />
                <span>Tryout CAT</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </button>
              {onStudy && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    onStudy();
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-primary-soft hover:bg-surface-2 text-on-primary-soft px-5 py-2.5 text-sm font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <GraduationCap className="h-4 w-4 shrink-0" />
                  <span>Ruang Belajar</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  onPlay();
                }}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-secondary/20 hover:bg-secondary/35 text-ink px-5 py-2.5 text-sm font-semibold transition-colors duration-150 cursor-pointer"
              >
                <Swords className="h-4 w-4 shrink-0" />
                <span>Duel Arena</span>
              </button>
            </div>
          </div>

          {/* Inverse Deep-Navy 3D Hero Showcase Frame (keeps legacy 3D hero vibrant on light mode!) */}
          <div className="relative h-[170px] sm:h-[220px] w-full rounded-[20px] bg-inverse border border-inverse overflow-hidden">
            {mounted && <HeroShowcaseScene formasi={activeFormasi} compact className="h-full w-full sm:hidden" />}
            {mounted && <HeroShowcaseScene formasi={activeFormasi} className="hidden sm:block h-full w-full" />}
            <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-secondary" />
              {lite3d ? '2D' : '3D'} Hero
            </span>
            <span className="pointer-events-none absolute bottom-3 left-3 inline-flex rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
              {FORMASI_INFO[activeFormasi].label} · {activeRoleMeta.codename}
            </span>
          </div>
        </div>
      </motion.section>

      {/* ── 4 Stat Tiles (Zest layout) ── */}
      <section aria-label="Statistik Utama" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
        <article className="bg-surface border border-line rounded-[20px] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-2">Poin RP</span>
            <span className="px-2 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[11px] font-semibold tabular-nums">
              {progressPct}%
            </span>
          </div>
          <div>
            <p className="font-display text-2xl font-bold text-ink tabular-nums leading-tight">
              {points.toLocaleString('id-ID')}
            </p>
            <p className="text-xs text-ink-2 mt-0.5 tabular-nums">
              {tierInfo.max === Infinity ? 'Rank tertinggi' : `Target ${nextTierTarget.toLocaleString('id-ID')} RP`}
            </p>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-2 overflow-hidden">
            <motion.div
              className="h-full bg-primary rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
          </div>
        </article>

        <article className="bg-surface border border-line rounded-[20px] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-2">Rank Saat Ini</span>
            <RankBadge points={points} size="sm" />
          </div>
          <div>
            <p className="font-display text-xl sm:text-2xl font-bold text-ink leading-tight truncate">
              {tierInfo.label}
            </p>
            <p className="text-xs text-ink-2 mt-0.5 truncate">{activeRoleMeta.specialty}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              onOpenProfile();
            }}
            className="w-fit text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            Ubah profil →
          </button>
        </article>

        <article className="bg-surface border border-line rounded-[20px] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-2">Win Streak</span>
            <span className="w-7 h-7 rounded-full bg-secondary/25 flex items-center justify-center">
              <Flame className="w-4 h-4 text-ink" />
            </span>
          </div>
          <div>
            <p className="font-display text-2xl font-bold text-ink tabular-nums leading-tight">
              {mounted ? profile.winStreak : 0}x
            </p>
            <p className="text-xs text-ink-2 mt-0.5">Kemenangan beruntun</p>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-2 overflow-hidden">
            <div
              className="h-full bg-secondary rounded-full transition-all"
              style={{ width: `${Math.min(100, (mounted ? profile.winStreak : 0) * 20)}%` }}
            />
          </div>
        </article>

        <article className="bg-surface border border-line rounded-[20px] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-2">Streak Belajar</span>
            <span className="px-2 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[11px] font-semibold tabular-nums">
              {streakDays} hari
            </span>
          </div>
          <div>
            <p className="font-display text-2xl font-bold text-ink tabular-nums leading-tight">
              {todaySolved}/{dailyGoal}
            </p>
            <p className="text-xs text-ink-2 mt-0.5">Soal hari ini</p>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-2 overflow-hidden">
            <div
              className="h-full bg-tertiary rounded-full transition-all"
              style={{ width: `${dailyGoalPct}%` }}
            />
          </div>
        </article>
      </section>

      {/* ── Misi SKD Harian (Zest Action Card) ── */}
      {mounted && dailyState && (
        <section className="bg-surface border border-line rounded-[24px] p-4 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-2xl bg-primary-soft text-on-primary-soft flex items-center justify-center">
                <Gift className="w-4 h-4" />
              </span>
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-ink leading-tight">
                  Misi SKD Harian
                </h3>
                <p className="text-xs text-ink-2">Selesaikan target setiap hari untuk bonus RP</p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-surface-2 text-ink-2 text-xs font-semibold">
              Reset otomatis tiap hari
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {DAILY_MISSIONS.map((m) => {
              const prog = Math.min(getMissionProgress(dailyState, m.id), m.target);
              const done = prog >= m.target;
              const isClaimed = dailyState.claimed[m.id];
              const pct = Math.round((prog / m.target) * 100);
              return (
                <div
                  key={m.id}
                  className={`rounded-[16px] border p-3.5 flex flex-col justify-between gap-2.5 ${
                    isClaimed
                      ? 'bg-success-soft/60 border-success/25'
                      : done
                        ? 'bg-warning-soft/70 border-warning/30'
                        : 'bg-surface-2/60 border-line'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-ink leading-snug">{m.label}</p>
                    <span className="text-xs font-semibold text-ink-2 tabular-nums flex-shrink-0">
                      {prog}/{m.target}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-surface rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isClaimed ? 'bg-success' : done ? 'bg-warning' : 'bg-primary'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {isClaimed ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-success-soft">
                      <CheckCircle2 className="w-3.5 h-3.5" />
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
                      className="w-full py-2 rounded-full bg-primary hover:bg-inverse text-on-primary text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Klaim +{m.rewardRp} RP
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-ink-2">Hadiah +{m.rewardRp} RP</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Akses Cepat (Clean Zest Interactive Cards) ── */}
      <section aria-label="Akses Cepat" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <motion.button
          type="button"
          onClick={() => {
            playSound('click');
            onPlay();
          }}
          whileTap={{ scale: 0.98 }}
          className="bg-surface hover:bg-surface-2 border border-line rounded-[20px] p-4 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="w-10 h-10 rounded-2xl bg-primary-soft text-on-primary-soft flex items-center justify-center">
            <Swords className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display font-bold text-base text-ink leading-tight">Arena Mabar</p>
            <p className="text-xs text-ink-2 mt-0.5">Duel 1v1, 2v2, 3v3, bot</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => {
            playSound('click');
            onLeaderboard();
          }}
          whileTap={{ scale: 0.98 }}
          className="bg-surface hover:bg-surface-2 border border-line rounded-[20px] p-4 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="w-10 h-10 rounded-2xl bg-warning-soft text-on-warning-soft flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display font-bold text-base text-ink leading-tight">Peringkat</p>
            <p className="text-xs text-ink-2 mt-0.5">Klasemen pejuang nasional</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => {
            playSound('click');
            onGuide();
          }}
          whileTap={{ scale: 0.98 }}
          className="bg-surface hover:bg-surface-2 border border-line rounded-[20px] p-4 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="w-10 h-10 rounded-2xl bg-success-soft text-on-success-soft flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display font-bold text-base text-ink leading-tight">Panduan</p>
            <p className="text-xs text-ink-2 mt-0.5">Skill, role & mekanisme</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => {
            playSound('click');
            onPhotobooth?.();
          }}
          whileTap={{ scale: 0.98 }}
          className="bg-surface hover:bg-surface-2 border border-line rounded-[20px] p-4 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="w-10 h-10 rounded-2xl bg-secondary/25 text-ink flex items-center justify-center">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display font-bold text-base text-ink leading-tight">Photobooth</p>
            <p className="text-xs text-ink-2 mt-0.5">Kartu & galeri pejuang</p>
          </div>
        </motion.button>
      </section>

      {/* ── Tautan SEO Publik ── */}
      <nav
        aria-label="Sumber Belajar Publik"
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-2 pt-1 text-xs font-medium text-ink-2"
      >
        <Link href="/latihan-soal" className="hover:text-primary transition-colors">
          Direktori 85.000 Soal CASN
        </Link>
        <span aria-hidden="true" className="text-line">•</span>
        <Link href="/materi" className="hover:text-primary transition-colors">
          14 Modul Materi SKD
        </Link>
        <span aria-hidden="true" className="text-line">•</span>
        <Link href="/panduan" className="hover:text-primary transition-colors">
          Panduan Strategi SKD
        </Link>
        <span aria-hidden="true" className="text-line">•</span>
        <Link href="/tryout-cat-cpns" className="hover:text-primary transition-colors">
          Passing Grade Tryout CAT
        </Link>
      </nav>
    </div>
  );
}

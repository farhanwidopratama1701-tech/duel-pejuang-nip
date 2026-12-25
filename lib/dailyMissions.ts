import { readWorkspace } from './studyWorkspace';
import { scheduleAccountProgressSync } from './accountProgress';

export type DailyMissionId = 'play_1' | 'correct_10' | 'win_2';

export interface DailyMissionDef {
  id: DailyMissionId;
  label: string;
  target: number;
  rewardRp: number;
}

export interface DailyMissionState {
  date: string;
  plays: number;
  correctAnswers: number;
  wins: number;
  claimed: Record<DailyMissionId, boolean>;
}

export const DAILY_MISSIONS: DailyMissionDef[] = [
  { id: 'play_1', label: '1 Duel / Tryout', target: 1, rewardRp: 15 },
  { id: 'correct_10', label: '10 Soal Benar', target: 10, rewardRp: 20 },
  { id: 'win_2', label: 'Menang 2 Duel', target: 2, rewardRp: 30 },
];

const STORAGE_PREFIX = 'dpn_daily_missions_';
const STREAK_STORAGE_KEY = 'dpn_study_streak_v1';
const DAILY_STUDY_GOAL = 10;

function getDailyStudyGoal(): number {
  const goal = readWorkspace().dailyGoal;
  return Number.isFinite(goal) ? Math.max(5, Math.min(50, Math.round(goal))) : DAILY_STUDY_GOAL;
}

export interface StudyStreakState {
  streakDays: number;
  bestStreakDays: number;
  lastActiveDate: string | null;
  todayDate: string;
  todaySolved: number;
  todayCorrect: number;
  dailyGoal: number;
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateDayIndex(key: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000);
}

function defaultStreakState(today: string): StudyStreakState {
  return {
    streakDays: 0,
    bestStreakDays: 0,
    lastActiveDate: null,
    todayDate: today,
    todaySolved: 0,
    todayCorrect: 0,
    dailyGoal: getDailyStudyGoal(),
  };
}

export function loadStudyStreak(todayKey = getTodayKey()): StudyStreakState {
  if (typeof window === 'undefined') return defaultStreakState(todayKey);
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (!raw) return defaultStreakState(todayKey);
    const parsed = JSON.parse(raw) as Partial<StudyStreakState>;
    const lastActive = typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : null;
    const prevToday = typeof parsed.todayDate === 'string' ? parsed.todayDate : lastActive;
    const sameToday = prevToday === todayKey;

    let streakDays = Math.max(0, Number(parsed.streakDays ?? 0));
    if (lastActive) {
      const prevIdx = parseDateDayIndex(lastActive);
      const curIdx = parseDateDayIndex(todayKey);
      if (prevIdx !== null && curIdx !== null && curIdx - prevIdx > 1) {
        streakDays = 0;
      }
    }

    return {
      streakDays,
      bestStreakDays: Math.max(streakDays, Number(parsed.bestStreakDays ?? 0)),
      lastActiveDate: lastActive,
      todayDate: todayKey,
      todaySolved: sameToday ? Math.max(0, Number(parsed.todaySolved ?? 0)) : 0,
      todayCorrect: sameToday ? Math.max(0, Number(parsed.todayCorrect ?? 0)) : 0,
      dailyGoal: getDailyStudyGoal(),
    };
  } catch {
    return defaultStreakState(todayKey);
  }
}

function saveStudyStreak(state: StudyStreakState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(state));
    scheduleAccountProgressSync();
  } catch {
    // ignore storage quota errors
  }
}

export function recordDailyPractice(params: {
  count?: number;
  correctCount?: number;
  todayKey?: string;
  syncMissionCorrect?: boolean;
}): StudyStreakState {
  const today = params.todayKey ?? getTodayKey();
  const count = Math.max(0, params.count ?? 1);
  const correctCount = Math.max(0, params.correctCount ?? 0);
  const prev = loadStudyStreak(today);

  let nextStreak = prev.streakDays;
  if (count > 0 || correctCount > 0) {
    if (prev.lastActiveDate === today) {
      nextStreak = Math.max(1, prev.streakDays);
    } else if (prev.lastActiveDate) {
      const prevIdx = parseDateDayIndex(prev.lastActiveDate);
      const curIdx = parseDateDayIndex(today);
      nextStreak = prevIdx !== null && curIdx !== null && curIdx - prevIdx === 1
        ? prev.streakDays + 1
        : 1;
    } else {
      nextStreak = 1;
    }
  }

  const next: StudyStreakState = {
    streakDays: nextStreak,
    bestStreakDays: Math.max(prev.bestStreakDays, nextStreak),
    lastActiveDate: count > 0 || correctCount > 0 ? today : prev.lastActiveDate,
    todayDate: today,
    todaySolved: prev.todaySolved + count,
    todayCorrect: prev.todayCorrect + correctCount,
    dailyGoal: getDailyStudyGoal(),
  };
  saveStudyStreak(next);

  if (params.syncMissionCorrect !== false && correctCount > 0) {
    const curMission = loadDailyMissions();
    if (curMission.date === today) {
      saveDailyMissions({
        ...curMission,
        correctAnswers: curMission.correctAnswers + correctCount,
      });
    }
  }

  return next;
}

function emptyState(date: string): DailyMissionState {
  return {
    date,
    plays: 0,
    correctAnswers: 0,
    wins: 0,
    claimed: { play_1: false, correct_10: false, win_2: false },
  };
}

export function loadDailyMissions(): DailyMissionState {
  const today = getTodayKey();
  if (typeof window === 'undefined') return emptyState(today);
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${today}`);
    if (!raw) return emptyState(today);
    const parsed = JSON.parse(raw) as Partial<DailyMissionState>;
    return {
      date: today,
      plays: Number(parsed.plays ?? 0),
      correctAnswers: Number(parsed.correctAnswers ?? 0),
      wins: Number(parsed.wins ?? 0),
      claimed: {
        play_1: Boolean(parsed.claimed?.play_1),
        correct_10: Boolean(parsed.claimed?.correct_10),
        win_2: Boolean(parsed.claimed?.win_2),
      },
    };
  } catch {
    return emptyState(today);
  }
}

function saveDailyMissions(state: DailyMissionState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${state.date}`, JSON.stringify(state));
    scheduleAccountProgressSync();
  } catch {
    // ignore storage quota errors
  }
}

export function getMissionProgress(state: DailyMissionState, id: DailyMissionId): number {
  if (id === 'play_1') return state.plays;
  if (id === 'correct_10') return state.correctAnswers;
  return state.wins;
}

export function recordDailyMatch(params: { won: boolean; correctCount: number; totalAnswered?: number }): DailyMissionState {
  const current = loadDailyMissions();
  const next: DailyMissionState = {
    ...current,
    plays: current.plays + 1,
    correctAnswers: current.correctAnswers + Math.max(0, params.correctCount),
    wins: current.wins + (params.won ? 1 : 0),
  };
  saveDailyMissions(next);
  recordDailyPractice({
    count: Math.max(1, params.totalAnswered ?? params.correctCount),
    correctCount: Math.max(0, params.correctCount),
    syncMissionCorrect: false,
  });
  return next;
}

export function recordDailyTryout(params: { correctCount: number; totalAnswered?: number }): DailyMissionState {
  const current = loadDailyMissions();
  const next: DailyMissionState = {
    ...current,
    plays: current.plays + 1,
    correctAnswers: current.correctAnswers + Math.max(0, params.correctCount),
  };
  saveDailyMissions(next);
  recordDailyPractice({
    count: Math.max(1, params.totalAnswered ?? params.correctCount),
    correctCount: Math.max(0, params.correctCount),
    syncMissionCorrect: false,
  });
  return next;
}

export function claimDailyMissionReward(id: DailyMissionId): { rewardRp: number; state: DailyMissionState } {
  const current = loadDailyMissions();
  const def = DAILY_MISSIONS.find((m) => m.id === id);
  if (!def || current.claimed[id]) return { rewardRp: 0, state: current };
  if (getMissionProgress(current, id) < def.target) return { rewardRp: 0, state: current };

  const next: DailyMissionState = {
    ...current,
    claimed: { ...current.claimed, [id]: true },
  };
  saveDailyMissions(next);
  return { rewardRp: def.rewardRp, state: next };
}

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
  { id: 'play_1', label: 'Main 1 Duel / Tryout', target: 1, rewardRp: 15 },
  { id: 'correct_10', label: 'Jawab 10 Soal Benar', target: 10, rewardRp: 20 },
  { id: 'win_2', label: 'Menang 2 Pertandingan', target: 2, rewardRp: 30 },
];

const STORAGE_PREFIX = 'dpn_daily_missions_';

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
  } catch {
    // ignore storage quota errors
  }
}

export function getMissionProgress(state: DailyMissionState, id: DailyMissionId): number {
  if (id === 'play_1') return state.plays;
  if (id === 'correct_10') return state.correctAnswers;
  return state.wins;
}

export function recordDailyMatch(params: { won: boolean; correctCount: number }): DailyMissionState {
  const current = loadDailyMissions();
  const next: DailyMissionState = {
    ...current,
    plays: current.plays + 1,
    correctAnswers: current.correctAnswers + Math.max(0, params.correctCount),
    wins: current.wins + (params.won ? 1 : 0),
  };
  saveDailyMissions(next);
  return next;
}

export function recordDailyTryout(params: { correctCount: number }): DailyMissionState {
  const current = loadDailyMissions();
  const next: DailyMissionState = {
    ...current,
    plays: current.plays + 1,
    correctAnswers: current.correctAnswers + Math.max(0, params.correctCount),
  };
  saveDailyMissions(next);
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

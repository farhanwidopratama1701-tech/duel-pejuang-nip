import { getBestTkpOption, isPlayableQuestion } from './gameLogic';
import type { Question } from './types';

export type ArcadeGameId =
  | 'sprint'
  | 'survival'
  | 'boss'
  | 'daily'
  | 'memory-match'
  | 'logic-puzzle'
  | 'rapid-fire';

export type BankArcadeGameId = Exclude<ArcadeGameId, 'logic-puzzle'>;

export interface ArcadeCompletion {
  gameId: ArcadeGameId;
  correctCount: number;
  totalAnswered: number;
  score: number;
  won: boolean;
  bossRaidReward?: {
    xp: number;
    coins: number;
    level: number;
    weaponLevel: number;
    armorLevel: number;
  };
}

export interface ArcadeGameInfo {
  title: string;
  description: string;
  detail: string;
}

export const ARCADE_GAME_INFO: Record<ArcadeGameId, ArcadeGameInfo> = {
  sprint: {
    title: 'Sprint 5 Soal',
    description: 'Kejar skor sebelum waktu habis.',
    detail: '5 soal · 60 detik',
  },
  survival: {
    title: 'Survival',
    description: 'Terus bertahan dengan tiga nyawa.',
    detail: 'Maks. 30 soal · 3 nyawa',
  },
  boss: {
    title: 'Boss Raid 3D',
    description: 'Lawan boss dengan hero 3D, solo atau co-op.',
    detail: 'Solo / co-op · 10 soal',
  },
  daily: {
    title: 'Tantangan Harian',
    description: 'Set soal yang sama untuk semua pemain hari ini.',
    detail: '10 soal · berganti tiap hari',
  },
  'memory-match': {
    title: 'Memory Match',
    description: 'Pasangkan pertanyaan dengan jawaban terbaik.',
    detail: '5 pasangan · latihan ingatan',
  },
  'logic-puzzle': {
    title: 'Logic Puzzle',
    description: 'Pecahkan pola angka dan huruf.',
    detail: '5 pola · latihan penalaran',
  },
  'rapid-fire': {
    title: 'Rapid Fire',
    description: 'Jawab cepat dalam ronde singkat.',
    detail: '10 soal · 30 detik',
  },
};

const QUESTION_COUNTS: Record<BankArcadeGameId, number> = {
  sprint: 5,
  survival: 30,
  boss: 10,
  daily: 10,
  'memory-match': 5,
  'rapid-fire': 10,
};

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;
export type ArcadeOptionKey = (typeof OPTION_KEYS)[number];

export interface MemoryPair {
  id: string;
  category: string;
  prompt: string;
  answer: string;
}

export interface LogicPuzzle {
  id: string;
  prompt: string;
  options: readonly string[];
  answerIndex: number;
  explanation: string;
}

export const LOGIC_PUZZLES: readonly LogicPuzzle[] = [
  {
    id: 'double',
    prompt: '4, 8, 16, 32, …',
    options: ['48', '56', '64', '72'],
    answerIndex: 2,
    explanation: 'Setiap angka dikalikan 2, jadi 32 × 2 = 64.',
  },
  {
    id: 'odd-differences',
    prompt: '2, 5, 10, 17, 26, …',
    options: ['35', '36', '37', '38'],
    answerIndex: 2,
    explanation: 'Selisihnya 3, 5, 7, 9; selisih berikutnya 11, jadi hasilnya 37.',
  },
  {
    id: 'fibonacci',
    prompt: '1, 1, 2, 3, 5, 8, …',
    options: ['11', '12', '13', '15'],
    answerIndex: 2,
    explanation: 'Setiap angka adalah jumlah dua angka sebelumnya: 5 + 8 = 13.',
  },
  {
    id: 'divide-three',
    prompt: '81, 27, 9, 3, …',
    options: ['0', '1', '2', '6'],
    answerIndex: 1,
    explanation: 'Setiap angka dibagi 3, jadi 3 ÷ 3 = 1.',
  },
  {
    id: 'increasing-difference',
    prompt: '7, 10, 16, 25, 37, …',
    options: ['49', '50', '52', '54'],
    answerIndex: 2,
    explanation: 'Selisihnya 3, 6, 9, 12; berikutnya 15, jadi hasilnya 52.',
  },
  {
    id: 'letter-steps',
    prompt: 'B, D, G, K, P, …',
    options: ['T', 'U', 'V', 'W'],
    answerIndex: 2,
    explanation: 'Lompatan huruf bertambah 1: +2, +3, +4, +5, lalu +6 menjadi V.',
  },
  {
    id: 'powers-of-three',
    prompt: '3, 9, 27, 81, …',
    options: ['162', '189', '216', '243'],
    answerIndex: 3,
    explanation: 'Setiap angka dikalikan 3, jadi 81 × 3 = 243.',
  },
  {
    id: 'triangular-differences',
    prompt: '1, 4, 10, 19, 31, …',
    options: ['43', '45', '46', '49'],
    answerIndex: 2,
    explanation: 'Selisihnya 3, 6, 9, 12; berikutnya 15, jadi hasilnya 46.',
  },
  {
    id: 'products',
    prompt: '2, 6, 12, 20, 30, …',
    options: ['36', '40', '42', '44'],
    answerIndex: 2,
    explanation: 'Polanya n × (n + 1): 1×2, 2×3, …, 6×7 = 42.',
  },
  {
    id: 'doubling-gaps',
    prompt: '5, 9, 17, 33, 65, …',
    options: ['97', '113', '129', '131'],
    answerIndex: 2,
    explanation: 'Selisihnya 4, 8, 16, 32; berikutnya 64, jadi hasilnya 129.',
  },
];

export function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getArcadeCorrectOptions(question: Question): ArcadeOptionKey[] {
  if (!isPlayableQuestion(question)) return [];
  const validOptions = OPTION_KEYS.filter((key) => Boolean(question.pilihan[key]?.trim()));

  if (question.kategori === 'TKP' && question.tkpScores) {
    const highScoring = validOptions.filter((key) => (question.tkpScores?.[key] ?? 0) >= 4);
    if (highScoring.length > 0) return highScoring;
    const best = getBestTkpOption(question);
    return best && validOptions.includes(best as ArcadeOptionKey) ? [best as ArcadeOptionKey] : [];
  }

  const answer = question.jawaban?.trim().toUpperCase();
  return answer && validOptions.includes(answer as ArcadeOptionKey) ? [answer as ArcadeOptionKey] : [];
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomValue = Math.max(0, Math.min(0.999999999, random()));
    const swapIndex = Math.floor(randomValue * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function selectArcadeQuestions(
  bank: Question[],
  gameId: BankArcadeGameId,
  dateKey = getLocalDateKey(new Date()),
  random: () => number = Math.random
): Question[] {
  const playable = [...new Map<string, Question>(
    bank
      .filter((question) => getArcadeCorrectOptions(question).length > 0)
      .map((question): [string, Question] => [question.id, question])
  ).values()];

  const ordered = gameId === 'daily'
    ? playable.sort((left, right) => {
        const leftHash = hashString(`${dateKey}:${left.id}`);
        const rightHash = hashString(`${dateKey}:${right.id}`);
        return leftHash - rightHash || left.id.localeCompare(right.id);
      })
    : shuffle(playable, random);

  return ordered.slice(0, QUESTION_COUNTS[gameId]);
}

export function createMemoryPairs(questions: Question[]): MemoryPair[] {
  return questions.flatMap((question) => {
    const correctKey = getArcadeCorrectOptions(question)[0];
    const answer = correctKey ? question.pilihan[correctKey]?.trim() : '';
    if (!correctKey || !answer || !question.pertanyaan.trim()) return [];
    return [{
      id: question.id,
      category: question.kategori,
      prompt: question.pertanyaan.trim(),
      answer,
    }];
  });
}

export function selectLogicPuzzles(
  count = 5,
  random: () => number = Math.random
): LogicPuzzle[] {
  const safeCount = Math.max(0, Math.min(Math.floor(count), LOGIC_PUZZLES.length));
  return shuffle([...LOGIC_PUZZLES], random).slice(0, safeCount);
}

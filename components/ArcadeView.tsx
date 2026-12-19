'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CalendarDays,
  Clock3,
  Gamepad2,
  Heart,
  Lightbulb,
  RotateCcw,
  Shield,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import type { Formasi, Question } from '@/lib/types';
import { parseExplanationSections } from '@/lib/studyReview';
import RichMathText from './RichMathText';
import BossRaidView from './BossRaidView';
import {
  ARCADE_GAME_INFO,
  createMemoryPairs,
  getArcadeCorrectOptions,
  getLocalDateKey,
  selectArcadeQuestions,
  selectLogicPuzzles,
  type ArcadeCompletion,
  type ArcadeGameId,
  type LogicPuzzle,
  type MemoryPair,
} from '@/lib/arcadeGames';

interface ArcadeViewProps {
  questions: Question[];
  nickname: string;
  formasi: Formasi;
  initialBossRaidRoomCode?: string;
  onInitialBossRaidRoomCodeConsumed?: () => void;
  onBack: () => void;
  onComplete: (completion: ArcadeCompletion) => void;
}

interface ArcadePrompt {
  id: string;
  category: string;
  text: string;
  options: { key: string; text: string }[];
  correctKeys: string[];
  explanation: string;
}

type QuestionGameId = Exclude<ArcadeGameId, 'memory-match'>;

interface QuestionSession {
  kind: 'questions';
  gameId: QuestionGameId;
  prompts: ArcadePrompt[];
  index: number;
  correctCount: number;
  wrongCount: number;
  selectedKey: string | null;
  timeLeft: number | null;
  lives: number | null;
  bossHealth: number | null;
  playerHealth: number | null;
}

interface MemoryCard {
  id: string;
  pairId: string;
  kind: 'prompt' | 'answer';
  text: string;
  category: string;
}

interface MemorySession {
  kind: 'memory';
  pairs: MemoryPair[];
  cards: MemoryCard[];
  selectedIds: string[];
  matchedPairIds: string[];
  attempts: number;
  locked: boolean;
}

type ArcadeSession = QuestionSession | MemorySession;

const GAME_CARDS: {
  id: ArcadeGameId;
  icon: typeof Zap;
  gradient: string;
  accent: string;
}[] = [
  { id: 'sprint', icon: Zap, gradient: 'from-amber-500/25 via-orange-500/10 to-[#11192c]', accent: 'text-amber-300' },
  { id: 'survival', icon: Heart, gradient: 'from-rose-500/25 via-red-500/10 to-[#11192c]', accent: 'text-rose-300' },
  { id: 'boss', icon: Shield, gradient: 'from-violet-500/25 via-fuchsia-500/10 to-[#11192c]', accent: 'text-violet-300' },
  { id: 'daily', icon: CalendarDays, gradient: 'from-sky-500/25 via-cyan-500/10 to-[#11192c]', accent: 'text-sky-300' },
  { id: 'memory-match', icon: Brain, gradient: 'from-emerald-500/25 via-teal-500/10 to-[#11192c]', accent: 'text-emerald-300' },
  { id: 'logic-puzzle', icon: Lightbulb, gradient: 'from-yellow-500/25 via-amber-500/10 to-[#11192c]', accent: 'text-yellow-300' },
  { id: 'rapid-fire', icon: Target, gradient: 'from-cyan-500/25 via-blue-500/10 to-[#11192c]', accent: 'text-cyan-300' },
];

function questionToPrompt(question: Question): ArcadePrompt {
  const correctKeys = getArcadeCorrectOptions(question);
  return {
    id: question.id,
    category: question.moduleSlug ?? question.kategori,
    text: question.pertanyaan,
    options: (Object.entries(question.pilihan) as [string, string][])
      .filter(([, text]) => Boolean(text?.trim()))
      .map(([key, text]) => ({ key, text })),
    correctKeys,
    explanation: question.pembahasan,
  };
}

function puzzleToPrompt(puzzle: LogicPuzzle): ArcadePrompt {
  return {
    id: puzzle.id,
    category: 'Nalar',
    text: puzzle.prompt,
    options: puzzle.options.map((text, index) => ({
      key: String.fromCharCode(65 + index),
      text,
    })),
    correctKeys: [String.fromCharCode(65 + puzzle.answerIndex)],
    explanation: puzzle.explanation,
  };
}

function getTimeLimit(gameId: QuestionGameId): number | null {
  if (gameId === 'sprint') return 60;
  if (gameId === 'daily') return 120;
  if (gameId === 'rapid-fire') return 30;
  return null;
}

function createQuestionSession(gameId: QuestionGameId, prompts: ArcadePrompt[]): QuestionSession {
  return {
    kind: 'questions',
    gameId,
    prompts,
    index: 0,
    correctCount: 0,
    wrongCount: 0,
    selectedKey: null,
    timeLeft: getTimeLimit(gameId),
    lives: gameId === 'survival' || gameId === 'boss' ? 3 : null,
    bossHealth: gameId === 'boss' ? 100 : null,
    playerHealth: gameId === 'boss' ? 3 : null,
  };
}

function isQuestionRunOver(session: QuestionSession): boolean {
  const answered = session.correctCount + session.wrongCount;
  if (session.gameId === 'survival') {
    return session.lives === 0 || session.index >= session.prompts.length - 1;
  }
  if (session.gameId === 'boss') {
    return session.bossHealth === 0 || session.playerHealth === 0 || answered >= session.prompts.length;
  }
  return answered >= session.prompts.length;
}

function getQuestionCompletion(session: QuestionSession): ArcadeCompletion {
  const totalAnswered = session.correctCount + session.wrongCount;
  const won = session.gameId === 'boss'
    ? session.bossHealth === 0
    : session.gameId === 'survival'
      ? session.lives !== 0
      : session.gameId === 'logic-puzzle'
        ? session.correctCount >= Math.ceil(session.prompts.length / 2)
        : session.correctCount > 0;
  const survivalBonus = session.gameId === 'survival' ? (session.lives ?? 0) * 25 : 0;
  return {
    gameId: session.gameId,
    correctCount: session.correctCount,
    totalAnswered,
    score: session.correctCount * 100 + survivalBonus,
    won,
  };
}

function shuffleCards(cards: MemoryCard[]): MemoryCard[] {
  const shuffled = [...cards];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function todayLabel(): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
}

export default function ArcadeView({
  questions,
  nickname,
  formasi,
  initialBossRaidRoomCode = '',
  onInitialBossRaidRoomCodeConsumed,
  onBack,
  onComplete,
}: ArcadeViewProps) {
  const [session, setSession] = useState<ArcadeSession | null>(null);
  const [completion, setCompletion] = useState<ArcadeCompletion | null>(null);
  const [bossRaidOpen, setBossRaidOpen] = useState(() => Boolean(initialBossRaidRoomCode));
  const [error, setError] = useState('');
  const completionSentRef = useRef(false);
  const runTokenRef = useRef(0);

  const sessionRef = useRef<ArcadeSession | null>(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => () => {
    runTokenRef.current += 1;
  }, []);

  const reportCompletion = useCallback((result: ArcadeCompletion) => {
    if (completionSentRef.current) return;
    completionSentRef.current = true;
    sessionRef.current = null;
    setSession(null);
    setCompletion(result);
    onComplete(result);
  }, [onComplete]);

  const startGame = useCallback((gameId: ArcadeGameId) => {
    completionSentRef.current = false;
    runTokenRef.current += 1;
    setCompletion(null);
    setError('');
    if (gameId === 'boss') {
      sessionRef.current = null;
      setSession(null);
      setBossRaidOpen(true);
      return;
    }

    if (gameId === 'logic-puzzle') {
      const prompts = selectLogicPuzzles(5).map(puzzleToPrompt);
      setSession(createQuestionSession(gameId, prompts));
      return;
    }

    if (gameId === 'memory-match') {
      const pairs = createMemoryPairs(selectArcadeQuestions(questions, gameId));
      if (pairs.length < 3) {
        setError('Belum cukup soal yang valid untuk Memory Match. Coba muat ulang bank soal.');
        return;
      }
      const cards = pairs.flatMap((pair) => [
        {
          id: `${pair.id}:prompt`,
          pairId: pair.id,
          kind: 'prompt' as const,
          text: pair.prompt,
          category: pair.category,
        },
        {
          id: `${pair.id}:answer`,
          pairId: pair.id,
          kind: 'answer' as const,
          text: pair.answer,
          category: pair.category,
        },
      ]);
      const nextSession: MemorySession = {
        kind: 'memory',
        pairs,
        cards: shuffleCards(cards),
        selectedIds: [],
        matchedPairIds: [],
        attempts: 0,
        locked: false,
      };
      sessionRef.current = nextSession;
      setSession(nextSession);
      return;
    }

    if (questions.length === 0) {
      setError('Bank soal belum tersedia. Muat ulang Game Center untuk mencoba lagi.');
      return;
    }
    const selected = selectArcadeQuestions(questions, gameId, getLocalDateKey(new Date()));
    if (selected.length === 0) {
      setError('Belum ada soal playable untuk mode ini.');
      return;
    }
    const prompts = selected.map(questionToPrompt);
    const nextSession = createQuestionSession(gameId, prompts);
    sessionRef.current = nextSession;
    setSession(nextSession);
  }, [questions]);

  const advanceQuestion = useCallback(() => {
    const current = sessionRef.current;
    if (!current || current.kind !== 'questions' || !current.selectedKey) return;
    if (isQuestionRunOver(current)) {
      reportCompletion(getQuestionCompletion(current));
      return;
    }
    const nextSession: QuestionSession = {
      ...current,
      index: current.index + 1,
      selectedKey: null,
    };
    sessionRef.current = nextSession;
    setSession(nextSession);
  }, [reportCompletion]);

  const timeLeft = session?.kind === 'questions' ? session.timeLeft : null;
  const rapidFireIndex = session?.kind === 'questions' && session.gameId === 'rapid-fire'
    ? session.index
    : null;
  const rapidFireSelectedKey = session?.kind === 'questions' && session.gameId === 'rapid-fire'
    ? session.selectedKey
    : null;

  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0) return;
    const timeout = window.setTimeout(() => {
      const current = sessionRef.current;
      if (!current || current.kind !== 'questions' || current.timeLeft === null) return;
      const nextSession = { ...current, timeLeft: Math.max(0, current.timeLeft - 1) };
      sessionRef.current = nextSession;
      setSession(nextSession);
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [timeLeft]);

  useEffect(() => {
    if (session?.kind === 'questions' && session.timeLeft === 0) {
      reportCompletion(getQuestionCompletion(session));
    }
  }, [session, reportCompletion]);

  useEffect(() => {
    if (rapidFireIndex !== null && rapidFireSelectedKey) {
      const timeout = window.setTimeout(advanceQuestion, 450);
      return () => window.clearTimeout(timeout);
    }
    return undefined;
  }, [rapidFireIndex, rapidFireSelectedKey, advanceQuestion]);

  useEffect(() => {
    if (session?.kind === 'memory' && session.matchedPairIds.length === session.pairs.length) {
      reportCompletion({
        gameId: 'memory-match',
        correctCount: session.pairs.length,
        totalAnswered: session.pairs.length,
        score: Math.max(0, session.pairs.length * 100 - Math.max(0, session.attempts - session.pairs.length) * 10),
        won: true,
      });
    }
  }, [session, reportCompletion]);

  const handleAnswer = (key: string) => {
    const current = sessionRef.current;
    if (!current || current.kind !== 'questions' || current.selectedKey) return;
    const prompt = current.prompts[current.index];
    if (!prompt) return;
    const correct = prompt.correctKeys.includes(key);
    const nextLives = current.gameId === 'survival' && !correct
      ? Math.max(0, (current.lives ?? 0) - 1)
      : current.lives;
    const nextBossHealth = current.gameId === 'boss' && correct
      ? Math.max(0, (current.bossHealth ?? 0) - 20)
      : current.bossHealth;
    const nextPlayerHealth = current.gameId === 'boss' && !correct
      ? Math.max(0, (current.playerHealth ?? 0) - 1)
      : current.playerHealth;
    const nextSession: QuestionSession = {
      ...current,
      correctCount: current.correctCount + (correct ? 1 : 0),
      wrongCount: current.wrongCount + (correct ? 0 : 1),
      selectedKey: key,
      lives: nextLives,
      bossHealth: nextBossHealth,
      playerHealth: nextPlayerHealth,
    };
    sessionRef.current = nextSession;
    setSession(nextSession);
  };

  const handleMemoryCard = (cardId: string) => {
    const current = sessionRef.current;
    if (
      !current ||
      current.kind !== 'memory' ||
      current.locked ||
      current.selectedIds.includes(cardId)
    ) return;
    const card = current.cards.find((item) => item.id === cardId);
    if (!card || current.matchedPairIds.includes(card.pairId)) return;

    if (current.selectedIds.length === 0) {
      const nextSession = { ...current, selectedIds: [cardId] };
      sessionRef.current = nextSession;
      setSession(nextSession);
      return;
    }

    const firstCardId = current.selectedIds[0];
    const firstCard = current.cards.find((item) => item.id === firstCardId);
    if (!firstCard) return;
    const matched = firstCard.pairId === card.pairId;
    const token = runTokenRef.current;
    const nextSession: MemorySession = {
      ...current,
      selectedIds: [firstCardId, cardId],
      attempts: current.attempts + 1,
      locked: true,
    };
    sessionRef.current = nextSession;
    setSession(nextSession);
    window.setTimeout(() => {
      if (runTokenRef.current !== token) return;
      const latest = sessionRef.current;
      if (!latest || latest.kind !== 'memory') return;
      const resolved: MemorySession = {
        ...latest,
        selectedIds: [],
        matchedPairIds: matched
          ? [...latest.matchedPairIds, card.pairId]
          : latest.matchedPairIds,
        locked: false,
      };
      sessionRef.current = resolved;
      setSession(resolved);
    }, matched ? 450 : 850);
  };

  const currentPrompt = useMemo(() => {
    if (session?.kind !== 'questions') return null;
    return session.prompts[session.index] ?? null;
  }, [session]);
  const explanationSections = useMemo(
    () => currentPrompt?.explanation ? parseExplanationSections(currentPrompt.explanation) : [],
    [currentPrompt?.explanation],
  );

  if (bossRaidOpen) {
    return (
      <BossRaidView
        questions={questions}
        nickname={nickname}
        formasi={formasi}
        initialRoomCode={initialBossRaidRoomCode}
        onInitialRoomCodeConsumed={onInitialBossRaidRoomCodeConsumed}
        onBack={() => setBossRaidOpen(false)}
        onComplete={(result) => {
          setBossRaidOpen(false);
          reportCompletion(result);
        }}
      />
    );
  }

  if (completion) {
    const info = ARCADE_GAME_INFO[completion.gameId];
    return (
      <section className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="rounded-3xl border border-slate-700/80 bg-gradient-to-br from-[#18233d] via-[#131c31] to-[#0b1120] p-5 text-center shadow-2xl sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
            {completion.won ? <Trophy className="h-8 w-8" /> : <Sparkles className="h-8 w-8" />}
          </div>
          <p className="mt-4 text-xs font-black uppercase tracking-[0.2em] text-amber-300">Sesi selesai</p>
          <h1 className="mt-1 font-display text-3xl font-black text-white">{info.title}</h1>
          <p className="mt-2 text-sm font-bold text-slate-300">
            {completion.won ? 'Bagus, progres latihanmu tercatat.' : 'Terus latihan, kamu makin dekat.'}
          </p>
          <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-700 bg-slate-950/40 p-4">
              <p className="text-xs font-bold text-slate-400">Skor latihan</p>
              <p className="mt-1 font-display text-2xl font-black text-amber-300">{completion.score}</p>
            </div>
            <div className="rounded-2xl border border-slate-700 bg-slate-950/40 p-4">
              <p className="text-xs font-bold text-slate-400">Benar</p>
              <p className="mt-1 font-display text-2xl font-black text-emerald-300">
                {completion.correctCount}/{completion.totalAnswered}
              </p>
            </div>
          </div>
          {completion.bossRaidReward && (
            <div className="mx-auto mt-3 max-w-md rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-left">
              <p className="text-xs font-black uppercase tracking-wider text-amber-200">Hadiah Boss Raid</p>
              <p className="mt-1 text-sm font-black text-white">
                +{completion.bossRaidReward.xp} XP · +{completion.bossRaidReward.coins} koin
              </p>
              <p className="mt-1 text-xs font-bold text-slate-300">
                Hero Lv {completion.bossRaidReward.level} · Senjata Lv {completion.bossRaidReward.weaponLevel} · Armor Lv {completion.bossRaidReward.armorLevel}
              </p>
            </div>
          )}
          <p className="mt-4 text-xs font-semibold text-slate-400">
            Skor ini untuk latihan dan tidak mengubah RP leaderboard.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => startGame(completion.gameId)}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-b-4 border-amber-700 bg-amber-400 px-5 font-display text-sm font-black text-slate-950 transition hover:bg-amber-300 active:translate-y-0.5 active:border-b-2"
            >
              <RotateCcw className="h-4 w-4" />
              Main lagi
            </button>
            <button
              type="button"
              onClick={() => {
                setCompletion(null);
                setError('');
              }}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-5 font-display text-sm font-black text-white transition hover:bg-slate-700"
            >
              <Gamepad2 className="h-4 w-4" />
              Pilih game lain
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!session) {
    return (
      <section className="mx-auto max-w-5xl p-4 sm:p-6">
        <header className="relative mb-5 overflow-hidden rounded-3xl border border-slate-700/80 bg-gradient-to-br from-[#18233d] via-[#131c31] to-[#0b1120] p-5 shadow-xl sm:p-7">
          <div className="pointer-events-none absolute -right-10 -top-14 h-48 w-48 rounded-full bg-emerald-400/10 blur-3xl" aria-hidden="true" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-300">Pejuang NIP · Arcade</p>
              <h1 className="mt-2 font-display text-3xl font-black tracking-tight text-white sm:text-4xl">Game Center</h1>
              <p className="mt-2 max-w-xl text-sm font-semibold leading-relaxed text-slate-300">
                Pilih tantangan singkat, mini-game, atau Boss Raid RPG 3D.
              </p>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-600 bg-slate-950/45 px-3 py-1 text-[11px] font-bold text-slate-300">
                <CalendarDays className="h-3.5 w-3.5 text-sky-300" />
                Tantangan harian · {todayLabel()}
              </p>
            </div>
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali ke beranda"
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-slate-600 bg-slate-950/45 text-slate-200 transition hover:border-slate-400 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          </div>
        </header>

        {error && (
          <p role="alert" className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-200">
            {error}
          </p>
        )}

        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-black text-white">Pilih mode</h2>
            <p className="text-xs font-semibold text-slate-400">Latihan kuis · mini-game · raid hero 3D</p>
          </div>
          <span className="hidden items-center gap-1 text-[11px] font-bold text-slate-400 sm:inline-flex">
            <Clock3 className="h-3.5 w-3.5" /> Sesi singkat
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GAME_CARDS.map(({ id, icon: Icon, gradient, accent }, idx) => {
            const info = ARCADE_GAME_INFO[id];
            const isFullWidthTail = idx === GAME_CARDS.length - 1;
            return (
              <motion.button
                key={id}
                type="button"
                onClick={() => startGame(id)}
                whileTap={{ scale: 0.985 }}
                aria-label={`Mulai ${info.title}. ${info.description} ${info.detail}.`}
                className={`group relative overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-br ${gradient} p-4 text-left shadow-lg transition hover:-translate-y-0.5 hover:border-slate-500 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
                  isFullWidthTail ? 'sm:col-span-2 lg:col-span-3 min-h-[132px]' : 'min-h-40'
                }`}
              >
                <div className="pointer-events-none absolute -right-5 -top-8 h-28 w-28 rounded-full border border-white/5 bg-white/[0.03] transition-transform duration-300 group-hover:scale-125" aria-hidden="true" />
                <div className="relative flex items-start justify-between gap-2">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-slate-950/45 ${accent}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full border border-white/10 bg-slate-950/40 px-2.5 py-1 text-[10px] font-black text-slate-300">
                    {info.detail}
                  </span>
                </div>
                <div className="relative mt-5">
                  <h3 className="font-display text-lg font-black text-white">{info.title}</h3>
                  <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-300">{info.description}</p>
                </div>
                <span className={`relative mt-3 inline-flex items-center gap-1 text-[11px] font-black ${accent}`}>
                  Mulai <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>
    );
  }

  if (session.kind === 'memory') {
    return (
      <section className="mx-auto max-w-4xl p-4 sm:p-6">
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                runTokenRef.current += 1;
                sessionRef.current = null;
                setSession(null);
              }}
              aria-label="Keluar ke Game Center"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-600 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-300">Mini-game</p>
              <h1 className="font-display text-xl font-black text-white">Memory Match</h1>
            </div>
          </div>
          <span className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-black text-slate-200">
            Langkah {session.attempts}
          </span>
        </header>
        <p className="mb-4 text-xs font-semibold text-slate-300">Pasangkan kartu pertanyaan dengan jawaban terbaiknya.</p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {session.cards.map((card) => {
            const revealed = session.selectedIds.includes(card.id) || session.matchedPairIds.includes(card.pairId);
            const matched = session.matchedPairIds.includes(card.pairId);
            return (
              <button
                key={card.id}
                type="button"
                aria-pressed={revealed}
                aria-label={revealed ? `${card.kind === 'prompt' ? 'Pertanyaan' : 'Jawaban'}: ${card.text}` : 'Buka kartu tertutup'}
                onClick={() => handleMemoryCard(card.id)}
                disabled={session.locked || matched}
                className={`flex min-h-28 flex-col items-start justify-between rounded-2xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 ${
                  matched
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-50'
                    : revealed
                      ? 'border-sky-400/60 bg-sky-500/15 text-white'
                      : 'border-slate-700 bg-[#18233d] text-slate-400 hover:border-slate-500 hover:bg-slate-800'
                }`}
              >
                <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                  {revealed ? `${card.category} · ${card.kind === 'prompt' ? 'Soal' : 'Jawaban'}` : 'Kartu tertutup'}
                </span>
                {revealed ? (
                  <span className="mt-2 line-clamp-4 break-words text-xs font-bold leading-relaxed">{card.text}</span>
                ) : (
                  <span className="mx-auto my-2 font-display text-3xl font-black text-emerald-300">?</span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-center text-xs font-bold text-slate-400">
          Pasangan ditemukan: {session.matchedPairIds.length}/{session.pairs.length}
        </p>
      </section>
    );
  }

  if (!currentPrompt) return null;
  const modeInfo = ARCADE_GAME_INFO[session.gameId];
  const selectedIsCorrect = session.selectedKey
    ? currentPrompt.correctKeys.includes(session.selectedKey)
    : false;
  const correctAnswers = currentPrompt.options
    .filter((option) => currentPrompt.correctKeys.includes(option.key))
    .map((option) => `${option.key}. ${option.text}`);
  const answeredCount = session.correctCount + session.wrongCount;
  const isOver = isQuestionRunOver(session);

  return (
    <section className="mx-auto max-w-3xl p-4 sm:p-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              runTokenRef.current += 1;
              sessionRef.current = null;
              setSession(null);
            }}
            aria-label="Keluar ke Game Center"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-600 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-300">{modeInfo.detail}</p>
            <h1 className="font-display text-xl font-black text-white">{modeInfo.title}</h1>
          </div>
        </div>
        <div className="text-right">
          {session.timeLeft !== null && (
            <span className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 font-display text-sm font-black tabular-nums ${
              session.timeLeft <= 8 ? 'border-rose-400/50 bg-rose-500/15 text-rose-200' : 'border-slate-700 bg-slate-900 text-slate-100'
            }`}>
              <Clock3 className="h-4 w-4" /> {session.timeLeft}s
            </span>
          )}
          {session.lives !== null && session.gameId === 'survival' && (
            <span className="inline-flex items-center gap-1 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 font-display text-sm font-black text-rose-200">
              <Heart className="h-4 w-4" /> {session.lives}
            </span>
          )}
        </div>
      </header>

      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-xs font-bold text-slate-300">
          {session.gameId === 'survival'
            ? `Soal ${session.index + 1} · ${answeredCount} dijawab`
            : `Soal ${Math.min(session.index + 1, session.prompts.length)}/${session.prompts.length}`}
        </span>
        <span className="text-xs font-black text-emerald-300">Benar {session.correctCount}</span>
      </div>
      {session.gameId === 'boss' && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <HealthBar label="HP Boss" current={session.bossHealth ?? 0} max={100} tone="rose" />
          <HealthBar label="Nyawa Pejuang" current={session.playerHealth ?? 0} max={3} tone="sky" />
        </div>
      )}
      {session.gameId === 'survival' && (
        <div className="mb-4 flex gap-1.5" aria-label={`${session.lives} nyawa tersisa`}>
          {[0, 1, 2].map((life) => (
            <Heart key={life} className={`h-4 w-4 ${life < (session.lives ?? 0) ? 'fill-rose-400 text-rose-400' : 'text-slate-600'}`} />
          ))}
        </div>
      )}

      <div className="rounded-3xl border border-slate-700/80 bg-gradient-to-br from-[#18233d] to-[#11192c] p-4 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-sky-200">
            {currentPrompt.category}
          </span>
          {session.gameId === 'boss' && (
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-violet-200">
              <Shield className="h-3.5 w-3.5" /> Boss Battle
            </span>
          )}
        </div>
        <h2 className="whitespace-pre-line text-base font-extrabold leading-relaxed text-white sm:text-lg">
          {currentPrompt.text}
        </h2>
        <div className="mt-5 grid gap-2">
          {currentPrompt.options.map((option) => {
            const isSelected = session.selectedKey === option.key;
            const isCorrect = currentPrompt.correctKeys.includes(option.key);
            const feedbackStyle = session.selectedKey
              ? isCorrect
                ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-50'
                : isSelected
                  ? 'border-rose-400/70 bg-rose-500/15 text-rose-50'
                  : 'border-slate-700 bg-slate-950/30 text-slate-400'
              : 'border-slate-600 bg-slate-950/35 text-slate-100 hover:border-sky-400/60 hover:bg-sky-500/10';
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => handleAnswer(option.key)}
                disabled={Boolean(session.selectedKey)}
                className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-default ${feedbackStyle}`}
              >
                <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg border border-current/20 bg-black/15 text-xs font-black">
                  {option.key}
                </span>
                <span className="leading-relaxed">{option.text}</span>
              </button>
            );
          })}
        </div>

        {session.selectedKey && (
          <div className={`mt-4 rounded-xl border p-3 text-sm ${
            selectedIsCorrect ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100' : 'border-amber-400/40 bg-amber-500/10 text-amber-100'
          }`}>
            <p className="font-black">{selectedIsCorrect ? 'Tepat!' : `Belum tepat · Jawaban: ${correctAnswers.join(' / ')}`}</p>
            {currentPrompt.explanation && (
              <div className="mt-2 flex min-w-0 flex-col gap-2">
                {explanationSections.map((section, index) => (
                  <section key={`${section.title}-${index}`} className="min-w-0 rounded-lg border border-current/15 bg-black/10 px-3 py-2">
                    <h3 className="mb-1 text-[11px] font-black">{section.title}</h3>
                    <div className="break-words text-xs font-semibold leading-6 opacity-90 [overflow-wrap:anywhere]">
                      <RichMathText text={section.body} />
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}

        {session.selectedKey && session.gameId !== 'rapid-fire' && (
          <button
            type="button"
            onClick={advanceQuestion}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-b-4 border-sky-700 bg-sky-500 px-4 font-display text-sm font-black text-white transition hover:bg-sky-400 active:translate-y-0.5 active:border-b-2"
          >
            {isOver ? 'Lihat hasil' : 'Lanjut'}
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
        {session.selectedKey && session.gameId === 'rapid-fire' && (
          <p className="mt-4 text-center text-xs font-black text-cyan-200">Lanjut otomatis…</p>
        )}
      </div>
      {session.gameId === 'daily' && (
        <p className="mt-3 text-center text-[11px] font-semibold text-slate-400">
          Set soal hari ini tetap sama jika dimainkan ulang.
        </p>
      )}
    </section>
  );
}

function HealthBar({
  label,
  current,
  max,
  tone,
}: {
  label: string;
  current: number;
  max: number;
  tone: 'rose' | 'sky';
}) {
  const pct = Math.max(0, Math.min(100, (current / max) * 100));
  const color = tone === 'rose' ? 'bg-rose-400' : 'bg-sky-400';
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950/35 p-2.5">
      <div className="mb-1.5 flex justify-between gap-2 text-[10px] font-black text-slate-300">
        <span>{label}</span>
        <span className="tabular-nums">{current}/{max}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div className={`h-full rounded-full transition-[width] duration-300 ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

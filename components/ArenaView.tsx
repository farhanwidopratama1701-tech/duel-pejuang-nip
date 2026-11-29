'use client';

import { useEffect, useRef, useCallback, useReducer, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import {
  Question,
  PlayerState,
  BotDifficulty,
  BOT_DIFFICULTY_INFO,
  OpponentBattleEvent,
} from '@/lib/types';
import {
  calculateDamage,
  getStunDuration,
  getOptionsToHide,
  pickBotOption,
  NORMAL_ROUND_COUNT,
} from '@/lib/gameLogic';
import { playSound, isSoundMuted, setSoundMuted } from '@/lib/soundEffects';
import { THEME as T } from '@/lib/theme';
import HpBar from './HpBar';
import QuestionCard from './QuestionCard';
import SkillDock from './SkillDock';
import BattleStage, { type BattleEvent, type BattleEventType } from './BattleStage';

export interface DuelStats {
  correctCount: number;
  wrongCount: number;
  totalDamage: number;
  wrongAnswers: { question: Question; chosen: string }[];
}

interface ArenaViewProps {
  questions: Question[];
  questionOrder: number[];
  myState: PlayerState;
  opponentState: PlayerState;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  opponentEvent?: OpponentBattleEvent | null;
  onGameEnd: (won: boolean, myFinalHp: number, opponentFinalHp: number, stats: DuelStats) => void;
  onQuit: () => void;
  broadcastEvent?: (type: string, payload: Record<string, unknown>) => void;
  isSabotaged: boolean;
  onSabotageCleared: () => void;
}

interface ArenaLocalState {
  myHp: number;
  opponentHp: number;
  myEnergy: number;
  myStunnedUntil: number;
  currentQIndex: number;
  hiddenOptions: string[];
  timeLeft: number;
  gameOver: boolean;
  combo: number;
}

type ArenaAction =
  | { type: 'DAMAGE_OPPONENT'; amount: number }
  | { type: 'DAMAGE_ME'; amount: number }
  | { type: 'HEAL_ME'; amount: number; maxHp: number }
  | { type: 'HEAL_OPPONENT'; amount: number; maxHp: number }
  | { type: 'ADD_ENERGY'; amount: number }
  | { type: 'USE_ENERGY'; amount: number }
  | { type: 'SET_STUN'; until: number }
  | { type: 'CLEAR_STUN' }
  | { type: 'SET_HIDDEN'; options: string[] }
  | { type: 'INCREMENT_COMBO' }
  | { type: 'RESET_COMBO' }
  | { type: 'NEXT_QUESTION' }
  | { type: 'TICK' }
  | { type: 'RESET_TIMER' }
  | { type: 'GAME_OVER' };

function arenaReducer(state: ArenaLocalState, action: ArenaAction): ArenaLocalState {
  switch (action.type) {
    case 'DAMAGE_OPPONENT':
      return { ...state, opponentHp: Math.max(0, state.opponentHp - action.amount) };
    case 'DAMAGE_ME':
      return { ...state, myHp: Math.max(0, state.myHp - action.amount) };
    case 'HEAL_ME':
      return { ...state, myHp: Math.min(state.myHp + action.amount, action.maxHp) };
    case 'HEAL_OPPONENT':
      return { ...state, opponentHp: Math.min(state.opponentHp + action.amount, action.maxHp) };
    case 'ADD_ENERGY':
      return { ...state, myEnergy: Math.min(4, state.myEnergy + action.amount) };
    case 'USE_ENERGY':
      return { ...state, myEnergy: Math.max(0, state.myEnergy - action.amount) };
    case 'SET_STUN':
      return { ...state, myStunnedUntil: action.until };
    case 'CLEAR_STUN':
      return { ...state, myStunnedUntil: 0 };
    case 'SET_HIDDEN':
      return { ...state, hiddenOptions: action.options };
    case 'INCREMENT_COMBO':
      return { ...state, combo: state.combo + 1 };
    case 'RESET_COMBO':
      return { ...state, combo: 0 };
    case 'NEXT_QUESTION':
      return {
        ...state,
        currentQIndex: state.currentQIndex + 1,
        hiddenOptions: [],
        timeLeft: 20,
      };
    case 'TICK':
      return { ...state, timeLeft: Math.max(0, state.timeLeft - 1) };
    case 'RESET_TIMER':
      return { ...state, timeLeft: 20 };
    case 'GAME_OVER':
      return { ...state, gameOver: true };
    default:
      return state;
  }
}

export default function ArenaView({
  questions,
  questionOrder,
  myState,
  opponentState,
  isBot,
  botDifficulty = 'pns',
  opponentEvent = null,
  onGameEnd,
  onQuit,
  broadcastEvent,
  isSabotaged,
  onSabotageCleared,
}: ArenaViewProps) {
  const [state, dispatch] = useReducer(arenaReducer, {
    myHp: myState.hp,
    opponentHp: opponentState.hp,
    myEnergy: 0,
    myStunnedUntil: 0,
    currentQIndex: 0,
    hiddenOptions: [],
    timeLeft: 20,
    gameOver: false,
    combo: 0,
  });

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const answeredRef = useRef(false);
  const answeredQIndexRef = useRef(-1);
  const gameOverRef = useRef(false);
  const botTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const botSabotagedUntilRef = useRef(0);
  const botComboRef = useRef(0);
  const lastHandledSeqRef = useRef(0);

  const statsRef = useRef<DuelStats>({
    correctCount: 0,
    wrongCount: 0,
    totalDamage: 0,
    wrongAnswers: [],
  });

  const [introPhase, setIntroPhase] = useState<'vs' | 'fight' | 'done'>('vs');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [ultimateFlash, setUltimateFlash] = useState(false);
  const [answerFlash, setAnswerFlash] = useState<'correct' | 'wrong' | null>(null);
  const [showQuitModal, setShowQuitModal] = useState(false);
  const [isQuestionLocked, setIsQuestionLocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const [battleEvent, setBattleEvent] = useState<BattleEvent | null>(null);
  const [screenShake, setScreenShake] = useState(false);
  const battleEventIdRef = useRef(0);

  const totalQuestions = questionOrder.length;
  const currentQuestion = questions[questionOrder[state.currentQIndex]];
  const isFinalClash = state.myHp <= myState.maxHp * 0.3 || state.opponentHp <= opponentState.maxHp * 0.3;
  const isSuddenDeath = state.currentQIndex >= NORMAL_ROUND_COUNT;
  const isTimerPanic =
    introPhase === 'done' &&
    state.timeLeft <= 5 &&
    state.timeLeft > 0 &&
    !isQuestionLocked &&
    !state.gameOver;

  // Live refs to avoid stale closures in async Bot loop & 1v1 listeners
  const myHpRef = useRef(state.myHp);
  const oppHpRef = useRef(state.opponentHp);
  const qIndexRef = useRef(state.currentQIndex);
  const currentQuestionRef = useRef(currentQuestion);
  const isFinalClashRef = useRef(isFinalClash);

  useEffect(() => {
    myHpRef.current = state.myHp;
    oppHpRef.current = state.opponentHp;
    qIndexRef.current = state.currentQIndex;
    currentQuestionRef.current = currentQuestion;
    isFinalClashRef.current = isFinalClash;
  }, [state.myHp, state.opponentHp, state.currentQIndex, currentQuestion, isFinalClash]);

  const triggerBattleEvent = useCallback(
    (type: BattleEventType, value?: number, label?: string, shake = false) => {
      battleEventIdRef.current += 1;
      const id = battleEventIdRef.current;
      setBattleEvent({ id, type, value, label });
      if (shake) {
        setScreenShake(true);
        setTimeout(() => setScreenShake(false), 320);
      }
      setTimeout(() => {
        setBattleEvent((curr) => (curr?.id === id ? null : curr));
      }, 950);
    },
    []
  );

  // Intro splash sequence (VS -> DUEL! -> Start)
  useEffect(() => {
    setMuted(isSoundMuted());
    playSound('found_opponent');
    const t1 = setTimeout(() => {
      setIntroPhase('fight');
      playSound('countdown');
    }, 1100);
    const t2 = setTimeout(() => {
      setIntroPhase('done');
    }, 1550);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Tick sound when timer is active
  useEffect(() => {
    if (introPhase !== 'done' || state.gameOver || isQuestionLocked || state.timeLeft <= 0) return;
    if (state.timeLeft <= 5) {
      playSound('tick_urgent');
    } else if (state.timeLeft <= 10) {
      playSound('tick');
    }
  }, [introPhase, state.timeLeft, state.gameOver, isQuestionLocked]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const isStunned = Date.now() < state.myStunnedUntil;
  const stunSecondsLeft = isStunned
    ? Math.ceil((state.myStunnedUntil - Date.now()) / 1000)
    : 0;

  // Check win condition (handles Final Clash, Sudden Death tiebreakers, & fair draw tiebreak)
  const checkGameOver = useCallback(
    (myHp: number, oppHp: number, nextQIndex: number) => {
      if (gameOverRef.current) return;

      const someoneKO = myHp <= 0 || oppHp <= 0;
      const normalFinishedWithLead = nextQIndex >= NORMAL_ROUND_COUNT && myHp !== oppHp;
      const allQuestionsExhausted = nextQIndex >= totalQuestions;

      if (someoneKO || normalFinishedWithLead || allQuestionsExhausted) {
        gameOverRef.current = true;
        dispatch({ type: 'GAME_OVER' });

        let won = myHp > oppHp;
        if (myHp === oppHp && myHp > 0) {
          // Tiebreaker after Sudden Death exhaustion: higher damage / positive accuracy wins
          won = statsRef.current.correctCount >= statsRef.current.wrongCount && statsRef.current.totalDamage > 0;
        }
        if (myHp <= 0 && oppHp > 0) won = false;

        const snapshot = {
          ...statsRef.current,
          wrongAnswers: [...statsRef.current.wrongAnswers],
        };
        setTimeout(() => onGameEnd(won, myHp, oppHp, snapshot), 800);
      }
    },
    [onGameEnd, totalQuestions]
  );

  // Advance to next question
  const nextQuestion = useCallback(
    (myHp: number, oppHp: number, nextIdx: number) => {
      if (gameOverRef.current) return;
      answeredRef.current = false;
      setSelectedOption(null);
      setIsQuestionLocked(false);
      checkGameOver(myHp, oppHp, nextIdx);
      if (!gameOverRef.current) {
        dispatch({ type: 'NEXT_QUESTION' });
      }
    },
    [checkGameOver]
  );

  // Question countdown timer (only runs after intro finishes)
  useEffect(() => {
    if (introPhase !== 'done' || state.gameOver) return;
    timerRef.current = setInterval(() => {
      dispatch({ type: 'TICK' });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [introPhase, state.currentQIndex, state.gameOver]);

  // Timer expired -> auto advance
  useEffect(() => {
    if (introPhase === 'done' && state.timeLeft === 0 && !answeredRef.current && !state.gameOver) {
      answeredRef.current = true;
      dispatch({ type: 'RESET_COMBO' });
      nextQuestion(state.myHp, state.opponentHp, state.currentQIndex + 1);
    }
  }, [introPhase, state.timeLeft, state.gameOver, state.myHp, state.opponentHp, state.currentQIndex, nextQuestion]);

  // Real-time 1v1 incoming opponent events
  useEffect(() => {
    if (!opponentEvent || opponentEvent.seq === lastHandledSeqRef.current) return;
    if (gameOverRef.current) return;
    lastHandledSeqRef.current = opponentEvent.seq;

    if (opponentEvent.type === 'damage' || opponentEvent.type === 'ultimate') {
      const dmg = opponentEvent.amount;
      const nextMyHp = Math.max(0, myHpRef.current - dmg);
      dispatch({ type: 'DAMAGE_ME', amount: dmg });
      playSound(opponentEvent.type === 'ultimate' ? 'ultimate' : 'wrong');
      triggerBattleEvent(
        'enemy_attack',
        dmg,
        opponentEvent.type === 'ultimate'
          ? 'LAWAN ULTIMATE!'
          : opponentEvent.label || (opponentEvent.isCritical ? 'CRIT LAWAN!' : 'Serangan Lawan!'),
        true
      );
      checkGameOver(nextMyHp, oppHpRef.current, qIndexRef.current);
    } else if (opponentEvent.type === 'heal') {
      dispatch({ type: 'HEAL_OPPONENT', amount: opponentEvent.amount, maxHp: opponentState.maxHp });
    } else if (opponentEvent.type === 'quit') {
      triggerBattleEvent('player_crit', 0, 'LAWAN MENYERAH!', false);
      checkGameOver(myHpRef.current, 0, qIndexRef.current);
    }
  }, [opponentEvent, opponentState.maxHp, triggerBattleEvent, checkGameOver]);

  // Independent Bot AI loop (does NOT reset when player answers quickly)
  useEffect(() => {
    if (!isBot || introPhase !== 'done' || state.gameOver) return;

    const botCfg = BOT_DIFFICULTY_INFO[botDifficulty];
    let cancelled = false;

    const scheduleNextAttack = (customDelay?: number) => {
      if (cancelled || gameOverRef.current) return;
      const delay =
        customDelay ??
        botCfg.minDelayMs + Math.random() * (botCfg.maxDelayMs - botCfg.minDelayMs);

      botTimeoutRef.current = setTimeout(() => {
        if (cancelled || gameOverRef.current) return;

        // If player sabotaged Bot with "Server Sibuk", stall Bot's attack!
        const now = Date.now();
        if (now < botSabotagedUntilRef.current) {
          scheduleNextAttack(botSabotagedUntilRef.current - now + 300);
          return;
        }

        const q = currentQuestionRef.current;
        if (q) {
          const pick = pickBotOption(q, botCfg.accuracy);
          const result = calculateDamage(
            q,
            pick,
            opponentState.profile.selectedFormasi,
            13,
            botComboRef.current,
            isFinalClashRef.current
          );

          if (result.isCorrect) {
            botComboRef.current += 1;
          } else {
            botComboRef.current = 0;
          }

          // Bot Daerah regen on TKP 5
          if (
            opponentState.profile.selectedFormasi === 'daerah' &&
            q.kategori === 'TKP' &&
            result.tkpScore === 5
          ) {
            dispatch({ type: 'HEAL_OPPONENT', amount: 8, maxHp: opponentState.maxHp });
          }

          if (result.damage > 0) {
            const nextMyHp = Math.max(0, myHpRef.current - result.damage);
            dispatch({ type: 'DAMAGE_ME', amount: result.damage });
            triggerBattleEvent(
              'enemy_attack',
              result.damage,
              result.isCritical ? `${botCfg.label} CRIT!` : `${botCfg.label} Menyerang!`,
              true
            );
            checkGameOver(nextMyHp, oppHpRef.current, qIndexRef.current);
          }
        }

        scheduleNextAttack();
      }, delay);
    };

    scheduleNextAttack();

    return () => {
      cancelled = true;
      if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    };
  }, [isBot, introPhase, state.gameOver, botDifficulty, opponentState.profile.selectedFormasi, opponentState.maxHp, triggerBattleEvent, checkGameOver]);

  const handleAnswer = useCallback(
    (option: string) => {
      if (
        introPhase !== 'done' ||
        answeredRef.current ||
        answeredQIndexRef.current === state.currentQIndex ||
        state.gameOver ||
        isStunned ||
        !currentQuestion
      ) {
        return;
      }
      answeredRef.current = true;
      answeredQIndexRef.current = state.currentQIndex;
      setSelectedOption(option);
      setIsQuestionLocked(true);
      if (timerRef.current) clearInterval(timerRef.current);

      const nextCombo = state.combo + 1;
      const result = calculateDamage(
        currentQuestion,
        option,
        myState.profile.selectedFormasi,
        state.timeLeft,
        state.combo,
        isFinalClash
      );

      // Catat statistik duel
      if (result.isCorrect) {
        statsRef.current.correctCount += 1;
        dispatch({ type: 'INCREMENT_COMBO' });
      } else {
        statsRef.current.wrongCount += 1;
        statsRef.current.wrongAnswers.push({ question: currentQuestion, chosen: option });
        dispatch({ type: 'RESET_COMBO' });
      }
      statsRef.current.totalDamage += result.damage;

      // Answer flash & sound feedback
      if (result.isCorrect && (nextCombo === 2 || nextCombo === 4)) {
        playSound('combo');
      } else if (result.isCritical) {
        playSound('critical');
      } else if (result.isCorrect || result.tkpScore >= 4) {
        playSound('correct');
      } else {
        playSound('wrong');
      }

      if (currentQuestion.kategori !== 'TKP') {
        setAnswerFlash(result.isCorrect ? 'correct' : 'wrong');
        setTimeout(() => setAnswerFlash(null), 350);
      } else if (result.tkpScore >= 4) {
        setAnswerFlash('correct');
        setTimeout(() => setAnswerFlash(null), 350);
      }

      if (result.damage > 0) {
        const parts: string[] = [];
        if (result.speedBonus > 0) parts.push('CEPAT');
        if (nextCombo >= 2) parts.push(`${nextCombo}X COMBO`);
        if (result.isFinalClash) parts.push('CLASH');
        const tag = parts.length > 0 ? parts.join(' · ') : undefined;

        triggerBattleEvent(
          result.isCritical ? 'player_crit' : 'player_attack',
          result.damage,
          tag,
          result.isCritical
        );
        dispatch({ type: 'DAMAGE_OPPONENT', amount: result.damage });
        broadcastEvent?.('attack', {
          damage: result.damage,
          isCritical: result.isCritical,
          label: tag,
        });
      }

      if (result.isCorrect || result.tkpScore >= 4) {
        dispatch({ type: 'ADD_ENERGY', amount: 1 });
      }

      // Formasi daerah: +8 HP on TKP score 5
      let healGain = 0;
      if (
        myState.profile.selectedFormasi === 'daerah' &&
        currentQuestion.kategori === 'TKP' &&
        result.tkpScore === 5
      ) {
        healGain = 8;
        dispatch({ type: 'HEAL_ME', amount: healGain, maxHp: myState.maxHp });
        broadcastEvent?.('opponent_heal', { amount: healGain });
      }

      // Stun on wrong answer (TWK/TIU only)
      if (!result.isCorrect && currentQuestion.kategori !== 'TKP') {
        const stunMs = getStunDuration(myState.profile.selectedFormasi);
        const until = Date.now() + stunMs;
        dispatch({ type: 'SET_STUN', until });
        setTimeout(() => dispatch({ type: 'CLEAR_STUN' }), stunMs);
      }

      const newMyHp = Math.min(myState.maxHp, state.myHp + healGain);
      const newOppHp = Math.max(0, state.opponentHp - (result.damage > 0 ? result.damage : 0));

      // Pause briefly so player sees green/red feedback or TKP score before advancing
      const revealMs = result.isCorrect ? 750 : 900;
      checkGameOver(newMyHp, newOppHp, state.currentQIndex + 1);
      if (!gameOverRef.current) {
        setTimeout(
          () => nextQuestion(newMyHp, newOppHp, state.currentQIndex + 1),
          revealMs
        );
      }
    },
    [
      introPhase,
      state,
      currentQuestion,
      myState,
      isStunned,
      isFinalClash,
      broadcastEvent,
      checkGameOver,
      nextQuestion,
      triggerBattleEvent,
    ]
  );

  const handleSkill1 = useCallback(() => {
    if (
      introPhase !== 'done' ||
      state.myEnergy < 1 ||
      !currentQuestion ||
      state.gameOver ||
      state.hiddenOptions.length > 0 ||
      answeredRef.current ||
      isStunned
    ) {
      return;
    }
    dispatch({ type: 'USE_ENERGY', amount: 1 });
    playSound('skill');
    const toHide = getOptionsToHide(currentQuestion, currentQuestion.jawaban ?? 'A');
    dispatch({ type: 'SET_HIDDEN', options: toHide });
  }, [introPhase, state.myEnergy, state.gameOver, state.hiddenOptions.length, currentQuestion, isStunned]);

  const handleSkill2 = useCallback(() => {
    if (introPhase !== 'done' || state.myEnergy < 2 || state.gameOver) return;
    dispatch({ type: 'USE_ENERGY', amount: 2 });
    playSound('skill');
    if (isBot) {
      botSabotagedUntilRef.current = Date.now() + 4500;
      triggerBattleEvent('player_attack', 0, 'BOT KENA LAG! (+4.5s)', false);
    } else {
      broadcastEvent?.('sabotage', {});
    }
  }, [introPhase, state.myEnergy, state.gameOver, isBot, broadcastEvent, triggerBattleEvent]);

  const handleUltimate = useCallback(() => {
    if (
      introPhase !== 'done' ||
      state.myEnergy < 4 ||
      !currentQuestion ||
      state.gameOver ||
      answeredRef.current ||
      answeredQIndexRef.current === state.currentQIndex
    ) {
      return;
    }
    dispatch({ type: 'USE_ENERGY', amount: 4 });
    if (timerRef.current) clearInterval(timerRef.current);
    answeredRef.current = true;
    answeredQIndexRef.current = state.currentQIndex;
    setIsQuestionLocked(true);

    playSound('ultimate');
    setUltimateFlash(true);
    setTimeout(() => setUltimateFlash(false), 220);

    const ultimateDamage = isFinalClash ? 55 : 40;
    statsRef.current.totalDamage += ultimateDamage;
    triggerBattleEvent('ultimate', ultimateDamage, `ULTIMATE -${ultimateDamage} · +15 HP`, true);
    dispatch({ type: 'DAMAGE_OPPONENT', amount: ultimateDamage });
    dispatch({ type: 'HEAL_ME', amount: 15, maxHp: myState.maxHp });
    broadcastEvent?.('ultimate', { damage: ultimateDamage });
    broadcastEvent?.('opponent_heal', { amount: 15 });

    const newMyHp = Math.min(myState.maxHp, state.myHp + 15);
    const newOppHp = Math.max(0, state.opponentHp - ultimateDamage);
    checkGameOver(newMyHp, newOppHp, state.currentQIndex + 1);
    if (!gameOverRef.current) {
      setTimeout(() => nextQuestion(newMyHp, newOppHp, state.currentQIndex + 1), 650);
    }
  }, [introPhase, state, currentQuestion, myState.maxHp, isFinalClash, broadcastEvent, checkGameOver, nextQuestion, triggerBattleEvent]);

  if (!currentQuestion) return null;

  return (
    <motion.div
      animate={screenShake ? { x: [-6, 6, -5, 5, -2, 2, 0], y: [-2, 2, -2, 0] } : { x: 0, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="relative min-h-screen flex flex-col p-3 gap-2.5 w-full max-w-md mx-auto md:rounded-3xl md:my-2 md:shadow-2xl transition-colors"
      style={{
        backgroundColor: T.arenaBg,
        border: isTimerPanic || isSuddenDeath ? `2px solid ${T.red}` : `2px solid ${T.ink}`,
      }}
    >
      {/* ── VS Intro Matchup Overlay ── */}
      <AnimatePresence>
        {introPhase !== 'done' && (
          <motion.div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center"
            style={{ backgroundColor: introPhase === 'fight' ? T.red : T.arenaBg }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            {introPhase === 'vs' ? (
              <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-full max-w-xs"
              >
                <p
                  className="text-[11px] font-black uppercase tracking-[0.26em] mb-4"
                  style={{ color: T.amber, fontFamily: 'var(--font-syne)' }}
                >
                  PERTANDINGAN DIMULAI
                </p>
                <div className="flex items-center justify-between gap-3 bg-white/5 border-2 border-white/15 rounded-2xl p-4">
                  <div className="text-left min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase" style={{ color: T.teal }}>KAMU</p>
                    <p className="font-black text-white text-base truncate" style={{ fontFamily: 'var(--font-syne)' }}>
                      {myState.profile.nickname || 'Pejuang'}
                    </p>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-lg font-black text-sm text-white flex-shrink-0"
                    style={{ backgroundColor: T.red, fontFamily: 'var(--font-syne)' }}
                  >
                    VS
                  </span>
                  <div className="text-right min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase" style={{ color: T.red }}>LAWAN</p>
                    <p className="font-black text-white text-base truncate" style={{ fontFamily: 'var(--font-syne)' }}>
                      {opponentState.profile.nickname || 'Lawan'}
                    </p>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.h2
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1.1, opacity: 1 }}
                className="text-6xl font-black text-white tracking-tight"
                style={{ fontFamily: 'var(--font-syne)' }}
              >
                DUEL!
              </motion.h2>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Ultimate flash overlay ── */}
      <AnimatePresence>
        {ultimateFlash && (
          <motion.div
            className="fixed inset-0 pointer-events-none z-50"
            style={{ backgroundColor: T.amber }}
            initial={{ opacity: 0.9 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      {/* ── Answer flash overlay (teal correct / red wrong) ── */}
      <AnimatePresence>
        {answerFlash && (
          <motion.div
            className="fixed inset-0 pointer-events-none z-40"
            style={{ backgroundColor: answerFlash === 'correct' ? T.teal : T.red }}
            initial={{ opacity: 0.28 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      {/* Top bar: Quit & Mute */}
      <div className="flex items-center justify-between pt-1">
        <button
          onClick={() => {
            playSound('click');
            setShowQuitModal(true);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-black px-2.5 py-1.5 rounded-lg transition-opacity hover:opacity-80 cursor-pointer"
          style={{
            backgroundColor: T.arenaCard,
            color: T.paper,
            border: `1.5px solid ${T.arenaLine}`,
            fontFamily: 'var(--font-syne)',
          }}
        >
          <LogOut className="w-3.5 h-3.5" />
          Menyerah
        </button>
        <div className="flex items-center gap-2">
          <span
            className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded"
            style={{
              backgroundColor: T.arenaCard,
              color: T.arenaMuted,
              border: `1px solid ${T.arenaLine}`,
              fontFamily: 'var(--font-syne)',
            }}
          >
            {isBot ? BOT_DIFFICULTY_INFO[botDifficulty].label : 'DUEL 1V1'}
          </span>
          <button
            onClick={toggleMute}
            aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-opacity hover:opacity-80 cursor-pointer"
            style={{ backgroundColor: T.arenaCard, border: `1.5px solid ${T.arenaLine}` }}
          >
            {muted
              ? <VolumeX className="w-4 h-4" style={{ color: T.red }} />
              : <Volume2 className="w-4 h-4" style={{ color: T.teal }} />}
          </button>
        </div>
      </div>

      {/* HP Bars */}
      <div className="flex gap-3 items-start">
        <HpBar
          hp={state.myHp}
          maxHp={myState.maxHp}
          label={myState.profile.nickname || 'Kamu'}
          formasi={myState.profile.selectedFormasi}
          deviceType={myState.deviceType}
        />
        <div className="flex flex-col items-center pt-2 flex-shrink-0">
          <span
            className="font-black text-xs px-1.5 py-0.5 rounded"
            style={{ backgroundColor: T.red, color: '#ffffff', fontFamily: 'var(--font-syne)' }}
          >
            VS
          </span>
        </div>
        <HpBar
          hp={state.opponentHp}
          maxHp={opponentState.maxHp}
          label={opponentState.profile.nickname || (isBot ? 'Bot BKN' : 'Lawan')}
          formasi={opponentState.profile.selectedFormasi}
          isEnemy
          deviceType={opponentState.deviceType}
        />
      </div>

      {/* Battle Stage (Karakter Duel + Combo + Final Clash + Floating Impact) */}
      <BattleStage
        myName={myState.profile.nickname || 'Kamu'}
        myFormasi={myState.profile.selectedFormasi}
        oppName={opponentState.profile.nickname || (isBot ? 'Bot BKN' : 'Lawan')}
        oppFormasi={opponentState.profile.selectedFormasi}
        isBot={isBot}
        combo={state.combo}
        isStunned={isStunned}
        isFinalClash={isFinalClash}
        isSuddenDeath={isSuddenDeath}
        event={battleEvent}
      />

      {/* Question Card */}
      <div className="flex-1">
        <QuestionCard
          question={currentQuestion}
          timeLeft={state.timeLeft}
          questionNumber={Math.min(state.currentQIndex + 1, NORMAL_ROUND_COUNT)}
          totalQuestions={NORMAL_ROUND_COUNT}
          onAnswer={handleAnswer}
          hiddenOptions={state.hiddenOptions}
          isStunned={isStunned}
          stunSecondsLeft={stunSecondsLeft}
          isSabotaged={isSabotaged}
          onSabotageCleared={onSabotageCleared}
          isLocked={isQuestionLocked || state.gameOver || introPhase !== 'done'}
          selectedOption={selectedOption}
          isSuddenDeath={isSuddenDeath}
        />
      </div>

      {/* Skill Dock */}
      <SkillDock
        energy={state.myEnergy}
        onSkill1={handleSkill1}
        onSkill2={handleSkill2}
        onUltimate={handleUltimate}
        disabled={state.gameOver || isStunned || introPhase !== 'done'}
        alreadyHidden={state.hiddenOptions.length > 0}
      />

      {/* Quit confirmation modal */}
      {showQuitModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-xs p-5 text-center"
            style={{
              backgroundColor: T.paper,
              border: `2px solid ${T.ink}`,
              borderRadius: '18px',
              boxShadow: '5px 5px 0 0 #000000',
            }}
          >
            <p
              className="text-xs font-black uppercase tracking-[0.2em] mb-1"
              style={{ color: T.red, fontFamily: 'var(--font-syne)' }}
            >
              KONFIRMASI
            </p>
            <h3 className="font-black text-lg mb-1" style={{ color: T.ink, fontFamily: 'var(--font-syne)' }}>
              Keluar dari Duel?
            </h3>
            <p className="text-xs mb-4" style={{ color: T.muted }}>
              {isBot
                ? 'Progres latihan saat ini akan hilang dan kamu kembali ke lobby.'
                : 'Keluar di tengah duel akan membatalkan pertandingan ini.'}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowQuitModal(false)}
                className="flex-1 py-2.5 bg-white font-black text-sm rounded-xl cursor-pointer"
                style={{ color: T.ink, border: `2px solid ${T.ink}`, fontFamily: 'var(--font-syne)' }}
              >
                Lanjut Duel
              </button>
              <button
                onClick={() => {
                  setShowQuitModal(false);
                  onQuit();
                }}
                className="flex-1 py-2.5 text-white font-black text-sm rounded-xl cursor-pointer"
                style={{
                  backgroundColor: T.red,
                  border: `2px solid ${T.redDark}`,
                  boxShadow: `2px 2px 0 0 ${T.redDark}`,
                  fontFamily: 'var(--font-syne)',
                }}
              >
                Ya, Keluar
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}

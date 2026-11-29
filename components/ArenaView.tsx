'use client';

import { useEffect, useRef, useCallback, useReducer, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Question, PlayerState } from '@/lib/types';
import {
  calculateDamage,
  getStunDuration,
  getOptionsToHide,
} from '@/lib/gameLogic';
import HpBar from './HpBar';
import QuestionCard from './QuestionCard';
import SkillDock from './SkillDock';

interface ArenaViewProps {
  questions: Question[];
  questionOrder: number[];
  myState: PlayerState;
  opponentState: PlayerState;
  isBot: boolean;
  onGameEnd: (won: boolean, myFinalHp: number, opponentFinalHp: number) => void;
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
}

type ArenaAction =
  | { type: 'DAMAGE_OPPONENT'; amount: number }
  | { type: 'DAMAGE_ME'; amount: number }
  | { type: 'HEAL_ME'; amount: number }
  | { type: 'ADD_ENERGY'; amount: number }
  | { type: 'USE_ENERGY'; amount: number }
  | { type: 'SET_STUN'; until: number }
  | { type: 'CLEAR_STUN' }
  | { type: 'SET_HIDDEN'; options: string[] }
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
      return { ...state, myHp: Math.min(state.myHp + action.amount, 999) };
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
  onGameEnd,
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
  });

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const answeredRef = useRef(false);
  const gameOverRef = useRef(false);
  const botTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ultimateFlash, setUltimateFlash] = useState(false);
  const [answerFlash, setAnswerFlash] = useState<'correct' | 'wrong' | null>(null);

  const currentQuestion = questions[questionOrder[state.currentQIndex]];
  const totalQuestions = questionOrder.length;
  const isStunned = Date.now() < state.myStunnedUntil;
  const stunSecondsLeft = isStunned
    ? Math.ceil((state.myStunnedUntil - Date.now()) / 1000)
    : 0;

  // Check win condition
  const checkGameOver = useCallback(
    (myHp: number, oppHp: number, qIndex: number) => {
      if (gameOverRef.current) return;
      if (myHp <= 0 || oppHp <= 0 || qIndex >= totalQuestions) {
        gameOverRef.current = true;
        dispatch({ type: 'GAME_OVER' });
        const won = myHp > oppHp && myHp > 0;
        setTimeout(() => onGameEnd(won, myHp, oppHp), 800);
      }
    },
    [onGameEnd, totalQuestions]
  );

  // Advance to next question
  const nextQuestion = useCallback(
    (myHp: number, oppHp: number, nextIdx: number) => {
      if (gameOverRef.current) return;
      answeredRef.current = false;
      checkGameOver(myHp, oppHp, nextIdx);
      if (!gameOverRef.current) {
        dispatch({ type: 'NEXT_QUESTION' });
      }
    },
    [checkGameOver]
  );

  // Timer tick
  useEffect(() => {
    if (state.gameOver) return;
    timerRef.current = setInterval(() => {
      dispatch({ type: 'TICK' });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [state.currentQIndex, state.gameOver]);

  // Timer expired → auto advance
  useEffect(() => {
    if (state.timeLeft === 0 && !answeredRef.current && !state.gameOver) {
      answeredRef.current = true;
      nextQuestion(state.myHp, state.opponentHp, state.currentQIndex + 1);
    }
  }, [state.timeLeft, state.gameOver, state.myHp, state.opponentHp, state.currentQIndex, nextQuestion]);

  // Bot logic
  useEffect(() => {
    if (!isBot || state.gameOver || !currentQuestion) return;
    const delay = 6000 + Math.random() * 8000;
    botTimeoutRef.current = setTimeout(() => {
      if (gameOverRef.current) return;
      const opts = ['A', 'B', 'C', 'D', 'E'] as const;
      const pick = opts[Math.floor(Math.random() * opts.length)];
      const result = calculateDamage(
        currentQuestion,
        pick,
        opponentState.profile.selectedFormasi,
        state.timeLeft
      );
      if (result.damage > 0) {
        dispatch({ type: 'DAMAGE_ME', amount: result.damage });
        const newMyHp = Math.max(0, state.myHp - result.damage);
        checkGameOver(newMyHp, state.opponentHp, state.currentQIndex);
      }
    }, delay);
    return () => {
      if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    };
  }, [state.currentQIndex, isBot, state.gameOver]); // eslint-disable-line

  const handleAnswer = useCallback(
    (option: string) => {
      if (answeredRef.current || state.gameOver || isStunned) return;
      answeredRef.current = true;
      if (timerRef.current) clearInterval(timerRef.current);

      const result = calculateDamage(
        currentQuestion,
        option,
        myState.profile.selectedFormasi,
        state.timeLeft
      );

      // Answer flash feedback
      if (currentQuestion.kategori !== 'TKP') {
        setAnswerFlash(result.isCorrect ? 'correct' : 'wrong');
        setTimeout(() => setAnswerFlash(null), 350);
      } else if (result.tkpScore >= 4) {
        setAnswerFlash('correct');
        setTimeout(() => setAnswerFlash(null), 350);
      }

      if (result.damage > 0) {
        dispatch({ type: 'DAMAGE_OPPONENT', amount: result.damage });
        broadcastEvent?.('hp_update', {
          opponentHp: Math.max(0, state.opponentHp - result.damage),
        });
      }

      if (result.isCorrect || result.tkpScore >= 4) {
        dispatch({ type: 'ADD_ENERGY', amount: 1 });
      }

      // Formasi daerah: +8 HP on TKP score 5
      if (
        myState.profile.selectedFormasi === 'daerah' &&
        currentQuestion.kategori === 'TKP' &&
        result.tkpScore === 5
      ) {
        dispatch({ type: 'HEAL_ME', amount: 8 });
      }

      // Stun on wrong answer (TWK/TIU only)
      if (!result.isCorrect && currentQuestion.kategori !== 'TKP') {
        const stunMs = getStunDuration(myState.profile.selectedFormasi);
        const until = Date.now() + stunMs;
        dispatch({ type: 'SET_STUN', until });
        setTimeout(() => dispatch({ type: 'CLEAR_STUN' }), stunMs);
      }

      const newOppHp = Math.max(0, state.opponentHp - (result.damage > 0 ? result.damage : 0));
      checkGameOver(state.myHp, newOppHp, state.currentQIndex + 1);
      if (!gameOverRef.current) {
        setTimeout(
          () => nextQuestion(state.myHp, newOppHp, state.currentQIndex + 1),
          result.damage > 0 ? 600 : 300
        );
      }
    },
    [state, currentQuestion, myState, isStunned, broadcastEvent, checkGameOver, nextQuestion]
  );

  const handleSkill1 = useCallback(() => {
    if (state.myEnergy < 1 || !currentQuestion) return;
    dispatch({ type: 'USE_ENERGY', amount: 1 });
    const toHide = getOptionsToHide(currentQuestion, currentQuestion.jawaban ?? 'A');
    dispatch({ type: 'SET_HIDDEN', options: toHide });
  }, [state.myEnergy, currentQuestion]);

  const handleSkill2 = useCallback(() => {
    if (state.myEnergy < 2) return;
    dispatch({ type: 'USE_ENERGY', amount: 2 });
    broadcastEvent?.('sabotage', {});
  }, [state.myEnergy, broadcastEvent]);

  const handleUltimate = useCallback(() => {
    if (state.myEnergy < 4 || !currentQuestion || state.gameOver) return;
    dispatch({ type: 'USE_ENERGY', amount: 4 });
    if (timerRef.current) clearInterval(timerRef.current);
    answeredRef.current = true;

    // Ultimate flash — kilat kuning
    setUltimateFlash(true);
    setTimeout(() => setUltimateFlash(false), 220);

    const ultimateDamage = 40;
    dispatch({ type: 'DAMAGE_OPPONENT', amount: ultimateDamage });
    dispatch({ type: 'HEAL_ME', amount: 15 });
    broadcastEvent?.('ultimate', { damage: ultimateDamage });

    const newOppHp = Math.max(0, state.opponentHp - ultimateDamage);
    checkGameOver(state.myHp + 15, newOppHp, state.currentQIndex + 1);
    if (!gameOverRef.current) {
      setTimeout(() => nextQuestion(state.myHp + 15, newOppHp, state.currentQIndex + 1), 500);
    }
  }, [state, currentQuestion, broadcastEvent, checkGameOver, nextQuestion]);

  if (!currentQuestion) return null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 to-indigo-950 flex flex-col p-3 gap-3 max-w-sm mx-auto">

      {/* ── Ultimate flash overlay ── */}
      <AnimatePresence>
        {ultimateFlash && (
          <motion.div
            className="fixed inset-0 bg-yellow-300 pointer-events-none z-50"
            initial={{ opacity: 0.9 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      {/* ── Answer flash overlay (green correct / red wrong) ── */}
      <AnimatePresence>
        {answerFlash && (
          <motion.div
            className={`fixed inset-0 pointer-events-none z-40 ${
              answerFlash === 'correct' ? 'bg-emerald-400' : 'bg-red-500'
            }`}
            initial={{ opacity: 0.35 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      {/* HP Bars */}
      <div className="flex gap-3 items-start pt-2">
        <HpBar
          hp={state.myHp}
          maxHp={myState.maxHp}
          label={myState.profile.nickname || 'Kamu'}
          formasi={myState.profile.selectedFormasi}
        />
        <div className="flex flex-col items-center pt-2 flex-shrink-0">
          <span className="text-white font-black text-lg">⚔️</span>
          <span className="text-slate-400 text-xs font-bold">VS</span>
        </div>
        <HpBar
          hp={state.opponentHp}
          maxHp={opponentState.maxHp}
          label={opponentState.profile.nickname || (isBot ? 'Bot BKN' : 'Lawan')}
          formasi={opponentState.profile.selectedFormasi}
          isEnemy
        />
      </div>

      {/* Question Card */}
      <div className="flex-1">
        <QuestionCard
          question={currentQuestion}
          timeLeft={state.timeLeft}
          questionNumber={state.currentQIndex + 1}
          totalQuestions={totalQuestions}
          onAnswer={handleAnswer}
          hiddenOptions={state.hiddenOptions}
          isStunned={isStunned}
          stunSecondsLeft={stunSecondsLeft}
          isSabotaged={isSabotaged}
          onSabotageCleared={onSabotageCleared}
        />
      </div>

      {/* Skill Dock */}
      <SkillDock
        energy={state.myEnergy}
        onSkill1={handleSkill1}
        onSkill2={handleSkill2}
        onUltimate={handleUltimate}
        disabled={state.gameOver}
      />
    </div>
  );
}

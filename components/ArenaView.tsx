'use client';

import { useEffect, useRef, useCallback, useReducer, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import { Question, PlayerState } from '@/lib/types';
import {
  calculateDamage,
  getStunDuration,
  getOptionsToHide,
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
  | { type: 'HEAL_ME'; amount: number }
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
  const statsRef = useRef<DuelStats>({
    correctCount: 0,
    wrongCount: 0,
    totalDamage: 0,
    wrongAnswers: [],
  });
  const [ultimateFlash, setUltimateFlash] = useState(false);
  const [answerFlash, setAnswerFlash] = useState<'correct' | 'wrong' | null>(null);
  const [showQuitModal, setShowQuitModal] = useState(false);
  const [isQuestionLocked, setIsQuestionLocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const [battleEvent, setBattleEvent] = useState<BattleEvent | null>(null);
  const [screenShake, setScreenShake] = useState(false);
  const battleEventIdRef = useRef(0);
  // Timer panic: triggers red pulsing + tick sound when ≤5s
  const isTimerPanic = state.timeLeft <= 5 && state.timeLeft > 0 && !isQuestionLocked && !state.gameOver;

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

  useEffect(() => {
    setMuted(isSoundMuted());
  }, []);

  // Tick sound when timer is active
  useEffect(() => {
    if (state.gameOver || isQuestionLocked || state.timeLeft <= 0) return;
    if (state.timeLeft <= 5) {
      playSound('tick_urgent');
    } else if (state.timeLeft <= 10) {
      playSound('tick');
    }
  }, [state.timeLeft, state.gameOver, isQuestionLocked]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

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
      setIsQuestionLocked(false);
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
      dispatch({ type: 'RESET_COMBO' });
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
        triggerBattleEvent('enemy_attack', result.damage, '🤖 Bot Menyerang!', true);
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
      if (
        answeredRef.current ||
        answeredQIndexRef.current === state.currentQIndex ||
        state.gameOver ||
        isStunned
      ) {
        return;
      }
      answeredRef.current = true;
      answeredQIndexRef.current = state.currentQIndex;
      setIsQuestionLocked(true);
      if (timerRef.current) clearInterval(timerRef.current);

      const nextCombo = state.combo + 1;
      const result = calculateDamage(
        currentQuestion,
        option,
        myState.profile.selectedFormasi,
        state.timeLeft,
        state.combo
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
      if (result.isCritical) {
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
        const tag =
          result.speedBonus > 0
            ? `⚡ CEPAT!${nextCombo >= 2 ? ` · 🔥 ${nextCombo}x` : ''}`
            : nextCombo >= 2
            ? `🔥 COMBO ${nextCombo}x`
            : undefined;
        triggerBattleEvent(
          result.isCritical ? 'player_crit' : 'player_attack',
          result.damage,
          tag,
          result.isCritical
        );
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
    if (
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
  }, [state.myEnergy, state.gameOver, state.hiddenOptions.length, currentQuestion, isStunned]);

  const handleSkill2 = useCallback(() => {
    if (state.myEnergy < 2) return;
    dispatch({ type: 'USE_ENERGY', amount: 2 });
    playSound('skill');
    broadcastEvent?.('sabotage', {});
  }, [state.myEnergy, broadcastEvent]);

  const handleUltimate = useCallback(() => {
    if (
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

    // Ultimate flash — kilat kuning
    playSound('ultimate');
    setUltimateFlash(true);
    setTimeout(() => setUltimateFlash(false), 220);

    const ultimateDamage = 40;
    statsRef.current.totalDamage += ultimateDamage;
    triggerBattleEvent('ultimate', ultimateDamage, '💥 ULTIMATE +15 HP!', true);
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
    <motion.div
      animate={screenShake ? { x: [-6, 6, -5, 5, -2, 2, 0], y: [-2, 2, -2, 0] } : { x: 0, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="min-h-screen flex flex-col p-3 gap-2.5 w-full max-w-md mx-auto md:rounded-3xl md:my-2 md:shadow-2xl transition-colors"
      style={{
        backgroundColor: T.arenaBg,
        border: isTimerPanic ? `2px solid ${T.red}` : `2px solid ${T.ink}`,
      }}
    >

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
            initial={{ opacity: 0.32 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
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
            {isBot ? 'VS BOT BKN' : 'DUEL 1V1'}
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

      {/* Battle Stage (Karakter Duel + Combo + Floating Impact) */}
      <BattleStage
        myName={myState.profile.nickname || 'Kamu'}
        myFormasi={myState.profile.selectedFormasi}
        oppName={opponentState.profile.nickname || (isBot ? 'Bot BKN' : 'Lawan')}
        oppFormasi={opponentState.profile.selectedFormasi}
        isBot={isBot}
        combo={state.combo}
        isStunned={isStunned}
        event={battleEvent}
      />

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
          isLocked={isQuestionLocked || state.gameOver}
        />
      </div>

      {/* Skill Dock */}
      <SkillDock
        energy={state.myEnergy}
        onSkill1={handleSkill1}
        onSkill2={handleSkill2}
        onUltimate={handleUltimate}
        disabled={state.gameOver || isStunned}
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
              boxShadow: `5px 5px 0 0 #000000`,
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

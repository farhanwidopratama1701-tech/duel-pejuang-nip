'use client';

import { useEffect, useRef, useCallback, useReducer, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, Music, Volume2, VolumeX, WifiOff } from 'lucide-react';
import {
  Question,
  PlayerState,
  BotDifficulty,
  BOT_DIFFICULTY_INFO,
  OpponentBattleEvent,
  BattleMode,
  BATTLE_MODE_INFO,
  ARENA_FOCUS_OPTIONS,
  DEFAULT_ARENA_QUESTION_SECONDS,
  ARENA_EMOTES,
  type ActiveArenaEmote,
  type ArenaEmoteId,
  type ArenaMatchHydration,
  type ArenaQuestionFocus,
  getArenaEmotePreset,
  TeamId,
  RoomMember,
  Formasi,
  FORMASI_INFO,
} from '@/lib/types';
import { FORMASI_TO_ROLE, HERO_ROLE_META } from '@/lib/heroModels';
import {
  calculateDamage,
  getStunDuration,
  getOptionsToHide,
  pickBotOption,
  getBotModeTuning,
  sanitizeArenaQuestionSeconds,
  NORMAL_ROUND_COUNT,
} from '@/lib/gameLogic';
import {
  playSound,
  isSoundMuted,
  setSoundMuted,
  isBgmMuted,
  setBgmMuted,
  setBgmTrack,
} from '@/lib/soundEffects';
import HpBar from './HpBar';
import QuestionCard from './QuestionCard';
import SkillDock from './SkillDock';
import BattleStage, { type BattleEvent, type BattleEventType } from './BattleStage';
import { ArenaEmoteBar } from './ArenaEmoteBar';
import UltimateCutsceneOverlay, { type ActiveUltimateCutscene } from './UltimateCutsceneOverlay';

export interface DuelAnswerRecord {
  questionNumber: number;
  question: Question;
  chosen: string | null;
  isCorrect: boolean;
  tkpScore: number;
  damage: number;
  timeSpentSec: number;
  isTimeout: boolean;
}

export interface DuelStats {
  correctCount: number;
  wrongCount: number;
  timeoutCount?: number;
  totalDamage: number;
  wrongAnswers: { question: Question; chosen: string }[];
  answerHistory?: DuelAnswerRecord[];
}

interface ArenaViewProps {
  questions: Question[];
  questionOrder: number[];
  myState: PlayerState;
  opponentState: PlayerState;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  battleMode?: BattleMode;
  arenaFocus?: ArenaQuestionFocus;
  questionSeconds?: number;
  myTeam?: TeamId;
  myUserId?: string;
  isHost?: boolean;
  myTeamMembers?: RoomMember[];
  oppTeamMembers?: RoomMember[];
  opponentEvent?: OpponentBattleEvent | null;
  onGameEnd: (
    won: boolean,
    myFinalHp: number,
    opponentFinalHp: number,
    stats: DuelStats,
    myMaxHp?: number,
    opponentMaxHp?: number
  ) => void;
  onQuit: () => void;
  broadcastEvent?: (type: string, payload: Record<string, unknown>) => void;
  isSabotaged: boolean;
  onSabotageCleared: () => void;
  initialMatchHydration?: ArenaMatchHydration | null;
  initialStats?: DuelStats;
  onMatchStateChange?: (snap: {
    myHp: number;
    opponentHp: number;
    currentQIndex: number;
    timeLeft: number;
    stats?: DuelStats;
  }) => void;
  onRequestResync?: () => void;
  isReconnecting?: boolean;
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
  | { type: 'NEXT_QUESTION'; seconds: number }
  | { type: 'TICK' }
  | { type: 'RESET_TIMER'; seconds: number }
  | { type: 'HYDRATE_RESYNC'; myHp: number; opponentHp: number; currentQIndex: number; timeLeft: number }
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
        timeLeft: action.seconds,
      };
    case 'TICK':
      return { ...state, timeLeft: Math.max(0, state.timeLeft - 1) };
    case 'RESET_TIMER':
      return { ...state, timeLeft: action.seconds };
    case 'HYDRATE_RESYNC': {
      const advanced = action.currentQIndex > state.currentQIndex;
      return {
        ...state,
        myHp: action.myHp,
        opponentHp: action.opponentHp,
        currentQIndex: advanced ? action.currentQIndex : state.currentQIndex,
        hiddenOptions: advanced ? [] : state.hiddenOptions,
        timeLeft: advanced ? action.timeLeft : state.timeLeft,
      };
    }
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
  battleMode = '1v1',
  arenaFocus = 'all',
  questionSeconds = DEFAULT_ARENA_QUESTION_SECONDS,
  myTeam = 'A',
  myUserId = 'me',
  isHost = true,
  myTeamMembers,
  oppTeamMembers,
  opponentEvent = null,
  onGameEnd,
  onQuit,
  broadcastEvent,
  isSabotaged,
  onSabotageCleared,
  initialMatchHydration = null,
  initialStats,
  onMatchStateChange,
  onRequestResync,
  isReconnecting = false,
}: ArenaViewProps) {
  const myTeamMaxHp =
    myTeamMembers && myTeamMembers.length > 0
      ? myTeamMembers.reduce((sum, m) => sum + m.maxHp, 0)
      : myState.maxHp;
  const oppTeamMaxHp =
    oppTeamMembers && oppTeamMembers.length > 0
      ? oppTeamMembers.reduce((sum, m) => sum + m.maxHp, 0)
      : opponentState.maxHp;

  const safeQuestionSeconds = sanitizeArenaQuestionSeconds(questionSeconds);

  const [state, dispatch] = useReducer(arenaReducer, {
    myHp: initialMatchHydration ? initialMatchHydration.myHp : myTeamMaxHp,
    opponentHp: initialMatchHydration ? initialMatchHydration.opponentHp : oppTeamMaxHp,
    myEnergy: 0,
    myStunnedUntil: 0,
    currentQIndex: initialMatchHydration ? initialMatchHydration.currentQIndex : 0,
    hiddenOptions: [],
    timeLeft: initialMatchHydration ? initialMatchHydration.timeLeft : safeQuestionSeconds,
    gameOver: false,
    combo: 0,
  });

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const answeredRef = useRef(false);
  const answeredQIndexRef = useRef(-1);
  const gameOverRef = useRef(false);
  const botTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const botSabotagedUntilRef = useRef(0);
  const botComboMapRef = useRef<Record<string, number>>({});
  const lastHandledSeqRef = useRef(0);

  const statsRef = useRef<DuelStats>(initialStats ? {
    ...initialStats, wrongAnswers: [...initialStats.wrongAnswers],
    answerHistory: [...(initialStats.answerHistory ?? [])],
  } : {
    correctCount: 0,
    wrongCount: 0,
    timeoutCount: 0,
    totalDamage: 0,
    wrongAnswers: [],
    answerHistory: [],
  });

  const [introPhase, setIntroPhase] = useState<'vs' | 'fight' | 'done'>(
    initialMatchHydration?.skipIntro ? 'done' : 'vs'
  );
  const skipIntroOnMountRef = useRef(Boolean(initialMatchHydration?.skipIntro));
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [ultimateFlash, setUltimateFlash] = useState(false);
  const [ultimateCutscene, setUltimateCutscene] = useState<ActiveUltimateCutscene | null>(null);
  const [showQuitModal, setShowQuitModal] = useState(false);
  const [isQuestionLocked, setIsQuestionLocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bgmMuted, setBgmMutedState] = useState(false);
  const [battleEvent, setBattleEvent] = useState<BattleEvent | null>(null);
  const [screenShake, setScreenShake] = useState(false);
  const battleEventIdRef = useRef(0);
  const cutsceneIdRef = useRef(0);
  const suddenDeathCuePlayedRef = useRef(false);
  const pendingTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const tid = setTimeout(() => {
      pendingTimersRef.current = pendingTimersRef.current.filter((t) => t !== tid);
      fn();
    }, ms);
    pendingTimersRef.current.push(tid);
    return tid;
  }, []);

  useEffect(() => {
    return () => {
      pendingTimersRef.current.forEach(clearTimeout);
      pendingTimersRef.current = [];
    };
  }, []);

  const launchUltimateCutscene = useCallback(
    (formasi: Formasi, casterName: string, isEnemy: boolean, damage: number, heal?: number) => {
      cutsceneIdRef.current += 1;
      const cid = cutsceneIdRef.current;
      setUltimateCutscene({ id: cid, formasi, casterName, isEnemy, damage, heal });
      scheduleTimeout(() => {
        setUltimateCutscene((curr) => (curr?.id === cid ? null : curr));
      }, 1250);
    },
    [scheduleTimeout]
  );

  const totalQuestions = questionOrder.length;
  const currentQuestion = questions[questionOrder[state.currentQIndex]];
  const isFinalClash = state.myHp <= myTeamMaxHp * 0.3 || state.opponentHp <= oppTeamMaxHp * 0.3;
  const isSuddenDeath = state.currentQIndex >= NORMAL_ROUND_COUNT;
  const isTimerPanic =
    introPhase === 'done' &&
    state.timeLeft <= 5 &&
    state.timeLeft > 0 &&
    !isQuestionLocked &&
    !state.gameOver;

  // Live refs to avoid stale closures in async Bot loop & 1v1/Mabar listeners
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
    (type: BattleEventType, value?: number, label?: string, shake = false, attackerId?: string) => {
      battleEventIdRef.current += 1;
      const id = battleEventIdRef.current;
      setBattleEvent({ id, type, value, label, attackerId });
      if (shake) {
        scheduleTimeout(() => {
          setScreenShake(true);
          scheduleTimeout(() => setScreenShake(false), 280);
        }, 260);
      }
      scheduleTimeout(() => {
        setBattleEvent((curr) => (curr?.id === id ? null : curr));
      }, 1100);
    },
    [scheduleTimeout]
  );

  const [myEmote, setMyEmote] = useState<ActiveArenaEmote | null>(null);
  const [oppEmote, setOppEmote] = useState<ActiveArenaEmote | null>(null);
  const [emoteCooldownUntil, setEmoteCooldownUntil] = useState(0);
  const [emoteCooldownLeftMs, setEmoteCooldownLeftMs] = useState(0);
  const emoteSeqRef = useRef(0);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const botThinkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (emoteCooldownUntil <= 0) {
      const resetId = setTimeout(() => setEmoteCooldownLeftMs(0), 0);
      return () => clearTimeout(resetId);
    }

    const updateCooldown = () => {
      const remaining = emoteCooldownUntil - Date.now();
      if (remaining <= 0) {
        setEmoteCooldownLeftMs(0);
        setEmoteCooldownUntil(0);
      } else {
        setEmoteCooldownLeftMs(remaining);
      }
    };

    const tickZeroId = setTimeout(updateCooldown, 0);
    const id = setInterval(updateCooldown, 150);
    return () => {
      clearTimeout(tickZeroId);
      clearInterval(id);
    };
  }, [emoteCooldownUntil]);

  const triggerTeamEmote = useCallback(
    (side: 'my' | 'opp', emoteId: ArenaEmoteId, senderName: string, senderUserId?: string) => {
      emoteSeqRef.current += 1;
      const nextSeq = emoteSeqRef.current;
      const payload: ActiveArenaEmote = {
        seq: nextSeq,
        emoteId,
        senderName,
        senderUserId,
      };
      if (side === 'my') {
        setMyEmote(payload);
        scheduleTimeout(() => {
          setMyEmote((curr) => (curr?.seq === nextSeq ? null : curr));
        }, 2600);
      } else {
        setOppEmote(payload);
        scheduleTimeout(() => {
          setOppEmote((curr) => (curr?.seq === nextSeq ? null : curr));
        }, 2600);
      }
      playSound('emote');
    },
    [scheduleTimeout]
  );

  const handleSendEmote = useCallback(
    (emoteId: ArenaEmoteId) => {
      if (state.gameOver || introPhase !== 'done') return;
      const now = Date.now();
      if (now < emoteCooldownUntil) return;

      const senderName = myState.profile.nickname || 'Kamu';
      const cooldownMs = 3000;
      setEmoteCooldownLeftMs(cooldownMs);
      setEmoteCooldownUntil(now + cooldownMs);
      triggerTeamEmote('my', emoteId, senderName, myUserId);

      broadcastEvent?.('emote', {
        emoteId,
        senderTeam: myTeam,
        senderUserId: myUserId,
        attackerName: senderName,
      });

      if (isBot && !gameOverRef.current) {
        const counterPool = ARENA_EMOTES.filter((preset) => preset.id !== emoteId);
        const botPreset = counterPool[Math.floor(Math.random() * counterPool.length)] ?? ARENA_EMOTES[0];
        const botName = opponentState.profile.nickname || 'Bot BKN';
        scheduleTimeout(() => {
          if (!gameOverRef.current) {
            triggerTeamEmote('opp', botPreset.id, botName, 'bot');
          }
        }, 950);
      }
    },
    [
      broadcastEvent,
      emoteCooldownUntil,
      introPhase,
      isBot,
      myState.profile.nickname,
      myTeam,
      myUserId,
      opponentState.profile.nickname,
      scheduleTimeout,
      state.gameOver,
      triggerTeamEmote,
    ]
  );

  // Intro splash sequence (VS -> DUEL! -> Start), or skip straight to combat when reconnecting
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setMuted(isSoundMuted());
      setBgmMutedState(isBgmMuted());
    });
    if (skipIntroOnMountRef.current) {
      const toastTimer = setTimeout(() => {
        if (!cancelled) {
          triggerBattleEvent('player_heal', 0, 'Tersambung kembali ke duel!', false);
        }
      }, 120);
      return () => {
        cancelled = true;
        clearTimeout(toastTimer);
        setBgmTrack('none');
      };
    }
    playSound('found_opponent');
    const t1 = setTimeout(() => {
      setIntroPhase('fight');
      playSound('countdown');
    }, 1350);
    const t2 = setTimeout(() => {
      setIntroPhase('done');
    }, 1800);
    return () => {
      cancelled = true;
      clearTimeout(t1);
      clearTimeout(t2);
      setBgmTrack('none');
    };
  }, [triggerBattleEvent]);

  // Publish latest local match progress so host/peers can resync returning/reconnecting players
  useEffect(() => {
    if (state.gameOver) return;
    onMatchStateChange?.({
      myHp: state.myHp,
      opponentHp: state.opponentHp,
      currentQIndex: state.currentQIndex,
      timeLeft: state.timeLeft,
    });
  }, [
    isBot,
    onMatchStateChange,
    state.myHp,
    state.opponentHp,
    state.currentQIndex,
    state.timeLeft,
    state.gameOver,
  ]);

  // Request live resync whenever device network returns or tab regains focus mid-duel
  useEffect(() => {
    if (isBot || state.gameOver || !onRequestResync || typeof window === 'undefined') return;
    const handleRecover = () => {
      if (document.visibilityState === 'hidden') return;
      onRequestResync();
    };
    window.addEventListener('online', handleRecover);
    document.addEventListener('visibilitychange', handleRecover);
    return () => {
      window.removeEventListener('online', handleRecover);
      document.removeEventListener('visibilitychange', handleRecover);
    };
  }, [isBot, onRequestResync, state.gameOver]);

  // Arena dynamic BGM controller (speeds up on Final Clash / Sudden Death)
  useEffect(() => {
    if (state.gameOver) {
      setBgmTrack('none');
      return;
    }
    if (introPhase !== 'done') {
      return;
    }
    setBgmTrack(isFinalClash || isSuddenDeath ? 'intense' : 'arena');
  }, [introPhase, isFinalClash, isSuddenDeath, state.gameOver]);

  // Play Sudden Death siren once upon crossing round 20
  useEffect(() => {
    if (isSuddenDeath && !suddenDeathCuePlayedRef.current && !state.gameOver) {
      suddenDeathCuePlayedRef.current = true;
      playSound('sudden_death');
    }
  }, [isSuddenDeath, state.gameOver]);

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

  const toggleBgm = () => {
    const next = !bgmMuted;
    setBgmMutedState(next);
    setBgmMuted(next);
    if (!next && !muted) playSound('click');
  };

  const [stunSecondsLeft, setStunSecondsLeft] = useState(0);

  useEffect(() => {
    if (state.myStunnedUntil <= 0) {
      const resetId = setTimeout(() => setStunSecondsLeft(0), 0);
      return () => clearTimeout(resetId);
    }

    const updateStun = () => {
      const remainingMs = state.myStunnedUntil - Date.now();
      if (remainingMs <= 0) {
        setStunSecondsLeft(0);
        dispatch({ type: 'CLEAR_STUN' });
      } else {
        setStunSecondsLeft(Math.ceil(remainingMs / 1000));
      }
    };

    const initId = setTimeout(updateStun, 0);
    const intervalId = setInterval(updateStun, 250);
    return () => {
      clearTimeout(initId);
      clearInterval(intervalId);
    };
  }, [state.myStunnedUntil]);

  const isStunned = stunSecondsLeft > 0;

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

        triggerBattleEvent(won ? 'enemy_defeat' : 'player_defeat', undefined, won ? 'MENANG!' : 'KALAH!', false);

        const snapshot: DuelStats = {
          ...statsRef.current,
          wrongAnswers: [...statsRef.current.wrongAnswers],
          answerHistory: [...(statsRef.current.answerHistory ?? [])],
        };
        scheduleTimeout(() => onGameEnd(won, myHp, oppHp, snapshot, myTeamMaxHp, oppTeamMaxHp), 1200);
      }
    },
    [myTeamMaxHp, onGameEnd, oppTeamMaxHp, scheduleTimeout, totalQuestions, triggerBattleEvent]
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
        dispatch({ type: 'NEXT_QUESTION', seconds: safeQuestionSeconds });
      }
    },
    [checkGameOver, safeQuestionSeconds]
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

  // Timer expired -> auto advance & record timeout in history
  useEffect(() => {
    if (introPhase === 'done' && state.timeLeft === 0 && !answeredRef.current && !state.gameOver) {
      answeredRef.current = true;
      if (answeredQIndexRef.current !== state.currentQIndex && currentQuestion) {
        answeredQIndexRef.current = state.currentQIndex;
        statsRef.current.wrongCount += 1;
        statsRef.current.timeoutCount = (statsRef.current.timeoutCount ?? 0) + 1;
        statsRef.current.answerHistory = statsRef.current.answerHistory ?? [];
        statsRef.current.answerHistory.push({
          questionNumber: state.currentQIndex + 1,
          question: currentQuestion,
          chosen: null,
          isCorrect: false,
          tkpScore: 0,
          damage: 0,
          timeSpentSec: safeQuestionSeconds,
          isTimeout: true,
        });
      }
      dispatch({ type: 'RESET_COMBO' });
      nextQuestion(state.myHp, state.opponentHp, state.currentQIndex + 1);
    }
  }, [introPhase, state.timeLeft, state.gameOver, state.myHp, state.opponentHp, state.currentQIndex, currentQuestion, nextQuestion, safeQuestionSeconds]);

  // Real-time Mabar incoming events (handles both teammates and enemies!)
  useEffect(() => {
    if (!opponentEvent || opponentEvent.seq === lastHandledSeqRef.current) return;
    if (gameOverRef.current) return;
    lastHandledSeqRef.current = opponentEvent.seq;

    if (opponentEvent.senderUserId && opponentEvent.senderUserId === myUserId) {
      return;
    }

    const fromMyTeam = Boolean(opponentEvent.senderTeam && opponentEvent.senderTeam === myTeam);
    const actorName = opponentEvent.attackerName || (fromMyTeam ? 'Rekan' : 'Lawan');

    if (opponentEvent.type === 'damage' || opponentEvent.type === 'ultimate') {
      const dmg = opponentEvent.amount;
      if (opponentEvent.type === 'ultimate') {
        const memberMatch = [...(myTeamMembers ?? []), ...(oppTeamMembers ?? [])].find(
          (m) => m.userId === opponentEvent.senderUserId
        );
        const casterFormasi =
          memberMatch?.formasi ??
          (fromMyTeam ? myState.profile.selectedFormasi : opponentState.profile.selectedFormasi);
        launchUltimateCutscene(casterFormasi, actorName, !fromMyTeam, dmg, 15);
      }
      if (fromMyTeam) {
        // Teammate or host-simulated ally bot attacked enemy team
        const nextOppHp = Math.max(0, oppHpRef.current - dmg);
        dispatch({ type: 'DAMAGE_OPPONENT', amount: dmg });
        triggerBattleEvent(
          opponentEvent.type === 'ultimate' ? 'ultimate' : opponentEvent.isCritical ? 'player_crit' : 'player_attack',
          dmg,
          `${actorName}${opponentEvent.label ? ` · ${opponentEvent.label}` : ''}`,
          opponentEvent.type === 'ultimate',
          opponentEvent.senderUserId
        );
        checkGameOver(myHpRef.current, nextOppHp, qIndexRef.current);
      } else {
        // Enemy attacked my team
        const nextMyHp = Math.max(0, myHpRef.current - dmg);
        dispatch({ type: 'DAMAGE_ME', amount: dmg });
        playSound(opponentEvent.type === 'ultimate' ? 'ultimate' : 'wrong');
        triggerBattleEvent(
          'enemy_attack',
          dmg,
          opponentEvent.type === 'ultimate'
            ? `${actorName} ULTIMATE!`
            : `${actorName}${opponentEvent.isCritical ? ' CRIT!' : ''}`,
          true,
          opponentEvent.senderUserId
        );
        checkGameOver(nextMyHp, oppHpRef.current, qIndexRef.current);
      }
    } else if (opponentEvent.type === 'heal') {
      if (fromMyTeam) {
        dispatch({ type: 'HEAL_ME', amount: opponentEvent.amount, maxHp: myTeamMaxHp });
        triggerBattleEvent('player_heal', opponentEvent.amount, `${actorName} memulihkan HP`, false, opponentEvent.senderUserId);
      } else {
        dispatch({ type: 'HEAL_OPPONENT', amount: opponentEvent.amount, maxHp: oppTeamMaxHp });
        triggerBattleEvent('enemy_heal', opponentEvent.amount, `${actorName} memulihkan HP`, false, opponentEvent.senderUserId);
      }
    } else if (opponentEvent.type === 'quit') {
      if (battleMode === '1v1' && !fromMyTeam) {
        triggerBattleEvent('player_crit', 0, 'LAWAN MENYERAH!', false);
        checkGameOver(myHpRef.current, 0, qIndexRef.current);
      } else {
        triggerBattleEvent(
          fromMyTeam ? 'enemy_attack' : 'player_attack',
          0,
          `${actorName} keluar`,
          false
        );
      }
    } else if (opponentEvent.type === 'emote' && opponentEvent.emoteId) {
      const preset = getArenaEmotePreset(opponentEvent.emoteId);
      if (preset) {
        const side: 'my' | 'opp' = fromMyTeam ? 'my' : 'opp';
        const emoteId = preset.id;
        scheduleTimeout(() => {
          triggerTeamEmote(side, emoteId, actorName, opponentEvent.senderUserId);
        }, 0);
      }
    } else if (opponentEvent.type === 'resync' && opponentEvent.resyncHydration) {
      const hydration = opponentEvent.resyncHydration;
      scheduleTimeout(() => {
        dispatch({
          type: 'HYDRATE_RESYNC',
          myHp: hydration.myHp,
          opponentHp: hydration.opponentHp,
          currentQIndex: hydration.currentQIndex,
          timeLeft: hydration.timeLeft,
        });
        checkGameOver(
          hydration.myHp,
          hydration.opponentHp,
          Math.max(qIndexRef.current, hydration.currentQIndex)
        );
      }, 0);
    }
  }, [
    opponentEvent,
    myUserId,
    myTeam,
    battleMode,
    myTeamMaxHp,
    oppTeamMaxHp,
    myTeamMembers,
    oppTeamMembers,
    myState.profile.selectedFormasi,
    opponentState.profile.selectedFormasi,
    launchUltimateCutscene,
    triggerBattleEvent,
    triggerTeamEmote,
    scheduleTimeout,
    checkGameOver,
  ]);

  // Independent Bot AI loops (for solo Bot 1v1/2v2/3v3 AND Room Mabar with Bot fillers run by Host)
  useEffect(() => {
    if ((!isBot && !isHost) || introPhase !== 'done' || state.gameOver) return;

    const botCfg = BOT_DIFFICULTY_INFO[botDifficulty];
    const modeTuning = getBotModeTuning(battleMode);
    const allBots: RoomMember[] = [
      ...(myTeamMembers ?? []).filter((m) => m.isBot),
      ...(oppTeamMembers ?? []).filter((m) => m.isBot),
    ];
    // Backward-compat fallback when 1v1 vs Bot without member lists
    if (isBot && allBots.length === 0) {
      allBots.push({
        userId: 'bot',
        nickname: opponentState.profile.nickname || botCfg.label,
        formasi: opponentState.profile.selectedFormasi,
        team: myTeam === 'A' ? 'B' : 'A',
        maxHp: opponentState.maxHp,
        isBot: true,
      });
    }
    if (allBots.length === 0) return;

    let cancelled = false;
    botTimersRef.current.forEach(clearTimeout);
    botTimersRef.current = [];

    const runBotLoop = (bot: RoomMember, initialJitterMs: number) => {
      const isAllyBot = bot.team === myTeam;
      const scheduleNext = (customDelay?: number) => {
        if (cancelled || gameOverRef.current) return;
        const rawDelay = botCfg.minDelayMs + Math.random() * (botCfg.maxDelayMs - botCfg.minDelayMs);
        const delay = customDelay ?? Math.round(rawDelay * modeTuning.delayMultiplier);

        // Show bot thinking indicator for enemy bots
        if (!isAllyBot && isBot && delay > 800) {
          setIsBotThinking(true);
          if (botThinkingTimerRef.current) {
            clearTimeout(botThinkingTimerRef.current);
          }
          botThinkingTimerRef.current = setTimeout(() => {
            setIsBotThinking(false);
            botThinkingTimerRef.current = null;
          }, delay);
        }

        const timer = setTimeout(() => {
          if (cancelled || gameOverRef.current) return;

          // Clear bot thinking indicator when bot acts
          if (!isAllyBot && isBot) {
            setIsBotThinking(false);
            if (botThinkingTimerRef.current) {
              clearTimeout(botThinkingTimerRef.current);
              botThinkingTimerRef.current = null;
            }
          }

          if (!isAllyBot) {
            const now = Date.now();
            if (now < botSabotagedUntilRef.current) {
              scheduleNext(botSabotagedUntilRef.current - now + 300);
              return;
            }
          }

          const q = currentQuestionRef.current;
          if (q) {
            const pick = pickBotOption(q, botCfg.accuracy);
            const rawCombo = botComboMapRef.current[bot.userId] ?? 0;
            const cappedCombo = Math.min(rawCombo, modeTuning.maxBotCombo);
            const result = calculateDamage(
              q,
              pick,
              bot.formasi,
              Math.max(1, Math.round(safeQuestionSeconds * 0.65)),
              cappedCombo,
              isFinalClashRef.current,
              safeQuestionSeconds
            );
            botComboMapRef.current[bot.userId] = result.isCorrect
              ? Math.min(rawCombo + 1, modeTuning.maxBotCombo)
              : 0;

            const scaledDamage =
              result.damage > 0
                ? Math.max(4, Math.round(result.damage * modeTuning.damageMultiplier))
                : 0;
            const scaledHeal = Math.max(4, Math.round(8 * modeTuning.healMultiplier));

            if (bot.formasi === 'daerah' && q.kategori === 'TKP' && result.tkpScore === 5) {
              if (isAllyBot) {
                dispatch({ type: 'HEAL_ME', amount: scaledHeal, maxHp: myTeamMaxHp });
                triggerBattleEvent('player_heal', scaledHeal, bot.nickname, false, bot.userId);
                playSound('heal');
              } else {
                dispatch({ type: 'HEAL_OPPONENT', amount: scaledHeal, maxHp: oppTeamMaxHp });
                triggerBattleEvent('enemy_heal', scaledHeal, bot.nickname, false, bot.userId);
              }
              if (!isBot) {
                broadcastEvent?.('opponent_heal', { amount: scaledHeal, senderTeam: bot.team, senderUserId: bot.userId });
              }
            }

            if (scaledDamage > 0) {
              if (isAllyBot) {
                const nextOppHp = Math.max(0, oppHpRef.current - scaledDamage);
                dispatch({ type: 'DAMAGE_OPPONENT', amount: scaledDamage });
                playSound('bot_hit');
                triggerBattleEvent(
                  result.isCritical ? 'player_crit' : 'player_attack',
                  scaledDamage,
                  `${bot.nickname}`,
                  false,
                  bot.userId
                );
                if (!isBot) {
                  broadcastEvent?.('attack', {
                    damage: scaledDamage,
                    isCritical: result.isCritical,
                    senderTeam: bot.team,
                    senderUserId: bot.userId,
                    attackerName: bot.nickname,
                  });
                }
                checkGameOver(myHpRef.current, nextOppHp, qIndexRef.current);
              } else {
                const nextMyHp = Math.max(0, myHpRef.current - scaledDamage);
                dispatch({ type: 'DAMAGE_ME', amount: scaledDamage });
                playSound('enemy_hit');
                triggerBattleEvent(
                  'enemy_attack',
                  scaledDamage,
                  `${bot.nickname}${result.isCritical ? ' CRIT!' : ''}`,
                  true,
                  bot.userId
                );
                if (!isBot) {
                  broadcastEvent?.('attack', {
                    damage: scaledDamage,
                    isCritical: result.isCritical,
                    senderTeam: bot.team,
                    senderUserId: bot.userId,
                    attackerName: bot.nickname,
                  });
                }
                checkGameOver(nextMyHp, oppHpRef.current, qIndexRef.current);
              }
            }
          }

          scheduleNext();
        }, delay);

        botTimersRef.current.push(timer);
      };

      scheduleNext(initialJitterMs);
    };

    allBots.forEach((bot, idx) => {
      const jitter = 2200 + idx * modeTuning.staggerStepMs + Math.random() * 1400;
      runBotLoop(bot, jitter);
    });

    return () => {
      cancelled = true;
      botTimersRef.current.forEach(clearTimeout);
      botTimersRef.current = [];
      if (botThinkingTimerRef.current) {
        clearTimeout(botThinkingTimerRef.current);
        botThinkingTimerRef.current = null;
      }
      setIsBotThinking(false);
    };
  }, [
    isBot,
    isHost,
    introPhase,
    state.gameOver,
    botDifficulty,
    battleMode,
    myTeam,
    myTeamMembers,
    oppTeamMembers,
    myTeamMaxHp,
    oppTeamMaxHp,
    opponentState.profile.nickname,
    opponentState.profile.selectedFormasi,
    opponentState.maxHp,
    broadcastEvent,
    triggerBattleEvent,
    checkGameOver,
    safeQuestionSeconds,
  ]);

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
        isFinalClash,
        safeQuestionSeconds
      );

      // Catat statistik & riwayat lengkap jawaban duel
      const timeSpentSec = Math.max(1, safeQuestionSeconds - state.timeLeft);
      if (result.isCorrect) {
        statsRef.current.correctCount += 1;
        dispatch({ type: 'INCREMENT_COMBO' });
      } else {
        statsRef.current.wrongCount += 1;
        statsRef.current.wrongAnswers.push({ question: currentQuestion, chosen: option });
        dispatch({ type: 'RESET_COMBO' });
      }
      statsRef.current.totalDamage += result.damage;
      statsRef.current.answerHistory = statsRef.current.answerHistory ?? [];
      statsRef.current.answerHistory.push({
        questionNumber: state.currentQIndex + 1,
        question: currentQuestion,
        chosen: option,
        isCorrect: result.isCorrect,
        tkpScore: result.tkpScore,
        damage: result.damage,
        timeSpentSec,
        isTimeout: false,
      });

      // Answer flash & sound feedback (escalates pitch on combo streak)
      if (result.isCorrect && (nextCombo === 2 || nextCombo === 4)) {
        playSound('combo', { combo: nextCombo });
      } else if (result.isCritical) {
        playSound('critical', { combo: nextCombo });
      } else if (result.isCorrect || result.tkpScore >= 4) {
        playSound('correct', { combo: nextCombo });
      } else {
        playSound('wrong');
      }

      if (result.damage > 0) {
        const parts: string[] = [];
        if (result.speedBonus > 0) parts.push('CEPAT');
        if (nextCombo >= 2) parts.push(`${nextCombo}X COMBO`);
        if (result.isFinalClash) parts.push('CLASH');
        if (
          myState.profile.selectedFormasi === 'daerah' &&
          currentQuestion.kategori === 'TKP' &&
          result.tkpScore === 5
        ) {
          parts.push('+8 HP');
        }
        const tag = parts.length > 0 ? parts.join(' · ') : undefined;

        triggerBattleEvent(
          result.isCritical ? 'player_crit' : 'player_attack',
          result.damage,
          tag,
          result.isCritical,
          myUserId
        );
        dispatch({ type: 'DAMAGE_OPPONENT', amount: result.damage });
        broadcastEvent?.('attack', {
          damage: result.damage,
          isCritical: result.isCritical,
          label: tag,
          senderTeam: myTeam,
          senderUserId: myUserId,
          attackerName: myState.profile.nickname || 'Kamu',
        });
      } else if (!result.isCorrect) {
        triggerBattleEvent('player_miss', undefined, 'MELENCENG', false, myUserId);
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
        dispatch({ type: 'HEAL_ME', amount: healGain, maxHp: myTeamMaxHp });
        playSound('heal');
        triggerBattleEvent('player_heal', healGain, '+8 HP', false, myUserId);
        broadcastEvent?.('opponent_heal', {
          amount: healGain,
          senderTeam: myTeam,
          senderUserId: myUserId,
        });
      }

      // Stun on wrong answer (TWK/TIU only)
      if (!result.isCorrect && currentQuestion.kategori !== 'TKP') {
        const stunMs = getStunDuration(myState.profile.selectedFormasi);
        const until = Date.now() + stunMs;
        playSound('stun');
        dispatch({ type: 'SET_STUN', until });
        scheduleTimeout(() => dispatch({ type: 'CLEAR_STUN' }), stunMs);
      }

      const newMyHp = Math.min(myTeamMaxHp, state.myHp + healGain);
      const newOppHp = Math.max(0, state.opponentHp - (result.damage > 0 ? result.damage : 0));

      // Pause briefly so player sees green/red feedback or TKP best-option hint before advancing
      const revealMs = result.isCorrect ? 1050 : 1350;
      checkGameOver(newMyHp, newOppHp, state.currentQIndex + 1);
      if (!gameOverRef.current) {
        scheduleTimeout(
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
      myTeamMaxHp,
      myTeam,
      myUserId,
      isStunned,
      isFinalClash,
      broadcastEvent,
      checkGameOver,
      nextQuestion,
      scheduleTimeout,
      triggerBattleEvent,
      safeQuestionSeconds,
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
    const sabotageMs = getBotModeTuning(battleMode).sabotageMs;
    const myFormasi = myState.profile.selectedFormasi;
    const actorName = myState.profile.nickname || 'Kamu';
    dispatch({ type: 'USE_ENERGY', amount: 2 });
    playSound('sabotage');
    botSabotagedUntilRef.current = Date.now() + sabotageMs;

    if (!isBot) {
      broadcastEvent?.('sabotage', { senderTeam: myTeam });
    }

    if (myFormasi === 'cumlaude') {
      const bonusDmg = 15;
      const nextOppHp = Math.max(0, state.opponentHp - bonusDmg);
      statsRef.current.totalDamage += bonusDmg;
      dispatch({ type: 'DAMAGE_OPPONENT', amount: bonusDmg });
      triggerBattleEvent(
        'player_crit',
        bonusDmg,
        isBot ? `SERANG LAG -${bonusDmg}` : `SABOTASE -${bonusDmg}`,
        true,
        myUserId
      );
      if (!isBot) {
        broadcastEvent?.('attack', {
          damage: bonusDmg,
          isCritical: true,
          label: 'SERANG LAG',
          senderTeam: myTeam,
          senderUserId: myUserId,
          attackerName: actorName,
        });
      }
      checkGameOver(state.myHp, nextOppHp, state.currentQIndex);
      return;
    }

    const healAmt = myFormasi === 'daerah' ? 22 : 18;
    dispatch({ type: 'HEAL_ME', amount: healAmt, maxHp: myTeamMaxHp });
    playSound('heal');
    triggerBattleEvent(
      'player_heal',
      healAmt,
      myFormasi === 'daerah' ? `HARMONI TIM +${healAmt} HP` : `PERISAI BKN +${healAmt} HP`,
      false,
      myUserId
    );
    if (!isBot) {
      broadcastEvent?.('opponent_heal', {
        amount: healAmt,
        senderTeam: myTeam,
        senderUserId: myUserId,
      });
    }
  }, [
    introPhase,
    state.myEnergy,
    state.gameOver,
    state.opponentHp,
    state.myHp,
    state.currentQIndex,
    battleMode,
    myState.profile.selectedFormasi,
    myState.profile.nickname,
    myTeamMaxHp,
    isBot,
    myTeam,
    myUserId,
    broadcastEvent,
    checkGameOver,
    triggerBattleEvent,
  ]);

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
    scheduleTimeout(() => setUltimateFlash(false), 220);

    const ultimateDamage = isFinalClash ? 55 : 40;
    launchUltimateCutscene(
      myState.profile.selectedFormasi,
      myState.profile.nickname || 'Kamu',
      false,
      ultimateDamage,
      15
    );
    statsRef.current.totalDamage += ultimateDamage;
    triggerBattleEvent('ultimate', ultimateDamage, `ULTIMATE -${ultimateDamage} · +15 HP`, true, myUserId);
    dispatch({ type: 'DAMAGE_OPPONENT', amount: ultimateDamage });
    dispatch({ type: 'HEAL_ME', amount: 15, maxHp: myTeamMaxHp });
    broadcastEvent?.('ultimate', {
      damage: ultimateDamage,
      senderTeam: myTeam,
      senderUserId: myUserId,
      attackerName: myState.profile.nickname || 'Kamu',
    });
    broadcastEvent?.('opponent_heal', {
      amount: 15,
      senderTeam: myTeam,
      senderUserId: myUserId,
    });

    const newMyHp = Math.min(myTeamMaxHp, state.myHp + 15);
    const newOppHp = Math.max(0, state.opponentHp - ultimateDamage);
    checkGameOver(newMyHp, newOppHp, state.currentQIndex + 1);
    if (!gameOverRef.current) {
      scheduleTimeout(() => nextQuestion(newMyHp, newOppHp, state.currentQIndex + 1), 1350);
    }
  }, [
    introPhase,
    state,
    currentQuestion,
    myTeamMaxHp,
    myTeam,
    myUserId,
    myState.profile.nickname,
    myState.profile.selectedFormasi,
    isFinalClash,
    launchUltimateCutscene,
    broadcastEvent,
    checkGameOver,
    nextQuestion,
    scheduleTimeout,
    triggerBattleEvent,
  ]);

  if (!currentQuestion) return null;

  return (
    <motion.div
      animate={screenShake ? { x: [-6, 6, -5, 5, -2, 2, 0], y: [-2, 2, -2, 0] } : { x: 0, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={`relative min-h-[100dvh] md:min-h-0 flex flex-col p-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] lg:p-4 gap-2 w-full max-w-md lg:max-w-5xl mx-auto md:rounded-3xl md:border bg-[#0b1120] transition-colors ${
        isTimerPanic || isSuddenDeath ? 'border-red-500' : 'border-slate-800'
      }`}
    >
      <AnimatePresence>
        {isReconnecting && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-3 left-1/2 z-[90] flex w-[min(92vw,420px)] -translate-x-1/2 items-center gap-3 rounded-lg border-2 border-[#172033] bg-[#f4e6a7] px-4 py-3 text-[#172033] shadow-[3px_3px_0_#172033]"
            role="status"
            aria-live="polite"
          >
            <WifiOff size={22} className="shrink-0" />
            <div><p className="text-sm font-bold">Memulihkan koneksi room</p>
              <p className="text-xs">Koneksi terputus. Menghubungkan kembali…</p></div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* ── VS Intro Matchup Cutscene Overlay ── */}
      <AnimatePresence>
        {introPhase !== 'done' && (
          <motion.div
            className={`fixed inset-0 z-tooltip flex flex-col items-center justify-center overflow-hidden px-6 text-center ${
              introPhase === 'fight' ? 'bg-emerald-500' : 'bg-[#070b16]/96 backdrop-blur-md'
            }`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            {introPhase === 'vs' ? (
              <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="relative w-full max-w-sm"
              >
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-ping" />
                  <span className="font-display text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-300">
                    {BATTLE_MODE_INFO[battleMode].label} · Siap Tempur
                  </span>
                </div>
                <div className="relative overflow-hidden flex items-center justify-between gap-3 bg-gradient-to-r from-sky-950/80 via-[#131c31] to-rose-950/80 border border-slate-700 rounded-2xl p-4 shadow-2xl">
                  <div className="text-left min-w-0 flex-1">
                    <p className="text-[10px] font-black uppercase text-sky-400">
                      {battleMode === '1v1' ? 'Kamu' : `Tim ${myTeam}`}
                    </p>
                    <p className="font-display font-black text-white text-base truncate">
                      {myState.profile.nickname || 'Pejuang'}
                    </p>
                    <span className="inline-block mt-1 text-[10px] font-bold text-sky-200 bg-sky-500/15 border border-sky-400/30 px-1.5 py-0.5 rounded whitespace-nowrap">
                      {HERO_ROLE_META[FORMASI_TO_ROLE[myState.profile.selectedFormasi]].codename} ·{' '}
                      {myState.profile.selectedFormasi === 'daerah'
                        ? 'Daerah'
                        : FORMASI_INFO[myState.profile.selectedFormasi].label}
                    </span>
                  </div>
                  <motion.span
                    animate={{ scale: [1, 1.12, 1] }}
                    transition={{ repeat: Infinity, duration: 0.9 }}
                    className="px-3 py-1.5 rounded-xl font-display font-black text-sm text-white bg-gradient-to-b from-red-500 to-rose-600 border-b-2 border-red-800 shadow-lg flex-shrink-0"
                  >
                    VS
                  </motion.span>
                  <div className="text-right min-w-0 flex-1">
                    <p className="text-[10px] font-black uppercase text-rose-400">
                      {battleMode === '1v1' ? 'Lawan' : `Tim ${myTeam === 'A' ? 'B' : 'A'}`}
                    </p>
                    <p className="font-display font-black text-white text-base truncate">
                      {opponentState.profile.nickname || 'Lawan'}
                    </p>
                    <span className="inline-block mt-1 text-[10px] font-bold text-rose-200 bg-rose-500/15 border border-rose-400/30 px-1.5 py-0.5 rounded whitespace-nowrap">
                      {HERO_ROLE_META[FORMASI_TO_ROLE[opponentState.profile.selectedFormasi]].codename} ·{' '}
                      {opponentState.profile.selectedFormasi === 'daerah'
                        ? 'Daerah'
                        : FORMASI_INFO[opponentState.profile.selectedFormasi].label}
                    </span>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.h2
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1.12, opacity: 1 }}
                className="font-display text-6xl font-black text-white tracking-tight drop-shadow-[0_6px_24px_rgba(0,0,0,0.4)]"
              >
                DUEL!
              </motion.h2>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── 3D Cinematic Ultimate Cutscene ── */}
      <AnimatePresence>
        {ultimateCutscene && (
          <UltimateCutsceneOverlay key={ultimateCutscene.id} cutscene={ultimateCutscene} />
        )}
      </AnimatePresence>

      {/* ── Ultimate flash overlay ── */}
      <AnimatePresence>
        {ultimateFlash && (
          <motion.div
            className="fixed inset-0 pointer-events-none z-tooltip bg-amber-400"
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-2 lg:grid lg:grid-cols-[1.08fr_0.92fr] lg:gap-4 lg:items-start">
        <div className="flex flex-col gap-2 min-w-0">
          {/* Top bar: Quit & Mute */}
          <div className="flex items-center justify-between pt-1 lg:pt-0">
            <button
              onClick={() => {
                playSound('click');
                setShowQuitModal(true);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-display font-bold px-3 py-1.5 rounded-xl bg-[#131c31] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Menyerah
            </button>
            <div className="flex items-center gap-2">
              {/* Bot Thinking Indicator */}
              <AnimatePresence>
                {isBot && isBotThinking && introPhase === 'done' && !state.gameOver && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="inline-flex items-center gap-1.5 text-[10px] font-display font-black uppercase tracking-wider px-2.5 py-1 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-300"
                  >
                    <span>Bot sedang berpikir</span>
                    <motion.span
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
                    >
                      •••
                    </motion.span>
                  </motion.div>
                )}
              </AnimatePresence>
              {arenaFocus !== 'all' && (
                <span className="text-[10px] font-display font-black uppercase tracking-wider px-2 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
                  Fokus: {ARENA_FOCUS_OPTIONS.find((f) => f.id === arenaFocus)?.short ?? arenaFocus}
                </span>
              )}
              {safeQuestionSeconds !== DEFAULT_ARENA_QUESTION_SECONDS && (
                <span className="text-[10px] font-display font-black uppercase tracking-wider px-2 py-1 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300 tabular-nums">
                  ⏱ {safeQuestionSeconds}s/soal
                </span>
              )}
              <span className="text-[11px] font-display font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-xl bg-[#131c31] border border-slate-700 text-amber-400">
                {isBot
                  ? `${BATTLE_MODE_INFO[battleMode].short} · ${BOT_DIFFICULTY_INFO[botDifficulty].label}`
                  : BATTLE_MODE_INFO[battleMode].label}
              </span>
              <button
                type="button"
                onClick={toggleBgm}
                aria-label={bgmMuted || muted ? 'Aktifkan musik BGM' : 'Bisukan musik BGM'}
                aria-pressed={!bgmMuted && !muted}
                title={bgmMuted || muted ? 'Musik BGM: Nonaktif' : 'Musik BGM: Aktif'}
                className={`relative w-8 h-8 rounded-xl bg-[#131c31] border flex items-center justify-center cursor-pointer transition-colors ${
                  bgmMuted || muted ? 'border-slate-700 text-slate-500' : 'border-sky-500/40 text-sky-400'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                {(bgmMuted || muted) && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute w-4 h-0.5 bg-red-400 rotate-45 rounded-full"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Aktifkan suara efek' : 'Bisukan suara efek'}
                aria-pressed={!muted}
                title={muted ? 'Efek Suara: Nonaktif' : 'Efek Suara: Aktif'}
                className={`w-8 h-8 rounded-xl bg-[#131c31] border flex items-center justify-center cursor-pointer ${
                  muted ? 'border-red-500/40 text-red-400' : 'border-emerald-500/40 text-emerald-400'
                }`}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* HP Bars */}
          <div className="flex min-w-0 gap-2 sm:gap-3 items-start">
            <HpBar
              hp={state.myHp}
              maxHp={myTeamMaxHp}
              label={battleMode === '1v1' ? (myState.profile.nickname || 'Kamu') : `Tim ${myTeam} (Kamu)`}
              avatarLabel={battleMode === '1v1' ? undefined : myTeam}
              formasi={myState.profile.selectedFormasi}
              deviceType={myState.deviceType}
            />
            <div className="flex flex-shrink-0 flex-col items-center pt-2">
              <span className="font-display font-black text-[10px] sm:text-[11px] px-1.5 sm:px-2 py-0.5 rounded-lg bg-red-500 text-white">
                VS
              </span>
            </div>
            <HpBar
              hp={state.opponentHp}
              maxHp={oppTeamMaxHp}
              label={
                battleMode === '1v1'
                  ? (opponentState.profile.nickname || (isBot ? 'Bot BKN' : 'Lawan'))
                  : `Tim ${myTeam === 'A' ? 'B' : 'A'} Lawan`
              }
              avatarLabel={battleMode === '1v1' ? undefined : (myTeam === 'A' ? 'B' : 'A')}
              formasi={opponentState.profile.selectedFormasi}
              isEnemy
              deviceType={battleMode === '1v1' ? opponentState.deviceType : undefined}
            />
          </div>

          {/* Battle Stage */}
          <BattleStage
            myName={myState.profile.nickname || 'Kamu'}
            myFormasi={myState.profile.selectedFormasi}
            oppName={opponentState.profile.nickname || (isBot ? 'Bot BKN' : 'Lawan')}
            oppFormasi={opponentState.profile.selectedFormasi}
            isBot={isBot}
            botDifficulty={botDifficulty}
            battleMode={battleMode}
            myUserId={myUserId}
            myTeamMembers={myTeamMembers}
            oppTeamMembers={oppTeamMembers}
            combo={state.combo}
            isStunned={isStunned}
            isFinalClash={isFinalClash}
            isSuddenDeath={isSuddenDeath}
            event={battleEvent}
            myEmote={myEmote}
            oppEmote={oppEmote}
          />

          {/* Taunt Emote Bar */}
          <ArenaEmoteBar
            onSendEmote={handleSendEmote}
            cooldownLeftMs={emoteCooldownLeftMs}
            disabled={state.gameOver || introPhase !== 'done'}
            variant="arena"
          />
        </div>

        <div className="flex flex-col gap-2 min-w-0">
          {/* Question Card */}
          <div className="flex-1">
            <QuestionCard
              question={currentQuestion}
              timeLeft={state.timeLeft}
              totalSeconds={safeQuestionSeconds}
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

          {/* Skill Dock with Safe Area Insets */}
          <div className="pb-[env(safe-area-inset-bottom,0px)]">
            <SkillDock
              energy={state.myEnergy}
              formasi={myState.profile.selectedFormasi}
              onSkill1={handleSkill1}
              onSkill2={handleSkill2}
              onUltimate={handleUltimate}
              disabled={state.gameOver || isStunned || introPhase !== 'done'}
              alreadyHidden={state.hiddenOptions.length > 0}
            />
          </div>
        </div>
      </div>

      {/* Quit confirmation modal */}
      {showQuitModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-tooltip flex items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-h-[calc(100dvh-2rem)] overflow-y-auto max-w-xs bg-[#131c31] border border-slate-700 rounded-2xl p-5 text-center shadow-2xl"
          >
            <p className="font-display text-xs font-extrabold uppercase tracking-wider text-red-400 mb-1">
              Konfirmasi
            </p>
            <h3 className="font-display font-black text-white text-lg mb-1">Keluar dari Duel?</h3>
            <p className="text-xs text-slate-400 mb-4">
              {isBot
                ? 'Progres latihan saat ini akan hilang dan kamu kembali ke lobby.'
                : 'Keluar lewat tombol ini dianggap menyerah. Jika hanya ingin lanjut lagi nanti / sinyal putus, tutup atau muat ulang tab lalu masuk kembali pakai kode room.'}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowQuitModal(false)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-display font-bold text-sm rounded-xl cursor-pointer"
              >
                Lanjut
              </button>
              <button
                onClick={() => {
                  setShowQuitModal(false);
                  onQuit();
                }}
                className="flex-1 py-2.5 bg-red-500 hover:bg-red-400 text-white font-display font-black text-sm rounded-xl border-b-4 border-red-700 active:border-b-0 cursor-pointer"
              >
                {isBot ? 'Keluar' : 'Menyerah'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}

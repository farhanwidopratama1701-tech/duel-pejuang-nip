'use client';

import { useReducer, useCallback, useRef, useEffect, useState, useMemo } from 'react';
import React from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import {
  loadProfile,
  saveProfile,
  reconcileRemoteProfile,
  createPlayerState,
  shuffleQuestions,
  loadDuelRecentIds,
  recordDuelRecentIds,
  calculateRankPointsChange,
  getInitialHp,
  getOrCreateUserId,
  sanitizeArenaQuestionSeconds,
  toggleMemberReady,
  applyGuestRejoinToSnapshot,
  buildClientArenaHydration,
  findRejoiningMember,
  loadActiveMabarSession,
  saveActiveMabarSession,
} from '@/lib/gameLogic';
import {
  PlayerProfile,
  PlayerState,
  Question,
  BotDifficulty,
  BOT_DIFFICULTY_INFO,
  OpponentBattleEvent,
  BattleMode,
  BATTLE_MODE_INFO,
  DEFAULT_ARENA_QUESTION_SECONDS,
  type ArenaQuestionFocus,
  type ArenaMatchHydration,
  type ArenaMatchSnapshot,
  RoomMember,
  TeamId,
  Formasi,
} from '@/lib/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { TryoutFocusCluster, TryoutMode, TryoutParticipant, TryoutQuestion, TryoutResult, TryoutSesiRingkas } from '@/lib/tryoutTypes';
import {
  selectQuestionsLocal,
  clearTryoutAutosave,
  reconstructTryoutResultFromSesi,
  type TryoutAutosave,
} from '@/lib/tryoutLogic';
import { recordAkbarParticipation, selectAkbarExamQuestions } from '@/lib/tryoutAkbar';
import { startTryoutExamFromServer, saveSesiToDB } from '@/lib/tryoutSupabase';
import { calibrateBotDifficultyByRp, findOpenArenaRoomForQuickMatch } from '@/lib/openRoomsSupabase';
import {
  getCachedQuestionBank,
  loadQuestionBank,
  toTryoutQuestions,
} from '@/lib/questionBankClient';
import {
  upsertArenaLeaderboard,
  fetchArenaProfileByUserId,
  recordArenaMatchServer,
  claimDailyMissionServer,
} from '@/lib/leaderboardSupabase';
import { upsertPresence, detectDevice, removePresence } from '@/lib/presenceSupabase';
import { setBgmTrack } from '@/lib/soundEffects';
import { recordDailyMatch, recordDailyTryout } from '@/lib/dailyMissions';

import LobbyView from '@/components/LobbyView';
import ArenaView, { type DuelStats } from '@/components/ArenaView';
import ResultView from '@/components/ResultView';
import WaitingRoom from '@/components/WaitingRoom';
import MainMenu from '@/components/MainMenu';
import GuideView from '@/components/GuideView';
import LeaderboardView from '@/components/LeaderboardView';
import ProfileModal from '@/components/ProfileModal';
import TryoutMenuView from '@/components/tryout/TryoutMenuView';
import TryoutExamView from '@/components/tryout/TryoutExamView';
import TryoutResultView from '@/components/tryout/TryoutResultView';
import TryoutReviewView from '@/components/tryout/TryoutReviewView';
import TryoutRoomLobby from '@/components/tryout/TryoutRoomLobby';
import TryoutRoomExamView from '@/components/tryout/TryoutRoomExamView';
import TryoutRoomResult from '@/components/tryout/TryoutRoomResult';
import AppShell from '@/components/shell/AppShell';
import PhotoboothView from '@/components/photobooth/PhotoboothView';
import PhotoboothWall from '@/components/photobooth/PhotoboothWall';
import StudySpaceView from '@/components/StudySpaceView';
import {
  buildDuelReviewEntries,
  buildTryoutReviewEntries,
  getDueReviewQueueIds,
  recordReviewEntriesToHistory,
} from '@/lib/studyReview';

type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'photobooth' | 'photobooth-wall';

interface GameState {
  view: View;
  profile: PlayerProfile;
  questions: Question[];
  questionOrder: number[];
  myState: PlayerState;
  opponentState: PlayerState;
  isBot: boolean;
  botDifficulty: BotDifficulty;
  battleMode: BattleMode;
  arenaFocus: ArenaQuestionFocus;
  arenaQuestionSeconds: number;
  myTeam: TeamId;
  myUserId: string;
  isRoomHost: boolean;
  roomMembers: RoomMember[];
  roomCode: string;
  arenaHydration: ArenaMatchHydration | null;
  isSabotaged: boolean;
  resultData: {
    won: boolean;
    myHp: number;
    opponentHp: number;
    myMaxHp?: number;
    opponentMaxHp?: number;
    pointsChange: number;
    newRankPoints: number;
    stats?: DuelStats | null;
  } | null;
  tryoutMode: TryoutMode;
  tryoutQuestions: TryoutQuestion[];
  tryoutResult: TryoutResult | null;
  tryoutReviewReturnView: 'tryout-menu' | 'tryout-result' | 'tryout-room-result';
  tryoutRoomChannel: RealtimeChannel | null;
  tryoutRoomCode: string;
  tryoutRoomUserId: string;
  tryoutRoomIsHost: boolean;
  tryoutRoomParticipants: TryoutParticipant[];
  tryoutRoomStartedAtMs?: number;
}

type GameAction =
  | { type: 'SET_PROFILE'; profile: PlayerProfile }
  | {
      type: 'START_BOT';
      myState: PlayerState;
      opponentState: PlayerState;
      questionOrder: number[];
      difficulty: BotDifficulty;
      battleMode: BattleMode;
      arenaFocus?: ArenaQuestionFocus;
      questionSeconds?: number;
      members: RoomMember[];
      myUserId: string;
    }
  | {
      type: 'CREATE_ROOM';
      roomCode: string;
      myState: PlayerState;
      battleMode: BattleMode;
      arenaFocus?: ArenaQuestionFocus;
      questionSeconds?: number;
      members: RoomMember[];
      myUserId: string;
    }
  | {
      type: 'SYNC_ROOM';
      roomCode: string;
      battleMode: BattleMode;
      arenaFocus?: ArenaQuestionFocus;
      questionSeconds?: number;
      members: RoomMember[];
      myState?: PlayerState;
      myUserId: string;
    }
  | {
      type: 'START_ROOM_ARENA';
      battleMode: BattleMode;
      arenaFocus?: ArenaQuestionFocus;
      questionSeconds?: number;
      members: RoomMember[];
      myTeam: TeamId;
      myState: PlayerState;
      opponentState: PlayerState;
      questionOrder: number[];
      isHost?: boolean;
      roomCode?: string;
      myUserId?: string;
      initialHydration?: ArenaMatchHydration | null;
    }
  | { type: 'GAME_END'; won: boolean; myHp: number; opponentHp: number; myMaxHp?: number; opponentMaxHp?: number; pointsChange: number; newRankPoints: number; stats?: DuelStats }
  | { type: 'SET_SABOTAGED'; value: boolean }
  | { type: 'BACK_TO_LOBBY' }
  | { type: 'GOTO'; view: View }
  | { type: 'START_TRYOUT'; questions: TryoutQuestion[]; mode?: TryoutMode }
  | { type: 'TRYOUT_FINISH'; result: TryoutResult }
  | { type: 'OPEN_HISTORY_REVIEW'; result: TryoutResult }
  | {
      type: 'START_TRYOUT_ROOM_EXAM';
      questions: TryoutQuestion[];
      channel: RealtimeChannel;
      roomCode: string;
      userId: string;
      isHost: boolean;
      participants: TryoutParticipant[];
      startedAtMs?: number;
    }
  | { type: 'TRYOUT_ROOM_FINISH'; result: TryoutResult; participants: TryoutParticipant[] };

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'SET_PROFILE':
      return { ...state, profile: action.profile };
    case 'START_BOT':
      return {
        ...state,
        view: 'arena',
        myState: action.myState,
        opponentState: action.opponentState,
        questionOrder: action.questionOrder,
        isBot: true,
        botDifficulty: action.difficulty,
        battleMode: action.battleMode,
        arenaFocus: action.arenaFocus ?? 'all',
        arenaQuestionSeconds: sanitizeArenaQuestionSeconds(action.questionSeconds ?? state.arenaQuestionSeconds),
        myTeam: 'A',
        myUserId: action.myUserId,
        isRoomHost: true,
        roomMembers: action.members,
        isSabotaged: false,
      };
    case 'CREATE_ROOM':
      return {
        ...state,
        view: 'waiting',
        roomCode: action.roomCode,
        myState: action.myState,
        isBot: false,
        battleMode: action.battleMode,
        arenaFocus: action.arenaFocus ?? 'all',
        arenaQuestionSeconds: sanitizeArenaQuestionSeconds(action.questionSeconds ?? DEFAULT_ARENA_QUESTION_SECONDS),
        myTeam: 'A',
        myUserId: action.myUserId,
        isRoomHost: true,
        roomMembers: action.members,
      };
    case 'SYNC_ROOM': {
      const me = action.members.find((m) => m.userId === action.myUserId);
      return {
        ...state,
        view: 'waiting',
        roomCode: action.roomCode,
        battleMode: action.battleMode,
        arenaFocus: action.arenaFocus ?? state.arenaFocus,
        arenaQuestionSeconds:
          action.questionSeconds !== undefined
            ? sanitizeArenaQuestionSeconds(action.questionSeconds)
            : state.arenaQuestionSeconds,
        roomMembers: action.members,
        myTeam: me?.team ?? state.myTeam,
        myUserId: action.myUserId,
        isBot: false,
        myState: action.myState ?? state.myState,
      };
    }
    case 'START_ROOM_ARENA':
      return {
        ...state,
        view: 'arena',
        battleMode: action.battleMode,
        arenaFocus: action.arenaFocus ?? state.arenaFocus,
        arenaQuestionSeconds:
          action.questionSeconds !== undefined
            ? sanitizeArenaQuestionSeconds(action.questionSeconds)
            : state.arenaQuestionSeconds,
        roomMembers: action.members,
        myTeam: action.myTeam,
        myState: action.myState,
        opponentState: action.opponentState,
        questionOrder: action.questionOrder,
        isRoomHost: action.isHost !== undefined ? action.isHost : state.isRoomHost,
        roomCode: action.roomCode !== undefined ? action.roomCode : state.roomCode,
        myUserId: action.myUserId !== undefined ? action.myUserId : state.myUserId,
        arenaHydration: action.initialHydration ?? null,
        isBot: false,
        isSabotaged: false,
      };
    case 'GAME_END':
      return {
        ...state,
        view: 'result',
        arenaHydration: null,
        resultData: {
          won: action.won,
          myHp: action.myHp,
          opponentHp: action.opponentHp,
          myMaxHp: action.myMaxHp,
          opponentMaxHp: action.opponentMaxHp,
          pointsChange: action.pointsChange,
          newRankPoints: action.newRankPoints,
          stats: action.stats ?? null,
        },
      };
    case 'SET_SABOTAGED':
      return { ...state, isSabotaged: action.value };
    case 'BACK_TO_LOBBY':
      return { ...state, view: 'lobby', arenaHydration: null, resultData: null, isSabotaged: false };
    case 'GOTO':
      return { ...state, view: action.view, arenaHydration: null, resultData: action.view === 'menu' ? null : state.resultData, isSabotaged: false };
    case 'START_TRYOUT':
      return {
        ...state,
        view: 'tryout-exam',
        tryoutQuestions: action.questions,
        tryoutMode: action.mode ?? state.tryoutMode,
        tryoutResult: null,
      };
    case 'TRYOUT_FINISH':
      return { ...state, view: 'tryout-result', tryoutResult: action.result, tryoutReviewReturnView: 'tryout-result' };
    case 'OPEN_HISTORY_REVIEW':
      return { ...state, view: 'tryout-review', tryoutResult: action.result, tryoutReviewReturnView: 'tryout-menu' };
    case 'START_TRYOUT_ROOM_EXAM':
      return {
        ...state,
        view: 'tryout-room-exam',
        tryoutQuestions: action.questions,
        tryoutResult: null,
        tryoutRoomChannel: action.channel,
        tryoutRoomCode: action.roomCode,
        tryoutRoomUserId: action.userId,
        tryoutRoomIsHost: action.isHost,
        tryoutRoomParticipants: action.participants,
        tryoutRoomStartedAtMs: action.startedAtMs,
      };
    case 'TRYOUT_ROOM_FINISH':
      return {
        ...state,
        view: 'tryout-room-result',
        tryoutResult: action.result,
        tryoutReviewReturnView: 'tryout-room-result',
        tryoutRoomParticipants: action.participants,
      };
    default:
      return state;
  }
}

const BOT_PROFILE: PlayerProfile = {
  nickname: 'Bot BKN',
  rankPoints: 300,
  winStreak: 0,
  selectedFormasi: 'umum',
};

const DEFAULT_PROFILE: PlayerProfile = {
  nickname: '',
  rankPoints: 0,
  winStreak: 0,
  selectedFormasi: 'umum',
};

const INITIAL_GAME_STATE: GameState = {
  view: 'menu',
  profile: DEFAULT_PROFILE,
  questions: [],
  questionOrder: [],
  myState: createPlayerState('me', DEFAULT_PROFILE),
  opponentState: createPlayerState('opponent', BOT_PROFILE),
  isBot: true,
  botDifficulty: 'pns',
  battleMode: '1v1',
  arenaFocus: 'all',
  arenaQuestionSeconds: DEFAULT_ARENA_QUESTION_SECONDS,
  myTeam: 'A',
  myUserId: 'me',
  isRoomHost: true,
  roomMembers: [],
  roomCode: '',
  arenaHydration: null,
  isSabotaged: false,
  resultData: null,
  tryoutMode: 'full',
  tryoutQuestions: [],
  tryoutResult: null,
  tryoutReviewReturnView: 'tryout-result',
  tryoutRoomChannel: null,
  tryoutRoomCode: '',
  tryoutRoomUserId: '',
  tryoutRoomIsHost: false,
  tryoutRoomParticipants: [],
};

export default function Home() {
  const profileRef = useRef<PlayerProfile | null>(DEFAULT_PROFILE);
  const [gameState, dispatch] = useReducer(gameReducer, INITIAL_GAME_STATE);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const joinTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const createTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opponentSeqRef = useRef(0);
  const roomMembersRef = useRef<RoomMember[]>([]);
  const battleModeRef = useRef<BattleMode>('1v1');
  const arenaFocusRef = useRef<ArenaQuestionFocus>('all');
  const arenaQuestionSecondsRef = useRef<number>(DEFAULT_ARENA_QUESTION_SECONDS);
  const myTeamRef = useRef<TeamId>('A');
  const myUserIdRef = useRef<string>('me');
  const viewRef = useRef<View>('menu');
  const isRoomHostRef = useRef(true);
  const roomCodeRef = useRef('');
  const isBotRef = useRef(true);
  const activeMatchSnapshotRef = useRef<ArenaMatchSnapshot | null>(null);
  const intentionalQuitRef = useRef(false);
  const resyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastResyncSentAtRef = useRef(0);
  const lastSavedSessionAtRef = useRef(0);
  const [resumableMabar, setResumableMabar] = useState<ArenaMatchSnapshot | null>(null);
  const joiningRoomRef = useRef(false);
  const creatingRoomRef = useRef(false);
  const startingBotRef = useRef(false);
  const startingTryoutRef = useRef(false);
  const activeAkbarEditionRef = useRef<string | null>(null);
  const quickMatchLockRef = useRef(false);
  const [opponentEvent, setOpponentEvent] = useState<OpponentBattleEvent | null>(null);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [createRoomError, setCreateRoomError] = useState('');
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);
  const [joinRoomError, setJoinRoomError] = useState('');
  const [isStartingBot, setIsStartingBot] = useState(false);
  const [isQuickMatching, setIsQuickMatching] = useState(false);
  const [isStartingTryout, setIsStartingTryout] = useState(false);
  const [startTryoutError, setStartTryoutError] = useState('');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ text: string; tone: 'success' | 'info' } | null>(null);
  const [invitedRoomCode, setInvitedRoomCode] = useState('');
  const [studyDeepLink, setStudyDeepLink] = useState<{ module?: string; materi?: string } | null>(null);
  const [activeTryoutAutosave, setActiveTryoutAutosave] = useState<TryoutAutosave | null>(null);
  const questionBankRef = useRef<Question[]>([]);
  const [questionBank, setQuestionBank] = useState<Question[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [questionsLoadError, setQuestionsLoadError] = useState('');

  const allTryoutQuestions = useMemo(() => toTryoutQuestions(questionBank), [questionBank]);

  const ensureQuestionBank = useCallback(async (): Promise<Question[]> => {
    if (questionBankRef.current.length > 0) {
      return questionBankRef.current;
    }
    const cached = getCachedQuestionBank();
    if (cached.length > 0) {
      questionBankRef.current = cached;
      setQuestionBank(cached);
      return cached;
    }
    setIsLoadingQuestions(true);
    setQuestionsLoadError('');
    try {
      const loaded = await loadQuestionBank();
      questionBankRef.current = loaded;
      setQuestionBank(loaded);
      return loaded;
    } catch {
      setQuestionsLoadError('Gagal memuat bank soal SKD. Periksa koneksi lalu coba lagi.');
      return [];
    } finally {
      setIsLoadingQuestions(false);
    }
  }, []);

  const showProfileNotice = useCallback((text: string, tone: 'success' | 'info' = 'success') => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setProfileNotice({ text, tone });
    noticeTimerRef.current = setTimeout(() => {
      setProfileNotice(null);
      noticeTimerRef.current = null;
    }, 4000);
  }, []);

  useEffect(() => {
    roomMembersRef.current = gameState.roomMembers;
    battleModeRef.current = gameState.battleMode;
    arenaFocusRef.current = gameState.arenaFocus;
    arenaQuestionSecondsRef.current = gameState.arenaQuestionSeconds;
    myTeamRef.current = gameState.myTeam;
    myUserIdRef.current = gameState.myUserId;
    viewRef.current = gameState.view;
    isRoomHostRef.current = gameState.isRoomHost;
    roomCodeRef.current = gameState.roomCode;
    isBotRef.current = gameState.isBot;
  }, [
    gameState.roomMembers,
    gameState.battleMode,
    gameState.arenaFocus,
    gameState.arenaQuestionSeconds,
    gameState.myTeam,
    gameState.myUserId,
    gameState.view,
    gameState.isRoomHost,
    gameState.roomCode,
    gameState.isBot,
  ]);

  const buildFilledMembers = useCallback(
    (baseMembers: RoomMember[], mode: BattleMode, difficulty: BotDifficulty, fillEmpty: boolean): RoomMember[] => {
      if (!fillEmpty) return baseMembers;
      const teamSize = BATTLE_MODE_INFO[mode].teamSize;
      const botCfg = BOT_DIFFICULTY_INFO[difficulty];
      const next = [...baseMembers];

      const allyFormasis: ('cumlaude' | 'umum' | 'daerah')[] = ['daerah', 'cumlaude', 'umum'];
      let aCount = next.filter((m) => m.team === 'A').length;
      let bCount = next.filter((m) => m.team === 'B').length;

      let allyIdx = 1;
      while (aCount < teamSize) {
        const f = allyFormasis[(allyIdx - 1) % allyFormasis.length];
        next.push({
          userId: `bot-ally-A-${allyIdx}`,
          nickname: `Rekan Bot ${allyIdx}`,
          formasi: f,
          team: 'A',
          maxHp: getInitialHp(f),
          isBot: true,
          isReady: true,
        });
        aCount += 1;
        allyIdx += 1;
      }

      const enemyFormasis: ('cumlaude' | 'umum' | 'daerah')[] =
        botCfg.formasi === 'umum'
          ? ['umum', 'daerah', 'cumlaude']
          : botCfg.formasi === 'daerah'
            ? ['daerah', 'umum', 'cumlaude']
            : ['cumlaude', 'umum', 'daerah'];

      let enemyIdx = 1;
      while (bCount < teamSize) {
        const f = mode === '1v1' ? botCfg.formasi : enemyFormasis[(enemyIdx - 1) % enemyFormasis.length];
        next.push({
          userId: `bot-enemy-B-${enemyIdx}`,
          nickname: mode === '1v1' ? botCfg.label : `${botCfg.label} ${enemyIdx}`,
          formasi: f,
          team: 'B',
          maxHp: getInitialHp(f),
          isBot: true,
          isReady: true,
        });
        bCount += 1;
        enemyIdx += 1;
      }

      return next;
    },
    []
  );

  const attachCombatListeners = useCallback((channel: RealtimeChannel) => {
    const pushOpponentEvent = (ev: Omit<OpponentBattleEvent, 'seq'>) => {
      opponentSeqRef.current += 1;
      setOpponentEvent({ ...ev, seq: opponentSeqRef.current });
    };

    const respondWithActiveSnapshot = (requesterUid: string, requesterNickname?: string | null, requesterDevice?: 'mobile' | 'desktop') => {
      if (viewRef.current !== 'arena') return;
      const snap = activeMatchSnapshotRef.current;
      if (!snap || snap.roomCode !== roomCodeRef.current) return;
      if (requesterUid && requesterUid === myUserIdRef.current) return;

      const sendSnapshot = () => {
        const latest = activeMatchSnapshotRef.current;
        if (viewRef.current !== 'arena' || !latest) return;
        const { matchedMember, updatedSnapshot } = applyGuestRejoinToSnapshot(
          latest,
          requesterUid,
          requesterNickname,
          requesterDevice
        );
        if (!matchedMember) {
          if (isRoomHostRef.current) {
            channel.send({
              type: 'broadcast',
              event: 'room_full',
              payload: { targetUserId: requesterUid, reason: 'match_in_progress' },
            });
          }
          return;
        }
        activeMatchSnapshotRef.current = updatedSnapshot;
        roomMembersRef.current = updatedSnapshot.members;
        lastResyncSentAtRef.current = Date.now();
        channel.send({
          type: 'broadcast',
          event: 'match_resync',
          payload: { targetUserId: requesterUid, snapshot: updatedSnapshot },
        });
      };

      if (isRoomHostRef.current) {
        sendSnapshot();
      } else {
        // Fallback when Host dropped & rejoined: let a surviving peer respond after 350ms
        if (resyncTimerRef.current) clearTimeout(resyncTimerRef.current);
        resyncTimerRef.current = setTimeout(() => {
          if (Date.now() - lastResyncSentAtRef.current < 900) return;
          sendSnapshot();
        }, 350);
      }
    };

    channel
      .on('broadcast', { event: 'guest_join' }, ({ payload }) => {
        if (viewRef.current !== 'arena') return;
        const guestUid = String(payload?.userId ?? '');
        const guestProfile = payload?.profile as PlayerProfile | undefined;
        const guestDevice = (payload?.deviceType as 'mobile' | 'desktop' | undefined) ?? undefined;
        if (!guestUid) return;
        respondWithActiveSnapshot(guestUid, guestProfile?.nickname, guestDevice);
      })
      .on('broadcast', { event: 'match_resync_request' }, ({ payload }) => {
        const requesterUid = String(payload?.userId ?? '');
        if (!requesterUid) return;
        const reqNick = typeof payload?.nickname === 'string' ? payload.nickname : undefined;
        respondWithActiveSnapshot(requesterUid, reqNick);
      })
      .on('broadcast', { event: 'match_resync' }, ({ payload }) => {
        lastResyncSentAtRef.current = Date.now();
        if (viewRef.current !== 'arena') return;
        const targetUid = typeof payload?.targetUserId === 'string' ? payload.targetUserId : undefined;
        const snap = payload?.snapshot as ArenaMatchSnapshot | undefined;
        if (!snap || !Array.isArray(snap.members) || !Array.isArray(snap.questionOrder)) return;
        activeMatchSnapshotRef.current = {
          ...snap,
          updatedAt: Date.now(),
        };
        if (targetUid && targetUid !== myUserIdRef.current) return;
        const me = findRejoiningMember(
          snap.members,
          myUserIdRef.current,
          profileRef.current?.nickname
        );
        const team: TeamId = me?.team ?? myTeamRef.current;
        pushOpponentEvent({
          type: 'resync',
          amount: 0,
          resyncHydration: buildClientArenaHydration(snap, team),
        });
      })
      .on('broadcast', { event: 'sabotage' }, ({ payload }) => {
        if (payload?.senderTeam && payload.senderTeam === myTeamRef.current) return;
        dispatch({ type: 'SET_SABOTAGED', value: true });
      })
      .on('broadcast', { event: 'attack' }, ({ payload }) => {
        const amount = Number(payload?.damage ?? 0);
        if (amount > 0) {
          pushOpponentEvent({
            type: 'damage',
            amount,
            senderTeam: (payload?.senderTeam as TeamId | undefined) ?? undefined,
            senderUserId: typeof payload?.senderUserId === 'string' ? payload.senderUserId : undefined,
            attackerName: typeof payload?.attackerName === 'string' ? payload.attackerName : undefined,
            isCritical: Boolean(payload?.isCritical),
            label: typeof payload?.label === 'string' ? payload.label : undefined,
          });
        }
      })
      .on('broadcast', { event: 'ultimate' }, ({ payload }) => {
        const amount = Number(payload?.damage ?? 40);
        pushOpponentEvent({
          type: 'ultimate',
          amount,
          senderTeam: (payload?.senderTeam as TeamId | undefined) ?? undefined,
          senderUserId: typeof payload?.senderUserId === 'string' ? payload.senderUserId : undefined,
          attackerName: typeof payload?.attackerName === 'string' ? payload.attackerName : undefined,
        });
      })
      .on('broadcast', { event: 'opponent_heal' }, ({ payload }) => {
        const amount = Number(payload?.amount ?? 0);
        if (amount > 0) {
          pushOpponentEvent({
            type: 'heal',
            amount,
            senderTeam: (payload?.senderTeam as TeamId | undefined) ?? undefined,
            senderUserId: typeof payload?.senderUserId === 'string' ? payload.senderUserId : undefined,
          });
        }
      })
      .on('broadcast', { event: 'opponent_quit' }, ({ payload }) => {
        pushOpponentEvent({
          type: 'quit',
          amount: 0,
          senderTeam: (payload?.senderTeam as TeamId | undefined) ?? undefined,
          attackerName: typeof payload?.attackerName === 'string' ? payload.attackerName : undefined,
        });
      })
      .on('broadcast', { event: 'emote' }, ({ payload }) => {
        const senderUserId = typeof payload?.senderUserId === 'string' ? payload.senderUserId : undefined;
        const senderTeam = (payload?.senderTeam as TeamId | undefined) ?? undefined;
        const attackerName = typeof payload?.attackerName === 'string' ? payload.attackerName : undefined;
        const rawEmoteId = typeof payload?.emoteId === 'string' ? payload.emoteId : undefined;
        if (!rawEmoteId) return;
        pushOpponentEvent({
          type: 'emote',
          amount: 0,
          senderTeam,
          senderUserId,
          attackerName,
          emoteId: rawEmoteId as OpponentBattleEvent['emoteId'],
        });
      });
  }, []);

  const reconnectArenaChannelRef = useRef<((code: string) => void) | null>(null);

  const subscribeArenaReconnectChannel = useCallback(
    (code: string) => {
      if (!supabase || !code || intentionalQuitRef.current || isBotRef.current) return;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = setTimeout(() => {
        if (!supabase || intentionalQuitRef.current || isBotRef.current || viewRef.current !== 'arena') {
          return;
        }
        const uid = getOrCreateUserId();
        myUserIdRef.current = uid;
        channelRef.current?.unsubscribe();
        const nextChannel = supabase.channel(`room-${code}`, {
          config: { presence: { key: uid } },
        });
        channelRef.current = nextChannel;
        attachCombatListeners(nextChannel);
        nextChannel.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            nextChannel.send({
              type: 'broadcast',
              event: 'match_resync_request',
              payload: { userId: uid, nickname: profileRef.current?.nickname || '' },
            });
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            if (!intentionalQuitRef.current && viewRef.current === 'arena') {
              reconnectArenaChannelRef.current?.(code);
            }
          }
        });
      }, 1800);
    },
    [attachCombatListeners]
  );

  useEffect(() => {
    reconnectArenaChannelRef.current = subscribeArenaReconnectChannel;
  }, [subscribeArenaReconnectChannel]);

  // Join Mabar Room (auto-detects 1v1 / 2v2 / 3v3 from Host, and supports live mid-match rejoin!)
  const handleJoinRoom = useCallback(
    (code: string) => {
      if (joiningRoomRef.current) return;
      if (!supabase || !isSupabaseConfigured) {
        setJoinRoomError('Fitur Mabar Online memerlukan koneksi ke server Supabase.');
        return;
      }
      joiningRoomRef.current = true;
      intentionalQuitRef.current = false;
      if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
      if (createTimeoutRef.current) clearTimeout(createTimeoutRef.current);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      channelRef.current?.unsubscribe();

      setIsJoiningRoom(true);
      setJoinRoomError('');
      setCreateRoomError('');
      setOpponentEvent(null);

      const profile = profileRef.current ?? DEFAULT_PROFILE;
      const myUid = getOrCreateUserId();
      const myDevice = detectDevice();
      const myState = { ...createPlayerState(myUid, profile), deviceType: myDevice };
      myUserIdRef.current = myUid;

      // Preload bank soal paralel saat guest bergabung agar ?room= cold-start tidak pernah kosong
      void ensureQuestionBank();

      const channel = supabase!.channel(`room-${code}`, {
        config: { presence: { key: myUid } },
      });
      channelRef.current = channel;

      let joined = false;
      joinTimeoutRef.current = setTimeout(() => {
        if (!joined) {
          channel.unsubscribe();
          channelRef.current = null;
          joiningRoomRef.current = false;
          setIsJoiningRoom(false);
          if (activeMatchSnapshotRef.current?.roomCode === code) {
            activeMatchSnapshotRef.current = null;
            saveActiveMabarSession(null);
            setResumableMabar(null);
          }
          setJoinRoomError(`Room "${code}" tidak ditemukan, sudah selesai, atau host belum siap. Cek kembali kode room.`);
        }
      }, 6000);

      attachCombatListeners(channel);
      channel
        .on('broadcast', { event: 'room_full' }, ({ payload }) => {
          if (payload?.targetUserId === myUid) {
            joined = true;
            if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
            channel.unsubscribe();
            channelRef.current = null;
            joiningRoomRef.current = false;
            setIsJoiningRoom(false);
            if (payload?.reason === 'match_in_progress') {
              activeMatchSnapshotRef.current = null;
              saveActiveMabarSession(null);
              setResumableMabar(null);
              setJoinRoomError(`Room "${code}" sedang bertanding penuh. Tunggu selesai atau buat room baru.`);
            } else {
              setJoinRoomError(`Room "${code}" sudah penuh!`);
            }
          }
        })
        .on('broadcast', { event: 'room_state' }, ({ payload }) => {
          joined = true;
          if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
          joiningRoomRef.current = false;
          setIsJoiningRoom(false);
          setJoinRoomError('');
          const mode = (payload.mode as BattleMode) ?? '1v1';
          const focus = (payload.focus as ArenaQuestionFocus) ?? 'all';
          const qSeconds = sanitizeArenaQuestionSeconds(payload.questionSeconds);
          const members = (payload.members as RoomMember[]) ?? [];
          const me = members.find((m) => m.userId === myUid);
          if (me) myTeamRef.current = me.team;
          roomMembersRef.current = members;
          battleModeRef.current = mode;
          arenaFocusRef.current = focus;
          arenaQuestionSecondsRef.current = qSeconds;
          dispatch({
            type: 'SYNC_ROOM',
            roomCode: code,
            battleMode: mode,
            arenaFocus: focus,
            questionSeconds: qSeconds,
            members,
            myState,
            myUserId: myUid,
          });
        })
        .on('broadcast', { event: 'match_resync' }, async ({ payload }) => {
          if (viewRef.current === 'arena') return;
          const targetUid = typeof payload?.targetUserId === 'string' ? payload.targetUserId : undefined;
          if (targetUid && targetUid !== myUid) return;
          const snap = payload?.snapshot as ArenaMatchSnapshot | undefined;
          if (!snap || !Array.isArray(snap.members) || !Array.isArray(snap.questionOrder) || snap.questionOrder.length === 0) {
            return;
          }

          joined = true;
          if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
          await ensureQuestionBank();
          joiningRoomRef.current = false;
          setIsJoiningRoom(false);
          setJoinRoomError('');

          const me = findRejoiningMember(snap.members, myUid, profile.nickname);
          const myTeam: TeamId = me?.team ?? 'B';
          const firstEnemy = snap.members.find((m) => m.team !== myTeam) ?? snap.members[0];
          const oppProfile: PlayerProfile = {
            nickname: firstEnemy?.nickname ?? 'Lawan',
            rankPoints: 0,
            winStreak: 0,
            selectedFormasi: firstEnemy?.formasi ?? 'umum',
          };
          const oppState = {
            ...createPlayerState(firstEnemy?.userId ?? 'opp', oppProfile),
            deviceType: firstEnemy?.deviceType,
          };

          const refreshedSnap: ArenaMatchSnapshot = {
            ...snap,
            updatedAt: Date.now(),
          };
          const hydration = buildClientArenaHydration(refreshedSnap, myTeam);

          myTeamRef.current = myTeam;
          roomMembersRef.current = refreshedSnap.members;
          battleModeRef.current = refreshedSnap.mode;
          arenaFocusRef.current = refreshedSnap.focus;
          arenaQuestionSecondsRef.current = refreshedSnap.questionSeconds;
          activeMatchSnapshotRef.current = refreshedSnap;
          saveActiveMabarSession(refreshedSnap);
          setResumableMabar(refreshedSnap);

          dispatch({
            type: 'START_ROOM_ARENA',
            battleMode: refreshedSnap.mode,
            arenaFocus: refreshedSnap.focus,
            questionSeconds: refreshedSnap.questionSeconds,
            members: refreshedSnap.members,
            myTeam,
            myState,
            opponentState: oppState,
            questionOrder: refreshedSnap.questionOrder,
            isHost: refreshedSnap.hostUserId === myUid,
            roomCode: refreshedSnap.roomCode,
            myUserId: myUid,
            initialHydration: hydration,
          });
        })
        .on('broadcast', { event: 'game_start' }, async ({ payload }) => {
          joined = true;
          if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
          await ensureQuestionBank();
          joiningRoomRef.current = false;
          setIsJoiningRoom(false);
          setJoinRoomError('');
          const mode = (payload.mode as BattleMode) ?? '1v1';
          const focus = (payload.focus as ArenaQuestionFocus) ?? 'all';
          const qSeconds = sanitizeArenaQuestionSeconds(payload.questionSeconds);
          const members = (payload.members as RoomMember[]) ?? [];
          const order = payload.questionOrder as number[];
          const hostUid =
            typeof payload.hostUserId === 'string' && payload.hostUserId
              ? payload.hostUserId
              : (members[0]?.userId ?? '');
          const me = members.find((m) => m.userId === myUid);
          const myTeam: TeamId = me?.team ?? 'B';
          const firstEnemy = members.find((m) => m.team !== myTeam) ?? members[0];
          const oppProfile: PlayerProfile = {
            nickname: firstEnemy?.nickname ?? 'Lawan',
            rankPoints: 0,
            winStreak: 0,
            selectedFormasi: firstEnemy?.formasi ?? 'umum',
          };
          const oppState = {
            ...createPlayerState(firstEnemy?.userId ?? 'opp', oppProfile),
            deviceType: firstEnemy?.deviceType,
          };

          const teamMaxA = members.filter((m) => m.team === 'A').reduce((sum, m) => sum + m.maxHp, 0) || 100;
          const teamMaxB = members.filter((m) => m.team === 'B').reduce((sum, m) => sum + m.maxHp, 0) || 100;
          const initialSnap: ArenaMatchSnapshot = {
            roomCode: code,
            hostUserId: hostUid,
            mode,
            focus,
            questionSeconds: qSeconds,
            members,
            questionOrder: order,
            teamHp: { A: teamMaxA, B: teamMaxB },
            teamMaxHp: { A: teamMaxA, B: teamMaxB },
            currentQIndex: 0,
            timeLeft: qSeconds,
            updatedAt: Date.now(),
          };
          activeMatchSnapshotRef.current = initialSnap;
          saveActiveMabarSession(initialSnap);
          setResumableMabar(initialSnap);

          myTeamRef.current = myTeam;
          roomMembersRef.current = members;
          battleModeRef.current = mode;
          arenaFocusRef.current = focus;
          arenaQuestionSecondsRef.current = qSeconds;
          dispatch({
            type: 'START_ROOM_ARENA',
            battleMode: mode,
            arenaFocus: focus,
            questionSeconds: qSeconds,
            members,
            myTeam,
            myState,
            opponentState: oppState,
            questionOrder: order,
            isHost: hostUid === myUid,
            roomCode: code,
            myUserId: myUid,
            initialHydration: null,
          });
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            if (viewRef.current === 'arena') {
              channel.send({
                type: 'broadcast',
                event: 'match_resync_request',
                payload: { userId: myUid, nickname: profile.nickname || '' },
              });
            } else {
              channel.send({
                type: 'broadcast',
                event: 'guest_join',
                payload: { userId: myUid, profile, deviceType: myDevice },
              });
            }
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            if (joined && !intentionalQuitRef.current && viewRef.current === 'arena') {
              subscribeArenaReconnectChannel(code);
              return;
            }
            if (!joined && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
              joined = true;
              if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
              channel.unsubscribe();
              channelRef.current = null;
              joiningRoomRef.current = false;
              setIsJoiningRoom(false);
              setJoinRoomError('Gagal terhubung ke server room. Coba lagi.');
            }
          }
        });
    },
    [attachCombatListeners, ensureQuestionBank, subscribeArenaReconnectChannel]
  );

  // Load saved profile, sync safely by strict userId, & detect ?room= invite link on mount
  useEffect(() => {
    let active = true;
    const loaded = loadProfile();
    profileRef.current = loaded;
    dispatch({ type: 'SET_PROFILE', profile: loaded });
    const savedMabar = loadActiveMabarSession();
    if (savedMabar) {
      Promise.resolve().then(() => {
        if (active) setResumableMabar(savedMabar);
      });
    }

    if (isSupabaseConfigured) {
      const myUid = getOrCreateUserId();
      void fetchArenaProfileByUserId(myUid).then((serverRow) => {
        if (!active || !serverRow) return;
        const current = profileRef.current ?? loaded;
        const reconciled = reconcileRemoteProfile(current, myUid, serverRow);
        if (reconciled) {
          profileRef.current = reconciled;
          saveProfile(reconciled);
          dispatch({ type: 'SET_PROFILE', profile: reconciled });
        }
      });
    }

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room')?.trim().toUpperCase();
      const viewParam = params.get('view')?.trim().toLowerCase();
      const moduleParam = params.get('module')?.trim().toLowerCase() || undefined;
      const materiParam = params.get('materi')?.trim().toLowerCase() || undefined;

      if (roomParam) {
        window.history.replaceState({}, '', window.location.pathname);
        Promise.resolve().then(() => {
          if (!active) return;
          setInvitedRoomCode(roomParam);
          if (loaded.nickname?.trim() && isSupabaseConfigured) {
            handleJoinRoom(roomParam);
          } else {
            dispatch({ type: 'GOTO', view: 'lobby' });
          }
        });
      } else if (viewParam === 'study' || moduleParam || materiParam) {
        Promise.resolve().then(() => {
          if (!active) return;
          setStudyDeepLink({ module: moduleParam, materi: materiParam });
          void ensureQuestionBank();
          dispatch({ type: 'GOTO', view: 'study' });
        });
      } else if (viewParam === 'tryout') {
        Promise.resolve().then(() => {
          if (!active) return;
          void ensureQuestionBank();
          dispatch({ type: 'GOTO', view: 'tryout-menu' });
        });
      } else if (viewParam === 'lobby') {
        Promise.resolve().then(() => {
          if (!active) return;
          dispatch({ type: 'GOTO', view: 'lobby' });
        });
      } else if (viewParam === 'leaderboard') {
        Promise.resolve().then(() => {
          if (!active) return;
          dispatch({ type: 'GOTO', view: 'leaderboard' });
        });
      }
    }

    return () => {
      active = false;
    };
  }, [handleJoinRoom, ensureQuestionBank]);

  // ── Presence: upsert saat mount & saat view berubah ──────────
  useEffect(() => {
    const profile = profileRef.current ?? gameState.profile;
    if (!profile.nickname) return;
    const userId = getOrCreateUserId();
    const device = detectDevice();
    upsertPresence(userId, profile.nickname, device, gameState.view);
    // Cleanup saat user tutup tab
    const handleUnload = () => removePresence(userId);
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [gameState.view, gameState.profile]);

  // Profile change handler (inline lobby flow)
  const handleProfileChange = useCallback((p: PlayerProfile) => {
    profileRef.current = p;
    saveProfile(p);
    dispatch({ type: 'SET_PROFILE', profile: p });
    if (p.nickname.trim()) {
      void upsertArenaLeaderboard(p);
    }
  }, []);

  // Dedicated ProfileModal save & backup-restore handlers
  const handleProfileModalSave = useCallback(
    (nextProfile: PlayerProfile, syncNotice?: string) => {
      profileRef.current = nextProfile;
      saveProfile(nextProfile);
      dispatch({ type: 'SET_PROFILE', profile: nextProfile });
      setIsProfileModalOpen(false);
      if (syncNotice) {
        showProfileNotice(syncNotice, 'success');
      }
    },
    [showProfileNotice]
  );

  const handleProfileModalRestore = useCallback(
    (nextProfile: PlayerProfile, syncNotice: string) => {
      profileRef.current = nextProfile;
      saveProfile(nextProfile);
      dispatch({ type: 'SET_PROFILE', profile: nextProfile });
      setIsProfileModalOpen(false);
      showProfileNotice(syncNotice, 'success');
    },
    [showProfileNotice]
  );

  // Start vs Bot (supports 1v1, Duo 2v2, Trio 3v3, Ghost Rival & targeted wrong-question drills)
  const handleStartBot = useCallback(
    async (
      difficulty: BotDifficulty = gameState.botDifficulty,
      mode: BattleMode = gameState.battleMode,
      priorityQuestionIds?: string[],
      customOpponent?: { nickname: string; rankPoints: number; selectedFormasi: Formasi },
      focus: ArenaQuestionFocus = 'all',
      questionSeconds: number = DEFAULT_ARENA_QUESTION_SECONDS
    ) => {
      if (startingBotRef.current) return;
      startingBotRef.current = true;
      setIsStartingBot(true);

      try {
        const bank = await ensureQuestionBank();
        if (bank.length === 0) {
          showProfileNotice('Gagal memuat bank soal untuk duel. Periksa koneksi lalu coba lagi.', 'info');
          startingBotRef.current = false;
          setIsStartingBot(false);
          return;
        }
        const profile = profileRef.current ?? gameState.profile;
        const myUid = getOrCreateUserId();
        const myDevice = detectDevice();
        const myState = { ...createPlayerState(myUid, profile), deviceType: myDevice };
        const botMeta = BOT_DIFFICULTY_INFO[difficulty];
        const botProfile: PlayerProfile = customOpponent
          ? {
              nickname: customOpponent.nickname,
              rankPoints: customOpponent.rankPoints,
              winStreak: 0,
              selectedFormasi: customOpponent.selectedFormasi,
            }
          : {
              nickname: botMeta.label,
              rankPoints: difficulty === 'eselon' ? 850 : difficulty === 'pns' ? 350 : 80,
              winStreak: 0,
              selectedFormasi: botMeta.formasi,
            };
        const botState = createPlayerState('bot', botProfile);
        const myMember: RoomMember = {
          userId: myUid,
          nickname: profile.nickname || 'Pejuang Tamu',
          formasi: profile.selectedFormasi,
          team: 'A',
          maxHp: myState.maxHp,
          deviceType: myDevice,
          isReady: true,
        };
        const rawMembers = buildFilledMembers([myMember], mode, difficulty, true);
        const members = customOpponent
          ? rawMembers.map((m) =>
              m.team === 'B' && m.userId === 'bot-enemy-B-1'
                ? {
                    ...m,
                    nickname: customOpponent.nickname,
                    formasi: customOpponent.selectedFormasi,
                    maxHp: getInitialHp(customOpponent.selectedFormasi),
                  }
                : m
            )
          : rawMembers;
        const resolvedPriorityIds =
          priorityQuestionIds && priorityQuestionIds.length > 0
            ? priorityQuestionIds
            : focus === 'review'
              ? getDueReviewQueueIds({ includeBookmarked: true })
              : undefined;
        const order = shuffleQuestions(bank, resolvedPriorityIds, {
          focus,
          recentIds: loadDuelRecentIds(),
        });
        recordDuelRecentIds(order.map((idx) => bank[idx]?.id).filter((id): id is string => Boolean(id)));
        const safeSeconds = sanitizeArenaQuestionSeconds(questionSeconds);
        myTeamRef.current = 'A';
        myUserIdRef.current = myUid;
        battleModeRef.current = mode;
        arenaFocusRef.current = focus;
        arenaQuestionSecondsRef.current = safeSeconds;
        roomMembersRef.current = members;
        setOpponentEvent(null);
        dispatch({
          type: 'START_BOT',
          myState,
          opponentState: botState,
          questionOrder: order,
          difficulty,
          battleMode: mode,
          arenaFocus: focus,
          questionSeconds: safeSeconds,
          members,
          myUserId: myUid,
        });
      } catch {
        startingBotRef.current = false;
        setIsStartingBot(false);
      }
    },
    [gameState.profile, gameState.botDifficulty, gameState.battleMode, buildFilledMembers, ensureQuestionBank, showProfileNotice]
  );

  const handleChallengeGhost = useCallback(
    (target: { userId: string; nickname: string; rankPoints: number; selectedFormasi: Formasi }) => {
      const calibratedDiff = calibrateBotDifficultyByRp(target.rankPoints);
      showProfileNotice(`Memasuki Arena vs ${target.nickname} (Ghost)`, 'info');
      void handleStartBot(calibratedDiff, '1v1', undefined, {
        nickname: `${target.nickname} (Ghost)`,
        rankPoints: target.rankPoints,
        selectedFormasi: target.selectedFormasi,
      });
    },
    [handleStartBot, showProfileNotice]
  );

  // Create Mabar Room (1v1 / 2v2 / 3v3)
  const handleCreateRoom = useCallback(
    (
      code: string,
      mode: BattleMode,
      focus: ArenaQuestionFocus = 'all',
      questionSeconds: number = DEFAULT_ARENA_QUESTION_SECONDS
    ) => {
      if (creatingRoomRef.current) return;
      if (!supabase || !isSupabaseConfigured) {
        setCreateRoomError('Mode offline: fitur Mabar Online memerlukan koneksi ke server Supabase.');
        return;
      }

      creatingRoomRef.current = true;
      intentionalQuitRef.current = false;
      setIsCreatingRoom(true);
      setCreateRoomError('');
      setJoinRoomError('');

      if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
      if (createTimeoutRef.current) clearTimeout(createTimeoutRef.current);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      channelRef.current?.unsubscribe();
      channelRef.current = null;

      const safeSeconds = sanitizeArenaQuestionSeconds(questionSeconds);
      const profile = profileRef.current ?? gameState.profile;
      const myUid = getOrCreateUserId();
      const myDevice = detectDevice();
      const myState = { ...createPlayerState(myUid, profile), deviceType: myDevice };
      const hostMember: RoomMember = {
        userId: myUid,
        nickname: profile.nickname || 'Host',
        formasi: profile.selectedFormasi,
        team: 'A',
        maxHp: myState.maxHp,
        deviceType: myDevice,
        isReady: false,
      };

      const initialMembers = [hostMember];
      roomMembersRef.current = initialMembers;
      battleModeRef.current = mode;
      arenaFocusRef.current = focus;
      arenaQuestionSecondsRef.current = safeSeconds;
      myTeamRef.current = 'A';
      myUserIdRef.current = myUid;
      void ensureQuestionBank();

      const channel = supabase!.channel(`room-${code}`, {
        config: { presence: { key: myUid } },
      });
      channelRef.current = channel;

      let created = false;
      createTimeoutRef.current = setTimeout(() => {
        if (!created) {
          channel.unsubscribe();
          channelRef.current = null;
          creatingRoomRef.current = false;
          setIsCreatingRoom(false);
          setCreateRoomError('Waktu koneksi habis saat membuat room. Periksa jaringan lalu coba lagi.');
        }
      }, 6000);

      const broadcastRoomState = (nextMembers: RoomMember[], nextSeconds = arenaQuestionSecondsRef.current) => {
        roomMembersRef.current = nextMembers;
        arenaQuestionSecondsRef.current = nextSeconds;
        dispatch({
          type: 'SYNC_ROOM',
          roomCode: code,
          battleMode: mode,
          arenaFocus: focus,
          questionSeconds: nextSeconds,
          members: nextMembers,
          myUserId: myUid,
        });
        channel.send({
          type: 'broadcast',
          event: 'room_state',
          payload: { mode, focus, questionSeconds: nextSeconds, members: nextMembers },
        });
      };

      attachCombatListeners(channel);
      channel
        .on('broadcast', { event: 'guest_join' }, ({ payload }) => {
          if (viewRef.current === 'arena') return;
          const guestUid = String(payload?.userId ?? `guest-${Date.now()}`);
          const guestProfile = payload.profile as PlayerProfile;
          const guestDevice = (payload.deviceType as 'mobile' | 'desktop' | undefined) ?? 'desktop';
          const curr = roomMembersRef.current;
          const teamSize = BATTLE_MODE_INFO[mode].teamSize;
          const existingIdx = curr.findIndex((m) => m.userId === guestUid);

          if (existingIdx >= 0) {
            const next = [...curr];
            next[existingIdx] = {
              ...next[existingIdx],
              nickname: guestProfile.nickname || 'Pejuang',
              formasi: guestProfile.selectedFormasi,
              maxHp: getInitialHp(guestProfile.selectedFormasi),
              deviceType: guestDevice,
            };
            broadcastRoomState(next);
            return;
          }

          const countA = curr.filter((m) => m.team === 'A').length;
          const countB = curr.filter((m) => m.team === 'B').length;
          if (countA >= teamSize && countB >= teamSize) {
            channel.send({
              type: 'broadcast',
              event: 'room_full',
              payload: { targetUserId: guestUid },
            });
            return;
          }

          const targetTeam: TeamId = countB <= countA && countB < teamSize ? 'B' : 'A';
          const newMember: RoomMember = {
            userId: guestUid,
            nickname: guestProfile.nickname || 'Pejuang',
            formasi: guestProfile.selectedFormasi,
            team: targetTeam,
            maxHp: getInitialHp(guestProfile.selectedFormasi),
            deviceType: guestDevice,
            isReady: false,
          };
          broadcastRoomState([...curr, newMember]);
        })
        .on('broadcast', { event: 'toggle_ready' }, ({ payload }) => {
          const targetUid = String(payload?.userId ?? '');
          const nextReady = Boolean(payload?.isReady);
          const next = roomMembersRef.current.map((m) =>
            m.userId === targetUid ? { ...m, isReady: nextReady } : m
          );
          broadcastRoomState(next);
        })
        .on('broadcast', { event: 'switch_team' }, ({ payload }) => {
          const targetUid = String(payload?.userId ?? '');
          const targetTeam = payload?.targetTeam as TeamId;
          const curr = roomMembersRef.current;
          const teamSize = BATTLE_MODE_INFO[mode].teamSize;
          if (curr.filter((m) => m.team === targetTeam).length >= teamSize) return;
          const next = curr.map((m) => (m.userId === targetUid ? { ...m, team: targetTeam } : m));
          broadcastRoomState(next);
        })
        .on('broadcast', { event: 'leave_room' }, ({ payload }) => {
          const leftUid = String(payload?.userId ?? '');
          const next = roomMembersRef.current.filter((m) => m.userId !== leftUid);
          broadcastRoomState(next);
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            created = true;
            if (createTimeoutRef.current) {
              clearTimeout(createTimeoutRef.current);
              createTimeoutRef.current = null;
            }
            creatingRoomRef.current = false;
            setIsCreatingRoom(false);
            setOpponentEvent(null);
            dispatch({
              type: 'CREATE_ROOM',
              roomCode: code,
              myState,
              battleMode: mode,
              arenaFocus: focus,
              questionSeconds: safeSeconds,
              members: initialMembers,
              myUserId: myUid,
            });
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            if (created && !intentionalQuitRef.current && viewRef.current === 'arena') {
              subscribeArenaReconnectChannel(code);
              return;
            }
            if (!created && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
              created = true;
              if (createTimeoutRef.current) {
                clearTimeout(createTimeoutRef.current);
                createTimeoutRef.current = null;
              }
              channel.unsubscribe();
              channelRef.current = null;
              creatingRoomRef.current = false;
              setIsCreatingRoom(false);
              setCreateRoomError('Gagal terhubung ke server room. Silakan coba lagi.');
            }
          }
        });
    },
    [gameState.profile, attachCombatListeners, ensureQuestionBank, subscribeArenaReconnectChannel]
  );

  // Host switches own team, toggles ready/cancel-ready, or adjusts room timer
  const handleSwitchTeam = useCallback(
    (targetTeam: TeamId) => {
      const uid = myUserIdRef.current;
      if (gameState.isRoomHost) {
        const mode = battleModeRef.current;
        const teamSize = BATTLE_MODE_INFO[mode].teamSize;
        const curr = roomMembersRef.current;
        if (curr.filter((m) => m.team === targetTeam).length >= teamSize) return;
        const next = curr.map((m) => (m.userId === uid ? { ...m, team: targetTeam } : m));
        roomMembersRef.current = next;
        myTeamRef.current = targetTeam;
        dispatch({
          type: 'SYNC_ROOM',
          roomCode: gameState.roomCode,
          battleMode: mode,
          arenaFocus: arenaFocusRef.current,
          questionSeconds: arenaQuestionSecondsRef.current,
          members: next,
          myUserId: uid,
        });
        channelRef.current?.send({
          type: 'broadcast',
          event: 'room_state',
          payload: {
            mode,
            focus: arenaFocusRef.current,
            questionSeconds: arenaQuestionSecondsRef.current,
            members: next,
          },
        });
      } else {
        channelRef.current?.send({
          type: 'broadcast',
          event: 'switch_team',
          payload: { userId: uid, targetTeam },
        });
      }
    },
    [gameState.isRoomHost, gameState.roomCode]
  );

  const handleToggleRoomReady = useCallback(() => {
    const uid = myUserIdRef.current;
    const { members: nextMembers, nextReady } = toggleMemberReady(roomMembersRef.current, uid);
    roomMembersRef.current = nextMembers;

    dispatch({
      type: 'SYNC_ROOM',
      roomCode: gameState.roomCode,
      battleMode: battleModeRef.current,
      arenaFocus: arenaFocusRef.current,
      questionSeconds: arenaQuestionSecondsRef.current,
      members: nextMembers,
      myUserId: uid,
    });

    if (gameState.isRoomHost) {
      channelRef.current?.send({
        type: 'broadcast',
        event: 'room_state',
        payload: {
          mode: battleModeRef.current,
          focus: arenaFocusRef.current,
          questionSeconds: arenaQuestionSecondsRef.current,
          members: nextMembers,
        },
      });
    } else {
      channelRef.current?.send({
        type: 'broadcast',
        event: 'toggle_ready',
        payload: { userId: uid, isReady: nextReady },
      });
    }
  }, [gameState.isRoomHost, gameState.roomCode]);

  const handleChangeRoomQuestionSeconds = useCallback(
    (seconds: number) => {
      if (!gameState.isRoomHost) return;
      const safe = sanitizeArenaQuestionSeconds(seconds);
      arenaQuestionSecondsRef.current = safe;
      const uid = myUserIdRef.current;
      dispatch({
        type: 'SYNC_ROOM',
        roomCode: gameState.roomCode,
        battleMode: battleModeRef.current,
        arenaFocus: arenaFocusRef.current,
        questionSeconds: safe,
        members: roomMembersRef.current,
        myUserId: uid,
      });
      channelRef.current?.send({
        type: 'broadcast',
        event: 'room_state',
        payload: {
          mode: battleModeRef.current,
          focus: arenaFocusRef.current,
          questionSeconds: safe,
          members: roomMembersRef.current,
        },
      });
    },
    [gameState.isRoomHost, gameState.roomCode]
  );

  const handleStartRoomMatch = useCallback(
    async (fillWithBots: boolean) => {
      const bank = await ensureQuestionBank();
      if (bank.length === 0) {
        showProfileNotice('Gagal memuat bank soal untuk memulai duel.', 'info');
        return;
      }
      const mode = battleModeRef.current;
      const focus = arenaFocusRef.current;
      const qSeconds = arenaQuestionSecondsRef.current;
      const finalMembers = buildFilledMembers(roomMembersRef.current, mode, gameState.botDifficulty, fillWithBots);
      const priorityIds = focus === 'review' ? getDueReviewQueueIds({ includeBookmarked: true }) : undefined;
      const order = shuffleQuestions(bank, priorityIds, {
        focus,
        recentIds: loadDuelRecentIds(),
      });
      recordDuelRecentIds(order.map((idx) => bank[idx]?.id).filter((id): id is string => Boolean(id)));
      const uid = myUserIdRef.current;
      const me = finalMembers.find((m) => m.userId === uid);
      const myTeam: TeamId = me?.team ?? 'A';
      const firstEnemy = finalMembers.find((m) => m.team !== myTeam) ?? finalMembers[0];

      const oppProfile: PlayerProfile = {
        nickname: firstEnemy?.nickname ?? 'Lawan',
        rankPoints: 0,
        winStreak: 0,
        selectedFormasi: firstEnemy?.formasi ?? 'umum',
      };
      const oppState = {
        ...createPlayerState(firstEnemy?.userId ?? 'opp', oppProfile),
        deviceType: firstEnemy?.deviceType,
      };

      const teamMaxA = finalMembers.filter((m) => m.team === 'A').reduce((sum, m) => sum + m.maxHp, 0) || 100;
      const teamMaxB = finalMembers.filter((m) => m.team === 'B').reduce((sum, m) => sum + m.maxHp, 0) || 100;
      const initialSnap: ArenaMatchSnapshot = {
        roomCode: gameState.roomCode,
        hostUserId: uid,
        mode,
        focus,
        questionSeconds: qSeconds,
        members: finalMembers,
        questionOrder: order,
        teamHp: { A: teamMaxA, B: teamMaxB },
        teamMaxHp: { A: teamMaxA, B: teamMaxB },
        currentQIndex: 0,
        timeLeft: qSeconds,
        updatedAt: Date.now(),
      };
      activeMatchSnapshotRef.current = initialSnap;
      intentionalQuitRef.current = false;
      saveActiveMabarSession(initialSnap);
      setResumableMabar(initialSnap);

      myTeamRef.current = myTeam;
      roomMembersRef.current = finalMembers;
      channelRef.current?.send({
        type: 'broadcast',
        event: 'game_start',
        payload: {
          mode,
          focus,
          questionSeconds: qSeconds,
          members: finalMembers,
          questionOrder: order,
          hostUserId: uid,
        },
      });

      dispatch({
        type: 'START_ROOM_ARENA',
        battleMode: mode,
        arenaFocus: focus,
        questionSeconds: qSeconds,
        members: finalMembers,
        myTeam,
        myState: gameState.myState,
        opponentState: oppState,
        questionOrder: order,
        isHost: true,
        roomCode: gameState.roomCode,
        myUserId: uid,
        initialHydration: null,
      });
    },
    [buildFilledMembers, ensureQuestionBank, gameState.botDifficulty, gameState.myState, gameState.roomCode, showProfileNotice]
  );

  const handleArenaMatchStateChange = useCallback(
    (progress: { myHp: number; opponentHp: number; currentQIndex: number; timeLeft: number }) => {
      const curr = activeMatchSnapshotRef.current;
      if (!curr || isBotRef.current) return;
      const myTeam = myTeamRef.current;
      const oppTeam: TeamId = myTeam === 'A' ? 'B' : 'A';
      const now = Date.now();
      const prevMyHp = curr.teamHp[myTeam];
      const prevOppHp = curr.teamHp[oppTeam];
      const hpOrRoundChanged =
        prevMyHp !== progress.myHp ||
        prevOppHp !== progress.opponentHp ||
        curr.currentQIndex !== progress.currentQIndex;

      const updated: ArenaMatchSnapshot = {
        ...curr,
        teamHp: {
          ...curr.teamHp,
          [myTeam]: progress.myHp,
          [oppTeam]: progress.opponentHp,
        } as { A: number; B: number },
        currentQIndex: progress.currentQIndex,
        timeLeft: progress.timeLeft,
        updatedAt: now,
      };
      activeMatchSnapshotRef.current = updated;

      if (hpOrRoundChanged || now - lastSavedSessionAtRef.current >= 3500) {
        lastSavedSessionAtRef.current = now;
        saveActiveMabarSession(updated);
      }
    },
    []
  );

  const handleArenaRequestResync = useCallback(() => {
    if (!channelRef.current || isBotRef.current || viewRef.current !== 'arena') return;
    channelRef.current.send({
      type: 'broadcast',
      event: 'match_resync_request',
      payload: {
        userId: myUserIdRef.current,
        nickname: profileRef.current?.nickname || '',
      },
    });
  }, []);

  // Broadcast from arena
  const handleBroadcast = useCallback((type: string, payload: Record<string, unknown>) => {
    if (!channelRef.current) return;
    channelRef.current.send({
      type: 'broadcast',
      event: type,
      payload,
    });
  }, []);

  // Game end handler
  const handleGameEnd = useCallback((
    won: boolean,
    myHp: number,
    opponentHp: number,
    stats?: DuelStats,
    myMaxHp?: number,
    opponentMaxHp?: number
  ) => {
    const profile = profileRef.current ?? gameState.profile;
    const botReward = BOT_DIFFICULTY_INFO[gameState.botDifficulty].rewardRp;
    const pointsChange = gameState.isBot
      ? (won ? botReward : 0)
      : calculateRankPointsChange(won, profile.winStreak);
    const newRankPoints = Math.max(0, profile.rankPoints + pointsChange);
    const newWinStreak = gameState.isBot
      ? profile.winStreak
      : (won ? profile.winStreak + 1 : 0);

    const updated: PlayerProfile = {
      ...profile,
      rankPoints: newRankPoints,
      winStreak: newWinStreak,
    };
    profileRef.current = updated;
    saveProfile(updated);
    dispatch({ type: 'SET_PROFILE', profile: updated });
    recordDailyMatch({
      won,
      correctCount: stats?.correctCount ?? 0,
      totalAnswered: stats?.answerHistory?.length ?? ((stats?.correctCount ?? 0) + (stats?.wrongCount ?? 0)),
    });
    recordReviewEntriesToHistory(buildDuelReviewEntries(stats));

    intentionalQuitRef.current = true;
    activeMatchSnapshotRef.current = null;
    saveActiveMabarSession(null);
    setResumableMabar(null);
    dispatch({ type: 'GAME_END', won, myHp, opponentHp, myMaxHp, opponentMaxHp, pointsChange, newRankPoints, stats });

    // Sinkronkan ke server API secara otoritatif
    if (updated.nickname.trim()) {
      const answerProof = stats?.answerHistory?.map((h) => ({
        questionId: h.question.id,
        chosen: h.chosen,
      }));
      void recordArenaMatchServer({
        nickname: updated.nickname,
        selectedFormasi: updated.selectedFormasi,
        isBot: gameState.isBot,
        botDifficulty: gameState.botDifficulty,
        battleMode: gameState.battleMode,
        won,
        answerProof,
      }).then((serverRes) => {
        if (
          serverRes?.persisted &&
          serverRes.applied &&
          typeof serverRes.rankPoints === 'number' &&
          typeof serverRes.winStreak === 'number'
        ) {
          const base = profileRef.current ?? updated;
          if (base.rankPoints !== serverRes.rankPoints || base.winStreak !== serverRes.winStreak) {
            const synced: PlayerProfile = {
              ...base,
              rankPoints: serverRes.rankPoints,
              winStreak: serverRes.winStreak,
            };
            profileRef.current = synced;
            saveProfile(synced);
            dispatch({ type: 'SET_PROFILE', profile: synced });
          }
        }
      });
    }
  }, [gameState.profile, gameState.isBot, gameState.botDifficulty, gameState.battleMode]);

  // BGM track synchronization across menus vs quiet exam views (Arena manages its own combat/intense track)
  useEffect(() => {
    if (gameState.view === 'arena') return;
    const lobbyViews: View[] = [
      'menu',
      'study',
      'lobby',
      'waiting',
      'guide',
      'leaderboard',
      'tryout-menu',
      'tryout-room',
    ];
    setBgmTrack(lobbyViews.includes(gameState.view) ? 'lobby' : 'none');
  }, [gameState.view]);

  // Preload question bank on demand when entering views that consume full soal pool
  useEffect(() => {
    if (
      gameState.view !== 'study' &&
      gameState.view !== 'lobby' &&
      gameState.view !== 'tryout-room' &&
      gameState.view !== 'arena'
    ) {
      return;
    }
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void ensureQuestionBank();
      }
    });
    return () => {
      active = false;
    };
  }, [gameState.view, ensureQuestionBank]);

  // Reset bot/quick-match starting locks once arena opens or view changes away from lobby
  useEffect(() => {
    if (gameState.view !== 'lobby') {
      startingBotRef.current = false;
      quickMatchLockRef.current = false;
      Promise.resolve().then(() => {
        setIsStartingBot(false);
        setIsQuickMatching(false);
      });
    }
  }, [gameState.view]);

  // Cleanup channel and pending timers on unmount
  useEffect(() => {
    return () => {
      if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
      if (createTimeoutRef.current) clearTimeout(createTimeoutRef.current);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (resyncTimerRef.current) clearTimeout(resyncTimerRef.current);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      channelRef.current?.unsubscribe();
      setBgmTrack('none');
    };
  }, []);

  // ── Quick Match (1-tap join open room or calibrated bot) ──
  const handleQuickMatch = useCallback(
    async (
      mode: BattleMode = '1v1',
      focus: ArenaQuestionFocus = 'all',
      questionSeconds: number = DEFAULT_ARENA_QUESTION_SECONDS
    ) => {
      if (quickMatchLockRef.current || startingBotRef.current || joiningRoomRef.current) return;
      quickMatchLockRef.current = true;
      setIsQuickMatching(true);

      try {
        const currentProfile = profileRef.current ?? gameState.profile;
        const myUid = getOrCreateUserId();
        if (supabase && isSupabaseConfigured && currentProfile.nickname.trim()) {
          const openRoom = await findOpenArenaRoomForQuickMatch(mode, myUid);
          if (openRoom) {
            setIsQuickMatching(false);
            quickMatchLockRef.current = false;
            handleJoinRoom(openRoom.roomCode);
            return;
          }
        }
        const calibratedDiff = calibrateBotDifficultyByRp(currentProfile.rankPoints);
        showProfileNotice(
          `Room kosong — langsung tanding vs ${BOT_DIFFICULTY_INFO[calibratedDiff].label}!`,
          'info'
        );
        await handleStartBot(calibratedDiff, mode, undefined, undefined, focus, questionSeconds);
      } finally {
        quickMatchLockRef.current = false;
        setIsQuickMatching(false);
      }
    },
    [gameState.profile, handleJoinRoom, handleStartBot, showProfileNotice]
  );

  // ── Tryout handlers ──
  const handleStartTryout = useCallback(
    async (modeArg?: TryoutMode, focusCluster: TryoutFocusCluster = 'all', akbarEdition?: string) => {
      if (startingTryoutRef.current) return;
      startingTryoutRef.current = true;
      setIsStartingTryout(true);
      setStartTryoutError('');
      clearTryoutAutosave();
      setActiveTryoutAutosave(null);
      activeAkbarEditionRef.current = akbarEdition ?? null;

      const targetMode: TryoutMode = akbarEdition
        ? 'full'
        : modeArg ?? gameState.tryoutResult?.mode ?? gameState.tryoutMode ?? 'full';

      try {
        const userId = getOrCreateUserId();

        // Ambil soal dari server API sesuai kisi-kisi BKN, fokus subtopik, atau seed edisi Akbar mingguan
        let selected = await startTryoutExamFromServer(userId, targetMode, focusCluster, akbarEdition);
        if (!selected || selected.length === 0) {
          const bank = await ensureQuestionBank();
          if (bank.length > 0) {
            selected = akbarEdition
              ? selectAkbarExamQuestions(toTryoutQuestions(bank), akbarEdition)
              : selectQuestionsLocal(toTryoutQuestions(bank), userId, targetMode, focusCluster);
          }
        }
        if (!selected || selected.length === 0) {
          setStartTryoutError('Bank soal tryout belum tersedia. Silakan coba lagi.');
          return;
        }
        dispatch({ type: 'START_TRYOUT', questions: selected, mode: targetMode });
      } catch {
        setStartTryoutError('Gagal menyiapkan tryout. Periksa koneksi lalu coba lagi.');
      } finally {
        startingTryoutRef.current = false;
        setIsStartingTryout(false);
      }
    },
    [ensureQuestionBank, gameState.tryoutMode, gameState.tryoutResult?.mode]
  );

  const handleResumeTryout = useCallback((autosave: TryoutAutosave) => {
    setActiveTryoutAutosave(autosave);
    dispatch({ type: 'START_TRYOUT', questions: autosave.questions, mode: autosave.mode ?? 'full' });
  }, []);

  const handleOpenHistoryReview = useCallback(
    async (sesi: TryoutSesiRingkas) => {
      const bank = await ensureQuestionBank();
      const currentProfile = profileRef.current ?? gameState.profile;
      if (bank.length === 0) {
        showProfileNotice('Gagal memuat bank soal untuk bedah riwayat tryout.', 'info');
        return;
      }
      const rebuilt = reconstructTryoutResultFromSesi(
        sesi,
        toTryoutQuestions(bank),
        currentProfile.nickname || 'Pejuang',
        currentProfile.selectedFormasi
      );
      if (!rebuilt) {
        showProfileNotice('Detail soal sesi ini belum tersedia untuk dibedah ulang.', 'info');
        return;
      }
      dispatch({ type: 'OPEN_HISTORY_REVIEW', result: rebuilt });
    },
    [ensureQuestionBank, gameState.profile, showProfileNotice]
  );

  const handleTryoutFinish = useCallback(async (result: TryoutResult) => {
    const activeFormasi = profileRef.current?.selectedFormasi ?? result.formasi ?? 'umum';
    const finalized = await saveSesiToDB(result, activeFormasi); // skor otoritatif & pembahasan dihidrasi dari server
    if (activeAkbarEditionRef.current) {
      recordAkbarParticipation(activeAkbarEditionRef.current, finalized);
      activeAkbarEditionRef.current = null;
    }
    recordDailyTryout({
      correctCount: finalized.totalBenar,
      totalAnswered: finalized.totalBenar + finalized.totalSalah,
    });
    recordReviewEntriesToHistory(buildTryoutReviewEntries(finalized));
    dispatch({ type: 'TRYOUT_FINISH', result: finalized });
  }, []);

  const handleStartRoomExam = useCallback((
    questions: TryoutQuestion[],
    code: string,
    channel: RealtimeChannel,
    userId: string,
    isHost: boolean,
    participants: TryoutParticipant[],
    startedAtMs?: number
  ) => {
    dispatch({
      type: 'START_TRYOUT_ROOM_EXAM',
      questions,
      channel,
      roomCode: code,
      userId,
      isHost,
      participants,
      startedAtMs,
    });
  }, []);

  const handleRoomFinish = useCallback(async (result: TryoutResult, participants: TryoutParticipant[]) => {
    const activeFormasi = profileRef.current?.selectedFormasi ?? result.formasi ?? 'umum';
    const finalized = await saveSesiToDB(result, activeFormasi);
    recordDailyTryout({
      correctCount: finalized.totalBenar,
      totalAnswered: finalized.totalBenar + finalized.totalSalah,
    });
    recordReviewEntriesToHistory(buildTryoutReviewEntries(finalized));
    const syncedParticipants = participants.map((p) =>
      p.result?.sessionId === finalized.sessionId ? { ...p, result: finalized } : p
    );
    dispatch({ type: 'TRYOUT_ROOM_FINISH', result: finalized, participants: syncedParticipants });
  }, []);

  const {
    view, profile, questionOrder, myState, opponentState, isBot, botDifficulty,
    battleMode, arenaFocus, arenaQuestionSeconds, myTeam, myUserId, isRoomHost, roomMembers,
    roomCode, isSabotaged, resultData,
    tryoutMode, tryoutQuestions, tryoutResult, tryoutReviewReturnView,
    tryoutRoomChannel, tryoutRoomUserId, tryoutRoomIsHost, tryoutRoomParticipants, tryoutRoomStartedAtMs,
  } = gameState;

  /** Navigate dari shell nav */
  const handleShellNavigate = (target: View) => {
    if (joinTimeoutRef.current) {
      clearTimeout(joinTimeoutRef.current);
      joinTimeoutRef.current = null;
    }
    if (createTimeoutRef.current) {
      clearTimeout(createTimeoutRef.current);
      createTimeoutRef.current = null;
    }
    joiningRoomRef.current = false;
    creatingRoomRef.current = false;
    setIsJoiningRoom(false);
    setIsCreatingRoom(false);
    setJoinRoomError('');
    setCreateRoomError('');
    setStartTryoutError('');
    dispatch({ type: 'GOTO', view: target });
  };

  /** Konten utama berdasarkan view aktif */
  function renderContent() {
    // ── Main Menu ──
    if (view === 'menu') {
      return (
        <PageTransition key="menu">
          <MainMenu
            profile={profile}
            onPlay={() => dispatch({ type: 'GOTO', view: 'lobby' })}
            onOpenProfile={() => setIsProfileModalOpen(true)}
            onStudy={() => dispatch({ type: 'GOTO', view: 'study' })}
            onGuide={() => dispatch({ type: 'GOTO', view: 'guide' })}
            onLeaderboard={() => dispatch({ type: 'GOTO', view: 'leaderboard' })}
            onTryout={() => dispatch({ type: 'GOTO', view: 'tryout-menu' })}
            onPhotobooth={() => dispatch({ type: 'GOTO', view: 'photobooth-wall' })}
            onClaimMission={(missionId, rewardRp) => {
              const current = profileRef.current ?? gameState.profile;
              const updated = { ...current, rankPoints: current.rankPoints + rewardRp };
              profileRef.current = updated;
              saveProfile(updated);
              dispatch({ type: 'SET_PROFILE', profile: updated });
              if (updated.nickname.trim()) {
                void claimDailyMissionServer({
                  nickname: updated.nickname,
                  selectedFormasi: updated.selectedFormasi,
                  missionId,
                }).then((serverRes) => {
                  if (serverRes?.persisted && typeof serverRes.rankPoints === 'number') {
                    const base = profileRef.current ?? updated;
                    if (base.rankPoints !== serverRes.rankPoints) {
                      const synced = { ...base, rankPoints: serverRes.rankPoints };
                      profileRef.current = synced;
                      saveProfile(synced);
                      dispatch({ type: 'SET_PROFILE', profile: synced });
                    }
                  }
                });
              } else {
                upsertArenaLeaderboard(updated);
              }
            }}
          />
        </PageTransition>
      );
    }

    // ── Ruang Belajar SKD ──
    if (view === 'study') {
      if (questionBank.length === 0) {
        return (
          <PageTransition key="study-loading">
            <QuestionBankGate
              isLoading={isLoadingQuestions}
              error={questionsLoadError}
              title="Menyiapkan Ruang Belajar SKD…"
              onRetry={() => void ensureQuestionBank()}
              onBack={() => dispatch({ type: 'GOTO', view: 'menu' })}
            />
          </PageTransition>
        );
      }
      return (
        <PageTransition key="study">
          <StudySpaceView
            key={`${studyDeepLink?.module ?? 'dir'}-${studyDeepLink?.materi ?? ''}`}
            questions={questionBank}
            initialModuleSlug={studyDeepLink?.module}
            initialMateriId={studyDeepLink?.materi}
            selectedFormasi={profile.selectedFormasi}
            nickname={profile.nickname}
            onBack={() => {
              setStudyDeepLink(null);
              dispatch({ type: 'GOTO', view: 'menu' });
            }}
            onPracticeInDuel={(ids) => handleStartBot(botDifficulty, '1v1', ids)}
          />
        </PageTransition>
      );
    }

    // ── Tryout Menu ──
    if (view === 'tryout-menu') {
      return (
        <PageTransition key="tryout-menu">
          <TryoutMenuView
            profile={profile}
            onStartSolo={(mode, focusCluster) => handleStartTryout(mode, focusCluster)}
            onStartAkbar={(editionKey) => handleStartTryout('full', 'all', editionKey)}
            onResumeSolo={handleResumeTryout}
            onOpenHistoryReview={handleOpenHistoryReview}
            onStartRoom={() => dispatch({ type: 'GOTO', view: 'tryout-room' })}
            onBack={() => dispatch({ type: 'GOTO', view: 'menu' })}
            isStartingSolo={isStartingTryout}
            startError={startTryoutError}
            onClearStartError={() => setStartTryoutError('')}
          />
        </PageTransition>
      );
    }

    // ── Tryout Room Lobby ──
    if (view === 'tryout-room') {
      if (allTryoutQuestions.length === 0) {
        return (
          <PageTransition key="tryout-room-loading">
            <QuestionBankGate
              isLoading={isLoadingQuestions}
              error={questionsLoadError}
              title="Menyiapkan Bank Soal Tryout Bareng…"
              onRetry={() => void ensureQuestionBank()}
              onBack={() => dispatch({ type: 'GOTO', view: 'tryout-menu' })}
            />
          </PageTransition>
        );
      }
      return (
        <PageTransition key="tryout-room">
          <TryoutRoomLobby
            nickname={profile.nickname || 'Pejuang'}
            allQuestions={allTryoutQuestions}
            onStartExam={handleStartRoomExam}
            onBack={() => dispatch({ type: 'GOTO', view: 'tryout-menu' })}
          />
        </PageTransition>
      );
    }

    // ── Tryout Room Exam ──
    if (view === 'tryout-room-exam' && tryoutQuestions.length > 0 && tryoutRoomChannel) {
      return (
        <PageTransition key="tryout-room-exam">
          <TryoutRoomExamView
            questions={tryoutQuestions}
            nickname={profile.nickname || 'Pejuang'}
            userId={tryoutRoomUserId}
            isHost={tryoutRoomIsHost}
            channel={tryoutRoomChannel}
            initialParticipants={tryoutRoomParticipants}
            startedAtMs={tryoutRoomStartedAtMs}
            onFinish={handleRoomFinish}
            onExit={() => dispatch({ type: 'GOTO', view: 'tryout-menu' })}
          />
        </PageTransition>
      );
    }

    // ── Tryout Room Result ──
    if (view === 'tryout-room-result' && tryoutResult) {
      return (
        <PageTransition key="tryout-room-result">
          <TryoutRoomResult
            participants={tryoutRoomParticipants}
            myUserId={tryoutRoomUserId}
            onBackToMenu={() => dispatch({ type: 'GOTO', view: 'tryout-menu' })}
            onViewMyReview={() => dispatch({ type: 'GOTO', view: 'tryout-review' })}
            onPlayAgain={() => dispatch({ type: 'GOTO', view: 'tryout-room' })}
          />
        </PageTransition>
      );
    }

    // ── Tryout Exam ──
    if (view === 'tryout-exam' && tryoutQuestions.length > 0) {
      return (
        <PageTransition key="tryout-exam">
          <TryoutExamView
            questions={tryoutQuestions}
            nickname={profile.nickname || 'Pejuang'}
            mode={tryoutMode}
            formasi={profile.selectedFormasi}
            initialAutosave={activeTryoutAutosave}
            onFinish={handleTryoutFinish}
            onExit={() => {
              setActiveTryoutAutosave(null);
              dispatch({ type: 'GOTO', view: 'tryout-menu' });
            }}
          />
        </PageTransition>
      );
    }

    // ── Tryout Result ──
    if (view === 'tryout-result' && tryoutResult) {
      return (
        <PageTransition key="tryout-result">
          <TryoutResultView
            result={tryoutResult}
            onUlang={() => handleStartTryout(tryoutResult.mode ?? tryoutMode)}
            onPembahasan={() => dispatch({ type: 'GOTO', view: 'tryout-review' })}
            onBackToMenu={() => dispatch({ type: 'GOTO', view: 'tryout-menu' })}
            onPracticeWeakTopic={async (pilar) => {
              await ensureQuestionBank();
              setStudyDeepLink({ module: pilar.toLowerCase() });
              dispatch({ type: 'GOTO', view: 'study' });
            }}
            isStartingSolo={isStartingTryout}
            startError={startTryoutError}
          />
        </PageTransition>
      );
    }

    // ── Tryout Review ──
    if (view === 'tryout-review' && tryoutResult) {
      return (
        <PageTransition key="tryout-review">
          <TryoutReviewView
            result={tryoutResult}
            onBack={() => dispatch({ type: 'GOTO', view: tryoutReviewReturnView })}
            onPracticeQuestions={(ids) => handleStartBot(botDifficulty, '1v1', ids)}
          />
        </PageTransition>
      );
    }

    // ── Guide ──
    if (view === 'guide') {
      return (
        <PageTransition key="guide">
          <GuideView onBack={() => dispatch({ type: 'GOTO', view: 'menu' })} />
        </PageTransition>
      );
    }

    // ── Leaderboard ──
    if (view === 'leaderboard') {
      return (
        <PageTransition key="leaderboard">
          <LeaderboardView
            currentProfile={profile}
            onOpenProfile={() => setIsProfileModalOpen(true)}
            onChallengeGhost={handleChallengeGhost}
            onBack={() => dispatch({ type: 'GOTO', view: 'menu' })}
          />
        </PageTransition>
      );
    }

    if (view === 'lobby') {
      return (
        <PageTransition key="lobby">
          <LobbyView
            profile={profile}
            onProfileChange={handleProfileChange}
            onOpenProfile={() => setIsProfileModalOpen(true)}
            onStartBot={(diff, mode, focus, qSeconds) =>
              void handleStartBot(diff, mode, undefined, undefined, focus, qSeconds)
            }
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onQuickMatch={handleQuickMatch}
            onBack={() => dispatch({ type: 'GOTO', view: 'menu' })}
            isCreatingRoom={isCreatingRoom}
            createRoomError={createRoomError}
            onClearCreateError={() => setCreateRoomError('')}
            isJoiningRoom={isJoiningRoom}
            joinRoomError={joinRoomError}
            onClearJoinError={() => setJoinRoomError('')}
            isStartingBot={isStartingBot}
            isQuickMatching={isQuickMatching}
            initialBotDifficulty={botDifficulty}
            initialBattleMode={battleMode}
            initialFocus={arenaFocus}
            initialQuestionSeconds={arenaQuestionSeconds}
            initialJoinCode={invitedRoomCode}
            resumableMabarSession={resumableMabar}
            onDismissResumableMabar={() => {
              activeMatchSnapshotRef.current = null;
              saveActiveMabarSession(null);
              setResumableMabar(null);
            }}
          />
        </PageTransition>
      );
    }

    if (view === 'waiting') {
      return (
        <PageTransition key="waiting">
          <WaitingRoom
            roomCode={roomCode}
            battleMode={battleMode}
            arenaFocus={arenaFocus}
            questionSeconds={arenaQuestionSeconds}
            members={roomMembers}
            myUserId={myUserId}
            isHost={isRoomHost}
            onSwitchTeam={handleSwitchTeam}
            onToggleReady={handleToggleRoomReady}
            onChangeQuestionSeconds={handleChangeRoomQuestionSeconds}
            onStartMatch={handleStartRoomMatch}
            onCancel={() => {
              channelRef.current?.send({
                type: 'broadcast',
                event: 'leave_room',
                payload: { userId: myUserId },
              });
              channelRef.current?.unsubscribe();
              channelRef.current = null;
              dispatch({ type: 'GOTO', view: 'lobby' });
            }}
          />
        </PageTransition>
      );
    }

    if (view === 'arena') {
      if (questionBank.length === 0) {
        return (
          <PageTransition key="arena-loading">
            <QuestionBankGate
              isLoading={isLoadingQuestions}
              error={questionsLoadError}
              title="Menyiapkan Soal Arena Duel…"
              onRetry={() => void ensureQuestionBank()}
              onBack={() => dispatch({ type: 'BACK_TO_LOBBY' })}
            />
          </PageTransition>
        );
      }
      const myTeamMembers = roomMembers.filter((m) => m.team === myTeam);
      const oppTeamMembers = roomMembers.filter((m) => m.team !== myTeam);
      return (
        <PageTransition key="arena">
          <ArenaView
            questions={questionBank}
            questionOrder={questionOrder}
            myState={myState}
            opponentState={opponentState}
            isBot={isBot}
            botDifficulty={botDifficulty}
            battleMode={battleMode}
            arenaFocus={arenaFocus}
            questionSeconds={arenaQuestionSeconds}
            myTeam={myTeam}
            myUserId={myUserId}
            isHost={isRoomHost}
            myTeamMembers={myTeamMembers}
            oppTeamMembers={oppTeamMembers}
            opponentEvent={opponentEvent}
            onGameEnd={handleGameEnd}
            onQuit={() => {
              intentionalQuitRef.current = true;
              activeMatchSnapshotRef.current = null;
              saveActiveMabarSession(null);
              setResumableMabar(null);
              if (!isBot && channelRef.current) {
                channelRef.current.send({
                  type: 'broadcast',
                  event: 'opponent_quit',
                  payload: { senderTeam: myTeam, attackerName: profile.nickname || 'Pemain' },
                });
              }
              channelRef.current?.unsubscribe();
              channelRef.current = null;
              dispatch({ type: 'BACK_TO_LOBBY' });
            }}
            broadcastEvent={handleBroadcast}
            isSabotaged={isSabotaged}
            onSabotageCleared={() => dispatch({ type: 'SET_SABOTAGED', value: false })}
            initialMatchHydration={gameState.arenaHydration}
            onMatchStateChange={handleArenaMatchStateChange}
            onRequestResync={handleArenaRequestResync}
          />
        </PageTransition>
      );
    }

    if (view === 'result' && resultData) {
      return (
        <PageTransition key="result">
          <ResultView
            won={resultData.won}
            myHp={resultData.myHp}
            opponentHp={resultData.opponentHp}
            myMaxHp={resultData.myMaxHp}
            opponentMaxHp={resultData.opponentMaxHp}
            pointsChange={resultData.pointsChange}
            newRankPoints={resultData.newRankPoints}
            nickname={profile.nickname || 'Pejuang'}
            stats={resultData.stats}
            onPlayAgain={() =>
              isBot
                ? handleStartBot(botDifficulty, battleMode, undefined, undefined, arenaFocus, arenaQuestionSeconds)
                : dispatch({ type: 'BACK_TO_LOBBY' })
            }
            onPracticeQuestions={(ids) => handleStartBot(botDifficulty, '1v1', ids)}
            onBackToLobby={() => dispatch({ type: 'GOTO', view: 'menu' })}
          />
        </PageTransition>
      );
    }

    // ── Photobooth Camera ──
    if (view === 'photobooth') {
      return (
        <PageTransition key="photobooth">
          <PhotoboothView
            nickname={profile.nickname || 'Pejuang'}
            onGoWall={() => dispatch({ type: 'GOTO', view: 'photobooth-wall' })}
            onBack={() => dispatch({ type: 'GOTO', view: 'menu' })}
          />
        </PageTransition>
      );
    }

    // ── Photobooth Wall ──
    if (view === 'photobooth-wall') {
      return (
        <PageTransition key="photobooth-wall">
          <PhotoboothWall
            nickname={profile.nickname || 'Pejuang'}
            onGoPhotobooth={() => dispatch({ type: 'GOTO', view: 'photobooth' })}
            onBack={() => dispatch({ type: 'GOTO', view: 'menu' })}
          />
        </PageTransition>
      );
    }

    return null;
  }

  return (
    <AppShell
      currentView={view}
      profile={profile}
      onNavigate={handleShellNavigate}
      onOpenProfile={() => setIsProfileModalOpen(true)}
    >
      {profileNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] w-[min(92vw,26rem)] rounded-2xl border border-emerald-500/40 bg-[#131c31]/95 px-4 py-2.5 text-xs font-bold text-emerald-200 shadow-2xl backdrop-blur-md flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span className="flex-1">{profileNotice.text}</span>
        </div>
      )}
      {renderContent()}
      {isProfileModalOpen && (
        <ProfileModal
          profile={profile}
          onSave={handleProfileModalSave}
          onRestoreProfile={handleProfileModalRestore}
          onClose={() => setIsProfileModalOpen(false)}
        />
      )}
    </AppShell>
  );
}

/* ── Reusable page fade/slide transition wrapper ── */
function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.22, ease: 'easeInOut' }}
    >
      {children}
    </motion.div>
  );
}

function QuestionBankGate({
  isLoading,
  error,
  title,
  onRetry,
  onBack,
}: {
  isLoading: boolean;
  error: string;
  title: string;
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <div className="min-h-[60dvh] rounded-3xl bg-[#11192c] border border-slate-800 p-6 flex flex-col items-center justify-center text-center gap-3">
      {error && !isLoading ? (
        <>
          <AlertCircle className="w-8 h-8 text-rose-400" />
          <p className="font-display font-black text-base text-white">Gagal Memuat Soal</p>
          <p className="text-xs text-slate-400 max-w-xs">{error}</p>
          <div className="flex items-center gap-2 mt-1">
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 rounded-xl bg-[#18233d] border border-slate-700 text-slate-200 font-display font-extrabold text-xs cursor-pointer"
            >
              Kembali
            </button>
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-xs cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        </>
      ) : (
        <>
          <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
          <p className="font-display font-black text-sm text-white">{title}</p>
          <p className="text-xs text-slate-400">Mengunduh paket bank soal SKD (sekali muat per sesi)…</p>
        </>
      )}
    </div>
  );
}

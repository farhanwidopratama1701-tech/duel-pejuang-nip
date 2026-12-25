import type { RealtimeChannel } from '@supabase/supabase-js';
import { createPlayerState, sanitizeArenaQuestionSeconds } from './gameLogic';
import {
  DEFAULT_ARENA_QUESTION_SECONDS,
  type ArenaQuestionFocus,
  type ArenaMatchHydration,
  type BattleMode,
  type BotDifficulty,
  type PlayerProfile,
  type PlayerState,
  type Question,
  type RoomMember,
  type TeamId,
} from './types';
import type { DuelStats } from '@/components/ArenaView';
import type {
  TryoutMode,
  TryoutParticipant,
  TryoutQuestion,
  TryoutResult,
} from './tryoutTypes';
import { EXAM_DURATION_SECONDS } from './tryoutTypes';

export type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'study-room'
  | 'photobooth' | 'photobooth-wall' | 'arcade' | 'jadwal';

export interface GameState {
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
  tryoutRoomDurationSeconds: number;
}

export type GameAction =
  | { type: 'SET_PROFILE'; profile: PlayerProfile }
  | {
      type: 'START_BOT';
      initialHydration?: ArenaMatchHydration | null;
      myState: PlayerState;
      opponentState: PlayerState;
      questionOrder: number[];
      difficulty: BotDifficulty;
      battleMode: BattleMode;
      arenaFocus?: GameState['arenaFocus'];
      questionSeconds?: number;
      members: RoomMember[];
      myUserId: string;
    }
  | {
      type: 'CREATE_ROOM';
      roomCode: string;
      myState: PlayerState;
      battleMode: BattleMode;
      arenaFocus?: GameState['arenaFocus'];
      questionSeconds?: number;
      members: RoomMember[];
      myUserId: string;
    }
  | {
      type: 'SYNC_ROOM';
      roomCode: string;
      battleMode: BattleMode;
      arenaFocus?: GameState['arenaFocus'];
      questionSeconds?: number;
      members: RoomMember[];
      myState?: PlayerState;
      myUserId: string;
    }
  | {
      type: 'START_ROOM_ARENA';
      battleMode: BattleMode;
      arenaFocus?: GameState['arenaFocus'];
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
  | {
      type: 'GAME_END';
      won: boolean;
      myHp: number;
      opponentHp: number;
      myMaxHp?: number;
      opponentMaxHp?: number;
      pointsChange: number;
      newRankPoints: number;
      stats?: DuelStats;
    }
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
      durationSeconds?: number;
    }
  | { type: 'TRYOUT_ROOM_FINISH'; result: TryoutResult; participants: TryoutParticipant[] };

export function gameReducer(state: GameState, action: GameAction): GameState {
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
          arenaHydration: action.initialHydration ?? null,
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
      const me = action.members.find((member) => member.userId === action.myUserId);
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
      return {
        ...state,
        view: action.view,
        arenaHydration: null,
        resultData: action.view === 'menu' ? null : state.resultData,
        isSabotaged: false,
      };
    case 'START_TRYOUT':
      return {
        ...state,
        view: 'tryout-exam',
        tryoutQuestions: action.questions,
        tryoutMode: action.mode ?? state.tryoutMode,
        tryoutResult: null,
      };
    case 'TRYOUT_FINISH':
      return {
        ...state,
        view: 'tryout-result',
        tryoutResult: action.result,
        tryoutReviewReturnView: 'tryout-result',
      };
    case 'OPEN_HISTORY_REVIEW':
      return {
        ...state,
        view: 'tryout-review',
        tryoutResult: action.result,
        tryoutReviewReturnView: 'tryout-menu',
      };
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
        tryoutRoomDurationSeconds: action.durationSeconds ?? EXAM_DURATION_SECONDS,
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

export const DEFAULT_PROFILE: PlayerProfile = {
  nickname: '',
  rankPoints: 0,
  winStreak: 0,
  selectedFormasi: 'umum',
};

export const INITIAL_GAME_STATE: GameState = {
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
  tryoutRoomDurationSeconds: EXAM_DURATION_SECONDS,
};

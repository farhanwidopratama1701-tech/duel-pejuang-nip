'use client';

import { useReducer, useCallback, useRef, useEffect, useState } from 'react';
import React from 'react';
import { motion } from 'framer-motion';
import {
  loadProfile,
  saveProfile,
  createPlayerState,
  shuffleQuestions,
  calculateRankPointsChange,
  getInitialHp,
  isPlayableQuestion,
  getOrCreateUserId,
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
  RoomMember,
  TeamId,
} from '@/lib/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';
import questionsData from '@/data/questions.json';
import type { TryoutParticipant, TryoutQuestion, TryoutResult } from '@/lib/tryoutTypes';
import { selectQuestionsLocal, clearTryoutAutosave, type TryoutAutosave } from '@/lib/tryoutLogic';
import { selectQuestionsFromDB, saveSesiToDB } from '@/lib/tryoutSupabase';
import { upsertArenaLeaderboard, recordArenaMatchServer, claimDailyMissionServer } from '@/lib/leaderboardSupabase';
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
  myTeam: TeamId;
  myUserId: string;
  isRoomHost: boolean;
  roomMembers: RoomMember[];
  roomCode: string;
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
  tryoutQuestions: TryoutQuestion[];
  tryoutResult: TryoutResult | null;
  tryoutReviewReturnView: 'tryout-result' | 'tryout-room-result';
  tryoutRoomChannel: RealtimeChannel | null;
  tryoutRoomCode: string;
  tryoutRoomUserId: string;
  tryoutRoomIsHost: boolean;
  tryoutRoomParticipants: TryoutParticipant[];
  tryoutRoomStartedAtMs?: number;
}

type GameAction =
  | { type: 'SET_PROFILE'; profile: PlayerProfile }
  | { type: 'START_BOT'; myState: PlayerState; opponentState: PlayerState; questionOrder: number[]; difficulty: BotDifficulty; battleMode: BattleMode; members: RoomMember[]; myUserId: string }
  | { type: 'CREATE_ROOM'; roomCode: string; myState: PlayerState; battleMode: BattleMode; members: RoomMember[]; myUserId: string }
  | { type: 'SYNC_ROOM'; roomCode: string; battleMode: BattleMode; members: RoomMember[]; myState?: PlayerState; myUserId: string }
  | { type: 'START_ROOM_ARENA'; battleMode: BattleMode; members: RoomMember[]; myTeam: TeamId; myState: PlayerState; opponentState: PlayerState; questionOrder: number[] }
  | { type: 'GAME_END'; won: boolean; myHp: number; opponentHp: number; myMaxHp?: number; opponentMaxHp?: number; pointsChange: number; newRankPoints: number; stats?: DuelStats }
  | { type: 'SET_SABOTAGED'; value: boolean }
  | { type: 'BACK_TO_LOBBY' }
  | { type: 'GOTO'; view: View }
  | { type: 'START_TRYOUT'; questions: TryoutQuestion[] }
  | { type: 'TRYOUT_FINISH'; result: TryoutResult }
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

const questions = questionsData as Question[];

// Konversi soal playable duel → TryoutQuestion sekali di module scope (exclude JAL-*-TKP tanpa bobot skor)
const allTryoutQuestions: TryoutQuestion[] = questions
  .filter(isPlayableQuestion)
  .map((q) => ({
    id: q.id,
    kategori: q.kategori as TryoutQuestion['kategori'],
    subkategori: q.subkategori,
    pertanyaan: q.pertanyaan,
    pilihan: q.pilihan,
    jawaban: q.jawaban,
    pembahasan: q.pembahasan,
    tkpScores: q.tkpScores,
  }));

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
        roomMembers: action.members,
        myTeam: action.myTeam,
        myState: action.myState,
        opponentState: action.opponentState,
        questionOrder: action.questionOrder,
        isBot: false,
        isSabotaged: false,
      };
    case 'GAME_END':
      return {
        ...state,
        view: 'result',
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
      return { ...state, view: 'lobby', resultData: null, isSabotaged: false };
    case 'GOTO':
      return { ...state, view: action.view, resultData: action.view === 'menu' ? null : state.resultData, isSabotaged: false };
    case 'START_TRYOUT':
      return { ...state, view: 'tryout-exam', tryoutQuestions: action.questions, tryoutResult: null };
    case 'TRYOUT_FINISH':
      return { ...state, view: 'tryout-result', tryoutResult: action.result, tryoutReviewReturnView: 'tryout-result' };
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
  questions,
  questionOrder: [],
  myState: createPlayerState('me', DEFAULT_PROFILE),
  opponentState: createPlayerState('opponent', BOT_PROFILE),
  isBot: true,
  botDifficulty: 'pns',
  battleMode: '1v1',
  myTeam: 'A',
  myUserId: 'me',
  isRoomHost: true,
  roomMembers: [],
  roomCode: '',
  isSabotaged: false,
  resultData: null,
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
  const opponentSeqRef = useRef(0);
  const roomMembersRef = useRef<RoomMember[]>([]);
  const battleModeRef = useRef<BattleMode>('1v1');
  const myTeamRef = useRef<TeamId>('A');
  const myUserIdRef = useRef<string>('me');
  const [opponentEvent, setOpponentEvent] = useState<OpponentBattleEvent | null>(null);
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);
  const [joinRoomError, setJoinRoomError] = useState('');
  const [invitedRoomCode, setInvitedRoomCode] = useState('');
  const [activeTryoutAutosave, setActiveTryoutAutosave] = useState<TryoutAutosave | null>(null);

  useEffect(() => {
    roomMembersRef.current = gameState.roomMembers;
    battleModeRef.current = gameState.battleMode;
    myTeamRef.current = gameState.myTeam;
    myUserIdRef.current = gameState.myUserId;
  }, [gameState.roomMembers, gameState.battleMode, gameState.myTeam, gameState.myUserId]);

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
    channel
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
      });
  }, []);

  // Join Mabar Room (auto-detects 1v1 / 2v2 / 3v3 from Host) — dideklarasikan sebelum effect invite link
  const handleJoinRoom = useCallback(
    (code: string) => {
      if (!supabase || !isSupabaseConfigured) return;
      if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
      channelRef.current?.unsubscribe();

      setIsJoiningRoom(true);
      setJoinRoomError('');
      setOpponentEvent(null);

      const profile = profileRef.current ?? DEFAULT_PROFILE;
      const myUid = getOrCreateUserId();
      const myDevice = detectDevice();
      const myState = { ...createPlayerState(myUid, profile), deviceType: myDevice };
      myUserIdRef.current = myUid;

      const channel = supabase!.channel(`room-${code}`);
      channelRef.current = channel;

      let joined = false;
      joinTimeoutRef.current = setTimeout(() => {
        if (!joined) {
          channel.unsubscribe();
          channelRef.current = null;
          setIsJoiningRoom(false);
          setJoinRoomError(`Room "${code}" tidak ditemukan atau host belum siap. Cek kembali kode room.`);
        }
      }, 6000);

      attachCombatListeners(channel);
      channel
        .on('broadcast', { event: 'room_full' }, ({ payload }) => {
          if (payload?.targetUserId === myUid) {
            if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
            channel.unsubscribe();
            channelRef.current = null;
            setIsJoiningRoom(false);
            setJoinRoomError(`Room "${code}" sudah penuh!`);
          }
        })
        .on('broadcast', { event: 'room_state' }, ({ payload }) => {
          joined = true;
          if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
          setIsJoiningRoom(false);
          setJoinRoomError('');
          const mode = (payload.mode as BattleMode) ?? '1v1';
          const members = (payload.members as RoomMember[]) ?? [];
          const me = members.find((m) => m.userId === myUid);
          if (me) myTeamRef.current = me.team;
          roomMembersRef.current = members;
          battleModeRef.current = mode;
          dispatch({
            type: 'SYNC_ROOM',
            roomCode: code,
            battleMode: mode,
            members,
            myState,
            myUserId: myUid,
          });
        })
        .on('broadcast', { event: 'game_start' }, ({ payload }) => {
          joined = true;
          if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
          setIsJoiningRoom(false);
          setJoinRoomError('');
          const mode = (payload.mode as BattleMode) ?? '1v1';
          const members = (payload.members as RoomMember[]) ?? [];
          const order = payload.questionOrder as number[];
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
          myTeamRef.current = myTeam;
          roomMembersRef.current = members;
          battleModeRef.current = mode;
          dispatch({
            type: 'START_ROOM_ARENA',
            battleMode: mode,
            members,
            myTeam,
            myState,
            opponentState: oppState,
            questionOrder: order,
          });
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            channel.send({
              type: 'broadcast',
              event: 'guest_join',
              payload: { userId: myUid, profile, deviceType: myDevice },
            });
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
            setIsJoiningRoom(false);
            setJoinRoomError('Gagal terhubung ke server room. Coba lagi.');
          }
        });
    },
    [attachCombatListeners]
  );

  // Load saved profile & detect ?room= invite link on client mount
  useEffect(() => {
    const loaded = loadProfile();
    profileRef.current = loaded;
    dispatch({ type: 'SET_PROFILE', profile: loaded });

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room')?.trim().toUpperCase();
      if (roomParam) {
        window.history.replaceState({}, '', window.location.pathname);
        Promise.resolve().then(() => {
          setInvitedRoomCode(roomParam);
          if (loaded.nickname?.trim() && isSupabaseConfigured) {
            handleJoinRoom(roomParam);
          } else {
            dispatch({ type: 'GOTO', view: 'lobby' });
          }
        });
      }
    }
  }, [handleJoinRoom]);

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

  // Profile change handler
  const handleProfileChange = useCallback((p: PlayerProfile) => {
    profileRef.current = p;
    saveProfile(p);
    dispatch({ type: 'SET_PROFILE', profile: p });
  }, []);

  // Start vs Bot (supports 1v1, Duo 2v2, Trio 3v3 & targeted wrong-question drills)
  const handleStartBot = useCallback(
    (
      difficulty: BotDifficulty = gameState.botDifficulty,
      mode: BattleMode = gameState.battleMode,
      priorityQuestionIds?: string[]
    ) => {
      const profile = profileRef.current ?? gameState.profile;
      const myUid = getOrCreateUserId();
      const myDevice = detectDevice();
      const myState = { ...createPlayerState(myUid, profile), deviceType: myDevice };
      const botMeta = BOT_DIFFICULTY_INFO[difficulty];
      const botProfile: PlayerProfile = {
        nickname: botMeta.label,
        rankPoints: difficulty === 'eselon' ? 850 : difficulty === 'pns' ? 350 : 80,
        winStreak: 0,
        selectedFormasi: botMeta.formasi,
      };
      const botState = createPlayerState('bot', botProfile);
      const myMember: RoomMember = {
        userId: myUid,
        nickname: profile.nickname || 'Kamu',
        formasi: profile.selectedFormasi,
        team: 'A',
        maxHp: myState.maxHp,
        deviceType: myDevice,
      };
      const members = buildFilledMembers([myMember], mode, difficulty, true);
      const order = shuffleQuestions(questions, priorityQuestionIds);
      myTeamRef.current = 'A';
      myUserIdRef.current = myUid;
      battleModeRef.current = mode;
      roomMembersRef.current = members;
      setOpponentEvent(null);
      dispatch({
        type: 'START_BOT',
        myState,
        opponentState: botState,
        questionOrder: order,
        difficulty,
        battleMode: mode,
        members,
        myUserId: myUid,
      });
    },
    [gameState.profile, gameState.botDifficulty, gameState.battleMode, buildFilledMembers]
  );

  // Create Mabar Room (1v1 / 2v2 / 3v3)
  const handleCreateRoom = useCallback(
    (code: string, mode: BattleMode) => {
      if (!supabase || !isSupabaseConfigured) return;
      if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
      channelRef.current?.unsubscribe();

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
      };

      const initialMembers = [hostMember];
      roomMembersRef.current = initialMembers;
      battleModeRef.current = mode;
      myTeamRef.current = 'A';
      myUserIdRef.current = myUid;

      setOpponentEvent(null);
      dispatch({
        type: 'CREATE_ROOM',
        roomCode: code,
        myState,
        battleMode: mode,
        members: initialMembers,
        myUserId: myUid,
      });

      const channel = supabase!.channel(`room-${code}`, {
        config: { presence: { key: myUid } },
      });
      channelRef.current = channel;

      const broadcastRoomState = (nextMembers: RoomMember[]) => {
        roomMembersRef.current = nextMembers;
        dispatch({
          type: 'SYNC_ROOM',
          roomCode: code,
          battleMode: mode,
          members: nextMembers,
          myUserId: myUid,
        });
        channel.send({
          type: 'broadcast',
          event: 'room_state',
          payload: { mode, members: nextMembers },
        });
      };

      attachCombatListeners(channel);
      channel
        .on('broadcast', { event: 'guest_join' }, ({ payload }) => {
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
          };
          broadcastRoomState([...curr, newMember]);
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
        .subscribe();
    },
    [gameState.profile, attachCombatListeners]
  );

  // Host switches own team or launches the Mabar match (optionally filling empty slots with Bots)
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
          members: next,
          myUserId: uid,
        });
        channelRef.current?.send({
          type: 'broadcast',
          event: 'room_state',
          payload: { mode, members: next },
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

  const handleStartRoomMatch = useCallback(
    (fillWithBots: boolean) => {
      const mode = battleModeRef.current;
      const finalMembers = buildFilledMembers(roomMembersRef.current, mode, gameState.botDifficulty, fillWithBots);
      const order = shuffleQuestions(questions);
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

      myTeamRef.current = myTeam;
      roomMembersRef.current = finalMembers;
      channelRef.current?.send({
        type: 'broadcast',
        event: 'game_start',
        payload: { mode, members: finalMembers, questionOrder: order },
      });

      dispatch({
        type: 'START_ROOM_ARENA',
        battleMode: mode,
        members: finalMembers,
        myTeam,
        myState: gameState.myState,
        opponentState: oppState,
        questionOrder: order,
      });
    },
    [buildFilledMembers, gameState.botDifficulty, gameState.myState]
  );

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
    recordDailyMatch({ won, correctCount: stats?.correctCount ?? 0 });
    recordReviewEntriesToHistory(buildDuelReviewEntries(stats));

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

  // Cleanup channel on unmount
  useEffect(() => {
    return () => {
      if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
      channelRef.current?.unsubscribe();
      setBgmTrack('none');
    };
  }, []);

  // ── Tryout handlers ──
  const handleStartTryout = useCallback(async () => {
    clearTryoutAutosave();
    setActiveTryoutAutosave(null);
    // Gunakan userId unik per device — bukan nickname
    const userId = getOrCreateUserId();

    // Coba ambil dari Supabase (soal tidak terulang per device), fallback & top-up ke lokal jika ada pilar kurang
    let selected = await selectQuestionsFromDB(allTryoutQuestions);
    if (!selected || selected.length === 0) {
      selected = selectQuestionsLocal(allTryoutQuestions, userId);
    }
    dispatch({ type: 'START_TRYOUT', questions: selected });
  }, []);

  const handleResumeTryout = useCallback((autosave: TryoutAutosave) => {
    setActiveTryoutAutosave(autosave);
    dispatch({ type: 'START_TRYOUT', questions: autosave.questions });
  }, []);

  const handleTryoutFinish = useCallback((result: TryoutResult) => {
    saveSesiToDB(result); // simpan ke Supabase + localStorage
    recordDailyTryout({ correctCount: result.totalBenar });
    recordReviewEntriesToHistory(buildTryoutReviewEntries(result));
    dispatch({ type: 'TRYOUT_FINISH', result });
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

  const handleRoomFinish = useCallback((result: TryoutResult, participants: TryoutParticipant[]) => {
    saveSesiToDB(result);
    recordDailyTryout({ correctCount: result.totalBenar });
    recordReviewEntriesToHistory(buildTryoutReviewEntries(result));
    dispatch({ type: 'TRYOUT_ROOM_FINISH', result, participants });
  }, []);

  const {
    view, profile, questionOrder, myState, opponentState, isBot, botDifficulty,
    battleMode, myTeam, myUserId, isRoomHost, roomMembers,
    roomCode, isSabotaged, resultData,
    tryoutQuestions, tryoutResult, tryoutReviewReturnView,
    tryoutRoomChannel, tryoutRoomUserId, tryoutRoomIsHost, tryoutRoomParticipants, tryoutRoomStartedAtMs,
  } = gameState;

  /** Navigate dari shell nav */
  const handleShellNavigate = (target: View) => {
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
      return (
        <PageTransition key="study">
          <StudySpaceView
            questions={questions}
            onBack={() => dispatch({ type: 'GOTO', view: 'menu' })}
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
            onStartSolo={handleStartTryout}
            onResumeSolo={handleResumeTryout}
            onStartRoom={() => dispatch({ type: 'GOTO', view: 'tryout-room' })}
            onBack={() => dispatch({ type: 'GOTO', view: 'menu' })}
          />
        </PageTransition>
      );
    }

    // ── Tryout Room Lobby ──
    if (view === 'tryout-room') {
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
            onUlang={handleStartTryout}
            onPembahasan={() => dispatch({ type: 'GOTO', view: 'tryout-review' })}
            onBackToMenu={() => dispatch({ type: 'GOTO', view: 'tryout-menu' })}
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
            onStartBot={handleStartBot}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onBack={() => dispatch({ type: 'GOTO', view: 'menu' })}
            isJoiningRoom={isJoiningRoom}
            joinRoomError={joinRoomError}
            onClearJoinError={() => setJoinRoomError('')}
            initialBotDifficulty={botDifficulty}
            initialBattleMode={battleMode}
            initialJoinCode={invitedRoomCode}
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
            members={roomMembers}
            myUserId={myUserId}
            isHost={isRoomHost}
            onSwitchTeam={handleSwitchTeam}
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
      const myTeamMembers = roomMembers.filter((m) => m.team === myTeam);
      const oppTeamMembers = roomMembers.filter((m) => m.team !== myTeam);
      return (
        <PageTransition key="arena">
          <ArenaView
            questions={questions}
            questionOrder={questionOrder}
            myState={myState}
            opponentState={opponentState}
            isBot={isBot}
            botDifficulty={botDifficulty}
            battleMode={battleMode}
            myTeam={myTeam}
            myUserId={myUserId}
            isHost={isRoomHost}
            myTeamMembers={myTeamMembers}
            oppTeamMembers={oppTeamMembers}
            opponentEvent={opponentEvent}
            onGameEnd={handleGameEnd}
            onQuit={() => {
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
            onPlayAgain={() => (isBot ? handleStartBot(botDifficulty, battleMode) : dispatch({ type: 'BACK_TO_LOBBY' }))}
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
    >
      {renderContent()}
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

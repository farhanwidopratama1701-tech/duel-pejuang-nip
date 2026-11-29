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
} from '@/lib/gameLogic';
import {
  PlayerProfile,
  PlayerState,
  Question,
  BotDifficulty,
  BOT_DIFFICULTY_INFO,
  OpponentBattleEvent,
} from '@/lib/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';
import questionsData from '@/data/questions.json';
import type { TryoutQuestion, TryoutResult } from '@/lib/tryoutTypes';
import { selectQuestionsLocal, saveSesiToLocal, clearTryoutAutosave, type TryoutAutosave } from '@/lib/tryoutLogic';
import { selectQuestionsFromDB, saveSesiToDB, loadSesiFromDB } from '@/lib/tryoutSupabase';
import { upsertArenaLeaderboard } from '@/lib/leaderboardSupabase';
import { getOrCreateUserId } from '@/lib/gameLogic';
import { upsertPresence, detectDevice, removePresence } from '@/lib/presenceSupabase';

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

type View =
  | 'menu' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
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
  roomCode: string;
  isSabotaged: boolean;
  resultData: {
    won: boolean;
    myHp: number;
    opponentHp: number;
    pointsChange: number;
    newRankPoints: number;
    stats?: DuelStats | null;
  } | null;
  tryoutQuestions: TryoutQuestion[];
  tryoutResult: TryoutResult | null;
  tryoutRoomChannel: RealtimeChannel | null;
  tryoutRoomCode: string;
  tryoutRoomUserId: string;
  tryoutRoomIsHost: boolean;
  tryoutRoomParticipants: import('@/lib/tryoutTypes').TryoutParticipant[];
}

type GameAction =
  | { type: 'SET_PROFILE'; profile: PlayerProfile }
  | { type: 'START_BOT'; myState: PlayerState; opponentState: PlayerState; questionOrder: number[]; difficulty: BotDifficulty }
  | { type: 'CREATE_ROOM'; roomCode: string; myState: PlayerState }
  | { type: 'OPPONENT_JOINED'; opponentState: PlayerState; questionOrder: number[] }
  | { type: 'JOIN_ROOM'; roomCode: string; myState: PlayerState; opponentState: PlayerState; questionOrder: number[] }
  | { type: 'GAME_END'; won: boolean; myHp: number; opponentHp: number; pointsChange: number; newRankPoints: number; stats?: DuelStats }
  | { type: 'SET_SABOTAGED'; value: boolean }
  | { type: 'BACK_TO_LOBBY' }
  | { type: 'GOTO'; view: View }
  | { type: 'START_TRYOUT'; questions: TryoutQuestion[] }
  | { type: 'TRYOUT_FINISH'; result: TryoutResult }
  | { type: 'START_TRYOUT_ROOM_EXAM'; questions: TryoutQuestion[]; channel: RealtimeChannel; roomCode: string; userId: string; isHost: boolean }
  | { type: 'TRYOUT_ROOM_FINISH'; result: TryoutResult; participants: import('@/lib/tryoutTypes').TryoutParticipant[] };

const questions = questionsData as Question[];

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
        isSabotaged: false,
      };
    case 'CREATE_ROOM':
      return {
        ...state,
        view: 'waiting',
        roomCode: action.roomCode,
        myState: action.myState,
        isBot: false,
      };
    case 'OPPONENT_JOINED':
      return {
        ...state,
        view: 'arena',
        opponentState: action.opponentState,
        questionOrder: action.questionOrder,
        isSabotaged: false,
      };
    case 'JOIN_ROOM':
      return {
        ...state,
        view: 'arena',
        roomCode: action.roomCode,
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
      return { ...state, view: 'tryout-result', tryoutResult: action.result };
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
        tryoutRoomParticipants: [],
      };
    case 'TRYOUT_ROOM_FINISH':
      return {
        ...state,
        view: 'tryout-room-result',
        tryoutResult: action.result,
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

export default function Home() {
  const profileRef = useRef<PlayerProfile | null>(null);

  const getInitialState = (): GameState => {
    profileRef.current = DEFAULT_PROFILE;
    return {
      view: 'menu',
      profile: DEFAULT_PROFILE,
      questions,
      questionOrder: [],
      myState: createPlayerState('me', DEFAULT_PROFILE),
      opponentState: createPlayerState('opponent', BOT_PROFILE),
      isBot: true,
      botDifficulty: 'pns',
      roomCode: '',
      isSabotaged: false,
      resultData: null,
      tryoutQuestions: [],
      tryoutResult: null,
      tryoutRoomChannel: null,
      tryoutRoomCode: '',
      tryoutRoomUserId: '',
      tryoutRoomIsHost: false,
      tryoutRoomParticipants: [],
    };
  };

  const [gameState, dispatch] = useReducer(gameReducer, undefined, getInitialState);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const joinTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opponentSeqRef = useRef(0);
  const [opponentEvent, setOpponentEvent] = useState<OpponentBattleEvent | null>(null);
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);
  const [joinRoomError, setJoinRoomError] = useState('');
  const [activeTryoutAutosave, setActiveTryoutAutosave] = useState<TryoutAutosave | null>(null);

  const attachCombatListeners = useCallback((channel: RealtimeChannel) => {
    const pushOpponentEvent = (ev: Omit<OpponentBattleEvent, 'seq'>) => {
      opponentSeqRef.current += 1;
      setOpponentEvent({ ...ev, seq: opponentSeqRef.current });
    };
    channel
      .on('broadcast', { event: 'sabotage' }, () => {
        dispatch({ type: 'SET_SABOTAGED', value: true });
      })
      .on('broadcast', { event: 'attack' }, ({ payload }) => {
        const amount = Number(payload?.damage ?? 0);
        if (amount > 0) {
          pushOpponentEvent({
            type: 'damage',
            amount,
            isCritical: Boolean(payload?.isCritical),
            label: typeof payload?.label === 'string' ? payload.label : undefined,
          });
        }
      })
      .on('broadcast', { event: 'ultimate' }, ({ payload }) => {
        const amount = Number(payload?.damage ?? 40);
        pushOpponentEvent({ type: 'ultimate', amount });
      })
      .on('broadcast', { event: 'opponent_heal' }, ({ payload }) => {
        const amount = Number(payload?.amount ?? 0);
        if (amount > 0) pushOpponentEvent({ type: 'heal', amount });
      })
      .on('broadcast', { event: 'opponent_quit' }, () => {
        pushOpponentEvent({ type: 'quit', amount: 0 });
      });
  }, []);

  // Load saved profile on client mount (avoids SSR hydration mismatch)
  useEffect(() => {
    const loaded = loadProfile();
    profileRef.current = loaded;
    dispatch({ type: 'SET_PROFILE', profile: loaded });
  }, []);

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

  // Start vs Bot
  const handleStartBot = useCallback((difficulty: BotDifficulty = gameState.botDifficulty) => {
    const profile = profileRef.current ?? gameState.profile;
    const myState = { ...createPlayerState('me', profile), deviceType: detectDevice() };
    const botMeta = BOT_DIFFICULTY_INFO[difficulty];
    const botProfile: PlayerProfile = {
      nickname: botMeta.label,
      rankPoints: difficulty === 'eselon' ? 850 : difficulty === 'pns' ? 350 : 80,
      winStreak: 0,
      selectedFormasi: botMeta.formasi,
    };
    const botState = createPlayerState('bot', botProfile);
    const order = shuffleQuestions(questions);
    setOpponentEvent(null);
    dispatch({ type: 'START_BOT', myState, opponentState: botState, questionOrder: order, difficulty });
  }, [gameState.profile, gameState.botDifficulty]);

  // Create room
  const handleCreateRoom = useCallback((code: string) => {
    if (!supabase || !isSupabaseConfigured) return;
    const profile = profileRef.current ?? gameState.profile;
    const myDevice = detectDevice();
    const myState = { ...createPlayerState('host', profile), deviceType: myDevice };
    setOpponentEvent(null);
    dispatch({ type: 'CREATE_ROOM', roomCode: code, myState });

    const channel = supabase!.channel(`room-${code}`, {
      config: { presence: { key: 'host' } },
    });
    channelRef.current = channel;

    attachCombatListeners(channel);
    channel
      .on('broadcast', { event: 'guest_join' }, ({ payload }) => {
        const guestProfile = payload.profile as PlayerProfile;
        const guestDevice = (payload.deviceType as 'mobile' | 'desktop' | undefined) ?? 'desktop';
        const guestState = { ...createPlayerState('guest', guestProfile), deviceType: guestDevice };
        const order = shuffleQuestions(questions);
        dispatch({ type: 'OPPONENT_JOINED', opponentState: guestState, questionOrder: order });
        // Send back question order and game start
        channel.send({
          type: 'broadcast',
          event: 'game_start',
          payload: { questionOrder: order, hostProfile: profile, hostDeviceType: myDevice },
        });
      })
      .subscribe();
  }, [gameState.profile, attachCombatListeners]);

  // Join room
  const handleJoinRoom = useCallback((code: string) => {
    if (!supabase || !isSupabaseConfigured) return;
    if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
    channelRef.current?.unsubscribe();

    setIsJoiningRoom(true);
    setJoinRoomError('');
    setOpponentEvent(null);

    const profile = profileRef.current ?? gameState.profile;
    const myDevice = detectDevice();
    const myState = { ...createPlayerState('guest', profile), deviceType: myDevice };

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
      .on('broadcast', { event: 'game_start' }, ({ payload }) => {
        joined = true;
        if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
        setIsJoiningRoom(false);
        setJoinRoomError('');
        const hostProfile = payload.hostProfile as PlayerProfile;
        const hostDevice = (payload.hostDeviceType as 'mobile' | 'desktop' | undefined) ?? 'desktop';
        const hostState = { ...createPlayerState('host', hostProfile), deviceType: hostDevice };
        const order = payload.questionOrder as number[];
        dispatch({ type: 'JOIN_ROOM', roomCode: code, myState, opponentState: hostState, questionOrder: order });
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          channel.send({
            type: 'broadcast',
            event: 'guest_join',
            payload: { profile, deviceType: myDevice },
          });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
          setIsJoiningRoom(false);
          setJoinRoomError('Gagal terhubung ke server room. Coba lagi.');
        }
      });
  }, [gameState.profile, attachCombatListeners]);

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
  const handleGameEnd = useCallback((won: boolean, myHp: number, opponentHp: number, stats?: DuelStats) => {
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
    upsertArenaLeaderboard(updated);

    dispatch({ type: 'GAME_END', won, myHp, opponentHp, pointsChange, newRankPoints, stats });
  }, [gameState.profile, gameState.isBot, gameState.botDifficulty]);

  // Cleanup channel on unmount
  useEffect(() => {
    return () => {
      if (joinTimeoutRef.current) clearTimeout(joinTimeoutRef.current);
      channelRef.current?.unsubscribe();
    };
  }, []);

  // ── Tryout handlers ──
  const handleStartTryout = useCallback(async () => {
    clearTryoutAutosave();
    setActiveTryoutAutosave(null);
    // Gunakan userId unik per device — bukan nickname
    const userId = getOrCreateUserId();

    // Coba ambil dari Supabase (soal tidak terulang per device), fallback ke lokal
    let selected = await selectQuestionsFromDB();
    if (!selected || selected.length === 0) {
      selected = selectQuestionsLocal(allTryoutQuestions, userId);
    }
    dispatch({ type: 'START_TRYOUT', questions: selected });
  }, []); // eslint-disable-line

  const handleResumeTryout = useCallback((autosave: TryoutAutosave) => {
    setActiveTryoutAutosave(autosave);
    dispatch({ type: 'START_TRYOUT', questions: autosave.questions });
  }, []);

  const handleTryoutFinish = useCallback((result: TryoutResult) => {
    saveSesiToDB(result); // simpan ke Supabase + localStorage
    dispatch({ type: 'TRYOUT_FINISH', result });
  }, []); // eslint-disable-line

  const handleStartRoomExam = useCallback((
    questions: TryoutQuestion[],
    code: string,
    channel: RealtimeChannel,
    userId: string,
    isHost: boolean
  ) => {
    dispatch({ type: 'START_TRYOUT_ROOM_EXAM', questions, channel, roomCode: code, userId, isHost });
  }, []);

  const handleRoomFinish = useCallback((result: TryoutResult, participants: import('@/lib/tryoutTypes').TryoutParticipant[]) => {
    saveSesiToDB(result);
    dispatch({ type: 'TRYOUT_ROOM_FINISH', result, participants });
  }, []); // eslint-disable-line

  const {
    view, profile, questionOrder, myState, opponentState, isBot, botDifficulty,
    roomCode, isSabotaged, resultData,
    tryoutQuestions, tryoutResult,
    tryoutRoomChannel, tryoutRoomCode, tryoutRoomUserId, tryoutRoomIsHost, tryoutRoomParticipants,
  } = gameState;

  // Konversi questions duel → TryoutQuestion sekali
  const allTryoutQuestions: TryoutQuestion[] = (questionsData as Question[]).map((q) => ({
    id: q.id,
    kategori: q.kategori as TryoutQuestion['kategori'],
    subkategori: q.subkategori,
    pertanyaan: q.pertanyaan,
    pilihan: q.pilihan,
    jawaban: q.jawaban,
    pembahasan: q.pembahasan,
    tkpScores: q.tkpScores,
  }));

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
            onGuide={() => dispatch({ type: 'GOTO', view: 'guide' })}
            onLeaderboard={() => dispatch({ type: 'GOTO', view: 'leaderboard' })}
            onTryout={() => dispatch({ type: 'GOTO', view: 'tryout-menu' })}
            onPhotobooth={() => dispatch({ type: 'GOTO', view: 'photobooth-wall' })}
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
            onBack={() => dispatch({ type: 'GOTO', view: 'tryout-result' })}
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
          />
        </PageTransition>
      );
    }

    if (view === 'waiting') {
      return (
        <PageTransition key="waiting">
          <WaitingRoom
            roomCode={roomCode}
            onCancel={() => {
              channelRef.current?.unsubscribe();
              dispatch({ type: 'GOTO', view: 'menu' });
            }}
          />
        </PageTransition>
      );
    }

    if (view === 'arena') {
      return (
        <PageTransition key="arena">
          <ArenaView
            questions={questions}
            questionOrder={questionOrder}
            myState={myState}
            opponentState={opponentState}
            isBot={isBot}
            botDifficulty={botDifficulty}
            opponentEvent={opponentEvent}
            onGameEnd={handleGameEnd}
            onQuit={() => {
              if (!isBot && channelRef.current) {
                channelRef.current.send({ type: 'broadcast', event: 'opponent_quit', payload: {} });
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
            pointsChange={resultData.pointsChange}
            newRankPoints={resultData.newRankPoints}
            stats={resultData.stats}
            onPlayAgain={() => (isBot ? handleStartBot(botDifficulty) : dispatch({ type: 'BACK_TO_LOBBY' }))}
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

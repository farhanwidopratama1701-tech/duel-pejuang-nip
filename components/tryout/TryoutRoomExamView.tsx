'use client';

import { useEffect, useRef, useCallback, useReducer, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid3x3, LogOut, RefreshCw, CheckCircle2, Clock } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  TryoutQuestion, AnswerSlot, AnswerStatus,
  EXAM_DURATION_SECONDS, TryoutParticipant,
} from '@/lib/tryoutTypes';
import type { TryoutResult } from '@/lib/tryoutTypes';
import { hitungHasilSesi, generateSessionId } from '@/lib/tryoutLogic';
import { supabase } from '@/lib/supabase';
import { purgeClosedRoom } from '@/lib/openRoomsSupabase';
import { readRoomRecovery, saveRoomRecovery } from '@/lib/roomRecovery';
import {
  getConnectionStatusLabel,
  getReconnectDelayMs,
  reduceStudyConnectionStatus,
  type ConnectionTransitionEvent,
  type StudyConnectionStatus,
} from '@/lib/studyRoomSync';
import {
  classifyRecoveryError,
  createInitialDiagnostics,
  formatDiagnosticHint,
  recordDiagnosticTransition,
  refreshRealtimeAuthForReconnect,
  type RecoveryDiagnostics,
} from '@/lib/realtimeRecovery';
import {
  enqueueTryoutAnswer,
  fetchTryoutRoomSync,
  getPendingTryoutAnswers,
  getStoredTryoutAnswers,
  makeTryoutSessionEpoch,
  markTryoutAnswersSynced,
  mergeTryoutAnswerSlots,
  pushTryoutAnswersToServer,
  readPendingTryoutSubmission,
  savePendingTryoutSubmission,
  submitTryoutParticipantToServer,
} from '@/lib/tryoutRoomSync';

import TryoutTimerBar from './TryoutTimerBar';
import TryoutQuestionCard from './TryoutQuestionCard';
import TryoutNavPanel, { TryoutNavPanelGrid } from './TryoutNavPanel';
import TryoutSubmitModal from './TryoutSubmitModal';
import TryoutRoomProgress from './TryoutRoomProgress';

interface TryoutRoomExamViewProps {
  questions: TryoutQuestion[];
  roomCode: string;
  nickname: string;
  userId: string;
  isHost: boolean;
  channel: RealtimeChannel;
  initialParticipants?: TryoutParticipant[];
  startedAtMs?: number;
  durationSeconds?: number;
  onFinish: (result: TryoutResult, participants: TryoutParticipant[]) => void;
  onExit: () => void;
}

interface LocalState {
  answers: AnswerSlot[];
  currentIndex: number;
  isSubmitted: boolean;
}

type Action =
  | { type: 'ANSWER'; index: number; option: string; timestamp?: number }
  | { type: 'TOGGLE_FLAG'; index: number; timestamp?: number }
  | { type: 'MERGE_ANSWERS'; answers: AnswerSlot[] }
  | { type: 'NAVIGATE'; index: number }
  | { type: 'SUBMIT' };

function initAnswers(qs: TryoutQuestion[]): AnswerSlot[] {
  return qs.map((_, i) => ({ questionIndex: i, answer: null, status: 'unanswered' as AnswerStatus }));
}

function reducer(state: LocalState, action: Action): LocalState {
  switch (action.type) {
    case 'ANSWER': {
      const updated = [...state.answers];
      const now = action.timestamp ?? Date.now();
      updated[action.index] = {
        ...updated[action.index],
        answer: action.option,
        status: updated[action.index].status === 'flagged' ? 'flagged' : 'answered',
        timeAnswered: now,
      };
      return { ...state, answers: updated };
    }
    case 'TOGGLE_FLAG': {
      const updated = [...state.answers];
      const slot = updated[action.index];
      updated[action.index] = {
        ...slot,
        status: slot.status === 'flagged' ? (slot.answer ? 'answered' : 'unanswered') : 'flagged',
        timeAnswered: action.timestamp ?? slot.timeAnswered,
      };
      return { ...state, answers: updated };
    }
    case 'MERGE_ANSWERS':
      return { ...state, answers: action.answers };
    case 'NAVIGATE':
      return { ...state, currentIndex: action.index };
    case 'SUBMIT':
      return { ...state, isSubmitted: true };
    default:
      return state;
  }
}

export default function TryoutRoomExamView({
  questions,
  roomCode,
  nickname,
  userId,
  isHost,
  channel,
  initialParticipants = [],
  startedAtMs,
  durationSeconds = EXAM_DURATION_SECONDS,
  onFinish,
  onExit,
}: TryoutRoomExamViewProps) {
  const [restored] = useState(() => {
    const saved = readRoomRecovery('tryout-room');
    const sameRoom = saved?.kind === 'tryout-room' && saved.roomCode === roomCode;
    const sameQuestions =
      sameRoom &&
      saved.questions.length === questions.length &&
      saved.questions.every((q, i) => q.id === questions[i]?.id);
    return sameQuestions ? saved : null;
  });
  const [initialStartedAt] = useState(() => startedAtMs ?? restored?.startedAtMs ?? Date.now());
  const [initialEpoch] = useState(() => makeTryoutSessionEpoch(initialStartedAt));
  const [initialSessionId] = useState(() => restored?.sessionId || generateSessionId());
  const sessionEpochRef = useRef(initialEpoch);

  const [state, dispatch] = useReducer(reducer, undefined, () => {
    const base = initAnswers(questions);
    const localStored = getStoredTryoutAnswers(roomCode, initialEpoch, userId);
    const merged = mergeTryoutAnswerSlots(base, restored?.answers, localStored);
    const pendingSub = readPendingTryoutSubmission(roomCode);
    return {
      answers: merged,
      currentIndex: Math.min(restored?.currentIndex ?? 0, Math.max(0, questions.length - 1)),
      isSubmitted: Boolean(restored?.submitted || (pendingSub && pendingSub.sessionEpoch === initialEpoch)),
    };
  });

  const [participants, setParticipants] = useState<TryoutParticipant[]>(() => {
    const base = initialParticipants.length ? [...initialParticipants] : [...(restored?.participants ?? [])];
    if (!base.some((p) => p.userId === userId)) {
      base.push({
        userId,
        nickname,
        isReady: true,
        isSubmitted: false,
        answeredCount: 0,
      });
    }
    return base;
  });

  const [connectionStatus, setConnectionStatus] = useState<StudyConnectionStatus>('connecting');
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [diagHint, setDiagHint] = useState('');
  const [pendingAnswerCount, setPendingAnswerCount] = useState(
    () => getPendingTryoutAnswers(roomCode, initialEpoch).length
  );
  const [hostOffline, setHostOffline] = useState(false);

  const connectionStatusRef = useRef<StudyConnectionStatus>('connecting');
  const diagRef = useRef<RecoveryDiagnostics>(createInitialDiagnostics('tryout-room', roomCode));
  const channelRef = useRef<RealtimeChannel | null>(channel);
  const participantsRef = useRef(participants);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const flushDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectSeqRef = useRef(0);
  const reconnectingRef = useRef(false);
  const flushingRef = useRef(false);
  const heartbeatFailuresRef = useRef(0);
  const intentionalExitRef = useRef(false);
  const deadlineMsRef = useRef<number>(0);
  const timeLeftRef = useRef(durationSeconds);
  const finishedRef = useRef(state.isSubmitted);
  const revealedRef = useRef(false);
  const sessionIdRef = useRef(initialSessionId);
  const answersRef = useRef(state.answers);
  const currentIndexRef = useRef(state.currentIndex);
  const isSubmittedRef = useRef(state.isSubmitted);
  const onFinishRef = useRef(onFinish);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const attachChannelEventsRef = useRef<((ch: RealtimeChannel) => void) | null>(null);
  const scheduleReconnectRef = useRef<(() => void) | null>(null);
  const baseStartedAtRef = useRef<number>(initialStartedAt);

  const [timeLeft, setTimeLeft] = useState(durationSeconds);
  const [showNavPanel, setShowNavPanel] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [slideDir, setSlideDir] = useState<'left' | 'right'>('right');

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);
  useEffect(() => {
    answersRef.current = state.answers;
  }, [state.answers]);
  useEffect(() => {
    currentIndexRef.current = state.currentIndex;
  }, [state.currentIndex]);
  useEffect(() => {
    isSubmittedRef.current = state.isSubmitted;
  }, [state.isSubmitted]);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const dispatchConnectionEvent = useCallback((event: ConnectionTransitionEvent, reason?: string) => {
    const next = reduceStudyConnectionStatus(connectionStatusRef.current, event);
    const classified = reason ? classifyRecoveryError(reason) : undefined;
    diagRef.current = recordDiagnosticTransition(diagRef.current, {
      status: next,
      attempt: next === 'connected' ? 0 : reconnectAttemptRef.current,
      reason: reason ?? event.type,
      errorKind: classified?.kind,
      lastError: next === 'connected' ? '' : (classified?.message ?? undefined),
    });
    if (next !== connectionStatusRef.current) {
      connectionStatusRef.current = next;
      setConnectionStatus(next);
    }
    setDiagHint(formatDiagnosticHint(diagRef.current));
  }, []);

  const persistRecovery = useCallback((submittedOverride?: boolean) => {
    saveRoomRecovery({
      kind: 'tryout-room',
      roomCode,
      userId,
      isHost,
      questions,
      answers: answersRef.current,
      currentIndex: currentIndexRef.current,
      startedAtMs: baseStartedAtRef.current,
      durationSeconds,
      participants: participantsRef.current,
      sessionId: sessionIdRef.current,
      submitted: submittedOverride ?? isSubmittedRef.current,
      updatedAt: Date.now(),
    });
  }, [roomCode, userId, isHost, questions, durationSeconds]);

  // Complete reveal cleanly using authoritative merged answers so NO post-reconnect answer is lost.
  const completeReveal = useCallback((remoteParticipants: TryoutParticipant[], serverResult?: TryoutResult | null) => {
    if (revealedRef.current || intentionalExitRef.current) return;
    revealedRef.current = true;
    finishedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);

    const localStored = getStoredTryoutAnswers(roomCode, sessionEpochRef.current, userId);
    const mergedSlots = mergeTryoutAnswerSlots(answersRef.current, localStored);
    answersRef.current = mergedSlots;
    const durasiDetik = Math.max(1, durationSeconds - timeLeftRef.current);
    const computedLocal = hitungHasilSesi(questions, mergedSlots, nickname, durasiDetik, sessionIdRef.current);
    const localAnswered = computedLocal.totalBenar + computedLocal.totalSalah;
    const serverAnswered = serverResult ? serverResult.totalBenar + serverResult.totalSalah : -1;
    // Always pick the result with the most synced answered slots so no late answer turns into Tidak Dijawab.
    const myResult = serverResult && serverAnswered >= localAnswered ? serverResult : computedLocal;

    const mergedParticipants = remoteParticipants.some((p) => p.userId === userId)
      ? remoteParticipants.map((p) =>
          p.userId === userId ? { ...p, isSubmitted: true, result: myResult, answeredCount: Math.max(p.answeredCount, localAnswered) } : p
        )
      : [...remoteParticipants, { userId, nickname, isReady: true, isSubmitted: true, answeredCount: localAnswered, result: myResult }];

    persistRecovery(true);
    onFinishRef.current(myResult, mergedParticipants);
  }, [roomCode, userId, durationSeconds, questions, nickname, persistRecovery]);

  // Flush pending local outbox answers (and pending submit) to the server until ACKed.
  const flushOutboxToServer = useCallback(async (): Promise<boolean> => {
    if (flushingRef.current) return false;
    const epoch = sessionEpochRef.current;
    const pending = getPendingTryoutAnswers(roomCode, epoch);
    setPendingAnswerCount(pending.length);
    flushingRef.current = true;
    try {
      let okAll = true;
      for (let i = 0; i < pending.length; i += 50) {
        const chunk = pending.slice(i, i + 50);
        const res = await pushTryoutAnswersToServer(chunk);
        if (res.ok && res.ackKeys.length) {
          markTryoutAnswersSynced(res.ackKeys);
        } else {
          okAll = false;
          break;
        }
      }
      const remaining = getPendingTryoutAnswers(roomCode, epoch).length;
      setPendingAnswerCount(remaining);

      const pendingSub = readPendingTryoutSubmission(roomCode);
      if (pendingSub && !pendingSub.synced && pendingSub.sessionEpoch === epoch && remaining === 0) {
        const subRes = await submitTryoutParticipantToServer({
          roomCode,
          sessionEpoch: epoch,
          userId,
          nickname: pendingSub.nickname || nickname,
          durationSeconds: pendingSub.durationSeconds,
          sessionId: pendingSub.sessionId,
          answers: answersRef.current,
          questionIds: questions.map((q) => q.id),
        });
        if (subRes.ok) {
          savePendingTryoutSubmission({ ...pendingSub, synced: true });
          void channelRef.current?.send({
            type: 'broadcast',
            event: 'participant_submitted',
            payload: { userId, nickname, result: subRes.result },
          });
        } else {
          okAll = false;
        }
      }
      return okAll && remaining === 0;
    } finally {
      flushingRef.current = false;
    }
  }, [roomCode, userId, nickname, questions]);

  // Authoritative server sync: merges server answers with local outbox, updates participant status,
  // and reveals final results even if the host is offline or closed their tab!
  const syncFromServer = useCallback(async (): Promise<boolean> => {
    try {
      const data = await fetchTryoutRoomSync(roomCode);
      const sess = data.session;
      if (sess) {
        if ((sess as { dissolved?: boolean }).dissolved && !revealedRef.current && !isSubmittedRef.current) {
          purgeClosedRoom('tryout', roomCode);
          intentionalExitRef.current = true;
          onExit();
          return false;
        }
        if (sess.sessionEpoch) sessionEpochRef.current = sess.sessionEpoch;
        if (sess.startedAtMs > 0) {
          baseStartedAtRef.current = sess.startedAtMs;
          deadlineMsRef.current = sess.startedAtMs + (sess.durationSeconds || durationSeconds) * 1000;
          const remaining = Math.max(0, Math.round((deadlineMsRef.current - Date.now()) / 1000));
          timeLeftRef.current = remaining;
          setTimeLeft(remaining);
        }
        const serverMine = data.answersByUser[userId] ?? [];
        const localStored = getStoredTryoutAnswers(roomCode, sessionEpochRef.current, userId);
        const merged = mergeTryoutAnswerSlots(answersRef.current, serverMine, localStored);
        answersRef.current = merged;
        dispatch({ type: 'MERGE_ANSWERS', answers: merged });

        if (sess.participants.length > 0) {
          const mergedRoster = sess.participants.map((p) => {
            const sub = data.submissions.find((s) => s.userId === p.userId);
            const ansList = data.answersByUser[p.userId] ?? [];
            const cnt = ansList.filter((a) => Boolean(a.answer)).length;
            return {
              ...p,
              isSubmitted: Boolean(sub) || p.isSubmitted,
              result: sub?.result ?? p.result,
              answeredCount: Math.max(p.answeredCount, cnt),
            };
          });
          participantsRef.current = mergedRoster;
          setParticipants(mergedRoster);
        }

        const mySub = data.submissions.find((s) => s.userId === userId);
        if (mySub && !isSubmittedRef.current) {
          finishedRef.current = true;
          isSubmittedRef.current = true;
          dispatch({ type: 'SUBMIT' });
        }

        if (sess.status === 'revealed' && !revealedRef.current) {
          // Flush any late/pending answers FIRST so the final result never shows them as Tidak Dijawab.
          await flushOutboxToServer();
          completeReveal(sess.participants.length ? sess.participants : participantsRef.current, mySub?.result ?? null);
        }
      }
      return true;
    } catch {
      return false;
    }
  }, [roomCode, userId, durationSeconds, flushOutboxToServer, completeReveal]);

  const scheduleFlush = useCallback(() => {
    if (flushDebounceRef.current) clearTimeout(flushDebounceRef.current);
    flushDebounceRef.current = setTimeout(() => {
      flushDebounceRef.current = null;
      void flushOutboxToServer();
    }, 250);
  }, [flushOutboxToServer]);

  // ── Submit (idempotent & persistent) ──────────────────
  const handleSubmit = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    isSubmittedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    dispatch({ type: 'SUBMIT' });
    setShowSubmitModal(false);

    const durasiDetik = Math.max(1, durationSeconds - timeLeftRef.current);
    const epoch = sessionEpochRef.current;
    const localStored = getStoredTryoutAnswers(roomCode, epoch, userId);
    const mergedSlots = mergeTryoutAnswerSlots(answersRef.current, localStored);
    answersRef.current = mergedSlots;
    const myResult = hitungHasilSesi(questions, mergedSlots, nickname, durasiDetik, sessionIdRef.current);

    savePendingTryoutSubmission({
      roomCode,
      sessionEpoch: epoch,
      userId,
      nickname,
      durationSeconds: durasiDetik,
      sessionId: sessionIdRef.current,
      submittedAtMs: Date.now(),
      synced: false,
    });
    persistRecovery(true);

    setParticipants((prev) => {
      const answeredCount = mergedSlots.filter((a) => a.answer !== null).length;
      const exists = prev.some((p) => p.userId === userId);
      const next = exists
        ? prev.map((p) => (p.userId === userId ? { ...p, isSubmitted: true, result: myResult, answeredCount } : p))
        : [...prev, { userId, nickname, isReady: true, isSubmitted: true, answeredCount, result: myResult }];
      participantsRef.current = next;
      return next;
    });

    // Wait for pending answers to flush BEFORE telling the server we are done.
    await flushOutboxToServer();
    const subRes = await submitTryoutParticipantToServer({
      roomCode,
      sessionEpoch: epoch,
      userId,
      nickname,
      durationSeconds: durasiDetik,
      sessionId: sessionIdRef.current,
      result: myResult,
      answers: mergedSlots,
      questionIds: questions.map((q) => q.id),
    });
    if (subRes.ok) {
      savePendingTryoutSubmission({
        roomCode,
        sessionEpoch: epoch,
        userId,
        nickname,
        durationSeconds: durasiDetik,
        sessionId: sessionIdRef.current,
        submittedAtMs: Date.now(),
        synced: true,
      });
    }

    void channelRef.current?.send({
      type: 'broadcast',
      event: 'participant_submitted',
      payload: { userId, nickname, result: subRes.result ?? myResult },
    });

    if (subRes.status === 'revealed') {
      await syncFromServer();
    }
  }, [durationSeconds, roomCode, userId, questions, nickname, persistRecovery, flushOutboxToServer, syncFromServer]);

  // Hydrate saved server answers, flags, and server deadline immediately on mount/rejoin.
  useEffect(() => {
    void syncFromServer();
  }, [syncFromServer]);

  // Ensure initial restored submission is synced to server.
  useEffect(() => {
    if (state.isSubmitted) {
      void flushOutboxToServer().then(() => syncFromServer());
    }
  }, [state.isSubmitted, flushOutboxToServer, syncFromServer]);

  // Persist every local answer/flag change immediately into localStorage recovery.
  useEffect(() => {
    persistRecovery();
  }, [state.answers, state.currentIndex, state.isSubmitted, persistRecovery]);

  const attachChannelEvents = useCallback((ch: RealtimeChannel) => {
    ch
      .on('presence', { event: 'sync' }, () => {
        if (channelRef.current !== ch) return;
        const pres = ch.presenceState() as Record<string, Array<{ userId?: string; isHost?: boolean }>>;
        const hasHost = Object.values(pres).some((metas) => metas.some((m) => m.isHost));
        if (hasHost) setHostOffline(false);
      })
      .on('presence', { event: 'leave' }, () => {
        if (channelRef.current !== ch) return;
        const pres = ch.presenceState() as Record<string, Array<{ userId?: string; isHost?: boolean }>>;
        const hasHost = Object.values(pres).some((metas) => metas.some((m) => m.isHost));
        if (!hasHost) {
          if (isHost) {
            dispatchConnectionEvent({ type: 'CHANNEL_LOST' }, 'Presence host terputus');
            scheduleReconnectRef.current?.();
          } else {
            setHostOffline(true);
          }
        }
      })
      .on('broadcast', { event: 'exam_resume_request' }, () => {
        if (!isHost || revealedRef.current) return;
        void ch.send({
          type: 'broadcast',
          event: 'exam_start',
          payload: {
            questionIds: questions.map((q) => q.id),
            participants: participantsRef.current,
            startedAtMs: baseStartedAtRef.current,
            durationSeconds,
          },
        });
      })
      .on('broadcast', { event: 'participant_progress' }, ({ payload }) => {
        const { userId: uid, nickname: remoteNick, answeredCount } = payload as {
          userId: string;
          nickname?: string;
          answeredCount: number;
        };
        setParticipants((prev) => {
          const next = prev.some((p) => p.userId === uid)
            ? prev.map((p) => (p.userId === uid ? { ...p, answeredCount: Math.max(p.answeredCount, answeredCount) } : p))
            : [...prev, { userId: uid, nickname: remoteNick || 'Peserta', isReady: true, isSubmitted: false, answeredCount }];
          participantsRef.current = next;
          return next;
        });
      })
      .on('broadcast', { event: 'participant_submitted' }, ({ payload }) => {
        const { userId: uid, nickname: remoteNick, result } = payload as {
          userId: string;
          nickname?: string;
          result?: TryoutResult | null;
        };
        setParticipants((prev) => {
          const next = prev.some((p) => p.userId === uid)
            ? prev.map((p) => (p.userId === uid ? { ...p, isSubmitted: true, result: result ?? p.result } : p))
            : [...prev, { userId: uid, nickname: remoteNick || result?.nickname || 'Peserta', isReady: true, isSubmitted: true, answeredCount: questions.length, result: result ?? undefined }];
          participantsRef.current = next;
          return next;
        });
        void syncFromServer();
      })
      .on('broadcast', { event: 'room_closed' }, () => {
        purgeClosedRoom('tryout', roomCode);
        if (revealedRef.current || isSubmittedRef.current) return;
        intentionalExitRef.current = true;
        onExit();
      })
      .on('broadcast', { event: 'result_reveal' }, ({ payload }) => {
        const { participants: all } = payload as { participants: TryoutParticipant[] };
        void flushOutboxToServer().then(() => {
          completeReveal(all);
        });
      });
  }, [isHost, questions, durationSeconds, syncFromServer, flushOutboxToServer, completeReveal]);

  useEffect(() => {
    attachChannelEventsRef.current = attachChannelEvents;
  }, [attachChannelEvents]);

  // Rebuild channel cleanly on disconnect/resume (single-flight, anti-duplicate).
  const reconnectChannel = useCallback(async (opts?: { manual?: boolean }) => {
    if (!supabase || intentionalExitRef.current) return;
    if (opts?.manual) {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      reconnectAttemptRef.current = 0;
      setReconnectAttempt(0);
    }
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    const seq = ++reconnectSeqRef.current;
    reconnectingRef.current = true;
    dispatchConnectionEvent({ type: 'RECONNECT_START' });

    const authCheck = await refreshRealtimeAuthForReconnect();
    if (!authCheck.ok) {
      diagRef.current = recordDiagnosticTransition(diagRef.current, {
        status: 'disconnected',
        errorKind: authCheck.errorKind,
        lastError: authCheck.errorMessage,
        reason: authCheck.errorMessage,
      });
      setDiagHint(formatDiagnosticHint(diagRef.current));
    } else if (authCheck.refreshed) {
      diagRef.current = recordDiagnosticTransition(diagRef.current, {
        status: 'reconnecting',
        authRefreshedAtMs: Date.now(),
        reason: 'Token auth diperbarui sebelum rejoin',
      });
    }

    const old = channelRef.current;
    channelRef.current = null;
    if (old) {
      try {
        await supabase.removeChannel(old);
      } catch {
        try { await old.unsubscribe(); } catch { /* ignore */ }
      }
    }
    if (seq !== reconnectSeqRef.current || intentionalExitRef.current) {
      reconnectingRef.current = false;
      return;
    }

    const next = supabase.channel(`tryout-room-${roomCode}`, {
      config: { presence: { key: userId } },
    });
    channelRef.current = next;
    attachChannelEventsRef.current?.(next);

    next.subscribe((status) => {
      if (seq !== reconnectSeqRef.current || channelRef.current !== next) return;
      if (status === 'SUBSCRIBED') {
        dispatchConnectionEvent({ type: 'CHANNEL_SUBSCRIBED' });
        void (async () => {
          try {
            const trackStatus = await next.track({ userId, nickname, isHost });
            if (seq !== reconnectSeqRef.current || channelRef.current !== next) return;
            if (trackStatus !== 'ok') {
              reconnectingRef.current = false;
              dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
              scheduleReconnectRef.current?.();
              return;
            }
            if (isHost) setHostOffline(false);
            await flushOutboxToServer();
            const syncOk = await syncFromServer();
            if (seq !== reconnectSeqRef.current || channelRef.current !== next) return;
            if (!syncOk) {
              reconnectingRef.current = false;
              dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
              scheduleReconnectRef.current?.();
              return;
            }
            heartbeatFailuresRef.current = 0;
            reconnectAttemptRef.current = 0;
            setReconnectAttempt(0);
            reconnectingRef.current = false;
            dispatchConnectionEvent({ type: 'HANDSHAKE_OK' });
          } catch {
            if (seq !== reconnectSeqRef.current || channelRef.current !== next) return;
            reconnectingRef.current = false;
            dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
            scheduleReconnectRef.current?.();
          }
        })();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        if (intentionalExitRef.current) return;
        reconnectingRef.current = false;
        dispatchConnectionEvent({ type: 'CHANNEL_LOST' });
        scheduleReconnectRef.current?.();
      }
    });
  }, [roomCode, userId, nickname, isHost, dispatchConnectionEvent, flushOutboxToServer, syncFromServer]);

  const scheduleReconnect = useCallback(() => {
    if (intentionalExitRef.current || reconnectTimerRef.current) return;
    const delay = getReconnectDelayMs(reconnectAttemptRef.current);
    const attempt = reconnectAttemptRef.current + 1;
    reconnectAttemptRef.current = attempt;
    setReconnectAttempt(attempt);
    diagRef.current = recordDiagnosticTransition(diagRef.current, {
      status: 'reconnecting',
      attempt,
      nextRetryAtMs: Date.now() + delay,
      reason: 'Menjadwalkan reconnect otomatis',
    });
    setDiagHint(formatDiagnosticHint(diagRef.current));
    reconnectTimerRef.current = setTimeout(() => {
      reconnectTimerRef.current = null;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        dispatchConnectionEvent({ type: 'BROWSER_OFFLINE' });
        scheduleReconnectRef.current?.();
        return;
      }
      void reconnectChannel();
    }, delay);
  }, [dispatchConnectionEvent, reconnectChannel]);

  useEffect(() => {
    scheduleReconnectRef.current = scheduleReconnect;
  }, [scheduleReconnect]);

  // Initial channel attach + handshake verification (does NOT kick user on error).
  useEffect(() => {
    const ch = channelRef.current;
    if (!ch) return;
    attachChannelEvents(ch);
    void (async () => {
      try {
        await ch.track({ userId, nickname, isHost });
      } catch {
        // Ignore initial track error; heartbeat/reconnect will retry.
      }
      await flushOutboxToServer();
      const ok = await syncFromServer();
      if (ok) dispatchConnectionEvent({ type: 'HANDSHAKE_OK' });
      else {
        dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
        scheduleReconnectRef.current?.();
      }
    })();

    return () => {
      if (flushDebounceRef.current) clearTimeout(flushDebounceRef.current);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (intentionalExitRef.current) {
        const active = channelRef.current;
        channelRef.current = null;
        if (active && supabase) void supabase.removeChannel(active).catch(() => {});
        else void active?.unsubscribe();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Heartbeat + online/offline/visibilitychange/focus/pageshow auto-recovery.
  useEffect(() => {
    const intervalMs = state.isSubmitted ? 5_000 : 10_000;
    const probe = async () => {
      if (intentionalExitRef.current || revealedRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        heartbeatFailuresRef.current += 1;
        dispatchConnectionEvent({ type: 'BROWSER_OFFLINE' });
        return;
      }
      const ch = channelRef.current;
      const chState = ch ? (ch as { state?: string }).state : 'closed';
      if (!ch || chState !== 'joined' || connectionStatusRef.current !== 'connected') {
        if (!reconnectingRef.current) void reconnectChannel();
        return;
      }
      await flushOutboxToServer();
      const ok = await syncFromServer();
      if (ok) {
        heartbeatFailuresRef.current = 0;
      } else {
        heartbeatFailuresRef.current += 1;
        dispatchConnectionEvent({ type: 'HEARTBEAT_FAIL', consecutiveFailures: heartbeatFailuresRef.current });
        if (heartbeatFailuresRef.current >= 2) {
          scheduleReconnectRef.current?.();
        }
      }
    };
    const handleResume = () => {
      if (document.visibilityState !== 'visible') return;
      if (!navigator.onLine) {
        dispatchConnectionEvent({ type: 'BROWSER_OFFLINE' });
        return;
      }
      void probe();
    };
    const handleOffline = () => {
      heartbeatFailuresRef.current = 2;
      dispatchConnectionEvent({ type: 'BROWSER_OFFLINE' });
      scheduleReconnectRef.current?.();
    };
    const timer = setInterval(() => void probe(), intervalMs);
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('pageshow', handleResume);
    window.addEventListener('focus', handleResume);
    window.addEventListener('online', handleResume);
    window.addEventListener('offline', handleOffline);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('pageshow', handleResume);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('online', handleResume);
      window.removeEventListener('offline', handleOffline);
    };
  }, [state.isSubmitted, dispatchConnectionEvent, flushOutboxToServer, reconnectChannel, syncFromServer]);

  // ── Wall-clock Timer anchored to server startedAtMs ─────
  useEffect(() => {
    deadlineMsRef.current = baseStartedAtRef.current + durationSeconds * 1000;
    const syncClock = () => {
      if (finishedRef.current) return;
      const remaining = Math.max(0, Math.ceil((deadlineMsRef.current - Date.now()) / 1000));
      timeLeftRef.current = remaining;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        void handleSubmit();
      }
    };
    syncClock();
    timerRef.current = setInterval(syncClock, 1000);
    document.addEventListener('visibilitychange', syncClock);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, [handleSubmit, durationSeconds]);

  // ── Host fast-path reveal (server also finalizes if host is offline!) ──
  useEffect(() => {
    if (!state.isSubmitted || revealedRef.current) return;
    const allSubmitted =
      participants.length > 0 &&
      participants.every((p) => p.isSubmitted || p.userId === userId);
    if (!allSubmitted) return;

    void flushOutboxToServer().then(async () => {
      await syncFromServer();
      if (!revealedRef.current && isHost) {
        void channelRef.current?.send({
          type: 'broadcast',
          event: 'result_reveal',
          payload: { participants: participantsRef.current },
        });
        completeReveal(participantsRef.current);
      }
    });
  }, [isHost, participants, state.isSubmitted, userId, flushOutboxToServer, syncFromServer, completeReveal]);

  const handleSelectAnswer = useCallback((index: number, option: string) => {
    if (isSubmittedRef.current) return;
    const q = questions[index];
    if (!q) return;
    const now = Date.now();
    dispatch({ type: 'ANSWER', index, option, timestamp: now });
    const prevSlot = answersRef.current[index];
    const nextStatus: AnswerStatus = prevSlot?.status === 'flagged' ? 'flagged' : 'answered';
    enqueueTryoutAnswer({
      roomCode,
      sessionEpoch: sessionEpochRef.current,
      userId,
      questionIndex: index,
      questionId: q.id,
      answer: option,
      status: nextStatus,
      updatedAtMs: now,
    });
    setPendingAnswerCount(getPendingTryoutAnswers(roomCode, sessionEpochRef.current).length);
    scheduleFlush();

    const answeredCount = answersRef.current.filter((a, i) => (i === index ? true : a.answer !== null)).length;
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'participant_progress',
      payload: { userId, nickname, answeredCount },
    });
  }, [questions, roomCode, userId, nickname, scheduleFlush]);

  const handleToggleFlag = useCallback((index: number) => {
    if (isSubmittedRef.current) return;
    const q = questions[index];
    if (!q) return;
    const now = Date.now();
    const prevSlot = answersRef.current[index];
    const nextStatus: AnswerStatus = prevSlot?.status === 'flagged'
      ? (prevSlot?.answer ? 'answered' : 'unanswered')
      : 'flagged';
    dispatch({ type: 'TOGGLE_FLAG', index, timestamp: now });
    enqueueTryoutAnswer({
      roomCode,
      sessionEpoch: sessionEpochRef.current,
      userId,
      questionIndex: index,
      questionId: q.id,
      answer: prevSlot?.answer ?? null,
      status: nextStatus,
      updatedAtMs: now,
    });
    setPendingAnswerCount(getPendingTryoutAnswers(roomCode, sessionEpochRef.current).length);
    scheduleFlush();
  }, [questions, roomCode, userId, scheduleFlush]);

  const navigate = useCallback((newIdx: number) => {
    setSlideDir(newIdx > state.currentIndex ? 'right' : 'left');
    dispatch({ type: 'NAVIGATE', index: newIdx });
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [state.currentIndex]);

  const answered = state.answers.filter((a) => a.answer !== null).length;
  const currentQ = questions[state.currentIndex];
  const currentSlot = state.answers[state.currentIndex];
  const statusLabel = getConnectionStatusLabel(connectionStatus, pendingAnswerCount, {
    attempt: reconnectAttempt,
    hostOffline,
    isHost,
  });

  if (!currentQ) return null;

  return (
    <div className="h-[100dvh] md:h-[calc(100dvh-2rem)] w-full max-w-5xl mx-auto bg-background md:bg-surface md:rounded-[24px] md:border md:border-line md:overflow-hidden flex flex-col">
      {/* Timer */}
      <TryoutTimerBar
        timeLeftSeconds={timeLeft}
        answeredCount={answered}
        totalQuestions={questions.length}
      />

      {/* Progress peserta lain */}
      {participants.length > 0 && (
        <TryoutRoomProgress
          participants={participants}
          myUserId={userId}
          totalQuestions={questions.length}
        />
      )}

      {/* Top bar */}
      <div className="bg-surface-2/70 border-b border-line px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => setShowExitModal(true)}
          className="flex items-center gap-1.5 min-h-[40px] px-2 -ml-1 text-ink-2 hover:text-rose-400 font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Keluar
        </button>

        <div className="flex flex-col items-center min-w-0">
          <span className="font-display font-black text-ink text-xs sm:text-sm truncate">
            Tryout Bareng · {roomCode}
          </span>
          <div className="flex items-center gap-1.5">
            <span
              role="status"
              className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                connectionStatus === 'connected' && pendingAnswerCount === 0 && !(hostOffline && !isHost)
                  ? 'text-emerald-700'
                  : connectionStatus === 'disconnected' || connectionStatus === 'error' || (hostOffline && !isHost)
                    ? 'text-rose-600'
                    : 'text-amber-700'
              }`}
            >
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${
                  connectionStatus === 'connected' && pendingAnswerCount === 0 && !(hostOffline && !isHost)
                    ? 'bg-emerald-500'
                    : connectionStatus === 'disconnected' || connectionStatus === 'error' || (hostOffline && !isHost)
                      ? 'bg-rose-500'
                      : 'bg-amber-500 animate-pulse'
                }`}
              />
              {statusLabel}
            </span>
            {diagHint && connectionStatus !== 'connected' && (
              <span className="hidden sm:inline text-[10px] text-ink-2 truncate max-w-[240px]" title={diagHint}>
                {diagHint}
              </span>
            )}
            {(connectionStatus !== 'connected' || pendingAnswerCount > 0 || (hostOffline && !isHost)) && (
              <button
                type="button"
                onClick={() => void reconnectChannel({ manual: true })}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-bold text-ink hover:bg-primary-soft cursor-pointer"
              >
                <RefreshCw className={`w-2.5 h-2.5 ${connectionStatus === 'reconnecting' || connectionStatus === 'syncing' ? 'animate-spin' : ''}`} />
                Refresh Jaringan
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {!state.isSubmitted && (
            <button
              type="button"
              onClick={() => setShowNavPanel(true)}
              className="lg:hidden flex items-center gap-1 min-h-[40px] bg-sky-500/15 border border-sky-400/40 text-sky-700 font-display font-extrabold text-xs px-2.5 py-1.5 rounded-xl hover:bg-sky-500/25 transition-colors cursor-pointer"
            >
              <Grid3x3 className="w-3.5 h-3.5" /> Panel
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSubmitModal(true)}
            disabled={state.isSubmitted}
            className="lg:hidden flex items-center gap-1 min-h-[40px] bg-emerald-500 hover:bg-emerald-400 disabled:bg-surface-2 disabled:text-ink-2 text-white font-display font-black text-xs px-3 py-1.5 rounded-xl border-b-2 border-emerald-700 cursor-pointer"
          >
            {state.isSubmitted ? 'Menunggu' : 'Selesai'}
          </button>
        </div>
      </div>

      {/* Persistent waiting screen once finished — never redirects home on lag/disconnect */}
      {state.isSubmitted ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex items-center justify-center">
          <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-sm flex flex-col gap-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-xl font-black text-ink">
                Sudah Selesai — Menunggu Peserta Lain
              </h2>
              <p className="mt-1 text-xs text-ink-2">
                {answered}/{questions.length} jawaban tersimpan aman di sesi <strong className="text-ink">{roomCode}</strong>. Hasil akan tampil otomatis begitu semua peserta selesai.
              </p>
            </div>

            {pendingAnswerCount > 0 && (
              <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-800">
                Menyinkronkan {pendingAnswerCount} jawaban yang tertunda…
              </div>
            )}

            <div className="rounded-2xl border border-line bg-background p-3 text-left flex flex-col gap-2">
              {participants.map((p) => (
                <div key={p.userId} className="flex items-center justify-between text-xs">
                  <span className="font-bold text-ink truncate">
                    {p.nickname}{p.userId === userId ? ' (kamu)' : ''}
                  </span>
                  <span className={`font-bold flex items-center gap-1 ${p.isSubmitted || p.userId === userId ? 'text-emerald-600' : 'text-amber-700'}`}>
                    {p.isSubmitted || p.userId === userId ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Sudah selesai
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5" /> {p.answeredCount}/{questions.length}
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2 pt-1">
              <span className="text-xs font-semibold text-ink-2">Status: <strong className="text-ink">{statusLabel}</strong></span>
              <button
                type="button"
                onClick={() => void reconnectChannel({ manual: true })}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs font-bold text-ink hover:bg-primary-soft cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${connectionStatus === 'reconnecting' || connectionStatus === 'syncing' ? 'animate-spin' : ''}`} />
                Refresh Jaringan
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Active exam 2-column layout */
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1fr_300px]">
          <div className="flex-1 min-h-0 flex flex-col">
            <div ref={scrollContainerRef} className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 py-3 sm:py-4">
              <TryoutQuestionCard
                question={currentQ}
                questionNumber={state.currentIndex + 1}
                slot={currentSlot}
                onAnswer={(opt) => handleSelectAnswer(state.currentIndex, opt)}
                onToggleFlag={() => handleToggleFlag(state.currentIndex)}
                direction={slideDir}
              />
            </div>

            <div className="flex-shrink-0 bg-surface border-t border-line px-3 sm:px-4 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] flex gap-2">
              <button
                type="button"
                onClick={() => navigate(Math.max(0, state.currentIndex - 1))}
                disabled={state.currentIndex === 0}
                className="flex items-center gap-1.5 flex-1 min-h-[44px] justify-center py-2 bg-surface-2 hover:bg-primary-soft disabled:opacity-40 font-display font-bold text-ink rounded-xl border border-line transition-all text-sm cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" /> Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => navigate(Math.min(questions.length - 1, state.currentIndex + 1))}
                disabled={state.currentIndex === questions.length - 1}
                className="flex items-center gap-1.5 flex-1 min-h-[44px] justify-center py-2 bg-surface-2 hover:bg-primary-soft disabled:opacity-40 font-display font-bold text-ink rounded-xl border border-line transition-all text-sm cursor-pointer disabled:cursor-not-allowed"
              >
                Selanjutnya <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <aside className="hidden lg:flex flex-col border-l border-line bg-surface-2/70 min-h-0">
            <div className="px-4 py-2.5 border-b border-line flex items-center justify-between flex-shrink-0">
              <span className="font-display font-black text-ink text-xs uppercase tracking-wider">
                Panel Nomor Soal
              </span>
              <span className="text-[11px] font-extrabold text-sky-700 tabular-nums">
                {answered}/{questions.length} terjawab
              </span>
            </div>
            <TryoutNavPanelGrid
              answers={state.answers}
              questions={questions}
              currentIndex={state.currentIndex}
              onSelect={navigate}
              columnsClass="grid-cols-6"
            />
            <div className="p-3 border-t border-line bg-surface flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowSubmitModal(true)}
                className="w-full min-h-[44px] py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-sm rounded-2xl border-b-4 border-emerald-700 active:border-b-0 transition-all cursor-pointer"
              >
                ✅ Selesai &amp; Kirim
              </button>
            </div>
          </aside>
        </div>
      )}

      <TryoutNavPanel isOpen={showNavPanel} onClose={() => setShowNavPanel(false)} answers={state.answers} questions={questions} currentIndex={state.currentIndex} onNavigate={navigate} />
      {showSubmitModal && (
        <TryoutSubmitModal answers={state.answers} timeLeftSeconds={timeLeft} onConfirm={() => void handleSubmit()} onCancel={() => setShowSubmitModal(false)} />
      )}
      {showExitModal && (
        <div className="fixed inset-0 bg-inverse/50 backdrop-blur-sm z-tooltip flex items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tryout-room-exit-title"
            className="w-full max-w-xs max-h-[calc(100dvh-2rem)] overflow-y-auto bg-surface rounded-2xl border border-line shadow-2xl p-5 text-center"
          >
            <div className="text-4xl mb-2">⚠️</div>
            <h3 id="tryout-room-exit-title" className="font-display font-black text-ink text-lg mb-1">
              Keluar dari Tryout?
            </h3>
            <p className="text-xs text-ink-2 mb-4">
              {state.isSubmitted
                ? 'Kamu sudah selesai mengerjakan. Keluar akan menutup layar menunggu ini.'
                : 'Semua jawaban yang sudah kamu isi akan ditutup dan kamu keluar dari room.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="flex-1 min-h-[44px] py-2.5 bg-surface-2 hover:bg-primary-soft text-ink font-display font-black text-sm rounded-xl border border-line cursor-pointer"
              >
                Tetap di Room
              </button>
              <button
                type="button"
                onClick={() => {
                  intentionalExitRef.current = true;
                  finishedRef.current = true;
                  setShowExitModal(false);
                  onExit();
                }}
                className="flex-1 min-h-[44px] py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-display font-black text-sm rounded-xl border-b-4 border-rose-700 active:border-b-0 cursor-pointer"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useEffect, useRef, useCallback, useReducer, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid3x3, LogOut } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  TryoutQuestion, AnswerSlot, AnswerStatus,
  EXAM_DURATION_SECONDS, TryoutParticipant,
} from '@/lib/tryoutTypes';
import type { TryoutResult } from '@/lib/tryoutTypes';
import { hitungHasilSesi, generateSessionId } from '@/lib/tryoutLogic';

import { clearRoomRecovery, readRoomRecovery, saveRoomRecovery } from '@/lib/roomRecovery';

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

// ── Reducer (sama seperti TryoutExamView) ───────────────────

interface LocalState {
  answers: AnswerSlot[];
  currentIndex: number;
  isSubmitted: boolean;
}

type Action =
  | { type: 'ANSWER'; index: number; option: string }
  | { type: 'TOGGLE_FLAG'; index: number }
  | { type: 'NAVIGATE'; index: number }
  | { type: 'SUBMIT' };

function initAnswers(qs: TryoutQuestion[]): AnswerSlot[] {
  return qs.map((_, i) => ({ questionIndex: i, answer: null, status: 'unanswered' as AnswerStatus }));
}

function reducer(state: LocalState, action: Action): LocalState {
  switch (action.type) {
    case 'ANSWER': {
      const updated = [...state.answers];
      updated[action.index] = {
        ...updated[action.index],
        answer: action.option,
        status: updated[action.index].status === 'flagged' ? 'flagged' : 'answered',
        timeAnswered: Date.now(),
      };
      return { ...state, answers: updated };
    }
    case 'TOGGLE_FLAG': {
      const updated = [...state.answers];
      const slot = updated[action.index];
      updated[action.index] = {
        ...slot,
        status: slot.status === 'flagged' ? (slot.answer ? 'answered' : 'unanswered') : 'flagged',
      };
      return { ...state, answers: updated };
    }
    case 'NAVIGATE': return { ...state, currentIndex: action.index };
    case 'SUBMIT':    return { ...state, isSubmitted: true };
    default:          return state;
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
    return saved?.kind === 'tryout-room' && saved.roomCode === roomCode &&
      saved.startedAtMs === startedAtMs &&
      saved.questions.every((q, i) => q.id === questions[i]?.id) &&
      saved.questions.length === questions.length ? saved : null;
  });
  const [state, dispatch] = useReducer(reducer, {
    answers: restored?.answers ?? initAnswers(questions),
    currentIndex: Math.min(restored?.currentIndex ?? 0, Math.max(0, questions.length - 1)),
    isSubmitted: false,
  });

  const [participants, setParticipants] = useState<TryoutParticipant[]>(() => {
    const base = [...initialParticipants];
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

  const participantsRef = useRef(participants);
  useEffect(() => { participantsRef.current = participants; }, [participants]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deadlineMsRef = useRef<number>(0);
  const timeLeftRef = useRef(durationSeconds);
  const [timeLeft, setTimeLeft] = useState(durationSeconds);
  const [showNavPanel, setShowNavPanel] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [slideDir, setSlideDir] = useState<'left' | 'right'>('right');
  const finishedRef = useRef(false);
  const revealedRef = useRef(false);
  const sessionIdRef = useRef(restored?.sessionId ?? '');
  const progressThrottle = useRef(0);
  const answersRef = useRef(state.answers);
  const onFinishRef = useRef(onFinish);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    answersRef.current = state.answers;
    onFinishRef.current = onFinish;
  }, [state.answers, onFinish]);

  // ── Submit (dideklarasikan sebelum timer agar selalu terbaru) ──
  const handleSubmit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (startedAtMs) saveRoomRecovery({
      kind: 'tryout-room', roomCode, isHost, questions, answers: answersRef.current,
      currentIndex: state.currentIndex, startedAtMs, durationSeconds, participants,
      sessionId: sessionIdRef.current || generateSessionId(), submitted: true, updatedAt: Date.now(),
    });
    if (timerRef.current) clearInterval(timerRef.current);
    dispatch({ type: 'SUBMIT' });

    const durasiDetik = Math.max(1, durationSeconds - timeLeftRef.current);
    const sid = sessionIdRef.current || generateSessionId();
    const myResult = hitungHasilSesi(
      questions, answersRef.current, nickname, durasiDetik, sid
    );

    // Broadcast ke semua bahwa kita submit
    channel.send({
      type: 'broadcast',
      event: 'participant_submitted',
      payload: { userId, nickname, result: myResult },
    });

    setParticipants((prev) => {
      const exists = prev.some((p) => p.userId === userId);
      if (!exists) {
        return [...prev, { userId, nickname, isReady: true, isSubmitted: true, answeredCount: questions.length, result: myResult }];
      }
      return prev.map((p) => (p.userId === userId ? { ...p, isSubmitted: true, result: myResult } : p));
    });
    setShowSubmitModal(false);
  }, [questions, nickname, userId, channel, durationSeconds, roomCode, isHost, startedAtMs, state.currentIndex, participants]);

  useEffect(() => {
    if (restored?.submitted && !finishedRef.current) handleSubmit();
  }, [restored, handleSubmit]);

  // Persist each change before the browser can be closed.
  useEffect(() => {
    if (state.isSubmitted || finishedRef.current || !startedAtMs) return;
    saveRoomRecovery({
      kind: 'tryout-room', roomCode, isHost, questions, answers: state.answers,
      currentIndex: state.currentIndex, startedAtMs, durationSeconds, participants,
      sessionId: sessionIdRef.current || restored?.sessionId || generateSessionId(),
      updatedAt: Date.now(),
    });
  }, [roomCode, isHost, questions, state.answers, state.currentIndex, state.isSubmitted, startedAtMs, durationSeconds, restored, participants]);

  // ── Dengarkan event dari peserta lain ──────────────────
  useEffect(() => {
    channel
      .on('broadcast', { event: 'exam_resume_request' }, () => {
        if (!isHost || revealedRef.current || !startedAtMs) return;
        void channel.send({
          type: 'broadcast', event: 'exam_start',
          payload: { questionIds: questions.map((q) => q.id), participants: participantsRef.current, startedAtMs, durationSeconds },
        });
      })
      .on('broadcast', { event: 'participant_progress' }, ({ payload }) => {
        const { userId: uid, nickname: remoteNick, answeredCount } = payload as {
          userId: string;
          nickname?: string;
          answeredCount: number;
        };
        setParticipants((prev) => {
          if (prev.some((p) => p.userId === uid)) {
            return prev.map((p) => (p.userId === uid ? { ...p, answeredCount } : p));
          }
          return [
            ...prev,
            {
              userId: uid,
              nickname: remoteNick || 'Peserta',
              isReady: true,
              isSubmitted: false,
              answeredCount,
            },
          ];
        });
      })
      .on('broadcast', { event: 'participant_submitted' }, ({ payload }) => {
        const { userId: uid, nickname: remoteNick, result } = payload as {
          userId: string;
          nickname?: string;
          result: TryoutResult;
        };
        setParticipants((prev) => {
          if (prev.some((p) => p.userId === uid)) {
            return prev.map((p) =>
              p.userId === uid ? { ...p, isSubmitted: true, result } : p
            );
          }
          return [
            ...prev,
            {
              userId: uid,
              nickname: remoteNick || result?.nickname || 'Peserta',
              isReady: true,
              isSubmitted: true,
              answeredCount: questions.length,
              result,
            },
          ];
        });
      })
      .on('broadcast', { event: 'result_reveal' }, ({ payload }) => {
        if (revealedRef.current) return;
        revealedRef.current = true;
        clearRoomRecovery('tryout-room', roomCode);
        finishedRef.current = true;
        if (timerRef.current) clearInterval(timerRef.current);

        const { participants: all } = payload as { participants: TryoutParticipant[] };
        const durasiDetik = Math.max(1, durationSeconds - timeLeftRef.current);
        const sid = sessionIdRef.current || generateSessionId();
        const myResult = hitungHasilSesi(
          questions, answersRef.current, nickname, durasiDetik, sid
        );
        const merged = all.map((p) =>
          p.userId === userId ? { ...p, result: myResult, isSubmitted: true } : p
        );
        onFinishRef.current(myResult, merged);
      });

    return () => {
      channel.unsubscribe();
    };
  }, [channel, questions, nickname, userId, durationSeconds, isHost, startedAtMs, roomCode]);

  // ── Wall-clock Timer + visibilitychange ─────────────────
  useEffect(() => {
    if (!sessionIdRef.current) {
      sessionIdRef.current = generateSessionId();
    }
    const baseStart = startedAtMs ?? Date.now();
    deadlineMsRef.current = baseStart + durationSeconds * 1000;

    const syncClock = () => {
      if (finishedRef.current) return;
      const remaining = Math.max(0, Math.ceil((deadlineMsRef.current - Date.now()) / 1000));
      timeLeftRef.current = remaining;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        handleSubmit();
      }
    };

    timerRef.current = setInterval(syncClock, 1000);
    document.addEventListener('visibilitychange', syncClock);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, [startedAtMs, handleSubmit, durationSeconds]);

  // ── Broadcast progress tiap 5 detik ───────────────────
  useEffect(() => {
    const answered = state.answers.filter((a) => a.answer !== null).length;
    const now = Date.now();
    if (now - progressThrottle.current > 5000) {
      progressThrottle.current = now;
      channel.send({
        type: 'broadcast',
        event: 'participant_progress',
        payload: { userId, nickname, answeredCount: answered },
      });
    }
  }, [state.answers, channel, userId, nickname]);

  // ── Host: trigger result reveal saat semua submit atau grace timeout ──
  useEffect(() => {
    if (!isHost || !state.isSubmitted || revealedRef.current) return;

    const finalizeAndReveal = () => {
      if (revealedRef.current) return;
      revealedRef.current = true;
      const durasiDetik = Math.max(1, durationSeconds - timeLeftRef.current);
      const sid = sessionIdRef.current || generateSessionId();
      const myResult = hitungHasilSesi(
        questions, answersRef.current, nickname, durasiDetik, sid
      );
      const all: TryoutParticipant[] = participants.map((p) =>
        p.userId === userId ? { ...p, result: myResult, isSubmitted: true } : p
      );
      channel.send({
        type: 'broadcast',
        event: 'result_reveal',
        payload: { participants: all },
      });
      clearRoomRecovery('tryout-room', roomCode);
      onFinishRef.current(myResult, all);
    };

    const allSubmitted =
      participants.length > 0 &&
      participants.every((p) => p.isSubmitted || p.userId === userId);

    if (allSubmitted) {
      finalizeAndReveal();
      return;
    }

    // Jika waktu sudah habis tapi ada peserta terputus, tunggu max 4 detik sebelum force-reveal
    if (timeLeft <= 0) {
      const grace = setTimeout(finalizeAndReveal, 4000);
      return () => clearTimeout(grace);
    }
  }, [isHost, participants, state.isSubmitted, timeLeft, questions, nickname, userId, channel, durationSeconds]);

  const navigate = useCallback((newIdx: number) => {
    setSlideDir(newIdx > state.currentIndex ? 'right' : 'left');
    dispatch({ type: 'NAVIGATE', index: newIdx });
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [state.currentIndex]);

  const answered = state.answers.filter((a) => a.answer !== null).length;
  const currentQ  = questions[state.currentIndex];
  const currentSlot = state.answers[state.currentIndex];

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
        <span className="font-display font-black text-ink text-xs sm:text-sm truncate">Tryout Bareng</span>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setShowNavPanel(true)}
            className="lg:hidden flex items-center gap-1 min-h-[40px] bg-sky-500/15 border border-sky-400/40 text-sky-300 font-display font-extrabold text-xs px-2.5 py-1.5 rounded-xl hover:bg-sky-500/25 transition-colors cursor-pointer"
          >
            <Grid3x3 className="w-3.5 h-3.5" /> Panel
          </button>
          <button
            type="button"
            onClick={() => setShowSubmitModal(true)}
            disabled={state.isSubmitted}
            className="lg:hidden flex items-center gap-1 min-h-[40px] bg-emerald-500 hover:bg-emerald-400 disabled:bg-surface-2 disabled:text-ink-2 text-white font-display font-black text-xs px-3 py-1.5 rounded-xl border-b-2 border-emerald-700 cursor-pointer"
          >
            {state.isSubmitted ? 'Terkirim' : 'Selesai'}
          </button>
        </div>
      </div>

      {/* Body 2-kolom desktop, 1-kolom mobile */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1fr_300px]">
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Soal */}
          <div ref={scrollContainerRef} className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 py-3 sm:py-4">
            <TryoutQuestionCard
              question={currentQ}
              questionNumber={state.currentIndex + 1}
              slot={currentSlot}
              onAnswer={(opt) => {
                dispatch({ type: 'ANSWER', index: state.currentIndex, option: opt });
                channel.send({
                  type: 'broadcast',
                  event: 'participant_answer',
                  payload: { userId, nickname, index: state.currentIndex, option: opt },
                });
              }}
              onToggleFlag={() => dispatch({ type: 'TOGGLE_FLAG', index: state.currentIndex })}
              direction={slideDir}
            />
          </div>

          {/* Slim Footer */}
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

        {/* Desktop Permanent Right Panel */}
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
              disabled={state.isSubmitted}
              className="w-full min-h-[44px] py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-surface-2 disabled:text-ink-2 text-white font-display font-black text-sm rounded-2xl border-b-4 border-emerald-700 disabled:border-line active:border-b-0 transition-all cursor-pointer"
            >
              {state.isSubmitted ? '✅ Jawaban Terkirim — Menunggu peserta lain...' : '✅ Selesai & Kirim'}
            </button>
          </div>
        </aside>
      </div>

      <TryoutNavPanel isOpen={showNavPanel} onClose={() => setShowNavPanel(false)} answers={state.answers} questions={questions} currentIndex={state.currentIndex} onNavigate={navigate} />
      {showSubmitModal && (
        <TryoutSubmitModal answers={state.answers} timeLeftSeconds={timeLeft} onConfirm={handleSubmit} onCancel={() => setShowSubmitModal(false)} />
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
              Semua jawaban yang sudah kamu isi tidak akan disimpan dan kamu akan keluar dari room.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="flex-1 min-h-[44px] py-2.5 bg-surface-2 hover:bg-primary-soft text-ink font-display font-black text-sm rounded-xl border border-line cursor-pointer"
              >
                Lanjut Ujian
              </button>
              <button
                type="button"
                onClick={() => {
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

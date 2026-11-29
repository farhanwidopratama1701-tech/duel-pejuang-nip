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

import TryoutTimerBar from './TryoutTimerBar';
import TryoutQuestionCard from './TryoutQuestionCard';
import TryoutNavPanel from './TryoutNavPanel';
import TryoutSubmitModal from './TryoutSubmitModal';
import TryoutRoomProgress from './TryoutRoomProgress';

interface TryoutRoomExamViewProps {
  questions: TryoutQuestion[];
  nickname: string;
  userId: string;
  isHost: boolean;
  channel: RealtimeChannel;
  onFinish: (result: TryoutResult, participants: TryoutParticipant[]) => void;
  onExit: () => void;
}

// ── Reducer (sama seperti TryoutExamView) ───────────────────

interface LocalState {
  answers: AnswerSlot[];
  currentIndex: number;
  isSubmitted: boolean;
  startedAt: number;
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
  nickname,
  userId,
  isHost,
  channel,
  onFinish,
  onExit,
}: TryoutRoomExamViewProps) {
  const [state, dispatch] = useReducer(reducer, {
    answers: initAnswers(questions),
    currentIndex: 0,
    isSubmitted: false,
    startedAt: Date.now(),
  });

  const timerRef         = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeLeftRef      = useRef(EXAM_DURATION_SECONDS);
  const [timeLeft, setTimeLeft]         = useState(EXAM_DURATION_SECONDS);
  const [showNavPanel, setShowNavPanel] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [slideDir, setSlideDir]         = useState<'left' | 'right'>('right');
  const [participants, setParticipants] = useState<TryoutParticipant[]>([]);
  const finishedRef  = useRef(false);
  const sessionId    = useRef(generateSessionId());
  const progressThrottle = useRef(0);

  // ── Dengarkan event dari peserta lain ──────────────────
  useEffect(() => {
    channel
      .on('broadcast', { event: 'participant_progress' }, ({ payload }) => {
        const { userId: uid, answeredCount } = payload as { userId: string; answeredCount: number };
        setParticipants((prev) =>
          prev.map((p) => p.userId === uid ? { ...p, answeredCount } : p)
        );
      })
      .on('broadcast', { event: 'participant_submitted' }, ({ payload }) => {
        const { userId: uid, result } = payload as { userId: string; result: TryoutResult };
        setParticipants((prev) =>
          prev.map((p) =>
            p.userId === uid
              ? { ...p, isSubmitted: true, result }
              : p
          )
        );
      })
      .on('broadcast', { event: 'result_reveal' }, ({ payload }) => {
        const { participants: all } = payload as { participants: TryoutParticipant[] };
        // Pastikan result saya ada
        const myResult = hitungHasilSesi(
          questions, state.answers, nickname,
          EXAM_DURATION_SECONDS - timeLeftRef.current, sessionId.current
        );
        const merged = all.map((p) =>
          p.userId === userId ? { ...p, result: myResult, isSubmitted: true } : p
        );
        onFinish(myResult, merged);
      });
  }, []); // eslint-disable-line

  // ── Timer ──────────────────────────────────────────────
  useEffect(() => {
    timerRef.current = setInterval(() => {
      timeLeftRef.current -= 1;
      setTimeLeft(timeLeftRef.current);
      if (timeLeftRef.current <= 0) {
        clearInterval(timerRef.current!);
        handleSubmit();
      }
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []); // eslint-disable-line

  // ── Broadcast progress tiap 5 detik ───────────────────
  useEffect(() => {
    const answered = state.answers.filter((a) => a.answer !== null).length;
    const now = Date.now();
    if (now - progressThrottle.current > 5000) {
      progressThrottle.current = now;
      channel.send({
        type: 'broadcast',
        event: 'participant_progress',
        payload: { userId, answeredCount: answered },
      });
    }
  }, [state.answers]); // eslint-disable-line

  // ── Submit ─────────────────────────────────────────────
  const handleSubmit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    dispatch({ type: 'SUBMIT' });

    const durasiDetik = EXAM_DURATION_SECONDS - timeLeftRef.current;
    const myResult = hitungHasilSesi(
      questions, state.answers, nickname, durasiDetik, sessionId.current
    );

    // Broadcast ke semua bahwa kita submit
    channel.send({
      type: 'broadcast',
      event: 'participant_submitted',
      payload: { userId, result: myResult },
    });

    // Host yang trigger result_reveal setelah semua submit
    // (dilakukan via useEffect di bawah)
    setParticipants((prev) =>
      prev.map((p) => p.userId === userId ? { ...p, isSubmitted: true, result: myResult } : p)
    );
    setShowSubmitModal(false);
  }, [state.answers, questions, nickname, userId, channel]); // eslint-disable-line

  // ── Host: trigger result reveal saat semua submit ─────
  useEffect(() => {
    if (!isHost) return;
    const allSubmitted = participants.length >= 2 &&
      participants.every((p) => p.isSubmitted || p.userId === userId);
    if (allSubmitted && state.isSubmitted) {
      const myResult = hitungHasilSesi(
        questions, state.answers, nickname,
        EXAM_DURATION_SECONDS - timeLeftRef.current, sessionId.current
      );
      const all: TryoutParticipant[] = participants.map((p) =>
        p.userId === userId ? { ...p, result: myResult, isSubmitted: true } : p
      );
      channel.send({
        type: 'broadcast',
        event: 'result_reveal',
        payload: { participants: all },
      });
      onFinish(myResult, all);
    }
  }, [participants, state.isSubmitted]); // eslint-disable-line

  const navigate = useCallback((newIdx: number) => {
    setSlideDir(newIdx > state.currentIndex ? 'right' : 'left');
    dispatch({ type: 'NAVIGATE', index: newIdx });
  }, [state.currentIndex]);

  const answered = state.answers.filter((a) => a.answer !== null).length;
  const currentQ  = questions[state.currentIndex];
  const currentSlot = state.answers[state.currentIndex];

  if (!currentQ) return null;

  return (
    <div className="min-h-screen w-full max-w-3xl mx-auto bg-slate-100 flex flex-col">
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
      <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between">
        <button onClick={() => setShowExitModal(true)} className="flex items-center gap-1 text-slate-500 hover:text-red-500 font-bold text-sm transition-colors">
          <LogOut className="w-4 h-4" /> Keluar
        </button>
        <span className="font-black text-slate-900 text-sm">Tryout Bareng</span>
        <button
          onClick={() => setShowNavPanel(true)}
          className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-xs px-2.5 py-1.5 rounded-xl hover:bg-indigo-100 transition-colors"
        >
          <Grid3x3 className="w-3.5 h-3.5" /> Panel
        </button>
      </div>

      {/* Soal */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <TryoutQuestionCard
          question={currentQ}
          questionNumber={state.currentIndex + 1}
          slot={currentSlot}
          onAnswer={(opt) => dispatch({ type: 'ANSWER', index: state.currentIndex, option: opt })}
          onToggleFlag={() => dispatch({ type: 'TOGGLE_FLAG', index: state.currentIndex })}
          direction={slideDir}
        />
      </div>

      {/* Footer */}
      <div className="bg-white border-t-2 border-slate-900 shadow-[0_-3px_0px_0px_#0f172a] px-4 py-3 flex flex-col gap-2">
        <div className="flex gap-2">
          <button onClick={() => navigate(Math.max(0, state.currentIndex - 1))} disabled={state.currentIndex === 0} className="flex items-center gap-1.5 flex-1 justify-center py-3 bg-slate-100 disabled:opacity-40 font-bold text-slate-700 rounded-xl border-2 border-slate-300 transition-all active:translate-y-0.5 text-sm">
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>
          <button onClick={() => navigate(Math.min(questions.length - 1, state.currentIndex + 1))} disabled={state.currentIndex === questions.length - 1} className="flex items-center gap-1.5 flex-1 justify-center py-3 bg-slate-100 disabled:opacity-40 font-bold text-slate-700 rounded-xl border-2 border-slate-300 transition-all active:translate-y-0.5 text-sm">
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <button
          onClick={() => setShowSubmitModal(true)}
          disabled={state.isSubmitted}
          className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-500 text-white font-black text-base rounded-2xl border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
        >
          {state.isSubmitted ? '✅ Jawaban Terkirim — Menunggu peserta lain...' : '✅ Selesai & Kirim'}
        </button>
      </div>

      <TryoutNavPanel isOpen={showNavPanel} onClose={() => setShowNavPanel(false)} answers={state.answers} questions={questions} currentIndex={state.currentIndex} onNavigate={navigate} />
      {showSubmitModal && (
        <TryoutSubmitModal answers={state.answers} timeLeftSeconds={timeLeft} onConfirm={handleSubmit} onCancel={() => setShowSubmitModal(false)} />
      )}
      {showExitModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-white rounded-2xl border-2 border-slate-900 shadow-[6px_6px_0px_0px_#0f172a] p-5 text-center">
            <div className="text-4xl mb-2">⚠️</div>
            <h3 className="font-black text-slate-900 text-lg mb-1">Keluar dari Tryout?</h3>
            <p className="text-xs text-slate-600 mb-4">
              Semua jawaban yang sudah kamu isi tidak akan disimpan dan kamu akan keluar dari room.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowExitModal(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-sm rounded-xl border-2 border-slate-900"
              >
                Lanjut Ujian
              </button>
              <button
                onClick={() => {
                  finishedRef.current = true;
                  setShowExitModal(false);
                  onExit();
                }}
                className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white font-black text-sm rounded-xl border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a]"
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

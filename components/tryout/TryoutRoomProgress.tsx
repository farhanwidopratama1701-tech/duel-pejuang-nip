'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Users, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { TryoutParticipant } from '@/lib/tryoutTypes';
import { SOAL_COMPOSITION } from '@/lib/tryoutTypes';

interface TryoutRoomProgressProps {
  participants: TryoutParticipant[];
  myUserId: string;
  totalQuestions: number;
}

export default function TryoutRoomProgress({
  participants,
  myUserId,
  totalQuestions,
}: TryoutRoomProgressProps) {
  const [expanded, setExpanded] = useState(false);
  const submitted = participants.filter((p) => p.isSubmitted).length;

  return (
    <div className="bg-white border-b border-slate-100">
      {/* Header toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-2 hover:bg-slate-50 transition-colors"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-600">
          <Users className="w-4 h-4" />
          <span>
            {participants.length} Peserta ·{' '}
            <span className="text-emerald-600">{submitted} selesai</span>
          </span>
        </div>
        {expanded
          ? <ChevronUp className="w-4 h-4 text-slate-400" />
          : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>

      {/* Progress list */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-3 flex flex-col gap-2">
              {participants.map((p) => {
                const pct = Math.round((p.answeredCount / totalQuestions) * 100);
                const isMe = p.userId === myUserId;
                return (
                  <div key={p.userId} className={`rounded-xl p-2 ${isMe ? 'bg-indigo-50 border border-indigo-200' : 'bg-slate-50'}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-bold truncate max-w-32 ${isMe ? 'text-indigo-700' : 'text-slate-700'}`}>
                        {p.nickname}{isMe ? ' (kamu)' : ''}
                      </span>
                      <span className={`text-xs font-black ${p.isSubmitted ? 'text-emerald-600' : 'text-slate-500'}`}>
                        {p.isSubmitted ? '✅ Selesai' : `${p.answeredCount}/${totalQuestions}`}
                      </span>
                    </div>
                    {/* Mini progress bar */}
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${p.isSubmitted ? 'bg-emerald-400' : isMe ? 'bg-indigo-400' : 'bg-slate-400'}`}
                        animate={{ width: `${p.isSubmitted ? 100 : pct}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

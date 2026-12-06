'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Users, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { TryoutParticipant } from '@/lib/tryoutTypes';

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
    <div className="bg-[#0d1527] border-b border-slate-800 flex-shrink-0">
      {/* Header toggle */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-2 hover:bg-[#131c31] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-300">
          <Users className="w-4 h-4 text-sky-400" />
          <span>
            {participants.length} Peserta ·{' '}
            <span className="text-emerald-400">{submitted} selesai</span>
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
                  <div
                    key={p.userId}
                    className={`rounded-xl p-2.5 border ${
                      isMe ? 'bg-sky-500/15 border-sky-400/40' : 'bg-[#131c31] border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-bold truncate max-w-40 ${isMe ? 'text-sky-300' : 'text-slate-200'}`}>
                        {p.nickname}{isMe ? ' (kamu)' : ''}
                      </span>
                      <span className={`text-xs font-black tabular-nums ${p.isSubmitted ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {p.isSubmitted ? '✅ Selesai' : `${p.answeredCount}/${totalQuestions}`}
                      </span>
                    </div>
                    {/* Mini progress bar */}
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${p.isSubmitted ? 'bg-emerald-400' : isMe ? 'bg-sky-400' : 'bg-slate-500'}`}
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

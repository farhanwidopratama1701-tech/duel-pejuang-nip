'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import { loadTryoutAutosave } from '@/lib/tryoutLogic';
import { loadActiveMabarSession } from '@/lib/gameLogic';
import { readBotArenaRecovery } from '@/lib/botArenaRecovery';
import { readRoomRecovery, RECOVERY_EVENT } from '@/lib/roomRecovery';

function subscribe(callback: () => void) {
  window.addEventListener(RECOVERY_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(RECOVERY_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}
function snapshot() {
  const solo = loadTryoutAutosave();
  const study = readRoomRecovery('study');
  const room = readRoomRecovery('tryout-room');
  const arena = loadActiveMabarSession();
  return JSON.stringify({
    bot: (() => { const bot = readBotArenaRecovery(); return bot ? { index: bot.currentQIndex + 1, total: bot.questionIds.length } : null; })(),
    solo: solo ? { count: solo.answers.filter(a => a.answer !== null).length, total: solo.questions.length } : null,
    study: study?.kind === 'study' ? { code: study.roomCode, count: Object.keys(study.answers).length, total: study.selection.ids.length } : null,
    room: room?.kind === 'tryout-room' ? { code: room.roomCode, submitted: Boolean(room.submitted), count: room.answers.filter(a => a.answer !== null).length, total: room.questions.length } : null,
    arena: arena ? { code: arena.roomCode, count: arena.currentQIndex + 1, total: arena.questionOrder.length } : null,
  });
}
const empty = () => '{}';

export default function SessionRecoveryPanel({ onResumeBotArena }: { onResumeBotArena?: () => void }) {
  const raw = useSyncExternalStore(subscribe, snapshot, empty);
  const data = JSON.parse(raw) as {
    bot?: { index: number; total: number } | null;
    solo?: { count: number; total: number } | null;
    study?: { code: string; count: number; total: number } | null;
    room?: { code: string; submitted?: boolean; count: number; total: number } | null;
    arena?: { code: string; count: number; total: number } | null;
  };
  const entries = [
    data.solo && { label: 'Tryout solo', detail: data.solo.count + '/' + data.solo.total + ' dijawab', href: '/?view=tryout' },
    data.room && { label: 'Tryout bareng', detail: data.room.code + ' · ' + (data.room.submitted ? 'Menunggu / lihat hasil' : data.room.count + '/' + data.room.total + ' dijawab'),
      href: '/?room=' + encodeURIComponent(data.room.code) + '&room_kind=tryout&pulihkan=tryout-room' },
    data.study && { label: 'Ruang belajar', detail: data.study.code + ' · ' + data.study.count + '/' + data.study.total + ' dijawab',
      href: '/?room=' + encodeURIComponent(data.study.code) + '&room_kind=study&pulihkan=study' },
    data.arena && { label: 'Duel arena', detail: data.arena.code + ' · soal ' + data.arena.count + '/' + data.arena.total,
      href: '/?room=' + encodeURIComponent(data.arena.code) },
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));
  if (!entries.length && !(data.bot && onResumeBotArena)) return null;
  return <section className="rounded-md border-2 border-[#172033] bg-secondary/50 p-4" aria-label="Pulihkan sesi">
    <h2 className="flex items-center gap-2 font-display text-lg font-bold"><RotateCcw size={19} /> Pulihkan Sesi</h2>
    <p className="mt-1 text-sm text-ink-2">Lanjutkan progres terakhir di browser ini. Room bersama perlu tersambung kembali.</p>
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {data.bot && onResumeBotArena && <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-line bg-surface p-3">
        <div><p className="font-bold">Duel bot</p><p className="text-xs text-ink-2">Soal {data.bot.index}/{data.bot.total}</p></div>
        <button type="button" onClick={onResumeBotArena} className="stitch-action bg-primary text-white">Lanjutkan</button>
      </div>}
      {entries.map(item => <div key={item.label} className="flex flex-wrap items-center justify-between gap-2 rounded border border-line bg-surface p-3">
        <div><p className="font-bold">{item.label}</p><p className="text-xs text-ink-2">{item.detail}</p></div>
        <Link href={item.href} prefetch={false} className="stitch-action bg-primary text-white">Lanjutkan</Link>
      </div>)}
    </div>
  </section>;
}

'use client';

import RichMathText from './RichMathText';

export default function QuestionSourceNote({ text }: { text?: string }) {
  if (!text?.trim()) return null;
  return (
    <details className="rounded-xl border border-slate-300/70 bg-slate-100/70 px-3 py-2.5 text-slate-700">
      <summary className="cursor-pointer text-xs font-bold">Catatan redaksi PDF sumber</summary>
      <div className="mt-2 whitespace-pre-wrap text-xs leading-6 sm:text-sm"><RichMathText text={text} /></div>
    </details>
  );
}

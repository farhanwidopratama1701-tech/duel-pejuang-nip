import RichMathText from './RichMathText';
import QuestionSourceNote from './QuestionSourceNote';

export default function QuestionExplanationExtras({ sourceNote, langkahHitung, legacyNote }: { sourceNote?: string; langkahHitung?: string; legacyNote?: string }) {
  return (
    <>
      {langkahHitung && (
        <section className="rounded-xl border border-sky-300/60 bg-sky-50/80 px-3 py-2.5 text-slate-800">
          <h3 className="mb-1 text-xs font-bold text-sky-800">Langkah hitung sederhana</h3>
          <div className="whitespace-pre-wrap text-xs leading-6 sm:text-sm"><RichMathText text={langkahHitung} /></div>
        </section>
      )}
      <QuestionSourceNote text={sourceNote} />
      {legacyNote?.trim() && (
        <details className="rounded-xl border border-slate-300/70 bg-slate-100/70 px-3 py-2.5 text-slate-700">
          <summary className="cursor-pointer text-xs font-bold">Catatan lama di bank</summary>
          <div className="mt-2 whitespace-pre-wrap text-xs leading-6 sm:text-sm"><RichMathText text={legacyNote} /></div>
        </details>
      )}
    </>
  );
}

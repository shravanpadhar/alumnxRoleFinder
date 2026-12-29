import type { AtsScore } from '@/lib/kit/score';

export function ScoreBreakdown({ before, after, changed }: { before: AtsScore; after: AtsScore; changed: number }) {
  return (
    <div>
      <p className="num" aria-live="polite">
        Estimated ATS match <strong className="panel-title">{before.total}</strong>
        {changed > 0 && <> to <strong className="panel-title">{after.total}</strong> with {changed} accepted {changed === 1 ? 'change' : 'changes'}</>}
      </p>
      <details className="small">
        <summary className="muted min-h-8 content-center">How this is calculated</summary>
        <ul className="num mb-2 grid gap-1 sm:grid-cols-2 sm:gap-x-8">
          {after.parts.map((p) => <li key={p.label}>{p.label}: {p.detail} <span className="muted">(weight {p.weight})</span></li>)}
        </ul>
        <p className="muted mb-2">Our estimate. Each company&apos;s system works differently.</p>
      </details>
    </div>
  );
}

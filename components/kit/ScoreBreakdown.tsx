import type { AtsScore } from '@/lib/kit/score';

interface Props { before: AtsScore; after: AtsScore; created: boolean; changed: number }

export function ScoreBreakdown({ before, after, created, changed }: Props) {
  const shown = created ? after : before;
  return (
    <div>
      <p className="num" aria-live="polite">
        {created ? 'New resume, estimated ATS match ' : 'Your resume, estimated ATS match '}<strong className="panel-title">{shown.total}</strong>
        {created && <span className="muted"> (was {before.total}, {changed} {changed === 1 ? 'change' : 'changes'})</span>}
      </p>
      <details className="small">
        <summary className="muted min-h-8 content-center">How this is calculated</summary>
        <ul className="num mb-2 grid gap-1 sm:grid-cols-2 sm:gap-x-8">
          {shown.parts.map((p) => <li key={p.label}>{p.label}: {p.detail} <span className="muted">(weight {p.weight})</span></li>)}
        </ul>
        <p className="muted mb-2">Our estimate. Each company&apos;s system works differently.</p>
      </details>
    </div>
  );
}

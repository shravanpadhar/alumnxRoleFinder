import { compact, count, usd } from '@/lib/client';
import type { Summary } from '@/lib/dashboard-types';

export function MetricStrip({ totals: t }: { totals: Summary['totals'] }) {
  const items: [string, string, string][] = [
    ['Conversations', count(t.conversations), ''], ['Questions', count(t.questions), ''],
    ['Tokens', compact(t.tokens), count(t.tokens)], ['Estimated cost', usd(t.costUsd), 'At list price'],
  ];
  return (
    <div className="dash-row four">
      {items.map(([name, value, note]) => (
        <div key={name}><p className="small muted">{name}</p><p className="figure num" title={note || undefined}>{value}</p></div>
      ))}
    </div>
  );
}

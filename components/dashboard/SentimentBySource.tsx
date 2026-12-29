import { Fragment } from 'react';
import { FEELINGS } from '@/lib/client';
import type { Summary } from '@/lib/dashboard-types';
import type { Label } from '@/lib/types';
import { ChartFrame } from './ChartFrame';

const LABELS = Object.keys(FEELINGS) as Label[];
const sum = (r: Record<Label, number>) => LABELS.reduce((n, l) => n + r[l], 0);

export function SentimentBySource({ sentiment: s }: { sentiment: Summary['sentiment'] }) {
  const rows = [{ name: 'Human Provided', key: 'human' as const }, { name: 'AI Evaluated', key: 'ai' as const }];
  const total = sum(s.human) + sum(s.ai) + s.pending;
  const max = Math.max(1, ...LABELS.flatMap((l) => [s.human[l], s.ai[l]]));
  return (
    <ChartFrame title="How people feel" columns={['Source', ...LABELS.map((l) => FEELINGS[l]), 'Total']}
      note={`${total} ${total === 1 ? 'conversation' : 'conversations'}: one label each. A person's own feedback always wins over the AI label.`}
      rows={total ? [...rows.map((r) => [r.name, ...LABELS.map((l) => s[r.key][l]), sum(s[r.key])]), ['Pending', '', '', '', s.pending]] : []}>
      <div className="feel">
        <span />{LABELS.map((l) => <span key={l} className="muted">{FEELINGS[l]}</span>)}
        {rows.map((r) => (
          <Fragment key={r.key}>
            <span>{r.name}<br /><span className="muted num">{sum(s[r.key])} total</span></span>
            {LABELS.map((l) => {
              const n = s[r.key][l];
              return (
                <div key={l} style={{ '--tone': `var(--${l.replace('_', '-')})` } as React.CSSProperties}>
                  <span className="num">{n}</span>
                  {n > 0 && <div className={`fill ${r.key}`} style={{ width: `${(100 * n) / max}%` }} />}
                </div>
              );
            })}
          </Fragment>
        ))}
        <span>Pending</span><span className="num">{s.pending}</span>
      </div>
    </ChartFrame>
  );
}

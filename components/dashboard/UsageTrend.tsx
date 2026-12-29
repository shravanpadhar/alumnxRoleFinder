'use client';
import { useState } from 'react';
import { compact, count, usd } from '@/lib/client';
import type { Summary } from '@/lib/dashboard-types';
import { ChartFrame } from './ChartFrame';

const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function UsageTrend({ days }: { days: Summary['days'] }) {
  const [measure, setMeasure] = useState<'tokens' | 'costUsd'>('tokens');
  const max = Math.max(...days.map((d) => d[measure]), 0);
  const show = (n: number) => (measure === 'tokens' ? compact(n) : usd(n));
  const W = 600, H = 160, step = W / Math.max(1, days.length), bar = Math.min(40, step * 0.7);
  const every = Math.ceil(days.length / 6);
  return (
    <ChartFrame title="Tokens and cost by day" columns={['Day', 'Tokens', 'Cost']} rows={max > 0 ? days.map((d) => [day(d.day), count(d.tokens), usd(d.costUsd)]) : []}
      controls={<span role="group" aria-label="Measure" className="flex gap-3">
        {(['tokens', 'costUsd'] as const).map((m) => <button key={m} type="button" className={`small min-h-8 border-b-2 ${measure === m ? 'border-brand font-semibold' : 'muted border-transparent'}`} aria-pressed={measure === m} onClick={() => setMeasure(m)}>{m === 'tokens' ? 'Tokens' : 'Cost'}</button>)}
      </span>}>
      <p className="small muted num">Highest day: {show(max)}</p>
      <svg viewBox={`0 0 ${W} ${H + 2}`} className="mt-2 w-full" role="img" aria-label={`${measure === 'tokens' ? 'Tokens' : 'Cost'} by day. Highest day ${show(max)}. Use View as table for each value.`}>
        <line x1="0" x2={W} y1={H + 0.5} y2={H + 0.5} stroke="var(--control-line)" />
        {days.map((d, i) => {
          const h = max ? (H * d[measure]) / max : 0;
          return <rect key={d.day} x={i * step + (step - bar) / 2} y={H - h} width={bar} height={h} fill="var(--ink)"><title>{`${day(d.day)}: ${show(d[measure])}`}</title></rect>;
        })}
      </svg>
      <div className="small muted num flex" aria-hidden="true">
        {days.map((d, i) => <span key={d.day} className="min-w-0 flex-1 whitespace-nowrap text-center" style={{ fontSize: 12.5 }}>{i % every === 0 ? day(d.day) : ''}</span>)}
      </div>
    </ChartFrame>
  );
}

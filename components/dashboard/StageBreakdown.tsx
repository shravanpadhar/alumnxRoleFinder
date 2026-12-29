import { count, STAGE_NAMES, usd } from '@/lib/client';
import type { Summary } from '@/lib/dashboard-types';
import { Bars, ChartFrame } from './ChartFrame';

export function StageBreakdown({ stages }: { stages: Summary['stages'] }) {
  const name = (s: string) => STAGE_NAMES[s] ?? s;
  return (
    <ChartFrame title="Cost by step" columns={['Step', 'Calls', 'Tokens', 'Cost']} rows={stages.map((s) => [name(s.stage), count(s.calls), count(s.tokens), usd(s.costUsd)])}>
      <Bars items={stages.map((s) => ({ name: name(s.stage), value: s.costUsd, text: usd(s.costUsd) }))} />
    </ChartFrame>
  );
}

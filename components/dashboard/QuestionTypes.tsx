import { CATEGORY_NAMES } from '@/lib/client';
import type { Summary } from '@/lib/dashboard-types';
import { Bars, ChartFrame } from './ChartFrame';

export function QuestionTypes({ categories, total }: { categories: Summary['categories']; total: number }) {
  // Percentages of very small numbers mislead, so they appear from 10 items.
  const share = (n: number) => (total >= 10 ? `${n} (${Math.round((100 * n) / total)}%)` : String(n));
  const items = categories.map((c) => ({ name: CATEGORY_NAMES[c.category] ?? c.category, value: c.count, text: share(c.count) }));
  return <ChartFrame title="What people ask" columns={['Type', 'Questions']} rows={items.map((i) => [i.name, i.text])}><Bars items={items} /></ChartFrame>;
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { DashboardView } from '@/components/dashboard/DashboardView';
import type { ConversationRow, Summary } from '@/lib/dashboard-types';

export const metadata: Metadata = { title: 'Sample dashboard', robots: { index: false } };

const row = (n: number, firstQuestion: string, category: ConversationRow['category'], label: ConversationRow['label'], source: ConversationRow['source'], tokens: number, costUsd: number): ConversationRow =>
  ({ id: String(n), firstQuestion, category, label, source, tokens, costUsd, updatedAt: `2026-12-2${9 - n}T1${n}:15:00Z` });
const rows = [
  row(1, 'What does the Accelerator cost?', 'programs', 'happy', 'human', 31200, 0.0128),
  row(2, 'Resume.pdf', 'jobs', 'happy', 'ai', 18650, 0.0071),
  row(3, 'Do you have a campus in Dubai?', 'other', 'neutral', 'ai', 10400, 0.0042),
  row(4, 'When does the next cohort start?', 'cohorts', 'not_happy', 'human', 42800, 0.0169),
  row(5, 'Is an FDE role right for me?', 'career', null, 'pending', 9900, 0.0039),
];
const data: Summary = {
  from: '2026-12-23', to: '2026-12-29',
  totals: { conversations: 42, questions: 187, tokens: 1_610_000, costUsd: 0.74 },
  categories: [{ category: 'programs', count: 71 }, { category: 'jobs', count: 52 }, { category: 'cohorts', count: 29 }, { category: 'career', count: 21 }, { category: 'about', count: 9 }, { category: 'other', count: 5 }],
  sentiment: { human: { happy: 11, neutral: 4, not_happy: 3 }, ai: { happy: 8, neutral: 11, not_happy: 2 }, pending: 3 },
  days: [140, 190, 160, 250, 310, 230, 330].map((k, i) => ({ day: `2026-12-${23 + i}`, tokens: k * 1000, costUsd: (k * 0.74) / 1610 })),
  stages: [{ stage: 'answer', calls: 131, tokens: 1_270_000, costUsd: 0.55 }, { stage: 'route', calls: 180, tokens: 190_000, costUsd: 0.08 }, { stage: 'job_review', calls: 40, tokens: 72_000, costUsd: 0.05 }, { stage: 'resume_extract', calls: 21, tokens: 48_000, costUsd: 0.04 }, { stage: 'sentiment', calls: 24, tokens: 30_000, costUsd: 0.02 }],
  notFound: { count: 9, answered: 131, examples: ['Do you have a campus in Dubai?', 'Can I pay the fee with a loan?'] },
  table: { rows, nextCursor: null },
};

export default function Page() {
  return (
    <>
      <p className="notice sticky top-0 z-10 text-center font-semibold">Sample data. These numbers are made up.</p>
      <main className="dash">
        <div className="dash-head"><h1 className="text-[28px] font-bold leading-[34px]">Dashboard</h1><Link className="btn" href="/dashboard">Open the live dashboard</Link></div>
        <DashboardView data={data} rows={rows} linked={false} />
      </main>
    </>
  );
}

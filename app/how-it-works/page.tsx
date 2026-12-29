import type { Metadata } from 'next';
import { Architecture } from '@/components/Architecture';
import { PageFrame } from '@/components/PageFrame';
import results from '@/evals/results.json';
import { usd } from '@/lib/client';
import { kbDate } from '@/lib/kb/load';

export const metadata: Metadata = { title: 'How it works', description: 'How alumnxRoleFinder answers questions, matches jobs and tracks cost.' };

const NONE = 'Not measured yet';

export default function Page() {
  const r = results as { date: string | null; passed: number; total: number; medianMs: number; p95Ms: number; avgTokens: number; avgCostUsd: number };
  const rows: [string, string][] = [
    ['Test questions passed', r.date ? `${r.passed} of ${r.total}` : NONE],
    ['Reply time, median', r.date ? `${(r.medianMs / 1000).toFixed(1)} s` : NONE],
    ['Reply time, 95th percentile', r.date ? `${(r.p95Ms / 1000).toFixed(1)} s` : NONE],
    ['Average tokens per question', r.date ? r.avgTokens.toLocaleString('en-IN') : NONE],
    ['Average estimated cost per question', r.date ? usd(r.avgCostUsd) : NONE],
  ];
  return (
    <PageFrame>
      <h1>How it works</h1>
      <p className="mt-3">Ask about Alumnx programs, fees, cohorts or AI careers, and the reply comes from the Alumnx Knowledge Base with its source. Send a resume, and live openings from the Alumnx Jobs portal are ranked for you with a reason for each. Open Message info on any reply to see the source text, the steps, the tokens and the cost.</p>
      <h2>From question to reply</h2>
      <Architecture />
      <h2>Key decisions</h2>
      <ul>
        <li><strong>The whole document goes to the model.</strong> The Knowledge Base is about 5,000 words, so there is no vector database and no retrieval step to miss a section. Keyword search is used only for the fallback model.</li>
        <li><strong>Facts are checked before you see them.</strong> Code compares numbers, dates, amounts, links and source IDs in each reply with the sources. A reply that fails twice is replaced by one that says it cannot confirm the answer.</li>
        <li><strong>Job scores come from rules.</strong> Skills, title, experience, location and date are scored by code, so the same resume gets the same order. AI writes the reason and removes clear mismatches.</li>
        <li><strong>It keeps working when AI is busy.</strong> Two providers back each other up, and each feature has a path that needs no AI.</li>
        <li><strong>One plain agent.</strong> A router, a few tools and one answer step, without an agent framework.</li>
      </ul>
      <h2>What the check does not cover</h2>
      <p>The fact check covers numbers, dates, money, links and sources. It does not prove that every sentence is supported, so a test set of 40 questions covers that part.</p>
      <h2>Measured results</h2>
      <div className="table-wrap"><table className="data"><tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td className="r">{v}</td></tr>)}</tbody></table></div>
      <p className="small muted mt-2">{r.date ? `Measured on ${r.date}. ` : ''}Knowledge Base copied on {kbDate}. Cost is estimated at list price; the demo runs on free tiers.</p>
    </PageFrame>
  );
}

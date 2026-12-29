import Link from 'next/link';
import { CATEGORY_NAMES, count, FEELINGS, usd } from '@/lib/client';
import type { ConversationRow } from '@/lib/dashboard-types';

const SOURCES = { human: 'Human Provided', ai: 'AI Evaluated', pending: 'Pending' };

export function ConversationTable({ rows, linked }: { rows: ConversationRow[]; linked: boolean }) {
  return (
    <div className="table-wrap">
      <table className="data convo-table" style={{ minWidth: 760 }}>
        <thead><tr><th scope="col">First question</th><th scope="col">Type</th><th scope="col">Feeling</th><th scope="col">Source</th><th scope="col" className="r">Tokens</th><th scope="col" className="r">Cost</th><th scope="col" className="r">Last active</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="truncate">{linked ? <Link className="link" href={`/dashboard/c/${r.id}`}>{r.firstQuestion}</Link> : r.firstQuestion}</td>
              <td>{r.category ? CATEGORY_NAMES[r.category] : 'Not sorted'}</td>
              <td className={r.label ? `tone-${r.label} font-semibold` : 'muted'}>{r.label ? FEELINGS[r.label] : 'None yet'}</td>
              <td>{SOURCES[r.source]}</td>
              <td className="r">{count(r.tokens)}</td>
              <td className="r">{usd(r.costUsd)}</td>
              <td className="r whitespace-nowrap">{new Date(r.updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

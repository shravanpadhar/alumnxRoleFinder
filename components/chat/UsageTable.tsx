import { count, STAGE_NAMES, usd } from '@/lib/client';
import type { UsageRow } from '@/lib/types';

export function UsageTable({ rows }: { rows: UsageRow[] }) {
  return (
    <div className="table-wrap">
      <table className="data">
        <thead><tr><th scope="col">Step</th><th scope="col" className="r">Input</th><th scope="col" className="r">Output</th><th scope="col" className="r">Cost</th><th scope="col" className="r">Time</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{STAGE_NAMES[r.stage] ?? r.stage}<br /><span className="muted" style={{ fontSize: 12.5 }}>{r.ok ? r.model.replace('openai/', '') : 'Switched model'}</span></td>
              <td className="r">{count(r.inputTokens)}</td>
              <td className="r">{count(r.outputTokens)}</td>
              <td className="r">{usd(r.costUsd)}</td>
              <td className="r">{(r.latencyMs / 1000).toFixed(1)} s</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

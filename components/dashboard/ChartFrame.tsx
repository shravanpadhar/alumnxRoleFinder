'use client';
import { useState, type ReactNode } from 'react';

interface Props { title: string; note?: string; columns: string[]; rows: (string | number)[][]; controls?: ReactNode; children: ReactNode }

/** Every chart can be read as a table. */
export function ChartFrame({ title, note, columns, rows, controls, children }: Props) {
  const [table, setTable] = useState(false);
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="section-title">{title}</h2>
        <span className="flex items-center gap-4">{controls}<button type="button" className="link small min-h-8" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'View as chart' : 'View as table'}</button></span>
      </div>
      {!rows.length ? <p className="small muted">Nothing in these dates.</p> : table ? (
        <div className="table-wrap" style={{ maxHeight: 320, overflowY: 'auto' }}>
          <table className="data">
            <thead><tr>{columns.map((c, i) => <th key={c} scope="col" className={i ? 'r' : ''}>{c}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, k) => <td key={k} className={k ? 'r' : ''}>{v}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : children}
      {note && rows.length > 0 && <p className="small muted mt-3">{note}</p>}
    </section>
  );
}

export function Bars({ items }: { items: { name: string; value: number; text: string }[] }) {
  const max = Math.max(1e-12, ...items.map((i) => i.value));
  return (
    <div>
      {items.map((i) => (
        <div key={i.name} className="hbar"><span>{i.name}</span><div className="track"><div className="fill" style={{ width: `${(100 * i.value) / max}%` }} /></div><span className="num">{i.text}</span></div>
      ))}
    </div>
  );
}

'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorText, Skeleton } from '@/components/ui';
import { api, ClientError } from '@/lib/client';
import type { ConversationPage, ConversationRow, Summary } from '@/lib/dashboard-types';
import { DashboardView } from './DashboardView';

const istDay = (offset = 0) => new Date(Date.now() + 5.5 * 3_600_000 - offset * 86_400_000).toISOString().slice(0, 10);

export function DashboardShell() {
  const [range, setRange] = useState('7');
  const [dates, setDates] = useState({ from: istDay(6), to: istDay() });
  const [data, setData] = useState<Summary | null>(null);
  const [rows, setRows] = useState<ConversationRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [pageError, setPageError] = useState(false);
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const evaluated = useRef(false);

  const load = useCallback(async (d: { from: string; to: string }) => {
    const mine = ++request.current;
    setBusy(true);
    setError('');
    try {
      const s = await api<Summary>(`/api/dashboard/summary?from=${d.from}&to=${d.to}`);
      if (mine !== request.current) return;
      setData(s);
      setRows(s.table.rows);
      setCursor(s.table.nextCursor);
    } catch (e) {
      if (mine !== request.current) return;
      if (e instanceof ClientError && e.status === 401) window.location.reload();
      else setError((e as Error).message);
    } finally { if (mine === request.current) setBusy(false); }
  }, []);

  useEffect(() => { if (dates.from && dates.to) void load(dates); }, [dates, load]);
  useEffect(() => {
    if (evaluated.current) return;
    evaluated.current = true;
    api<{ evaluated: number }>('/api/dashboard/evaluate', { method: 'POST' }).then((r) => { if (r.evaluated) setDates((d) => ({ ...d })); }, () => undefined);
  }, []);

  const choose = (value: string) => {
    setRange(value);
    if (value !== 'custom') setDates({ from: istDay(Number(value) - 1), to: istDay() });
  };
  const more = async () => {
    setPageError(false);
    try {
      const p = await api<ConversationPage>(`/api/dashboard/summary?from=${dates.from}&to=${dates.to}&cursor=${encodeURIComponent(cursor!)}`);
      setRows((r) => [...r, ...p.rows]);
      setCursor(p.nextCursor);
    } catch { setPageError(true); }
  };

  return (
    <main className="dash">
      <div className="dash-head">
        <div><h1 className="text-[28px] font-bold leading-[34px]">Dashboard</h1><p className="small muted">Days are in IST. <Link className="link" href="/">Back to chat</Link></p></div>
        <div className="flex flex-wrap items-center gap-2">
          <select className="select" aria-label="Date range" value={range} onChange={(e) => choose(e.target.value)}>
            <option value="1">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="custom">Choose dates</option>
          </select>
          {range === 'custom' && <>
            <input className="select" type="date" aria-label="From" value={dates.from} max={dates.to} onChange={(e) => setDates({ ...dates, from: e.target.value })} />
            <input className="select" type="date" aria-label="To" value={dates.to} min={dates.from} max={istDay()} onChange={(e) => setDates({ ...dates, to: e.target.value })} />
          </>}
          <button type="button" className="btn" disabled={busy} onClick={() => void load(dates)}>{busy ? 'Loading' : 'Refresh'}</button>
        </div>
      </div>
      {error && <div className="mb-4"><ErrorText action="Try again" onAction={() => void load(dates)}>{error}</ErrorText></div>}
      {!data ? (!error && (
        <div className="dash-sheet" aria-busy="true">
          <div className="dash-row four">{[0, 1, 2, 3].map((i) => <div key={i}><Skeleton rows={2} height={22} /></div>)}</div>
          <div className="dash-row two">{[0, 1].map((i) => <div key={i} style={{ minHeight: 260 }}><Skeleton rows={6} height={16} /></div>)}</div>
        </div>
      )) : !data.totals.conversations && !data.totals.tokens ? (
        <div className="dash-sheet p-8"><p>No conversations in these dates.</p>{range !== '30' && <button type="button" className="btn mt-3" onClick={() => choose('30')}>Show last 30 days</button>}</div>
      ) : (
        <DashboardView data={data} rows={rows} linked more={
          <div className="mt-4">{pageError && <ErrorText>More conversations didn&apos;t load.</ErrorText>}{cursor && <button type="button" className="btn" onClick={() => void more()}>Show more</button>}</div>} />
      )}
    </main>
  );
}

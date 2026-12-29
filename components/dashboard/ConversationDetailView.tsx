'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RichText } from '@/components/chat/RichText';
import { UsageTable } from '@/components/chat/UsageTable';
import { ErrorText, Skeleton } from '@/components/ui';
import { api, count, FEELINGS, usd } from '@/lib/client';
import type { ConversationDetail } from '@/lib/dashboard-types';

export function ConversationDetailView({ id }: { id: string }) {
  const [c, setC] = useState<ConversationDetail | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); api<ConversationDetail>(`/api/dashboard/conversations/${id}`).then(setC, (e: Error) => setError(e.message)); }, [id]);
  useEffect(load, [load]);
  if (error) return <ErrorText action="Try again" onAction={load}>{error}</ErrorText>;
  if (!c) return <Skeleton rows={8} height={20} />;
  return (
    <>
      <h1 className="mb-4 break-words text-[28px] font-bold leading-[34px]">{c.title}</h1>
      <div className="dash-sheet">
        <div className="dash-row two">
          <section><h2 className="section-title">Human Provided</h2><p className={`mt-1 ${c.humanLabel ? `tone-${c.humanLabel} font-semibold` : 'muted'}`}>{c.humanLabel ? FEELINGS[c.humanLabel] : 'No feedback given'}</p></section>
          <section><h2 className="section-title">AI Evaluated</h2>
            {c.aiLabel ? <><p className={`mt-1 font-semibold tone-${c.aiLabel}`}>{FEELINGS[c.aiLabel]} <span className="muted num font-normal">{Math.round((c.aiConfidence ?? 0) * 100)}% confidence</span></p><p className="small mt-1">{c.aiReason}</p></> : <p className="muted mt-1">Pending</p>}
          </section>
        </div>
        <div className="dash-row two">
          <section><h2 className="section-title mb-3">Transcript</h2>
            <div className="grid gap-4">
              {c.messages.map((m) => (
                <div key={m.id}>
                  <p className="small muted">{m.role === 'user' ? 'User' : 'alumnxRoleFinder'}{m.status === 'not_in_kb' && ', not found in the Knowledge Base'}{m.status === 'fallback' && ', fallback reply'}{m.feedback && `, feedback: ${FEELINGS[m.feedback]}`}</p>
                  {m.role === 'user' ? <p className="whitespace-pre-wrap break-words">{m.content}</p> : <RichText>{m.content}</RichText>}
                  {m.jobs && <ol className="small mt-1 list-decimal pl-5">{m.jobs.map((j) => <li key={j.url}>{j.title}, {j.company} <span className="muted num">({j.score})</span></li>)}</ol>}
                </div>
              ))}
            </div>
          </section>
          <section><h2 className="section-title mb-3">Cost by question</h2>
            {!c.usage.queries.length && !c.usage.background.length && <p className="small muted">No AI was used in this chat.</p>}
            {c.usage.queries.map((q) => <div key={q.turnId} className="mb-5"><p className="small mb-1 flex justify-between gap-3 font-semibold"><span className="min-w-0 truncate">{q.question}</span><span className="num">{usd(q.totals.costUsd)}</span></p><UsageTable rows={q.stages} /></div>)}
            {c.usage.background.length > 0 && <div className="mb-5"><p className="small mb-1 font-semibold">Memory, sentiment and resume tools</p><UsageTable rows={c.usage.background} /></div>}
            <p className="flex justify-between font-bold"><span>Total</span><span className="num">{count(c.usage.totals.inputTokens + c.usage.totals.outputTokens)} tokens, {usd(c.usage.totals.costUsd)}</span></p>
          </section>
        </div>
      </div>
    </>
  );
}

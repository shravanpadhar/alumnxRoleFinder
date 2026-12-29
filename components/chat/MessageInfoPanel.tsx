'use client';
import { useEffect, useRef, useState } from 'react';
import { ErrorText, Skeleton } from '@/components/ui';
import { api, count, usd } from '@/lib/client';
import type { UsageTree } from '@/lib/types';
import { RichText } from './RichText';
import { groupSources } from './SourceChips';
import type { ChatMessage } from './useChat';
import { UsageTable } from './UsageTable';

interface Props { conversationId: string; message: ChatMessage; turnId: string | null; section?: string }

export function MessageInfoPanel({ conversationId, message, turnId, section }: Props) {
  const [usage, setUsage] = useState<UsageTree | null>(null);
  const [failed, setFailed] = useState(false);
  const [texts, setTexts] = useState<Map<string, string> | null>(null);
  const target = useRef<HTMLDetailsElement>(null);

  const load = () => { setFailed(false); api<UsageTree>(`/api/conversations/${conversationId}/usage`).then(setUsage, () => setFailed(true)); };
  useEffect(load, [conversationId, message.id]);
  useEffect(() => {
    if (message.sources.length) void import('@/lib/kb/load').then((kb) => setTexts(new Map(kb.sections.map((s) => [s.id, kb.plainText(s.text)]))));
  }, [message.id, message.sources.length]);
  useEffect(() => { if (section) target.current?.scrollIntoView({ block: 'start' }); }, [section, texts]);

  const query = usage?.queries.find((q) => q.turnId === turnId);
  const groups = groupSources(message.sources);
  const from = message.jobs ? 'These jobs came from the Alumnx Jobs portal. The order and scores are ours.'
    : message.status === 'not_in_kb' ? 'Not found in the Knowledge Base.'
      : message.status === 'fallback' ? 'This is a fallback reply, not an answer written by AI.' : 'No Knowledge Base section was used for this reply.';

  return (
    <>
      <section className="panel-part">
        <h3 className="section-title">Where it came from</h3>
        {!groups.length && <p className="small muted mt-1">{from}</p>}
        {groups.map((g) => (
          <details key={g.id} className="mt-3" open={section ? section === g.id : groups.length === 1} ref={section === g.id ? target : undefined}>
            <summary className="small font-semibold">{g.id} {g.title}</summary>
            {texts ? g.parts.map((p) => <RichText key={p} className="prose kb-text">{texts.get(p) ?? ''}</RichText>) : <div className="mt-3"><Skeleton /></div>}
          </details>
        ))}
      </section>
      <section className="panel-part">
        <h3 className="section-title mb-2">What it used</h3>
        {failed ? <ErrorText action="Try again" onAction={load}>Usage didn&apos;t load.</ErrorText>
          : !usage ? <Skeleton rows={4} height={20} />
            : !query ? <p className="small muted">No AI was used for this reply.</p>
              : <>
                <UsageTable rows={query.stages} />
                <p className="mt-3 flex justify-between font-bold"><span>Estimated cost</span><span className="num">{usd(query.totals.costUsd)}</span></p>
                <p className="small muted flex justify-between"><span>Tokens in and out</span><span className="num">{count(query.totals.inputTokens)} + {count(query.totals.outputTokens)}</span></p>
              </>}
      </section>
      {usage && (
        <section className="panel-part">
          <h3 className="section-title mb-2">This conversation</h3>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th scope="col">Question</th><th scope="col" className="r">Tokens</th><th scope="col" className="r">Cost</th></tr></thead>
              <tbody>
                {usage.queries.map((q) => (
                  <tr key={q.turnId}><td className="max-w-44 truncate">{q.question}</td><td className="r">{count(q.totals.inputTokens + q.totals.outputTokens)}</td><td className="r">{usd(q.totals.costUsd)}</td></tr>
                ))}
                {usage.background.length > 0 && (
                  <tr><td>Memory, sentiment and resume tools</td><td className="r">{count(usage.background.reduce((n, r) => n + r.inputTokens + r.outputTokens, 0))}</td><td className="r">{usd(usage.background.reduce((n, r) => n + r.costUsd, 0))}</td></tr>
                )}
                <tr><th scope="row">Total</th><td className="r font-bold">{count(usage.totals.inputTokens + usage.totals.outputTokens)}</td><td className="r font-bold">{usd(usage.totals.costUsd)}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="small muted mt-3">Estimated cost at list price. This demo runs on free tiers.</p>
        </section>
      )}
    </>
  );
}

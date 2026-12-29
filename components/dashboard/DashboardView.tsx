import type { ConversationRow, Summary } from '@/lib/dashboard-types';
import type { ReactNode } from 'react';
import { ConversationTable } from './ConversationTable';
import { MetricStrip } from './MetricStrip';
import { QuestionTypes } from './QuestionTypes';
import { SentimentBySource } from './SentimentBySource';
import { StageBreakdown } from './StageBreakdown';
import { UsageTrend } from './UsageTrend';

/** Used by the live dashboard and the labelled sample page. */
export function DashboardView({ data, rows, linked, more }: { data: Summary; rows: ConversationRow[]; linked: boolean; more?: ReactNode }) {
  const { notFound: nf } = data;
  return (
    <div className="dash-sheet">
      <MetricStrip totals={data.totals} />
      <div className="dash-row two"><QuestionTypes categories={data.categories} total={data.totals.questions} /><SentimentBySource sentiment={data.sentiment} /></div>
      <div className="dash-row two"><UsageTrend days={data.days} /><StageBreakdown stages={data.stages} /></div>
      <div className="dash-row">
        <section>
          <h2 className="section-title">Not found in the Knowledge Base</h2>
          <p className="small mt-1"><strong className="num">{nf.count}</strong> of <span className="num">{nf.answered}</span> Knowledge Base questions{nf.answered >= 10 && <span className="num"> ({Math.round((100 * nf.count) / nf.answered)}%)</span>}. <span className="muted">Adding these answers to the document would help.</span></p>
          {nf.examples.length > 0 && <ul className="small mt-2 list-disc pl-5">{nf.examples.map((e, i) => <li key={i} className="break-words">{e}</li>)}</ul>}
        </section>
      </div>
      <div className="dash-row"><section><h2 className="section-title mb-2">Conversations</h2><ConversationTable rows={rows} linked={linked} />{more}</section></div>
    </div>
  );
}

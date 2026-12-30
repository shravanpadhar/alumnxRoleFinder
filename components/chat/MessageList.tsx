'use client';
import { ArrowDown, Lock } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { ErrorText, Skeleton } from '@/components/ui';
import { dayLabel } from '@/lib/client';
import type { Label, RankedJob } from '@/lib/types';
import { AssistantBubble, UserBubble } from './MessageBubble';
import type { ChatMessage } from './useChat';

const GREETING = "Hi, I can answer questions about Alumnx programs, fees, cohorts and AI careers. Send your resume and I'll look for matching jobs on the Alumnx portal.";
export const RESUME_STARTER = 'Match my resume to jobs';
const STARTERS = ['What programs does Alumnx offer?', 'How is an FDE different from an ML engineer?', 'When does the next cohort start?', RESUME_STARTER];

interface Props {
  messages: ChatMessage[];
  loadState: 'ready' | 'loading' | 'missing' | 'error';
  stageText: string | null;
  slow: boolean;
  onStarter: (text: string) => void;
  onRetry: (m: ChatMessage) => void;
  onReload: () => void;
  onNew: () => void;
  onInfo: (messageId: string, section?: string) => void;
  onFeedback: (messageId: string, l: Label | null) => Promise<void>;
  onImprove?: (job: RankedJob | null) => void;
}

export function MessageList(p: Props) {
  const log = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const [unseen, setUnseen] = useState(false);
  const lastKey = useRef<string | undefined>(undefined);
  const last = p.messages.at(-1);

  const toBottom = () => { const el = log.current; if (el) el.scrollTop = el.scrollHeight; setUnseen(false); };
  useEffect(() => {
    const isNew = last?.key !== lastKey.current;
    lastKey.current = last?.key;
    if (isNew && last?.role === 'assistant' && last.fresh && last.jobs && atBottom.current) {
      // A job list can be taller than the screen: start reading at its top.
      log.current?.querySelector('.job-list:last-of-type')?.scrollIntoView({ block: 'start' });
      atBottom.current = false;
    } else if (atBottom.current || (isNew && last?.role === 'user')) { atBottom.current = true; toBottom(); }
    else if (isNew && last?.fresh) setUnseen(true);
  }, [last?.key, p.loadState, p.stageText !== null]); // eslint-disable-line

  const empty = p.loadState === 'ready' && !p.messages.length;
  return (
    <>
      <div ref={log} className="log" role="log" aria-live="polite" aria-relevant="additions" aria-label="Messages" tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          if (atBottom.current) setUnseen(false);
        }}>
        {p.loadState === 'ready' && <p className="safe-note"><Lock size={12} strokeWidth={2.25} aria-hidden="true" />Answers come from the Alumnx Knowledge Base. Your resume file is read once and never stored.</p>}
        {empty && (
          <>
            <div className="day">Today</div>
            <div className="bubble bubble-in"><p>{GREETING}</p></div>
            <div className="starters">{STARTERS.map((s) => <button key={s} type="button" className="btn" onClick={() => p.onStarter(s)}>{s}</button>)}</div>
          </>
        )}
        {p.loadState === 'loading' && <div className="bubble bubble-in w-72"><Skeleton /></div>}
        {p.loadState === 'missing' && (
          <div className="bubble bubble-in"><p>That chat isn&apos;t available. It may have been deleted, or it belongs to another browser.</p>
            <button type="button" className="btn mt-3" onClick={p.onNew}>Start a new chat</button></div>
        )}
        {p.loadState === 'error' && <div className="bubble bubble-in"><ErrorText action="Try again" onAction={p.onReload}>This chat didn&apos;t load.</ErrorText></div>}
        {p.messages.map((m, i) => {
          const day = dayLabel(m.createdAt);
          const previous = p.messages[i - 1];
          return (
            <Fragment key={m.key}>
              {(!previous || dayLabel(previous.createdAt) !== day) && <div className="day">{day}</div>}
              {m.role === 'user'
                ? <UserBubble message={m} stageText={i === p.messages.length - 1 && m.delivery !== 'failed' ? p.stageText : null} onRetry={() => p.onRetry(m)} />
                : <AssistantBubble message={m} onInfo={(s) => p.onInfo(m.id, s)} onFeedback={(l) => p.onFeedback(m.id, l)} onImprove={p.onImprove} />}
            </Fragment>
          );
        })}
        {p.stageText !== null && (
          <div className="bubble bubble-in" aria-hidden="true">
            <div className="dots"><i /><i /><i /></div>
            <p className="dots-text">{p.stageText}</p>
            {p.slow && <p className="small muted">Still working. The free AI service is slow right now.</p>}
          </div>
        )}
      </div>
      {unseen && <button type="button" className="btn to-latest" onClick={toBottom}><ArrowDown size={18} aria-hidden="true" />New message</button>}
    </>
  );
}

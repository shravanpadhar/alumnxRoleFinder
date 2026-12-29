'use client';
import * as Popover from '@radix-ui/react-popover';
import { Check, CheckCheck, Clock, Copy, EllipsisVertical, FileText, Info } from 'lucide-react';
import { useState } from 'react';
import { ErrorText, ICON } from '@/components/ui';
import { clock, isHindi } from '@/lib/client';
import type { Label, RankedJob } from '@/lib/types';
import { FeedbackControl } from './FeedbackControl';
import { JobList } from './JobList';
import { RichText } from './RichText';
import { SourceChips } from './SourceChips';
import type { ChatMessage } from './useChat';

const TICKS = { sending: 'Sent', saved: 'Saved', answered: 'Answered', failed: 'Not answered' };

export function UserBubble({ message: m, stageText, onRetry }: { message: ChatMessage; stageText: string | null; onRetry: () => void }) {
  const Tick = m.delivery === 'sending' ? Check : m.delivery === 'failed' ? Clock : CheckCheck;
  return (
    <div className={`bubble bubble-out ${m.fresh ? 'fresh' : ''}`} lang={isHindi(m.content) ? 'hi' : undefined}>
      <span className="sr-only">You: </span>
      {m.kind === 'resume' ? <ResumeCard message={m} stageText={stageText} /> : <p className="whitespace-pre-wrap">{m.content}</p>}
      <div className="meta">
        <time dateTime={m.createdAt}>{clock(m.createdAt)}</time>
        <Tick size={16} strokeWidth={2} className={m.delivery === 'answered' ? 'ticks' : ''} aria-hidden="true" />
        <span className="sr-only">{TICKS[m.delivery ?? 'answered']}</span>
      </div>
      {m.delivery === 'failed' && (
        m.kind === 'resume' && !m.file
          ? <ErrorText>{m.error} Send your resume again.</ErrorText>
          : <ErrorText action="Try again" onAction={onRetry}>{m.error}</ErrorText>
      )}
    </div>
  );
}

function ResumeCard({ message: m, stageText }: { message: ChatMessage; stageText: string | null }) {
  const size = m.file && (m.file.size < 1_048_576 ? `${Math.max(1, Math.round(m.file.size / 1024))} KB` : `${(m.file.size / 1_048_576).toFixed(1)} MB`);
  return (
    <div className="flex items-center gap-3">
      <FileText size={28} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">{m.content}</p>
        <p className="small" style={{ color: 'var(--muted-out)' }}>{[size, stageText].filter(Boolean).join(' · ') || 'Resume'}</p>
      </div>
    </div>
  );
}

interface AssistantProps {
  message: ChatMessage;
  onInfo: (section?: string) => void;
  onFeedback: (l: Label | null) => Promise<void>;
  onImprove?: (job: RankedJob | null) => void;
}

export function AssistantBubble({ message: m, onInfo, onFeedback, onImprove }: AssistantProps) {
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const jobs = m.jobs?.map((j) => `${j.title}, ${j.company}: ${j.url}`).join('\n');
    try { await navigator.clipboard.writeText([m.content, jobs].filter(Boolean).join('\n\n')); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard is blocked */ }
    setMenu(false);
  };
  return (
    <div className={`bubble bubble-in ${m.jobs ? 'job-list' : ''} ${m.fresh ? 'fresh' : ''}`} lang={isHindi(m.content) ? 'hi' : undefined}>
      <span className="sr-only">alumnxRoleFinder: </span>
      <RichText>{m.content}</RichText>
      {m.jobs && <JobList jobs={m.jobs} onImprove={onImprove} />}
      <SourceChips message={m} onOpen={onInfo} />
      <div className="foot">
        <FeedbackControl value={m.feedback} onSave={onFeedback} />
        <span className="ml-auto flex items-center gap-1">
          <time className="num" style={{ fontSize: 12.5 }} dateTime={m.createdAt}>{copied ? 'Copied' : clock(m.createdAt)}</time>
          <Popover.Root open={menu} onOpenChange={setMenu}>
            <Popover.Trigger className="menu-btn" aria-label="Message options"><EllipsisVertical size={18} strokeWidth={1.75} aria-hidden="true" /></Popover.Trigger>
            <Popover.Portal>
              <Popover.Content className="pop" align="end" sideOffset={4} aria-label="Message options">
                <button type="button" onClick={() => void copy()}><Copy {...ICON} />Copy</button>
                <button type="button" onClick={() => { setMenu(false); onInfo(); }}><Info {...ICON} />Message info</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </span>
      </div>
    </div>
  );
}

'use client';
import { useState } from 'react';
import type { KitReview } from '@/lib/kit/types';

export interface Decision { status: 'accepted' | 'kept'; text: string }
interface Props { review: KitReview; decisions: Record<number, Decision>; onDecide: (block: number, d: Decision) => void }

export function ResumeReview({ review, decisions, onDecide }: Props) {
  const { blocks, edits } = review;
  const [at, setAt] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const edit = edits[at];
  const decision = edit && decisions[edit.block];

  const go = (i: number) => { setAt(i); setDraft(null); };
  const decide = (d: Decision) => {
    if (!edit) return;
    onDecide(edit.block, d);
    setDraft(null);
    const next = edits.findIndex((e, i) => i > at && !decisions[e.block]);
    if (next !== -1) setAt(next);
  };

  return (
    <div className="kit-grid">
      <section aria-label="Your resume">
        <h3 className="section-title mb-2">Your resume</h3>
        {blocks.map((b, i) => {
          const n = edits.findIndex((e) => e.block === i);
          const d = decisions[i];
          const text = d?.status === 'accepted' ? d.text : b.text;
          if (n === -1) return <p key={i} className={`kit-line ${b.role}`}>{text}</p>;
          const mark = d?.status === 'accepted' ? 'mark-done' : d?.status === 'kept' ? '' : 'mark-change';
          return (
            <button key={i} type="button" className={`kit-line ${b.role} ${mark}`} aria-current={n === at} onClick={() => go(n)}>
              <small>{d?.status === 'accepted' ? 'Changed' : d?.status === 'kept' ? 'Kept yours' : 'Suggested change'}</small>{text}
            </button>
          );
        })}
      </section>
      <section aria-label="Suggested change">
        {!edit ? (
          <p>{review.reviewed ? 'Your resume already presents this experience clearly. Check the missing skills below.' : 'Resume review is at its free limit. Your score is ready; suggestions will be back later.'}</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <h3 className="section-title num">Change {at + 1} of {edits.length}</h3>
              <span className="flex gap-3">
                <button type="button" className="link min-h-8" disabled={at === 0} onClick={() => go(at - 1)}>Previous</button>
                <button type="button" className="link min-h-8" disabled={at === edits.length - 1} onClick={() => go(at + 1)}>Next</button>
              </span>
            </div>
            <p className="small muted mt-3">Now</p>
            <p>{blocks[edit.block]!.text}</p>
            <p className="small muted mt-3" id="suggested">Suggested</p>
            {draft === null ? <p>{decision?.status === 'accepted' ? decision.text : edit.after}</p>
              : <textarea className="field" rows={4} maxLength={600} aria-labelledby="suggested" value={draft} autoFocus onChange={(e) => setDraft(e.target.value)} />}
            <p className="small mt-3"><span className="muted">Why: </span>{edit.reason}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" disabled={draft !== null && !draft.trim()} onClick={() => decide({ status: 'accepted', text: (draft ?? edit.after).trim() })}>{draft === null ? 'Accept' : 'Save my version'}</button>
              {draft === null && <button type="button" className="btn" onClick={() => setDraft(decision?.status === 'accepted' ? decision.text : edit.after)}>Edit</button>}
              <button type="button" className="btn" onClick={() => decide({ status: 'kept', text: '' })}>Keep mine</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

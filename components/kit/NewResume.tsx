'use client';
import { useState } from 'react';
import { finalBlocks } from '@/lib/kit/final';
import type { KitReview } from '@/lib/kit/types';

interface Props {
  review: KitReview;
  changes: Record<number, string>;
  skills: string[];
  onChange: (block: number, text: string | null) => void;
  onSkill: (skill: string) => void;
}

export function NewResume({ review, changes, skills, onChange, onSkill }: Props) {
  const [editing, setEditing] = useState<{ block: number; text: string } | null>(null);
  const { blocks, edits, score } = review;
  return (
    <div className="kit-grid">
      <section aria-label="Your new resume" tabIndex={0}>
        <h3 className="section-title">Your new resume</h3>
        <p className="small muted mb-2">Green marks what changed.</p>
        {finalBlocks(blocks, changes, skills).map((b, i) => {
          const edit = edits.find((e) => e.block === i);
          if (editing?.block === i) {
            return (
              <div key={i} className="kit-line">
                <textarea className="field" rows={3} maxLength={600} autoFocus aria-label="Edit this line" value={editing.text} onChange={(e) => setEditing({ block: i, text: e.target.value })} />
                <button type="button" className="link" disabled={!editing.text.trim()} onClick={() => { onChange(i, editing.text.trim()); setEditing(null); }}>Save</button>
                <button type="button" className="link" onClick={() => setEditing(null)}>Cancel</button>
              </div>
            );
          }
          return (
            <div key={i} className={`kit-line ${b.role} ${b.changed ? 'mark-done' : ''}`}>
              {b.text}
              {edit && (changes[i] !== undefined ? (
                <>
                  <small className="was">Before: {blocks[i]!.text}</small>
                  <button type="button" className="link" onClick={() => setEditing({ block: i, text: changes[i]! })}>Edit</button>
                  <button type="button" className="link" onClick={() => onChange(i, null)}>Undo</button>
                </>
              ) : <div><button type="button" className="link" onClick={() => onChange(i, edit.after)}>Use the suggestion</button></div>)}
            </div>
          );
        })}
      </section>
      <section aria-label="Missing skills" tabIndex={0}>
        <h3 className="section-title">Skills this job asks for</h3>
        {score.missing.length > 0 ? (
          <fieldset className="mt-2">
            <legend className="small">Your resume doesn&apos;t mention these. Tick only the ones you really know, and we&apos;ll add them.</legend>
            {score.missing.map((s) => (
              <label key={s} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 shrink-0" checked={skills.includes(s)} onChange={() => onSkill(s)} />{s}</label>
            ))}
          </fieldset>
        ) : <p className="small mt-2">{review.requirements.length ? 'Your resume names every skill we found in this job.' : 'This job lists no skills to compare.'}</p>}
        {!edits.length && <p className="small mt-3">{review.reviewed ? 'Your experience is already worded clearly, so we changed no lines.' : 'AI suggestions are at their free limit right now. Your score is ready. Try again in a minute for new wording.'}</p>}
      </section>
    </div>
  );
}

'use client';
import { useState } from 'react';
import { FEELINGS } from '@/lib/client';
import type { Label } from '@/lib/types';

const FACES = { happy: '😊', neutral: '😐', not_happy: '🙁' };

export function FeedbackControl({ value, onSave }: { value: Label | null; onSave: (l: Label | null) => Promise<void> }) {
  const [shown, setShown] = useState<Label | null>(value);
  const [changing, setChanging] = useState(false);
  const [failed, setFailed] = useState(false);

  const choose = async (label: Label) => {
    const before = shown;
    setShown(label);
    setChanging(false);
    setFailed(false);
    try { await onSave(label); } catch { setShown(before); setFailed(true); }
  };

  if (shown && !changing) {
    return (
      <div className="feedback">
        <button type="button" className="face" aria-label={`You said: ${FEELINGS[shown]}. Change`} title="Change your feedback" onClick={() => setChanging(true)}><i aria-hidden="true">{FACES[shown]}</i>{FEELINGS[shown]}</button>
      </div>
    );
  }
  return (
    <div className="feedback" role="radiogroup" aria-label="Was this helpful?">
      <span className="mx-1">{failed ? <span className="tone-not_happy" role="alert">Feedback wasn&apos;t saved. Try again.</span> : 'Was this helpful?'}</span>
      {(Object.keys(FACES) as Label[]).map((l) => (
        <button key={l} type="button" role="radio" aria-checked={shown === l} aria-label={FEELINGS[l]} title={FEELINGS[l]} className="face" onClick={() => void choose(l)}><i aria-hidden="true">{FACES[l]}</i></button>
      ))}
    </div>
  );
}

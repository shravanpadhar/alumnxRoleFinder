'use client';
import { Frown, Meh, Smile } from 'lucide-react';
import { useState } from 'react';
import { FEELINGS } from '@/lib/client';
import type { Label } from '@/lib/types';

const FACES = { happy: Smile, neutral: Meh, not_happy: Frown };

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
    const Face = FACES[shown];
    return (
      <span className="feedback">
        <Face size={18} strokeWidth={2} className={`tone-${shown}`} aria-hidden="true" />
        <span className="mx-1">You said: {FEELINGS[shown]}</span>
        <button type="button" className="link min-h-8" onClick={() => setChanging(true)}>Change</button>
      </span>
    );
  }
  return (
    <span className="feedback" role="radiogroup" aria-label="Was this helpful?">
      <span className="mr-1">{failed ? <span className="tone-not_happy" role="alert">Feedback wasn&apos;t saved. Try again.</span> : 'Was this helpful?'}</span>
      {(Object.keys(FACES) as Label[]).map((l) => {
        const Face = FACES[l];
        return <button key={l} type="button" role="radio" aria-checked={shown === l} aria-label={FEELINGS[l]} title={FEELINGS[l]} className="face" onClick={() => void choose(l)}><Face size={20} strokeWidth={1.75} aria-hidden="true" /></button>;
      })}
    </span>
  );
}

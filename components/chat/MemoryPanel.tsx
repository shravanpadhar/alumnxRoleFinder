'use client';
import { Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ErrorText, ICON, Skeleton } from '@/components/ui';
import { api } from '@/lib/client';
import type { Profile } from '@/lib/types';

interface Memory { profile: Profile | null; facts: string[] }

export function MemoryPanel({ onDeletedAll }: { onDeletedAll: () => void }) {
  const [memory, setMemory] = useState<Memory | null>(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(() => { setError(''); api<Memory>('/api/me').then(setMemory, () => setError("Memory didn't load.")); }, []);
  useEffect(load, [load]);

  const remove = async (body: { scope: 'profile' | 'facts' | 'all'; fact?: string }) => {
    try {
      await api('/api/me', { method: 'DELETE', body });
      if (body.scope === 'all') onDeletedAll();
      else load();
    } catch { setError("That wasn't deleted. Try again."); }
  };
  const p = memory?.profile;
  const lines: [string, string][] = p ? ([
    ['Skills', p.skills.join(', ')], ['Target roles', p.targetTitles.join(', ')],
    ['Experience', p.yearsExperience === null ? '' : `${p.yearsExperience} years`],
    ['Qualifications', p.qualifications.join(', ')], ['Location', [...p.preferredLocations, p.country].filter(Boolean).join(', ')],
  ] as [string, string][]).filter(([, v]) => v) : [];

  return (
    <>
      {error && <div className="panel-part"><ErrorText action="Reload" onAction={load}>{error}</ErrorText></div>}
      <section className="panel-part">
        <h3 className="section-title">Goals and preferences</h3>
        {!memory ? <div className="mt-3"><Skeleton /></div>
          : !memory.facts.length ? <p className="small muted mt-1">Nothing yet. If you mention a goal, such as a role or city, it is saved here.</p>
            : <ul>{memory.facts.map((f) => (
              <li key={f} className="flex items-center justify-between gap-2 border-b border-line py-1 last:border-0">
                <span className="small min-w-0 break-words">{f}</span>
                <button type="button" className="icon-btn" aria-label={`Delete: ${f}`} onClick={() => void remove({ scope: 'facts', fact: f })}><Trash2 {...ICON} /></button>
              </li>))}</ul>}
      </section>
      <section className="panel-part">
        <h3 className="section-title">Resume profile</h3>
        {!memory ? <div className="mt-3"><Skeleton /></div>
          : !p ? <p className="small muted mt-1">No resume read yet.</p>
            : <>
              <p className="small mt-1">{p.headline}</p>
              <dl className="small mt-2 grid gap-2">{lines.map(([k, v]) => <div key={k}><dt className="muted">{k}</dt><dd>{v}</dd></div>)}</dl>
              <button type="button" className="btn mt-3" onClick={() => void remove({ scope: 'profile' })}>Delete resume profile</button>
            </>}
      </section>
      <section className="panel-part">
        <p className="small muted">Your history is tied to this browser. Anyone using this browser can see it.</p>
        {confirming ? (
          <div className="mt-3">
            <p className="small font-semibold">Delete all chats, memory and your resume profile? This can&apos;t be undone.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn btn-danger" onClick={() => void remove({ scope: 'all' })}>Delete everything</button>
              <button type="button" className="btn" onClick={() => setConfirming(false)}>Keep it</button>
            </div>
          </div>
        ) : <button type="button" className="btn btn-danger mt-3" onClick={() => setConfirming(true)}>Delete everything</button>}
      </section>
    </>
  );
}

'use client';
import { useState } from 'react';
import { ErrorText, Skeleton } from '@/components/ui';
import { api } from '@/lib/client';
import type { KitJob, Outreach } from '@/lib/kit/types';

export function OutreachDrafts({ request, job }: { request: object; job: KitJob }) {
  const [drafts, setDrafts] = useState<Outreach | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  const write = async () => {
    setBusy(true);
    setError('');
    try { setDrafts(await api<Outreach>('/api/kit/outreach', { method: 'POST', body: request })); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const copy = async (name: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(name); setTimeout(() => setCopied(''), 1500); }
    catch { setError("Copying isn't allowed in this browser. Select the text instead."); }
  };
  const apply = job.url && <a className="btn btn-primary" href={job.url} target="_blank" rel="noopener noreferrer" aria-label={`Apply for ${job.title} at ${job.company}, opens in a new tab`}>Apply</a>;

  if (busy) return <div className="grid max-w-2xl gap-4"><p role="status">Writing drafts</p><Skeleton rows={6} height={20} /></div>;
  if (!drafts) {
    return (
      <div className="max-w-2xl">
        <p>Draft a LinkedIn message and an email to the hiring manager. You add the name and send them yourself.</p>
        {error && <div className="mt-3"><ErrorText>{error}</ErrorText></div>}
        <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn" onClick={() => void write()}>Write drafts</button>{apply}</div>
      </div>
    );
  }
  const mail = `mailto:?subject=${encodeURIComponent(drafts.emailSubject)}&body=${encodeURIComponent(drafts.emailBody)}`;
  return (
    <div className="grid max-w-2xl gap-6">
      {drafts.fromTemplate && <p className="small muted">This is a fill-in template. AI drafting isn&apos;t available right now.</p>}
      <div>
        <label className="section-title" htmlFor="linkedin">LinkedIn message</label>
        <textarea id="linkedin" className="field mt-2" rows={5} value={drafts.linkedin} onChange={(e) => setDrafts({ ...drafts, linkedin: e.target.value })} />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className={`small num ${drafts.linkedin.length > 280 ? 'tone-not_happy' : 'muted'}`}>{drafts.linkedin.length} of 280 characters</span>
          <button type="button" className="btn" onClick={() => void copy('linkedin', drafts.linkedin)}>{copied === 'linkedin' ? 'Copied' : 'Copy'}</button>
        </div>
      </div>
      <div>
        <h3 className="section-title">Email</h3>
        <label className="small muted mt-2 block" htmlFor="subject">Subject</label>
        <input id="subject" className="field mt-1" value={drafts.emailSubject} onChange={(e) => setDrafts({ ...drafts, emailSubject: e.target.value })} />
        <label className="small muted mt-3 block" htmlFor="body">Message</label>
        <textarea id="body" className="field mt-1" rows={12} value={drafts.emailBody} onChange={(e) => setDrafts({ ...drafts, emailBody: e.target.value })} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="small muted num">{drafts.emailBody.length} characters</span>
          <span className="flex flex-wrap gap-2">
            <a className="btn" href={mail}>Open in email app</a>
            <button type="button" className="btn" onClick={() => void copy('email', `${drafts.emailSubject}\n\n${drafts.emailBody}`)}>{copied === 'email' ? 'Copied' : 'Copy'}</button>
          </span>
        </div>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
      {apply && <div><p className="small muted mb-2">Upload your new resume on the job page. We don&apos;t apply for you.</p>{apply}</div>}
    </div>
  );
}

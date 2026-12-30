'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ErrorText, ICON, Skeleton } from '@/components/ui';
import { api } from '@/lib/client';
import { buildDocx, fileName } from '@/lib/kit/build-docx';
import { finalBlocks } from '@/lib/kit/final';
import { atsScore } from '@/lib/kit/score';
import type { Block, KitReview } from '@/lib/kit/types';
import type { PrivateResume, RankedJob } from '@/lib/types';
import { NewResume } from './NewResume';
import { OutreachDrafts } from './OutreachDrafts';
import { ScoreBreakdown } from './ScoreBreakdown';
import { WeakReview } from './WeakReview';

interface Props { job: RankedJob | null; resume: PrivateResume | null; conversationId: string; onClose: () => void; onUpload: () => void }
type View = 'weak' | 'new' | 'outreach';

/** Opening the same job again reuses its review, which saves tokens and the daily limit. Kept in memory only. */
const seen = new WeakMap<PrivateResume, Map<string, KitReview>>();

export function KitSheet({ job, resume, conversationId, onClose, onUpload }: Props) {
  const cached = (resume && job && seen.get(resume)?.get(job.url)) || null;
  const [view, setView] = useState<View>('weak');
  const [title, setTitle] = useState(job?.title ?? '');
  const [jd, setJd] = useState('');
  const [pasting, setPasting] = useState(!job);
  const [review, setReview] = useState<KitReview | null>(cached);
  const [changes, setChanges] = useState<Record<number, string>>({});
  const [skills, setSkills] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checked, setChecked] = useState(false);
  const [saved, setSaved] = useState('');
  const started = useRef(false);
  const created = useRef(false);

  const request = { conversationId, jobUrl: job?.url ?? null, jobTitle: title, jdText: jd.trim() || null, lines: resume?.lines ?? [] };
  const run = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await api<KitReview>('/api/kit/review', { method: 'POST', body: request });
      if (resume && job && r.reviewed) seen.set(resume, (seen.get(resume) ?? new Map<string, KitReview>()).set(job.url, r));
      setReview(r);
      setChanges({});
      created.current = false;
      setSkills([]);
      setChecked(false);
      setPasting(false);
      setView('weak');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  useEffect(() => {
    if (started.current || !job || !resume || cached) return;
    started.current = true;
    void run();
  });

  const create = () => {
    // Coming back from the review keeps the user's own edits.
    if (!created.current) setChanges(Object.fromEntries(review!.edits.map((e) => [e.block, e.after])));
    created.current = true;
    setView('new');
  };
  // Any later change needs a fresh check before downloading.
  const touched = () => { setChecked(false); setSaved(''); };

  const count = Object.keys(changes).length + (skills.length ? 1 : 0);
  const score = review && atsScore({
    resume: finalBlocks(review.blocks, changes, skills).map((b) => b.text).join('\n'), jd: '', jobTitle: review.job.title,
    requirements: review.requirements, yearsExperience: review.yearsExperience, requiredYears: review.requiredYears,
  });

  const download = async (marked: boolean) => {
    if (!review || !resume) return;
    setSaved('');
    setError('');
    try {
      const originals = new Map(resume.removed.map((r) => [r.line, r.original]));
      // Contact lines go back in here, on this device only.
      const own = (b: Block) => Array.from({ length: b.to - b.from + 1 }, (_, k) => (originals.get(b.from + k) ?? resume.lines[b.from + k] ?? '').trim()).filter(Boolean).join(' ');
      const name = fileName(review.job.company, marked);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(await buildDocx(finalBlocks(review.blocks, changes, skills, own), marked));
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      setSaved(`${name} was downloaded.`);
    } catch { setError("The file wasn't created. Try again."); }
  };

  const heading = review ? `${review.job.title}${review.job.company ? ` at ${review.job.company}` : ''}` : job ? `${job.title} at ${job.company}` : 'Match a job description';
  const apply = review?.job.url && <a className="btn btn-primary" href={review.job.url} target="_blank" rel="noopener noreferrer" aria-label={`Apply for ${heading} on Alumnx, opens in a new tab`}>Apply</a>;
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="kit" aria-describedby={undefined}>
          <div className="panel-bar">
            <Dialog.Title className="panel-title min-w-0 break-words py-3">{heading}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Close"><X {...ICON} /></Dialog.Close>
          </div>

          {!resume ? (
            <div className="panel-body p-5">
              <p>Send your resume again to edit it. We don&apos;t keep a copy.</p>
              <button type="button" className="btn btn-primary mt-4" onClick={onUpload}>Send resume</button>
            </div>
          ) : busy ? (
            <div className="panel-body grid content-start gap-4 p-5"><p role="status">Comparing your resume with this job. This can take up to a minute.</p><Skeleton rows={6} height={20} /></div>
          ) : !review || pasting ? (
            <div className="panel-body p-5">
              <div className="max-w-2xl">
                {!job && <label className="mt-1 block"><span className="small font-semibold">Job title</span><input className="field mt-1" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} /></label>}
                <label className="mt-4 block">
                  <span className="small font-semibold">{job ? 'Full job description (optional)' : 'Job description'}</span>
                  <textarea className="field mt-1" rows={8} value={jd} maxLength={12000} onChange={(e) => setJd(e.target.value)} />
                </label>
                {error && <div className="mt-3"><ErrorText>{error}</ErrorText></div>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" disabled={!job && (!title.trim() || jd.trim().length < 80)} onClick={() => void run()}>Check my resume</button>
                  {review && <button type="button" className="btn" onClick={() => setPasting(false)}>Back to review</button>}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="border-b border-line px-5 pt-2"><ScoreBreakdown before={review.score} after={score!} created={view !== 'weak'} changed={count} /></div>
              {view === 'weak' && (
                <>
                  {review.shortDescription && <p className="notice">We could only get a short summary of this job. <a className="link" href={review.job.url ?? undefined} target="_blank" rel="noopener noreferrer">Open the job page</a>, copy the description, then <button type="button" className="link" onClick={() => setPasting(true)}>paste it here</button></p>}
                  <WeakReview review={review} />
                  <div className="kit-foot">
                    <p className="small min-w-0 flex-1">We reword your weak lines for this job. We never add a skill you don&apos;t have.</p>
                    <button type="button" className="btn btn-primary" onClick={create}>Create ATS-friendly resume</button>
                  </div>
                </>
              )}
              {view === 'new' && (
                <>
                  <NewResume review={review} changes={changes} skills={skills}
                    onChange={(i, text) => { touched(); setChanges((all) => { const next = { ...all }; if (text === null) delete next[i]; else next[i] = text; return next; }); }}
                    onSkill={(s) => { touched(); setSkills((all) => (all.includes(s) ? all.filter((x) => x !== s) : [...all, s])); }} />
                  <div className="kit-foot">
                    <div className="min-w-0">
                      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 shrink-0" checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>I have checked that every line is true</span></label>
                      <p className="small" role="status">{saved}</p>
                      {error && <ErrorText>{error}</ErrorText>}
                      <p className="small">
                        <button type="button" className="link mr-4" onClick={() => setView('weak')}>Back</button>
                        <button type="button" className="link mr-4" disabled={!checked || !count} onClick={() => void download(true)}>Download with changes marked</button>
                        <button type="button" className="link" onClick={() => setView('outreach')}>Draft a message to the recruiter</button>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={`btn ${apply ? '' : 'btn-primary'}`} disabled={!checked} onClick={() => void download(false)}>Download resume</button>
                      {apply}
                    </div>
                  </div>
                </>
              )}
              {view === 'outreach' && (
                <div className="panel-body p-5">
                  <button type="button" className="link mb-3" onClick={() => setView('new')}>Back to your resume</button>
                  <OutreachDrafts request={request} job={review.job} />
                </div>
              )}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

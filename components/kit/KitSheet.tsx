'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useState } from 'react';
import { ErrorText, ICON, Skeleton } from '@/components/ui';
import { api } from '@/lib/client';
import { buildDocx, fileName, type FinalBlock } from '@/lib/kit/build-docx';
import { atsScore } from '@/lib/kit/score';
import type { KitReview } from '@/lib/kit/types';
import type { PrivateResume, RankedJob } from '@/lib/types';
import { OutreachDrafts } from './OutreachDrafts';
import { ResumeReview, type Decision } from './ResumeReview';
import { ScoreBreakdown } from './ScoreBreakdown';

interface Props { job: RankedJob | null; resume: PrivateResume | null; conversationId: string; onClose: () => void; onUpload: () => void }
const STEPS = ['Review', 'Download', 'Reach out'] as const;
const SHORT = 600;

export function KitSheet({ job, resume, conversationId, onClose, onUpload }: Props) {
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState(job?.title ?? '');
  const [jd, setJd] = useState('');
  const [pasting, setPasting] = useState(!job);
  const [review, setReview] = useState<KitReview | null>(null);
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checked, setChecked] = useState(false);
  const [saved, setSaved] = useState('');

  const request = { conversationId, jobUrl: job?.url ?? null, jobTitle: title, jdText: jd.trim() || null, lines: resume?.lines ?? [] };
  const run = async () => {
    setBusy(true);
    setError('');
    try {
      setReview(await api<KitReview>('/api/kit/review', { method: 'POST', body: request }));
      setDecisions({});
      setPasting(false);
      setStep(0);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const textOf = (i: number) => (decisions[i]?.status === 'accepted' ? decisions[i].text : review!.blocks[i]!.text);
  const score = review && atsScore({
    resume: review.blocks.map((_, i) => textOf(i)).join('\n'), jd: '', jobTitle: review.job.title, requirements: review.requirements,
    yearsExperience: review.yearsExperience, requiredYears: review.requiredYears,
  });
  const changed = Object.values(decisions).filter((d) => d.status === 'accepted').length;

  const download = async (marked: boolean) => {
    if (!review || !resume) return;
    setSaved('');
    setError('');
    try {
      const originals = new Map(resume.removed.map((r) => [r.line, r.original]));
      const blocks: FinalBlock[] = review.blocks.map((b, i) => {
        const accepted = decisions[i]?.status === 'accepted';
        // Contact lines go back in here, on this device only.
        const own = Array.from({ length: b.to - b.from + 1 }, (_, k) => (originals.get(b.from + k) ?? resume.lines[b.from + k] ?? '').trim()).filter(Boolean).join(' ');
        return { ...b, text: accepted ? textOf(i) : own, changed: accepted };
      });
      const name = fileName(review.job.company, marked);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(await buildDocx(blocks, marked));
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      setSaved(`${name} was downloaded.`);
    } catch { setError("The file wasn't created. Try again."); }
  };

  const heading = review ? `${review.job.title}${review.job.company ? ` at ${review.job.company}` : ''}` : job ? `${job.title} at ${job.company}` : 'Match a job description';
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
                {job && <p>Get an estimated ATS match and suggested wording for this job.</p>}
                {!job && <label className="mt-1 block"><span className="small font-semibold">Job title</span><input className="field mt-1" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} /></label>}
                <label className="mt-4 block">
                  <span className="small font-semibold">{job ? 'Full job description (optional)' : 'Job description'}</span>
                  <textarea className="field mt-1" rows={8} value={jd} maxLength={12000} onChange={(e) => setJd(e.target.value)} />
                </label>
                {job && job.description.length < SHORT && <p className="small muted mt-2">The portal gave a short summary of this job. Paste the full description for a better result.</p>}
                {error && <div className="mt-3"><ErrorText>{error}</ErrorText></div>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" disabled={!job && (!title.trim() || jd.trim().length < 80)} onClick={() => void run()}>Check my resume</button>
                  {review && <button type="button" className="btn" onClick={() => setPasting(false)}>Back to review</button>}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="border-b border-line px-5 pt-2">
                <ScoreBreakdown before={review.score} after={score!} changed={changed} />
                <nav className="steps mt-1" aria-label="Steps">
                  {STEPS.map((s, i) => <button key={s} type="button" aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)}>{i + 1}. {s}</button>)}
                </nav>
              </div>
              {step === 0 && (
                <>
                  {review.shortDescription && (
                    <p className="notice">This score uses a short job summary. Paste the full description for a better result. <button type="button" className="link" onClick={() => setPasting(true)}>Paste it</button></p>
                  )}
                  <ResumeReview review={review} decisions={decisions} onDecide={(i, d) => setDecisions((all) => ({ ...all, [i]: d }))} />
                  <div className="kit-foot">
                    <p className="small min-w-0 flex-1">{!review.requirements.length ? 'This job lists no skills to compare. Paste the full description for a useful score.' : score!.missing.length ? <>Missing from your resume: <strong>{score!.missing.join(', ')}</strong>. Add these only if you know them.</> : 'Your resume names every skill we found in this job.'}</p>
                    <button type="button" className="btn btn-primary" onClick={() => setStep(1)}>Continue</button>
                  </div>
                </>
              )}
              {step === 1 && (
                <div className="panel-body p-5">
                  <div className="max-w-2xl">
                    <p>Your resume is built on this device as a one-column Word file. Your contact details go back in here, and are not sent to us.</p>
                    <label className="mt-5 flex items-start gap-3">
                      <input type="checkbox" className="mt-1 size-5 shrink-0" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                      <span>I have checked that every line is true</span>
                    </label>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" className="btn btn-primary" disabled={!checked} onClick={() => void download(false)}>Download resume</button>
                      <button type="button" className="btn" disabled={!checked || !changed} onClick={() => void download(true)}>Download marked copy</button>
                    </div>
                    {!changed && <p className="small muted mt-2">The marked copy is available after you accept a change.</p>}
                    <p className="small mt-3" role="status">{saved}</p>
                    {error && <ErrorText>{error}</ErrorText>}
                  </div>
                </div>
              )}
              {step === 2 && <div className="panel-body p-5"><OutreachDrafts request={request} job={review.job} /></div>}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

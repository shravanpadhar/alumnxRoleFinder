'use client';
import { useState } from 'react';
import type { RankedJob } from '@/lib/types';

interface Props { jobs: RankedJob[]; onImprove?: (job: RankedJob | null) => void }

export function JobList({ jobs, onImprove }: Props) {
  return (
    <div className="mt-3">
      {jobs.map((job, i) => <Row key={job.url} job={job} folded={i > 1} onImprove={onImprove} />)}
      <p className="small muted border-t border-line pt-3">
        Match score is a rule-based estimate, not a hiring probability.
        {onImprove && <> <button type="button" className="link" onClick={() => onImprove(null)}>Use another job description</button></>}
      </p>
    </div>
  );
}

function Row({ job, folded, onImprove }: { job: RankedJob; folded: boolean; onImprove?: (job: RankedJob) => void }) {
  const [open, setOpen] = useState(!folded);
  return (
    <article className={`job ${open ? '' : 'folded'}`}>
      <h3>{job.title}</h3>
      <p><span className="company">{job.company}</span>{job.location && <span className="muted"> · {job.location}</span>}</p>
      <div className="score num">{job.score}<small>Match score</small></div>
      <p className="job-reason">{job.reason}</p>
      <dl>
        {job.matched.length > 0 && <><dt>You have</dt><dd>{job.matched.slice(0, 8).join(', ')}</dd></>}
        {job.missing.length > 0 && <><dt>Not on your resume</dt><dd>{job.missing.join(', ')}</dd></>}
        {job.notes.length > 0 && <><dt>Note</dt><dd>{job.notes.join('. ')}</dd></>}
      </dl>
      <div className="job-actions">
        <a className="btn btn-primary" href={job.url} target="_blank" rel="noopener noreferrer" aria-label={`Apply for ${job.title} at ${job.company}, opens in a new tab`}>Apply</a>
        {onImprove && <button type="button" className="btn" onClick={() => onImprove(job)}>Improve my resume for this job</button>}
        <button type="button" className="btn job-toggle" aria-expanded={open} onClick={() => setOpen(true)}>Show details</button>
      </div>
    </article>
  );
}

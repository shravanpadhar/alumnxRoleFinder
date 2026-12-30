import { skillsLine } from '@/lib/kit/final';
import type { KitReview } from '@/lib/kit/types';

/** The full job next to the full resume. Weak lines are red, each with its reason. */
export function WeakReview({ review }: { review: KitReview }) {
  const { blocks, edits, score } = review;
  const skills = skillsLine(blocks);
  return (
    <div className="kit-grid">
      <section aria-label="Job description" tabIndex={0}>
        <h3 className="section-title mb-2">Job description</h3>
        <p className="jd">{review.jdText}</p>
      </section>
      <section aria-label="Your resume" tabIndex={0}>
        <h3 className="section-title">Your resume</h3>
        <p className="small muted mb-2">{edits.length || score.missing.length ? 'Red marks the weak parts for this job.' : 'We found no weak parts for this job.'}</p>
        {blocks.map((b, i) => {
          const why = [
            edits.find((e) => e.block === i)?.reason,
            i === skills && score.missing.length ? `Skills in this job that you don't list: ${score.missing.join(', ')}` : '',
          ].filter(Boolean);
          return (
            <div key={i} className={`kit-line ${b.role} ${why.length ? 'mark-change' : ''}`}>
              {b.text}
              {why.map((w) => <small key={w}>Weak: {w}</small>)}
            </div>
          );
        })}
        {skills === -1 && score.missing.length > 0 && <div className="kit-line mark-change"><small>Weak: no skills section. This job asks for {score.missing.join(', ')}</small></div>}
      </section>
    </div>
  );
}

import 'server-only';
import { z } from 'zod';
import { findShownJob, getMemory, ownsConversation } from '../db/conversations';
import { errors } from '../errors';
import { fullDescription } from '../jobs/page';
import { requiredYears } from '../jobs/rank';
import { redactResume, redactText } from '../redact';

export const KitBody = z.object({
  conversationId: z.uuid(),
  /** A job already shown in this chat, or null for a pasted description. */
  jobUrl: z.string().max(2000).nullable(),
  jobTitle: z.string().trim().max(150),
  jdText: z.string().trim().max(12_000).nullable(),
  lines: z.array(z.string().max(2000)).min(1).max(600),
});

/** Checks ownership, finds the job text and redacts the resume again before any AI call. */
export async function loadKit(userId: string | null, body: z.infer<typeof KitBody>) {
  if (!userId || !(await ownsConversation(userId, body.conversationId))) throw errors.notFound();
  const shown = body.jobUrl ? await findShownJob(userId, body.conversationId, body.jobUrl) : null;
  if (body.jobUrl && !shown) throw errors.notFound();
  const page = shown && !body.jdText ? await fullDescription(shown.url) : null;
  const jdText = body.jdText || [shown?.description, page, shown?.tags.length ? `Skills: ${shown.tags.join(', ')}` : ''].filter(Boolean).join('\n\n');
  const jd = redactText(jdText);
  if (!jd) throw errors.badRequest('Paste the job description first.');
  const lines = body.lines.map((l) => redactText(l).replace(/[\r\n]+/g, ' '));
  const checked = redactResume(lines.join('\n'));
  const safe = checked.split('\n');
  const { profile } = await getMemory(userId);
  return {
    job: { title: body.jobTitle || shown?.title || 'this role', company: shown?.company ?? '', url: shown?.url ?? null },
    tags: shown?.tags ?? [],
    jd,
    /** For display only. AI calls use the redacted `jd`. */
    jdText,
    lines: safe.length === lines.length ? safe : lines,
    yearsExperience: profile?.yearsExperience ?? null,
    requiredYears: requiredYears(jd),
    shortDescription: !body.jdText && !page && jd.length < 600,
  };
}
export type KitInput = Awaited<ReturnType<typeof loadKit>>;

/** Resume first, then the job description, within about 4,500 tokens. */
export function budget(resume: string, jd: string): { resume: string; jd: string } {
  const r = resume.slice(0, 11_000);
  return { resume: r, jd: jd.slice(0, Math.max(3000, 16_000 - r.length)) };
}

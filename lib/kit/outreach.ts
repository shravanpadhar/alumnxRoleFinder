import 'server-only';
import { callAI } from '../ai/gateway';
import { OUTREACH_SYSTEM, esc } from '../ai/prompts';
import { OutreachSchema } from '../ai/schemas';
import { findSkills } from '../resume/skills';
import { budget, type KitInput } from './job';
import { groundRequirements } from './score';
import { newClaims } from './truth';
import type { Outreach } from './types';

/** Cuts at the last full sentence that fits. */
export function fitLinkedin(s: string, max = 280): string {
  const text = s.trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '), /[.!?]$/.test(cut) ? cut.length - 1 : -1);
  return end > 60 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' ', max - 1))}…`;
}

export function template(title: string, company: string, skills: string[]): Outreach {
  const role = company ? `${title} role at ${company}` : `${title} role`;
  const have = skills.slice(0, 3).join(', ');
  return {
    linkedin: fitLinkedin(`Hi [Hiring manager], I'm interested in the ${role}.${have ? ` I have worked with ${have}.` : ''} Could I send you my resume?`),
    emailSubject: `Application for ${title}`.slice(0, 60),
    emailBody: `Hi [Hiring manager],\n\nI'm writing about the ${role}.${have ? ` My resume shows work with ${have}, which your description asks for.` : ''}\n\n[Add one result from your resume that fits this role.]\n\nWould you be open to a short call about the role? My resume is attached.\n\nThank you,\n[Your name]`,
    fromTemplate: true,
  };
}

export async function writeOutreach(k: KitInput, conversationId: string): Promise<Outreach> {
  const resume = k.lines.join('\n');
  const skills = findSkills(k.jd);
  const requirements = groundRequirements([...k.tags, ...skills].map((term) => ({ term, level: 'must' as const })), k.jd);
  const text = budget(resume, k.jd);
  const user = `<job>\n${esc(`${k.job.title}\n${k.job.company}\n${text.jd}`)}\n</job>\n<resume>\n${esc(text.resume)}\n</resume>`;
  let problem = '';
  for (let i = 0; i < 2; i++) {
    const ai = await callAI({
      stage: 'outreach', system: OUTREACH_SYSTEM, schema: OutreachSchema, conversationId, turnId: null,
      user: problem ? `${user}\nYour last reply contained details that are not in the resume: ${esc(problem)}. Rewrite it using only supported details.` : user,
    });
    if (!ai) break;
    // The job text may supply numbers, but a skill counts only if the resume has it.
    const all = `${ai.linkedin}\n${ai.emailSubject}\n${ai.emailBody}`;
    const bad = [...newClaims(all, resume, [], `${k.jd}\n${k.job.title}\n${k.job.company}`), ...newClaims(all, resume, requirements).filter((c) => c.startsWith('skill:'))];
    if (!bad.length) return { linkedin: fitLinkedin(ai.linkedin), emailSubject: ai.emailSubject.trim().slice(0, 80), emailBody: ai.emailBody.trim(), fromTemplate: false };
    problem = bad.join(', ');
  }
  const have = findSkills(resume);
  return template(k.job.title, k.job.company, skills.filter((s) => have.includes(s)));
}

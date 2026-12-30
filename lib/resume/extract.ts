import 'server-only';
import { callAI } from '../ai/gateway';
import { RESUME_SYSTEM, esc } from '../ai/prompts';
import { ProfileSchema } from '../ai/schemas';
import { redactText } from '../redact';
import type { Profile } from '../types';
import { findSkills, findTitles, uniqueSkills } from './skills';

const clip = (list: string[], n: number) => uniqueSkills(list.map((s) => redactText(s))).slice(0, n);

/** `text` must already be redacted. */
export async function extractProfile(text: string, ids: { conversationId: string; turnId: string }): Promise<Profile> {
  const ai = await callAI({ stage: 'resume_extract', system: RESUME_SYSTEM, user: `<resume>${esc(text)}</resume>`, schema: ProfileSchema, ...ids });
  if (!ai) return profileByRules(text);
  const years = ai.yearsExperience;
  return {
    headline: redactText(ai.headline).slice(0, 120),
    // The model can miss a skill that is only named inside a bullet point.
    skills: clip([...ai.skills.slice(0, 25), ...findSkills(text)], 40),
    targetTitles: clip(ai.targetTitles, 4),
    yearsExperience: years !== null && years >= 0 && years <= 60 ? Math.round(years * 10) / 10 : null,
    qualifications: ai.qualifications.map((s) => redactText(s).slice(0, 120)).slice(0, 8),
    preferredLocations: clip(ai.preferredLocations, 5),
    country: ai.country?.slice(0, 60) || null,
  };
}

export function profileByRules(text: string): Profile {
  const skills = findSkills(text);
  const titles = findTitles(text);
  const years = text.match(/(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years|yrs)(?:\s+of)?\s+(?:\w+\s+){0,3}experience/i);
  return {
    headline: titles[0] ?? 'Job seeker',
    skills, targetTitles: titles,
    yearsExperience: years ? Number(years[1]) : null,
    qualifications: text.split('\n').filter((l) => /\b(B\.?Tech|B\.?E\b|B\.?Sc|BCA|M\.?Tech|M\.?Sc|MCA|MBA|Ph\.?D|Bachelor|Master)/i.test(l)).map((l) => redactText(l).slice(0, 120)).slice(0, 4),
    preferredLocations: [],
    country: /\bIndia\b/i.test(text) ? 'India' : null,
  };
}

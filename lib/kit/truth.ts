// lib/kit/truth.ts
import { hasTerm } from '../jobs/rank';
import { findSkills } from '../resume/skills';
import type { Requirement } from './score';

const numbers = (s: string) => (s.replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

/** Reasons to reject AI-written text. An empty list means nothing new was detected. */
export function newClaims(text: string, resume: string, requirements: Requirement[], alsoAllowed = ''): string[] {
  const known = new Set(numbers(`${resume}\n${alsoAllowed}`));
  const out = [...new Set(numbers(text))].filter((n) => !known.has(n)).map((n) => `number:${n}`);
  for (const r of requirements) {
    if (hasTerm(text, r.term) && !hasTerm(resume, r.term) && !hasTerm(alsoAllowed, r.term)) out.push(`skill:${r.term}`);
  }
  return out;
}

/**
 * Resume edits get a stricter check. It uses every requirement the model named, even ones that are
 * not in the job, and looks at their single words too, so "distributed processing" can't slip past "Distributed Systems".
 */
export function editClaims(after: string, resume: string, named: string[]): string[] {
  const terms = [...named, ...findSkills(after)].map((term): Requirement => ({ term, level: 'must' }));
  const out = newClaims(after, resume, terms);
  const words = (s: string) => new Set(s.toLowerCase().match(/[a-z]{6,}/g) ?? []);
  const known = words(resume);
  const used = words(after);
  for (const w of words(named.join(' '))) if (used.has(w) && !known.has(w)) out.push(`word:${w}`);
  return out;
}

// lib/kit/truth.ts
import { hasTerm } from '../jobs/rank';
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

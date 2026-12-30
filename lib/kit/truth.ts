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

const BOAST = /\b(?:complex|advanced|scalable|robust|high[-\u2010\u2011 ][a-z]+|large[-\u2010\u2011 ]scale|enterprise|mission[-\u2010\u2011 ]critical|cutting[-\u2010\u2011 ]edge|seamless|reliab\w+|efficien\w+|significant(?:ly)?|successfully|expert(?:ise)?|proficien(?:t|cy)|extensive|proven|optimi[sz]\w+|improv\w+|enhanc\w+|increas\w+|automat\w+|driv(?:e|es|ing)|ensur\w+|enabl\w+|demonstrat\w+|leverag\w+)\b/gi;

/**
 * One click applies every edit, so a rewrite may not claim more than its own line:
 * no praise or effect it doesn't state, and no skill moved in from another part of the resume.
 */
export function overstates(before: string, after: string, isSummary: boolean): string[] {
  const own = before.toLowerCase();
  const boasts = (after.toLowerCase().match(BOAST) ?? []).filter((w) => !own.includes(w));
  const moved = isSummary ? [] : findSkills(after).filter((s) => !hasTerm(before, s));
  return [...boasts, ...moved];
}

/** Cuts an added ending such as ", automating data refresh" unless its words come from the original line. Empty if the cut would lose part of that line. */
export function trimTail(before: string, after: string): string {
  const m = after.match(/^(.+?),\s+(?:thereby\s+|while\s+)?[a-z]+ing\b([^,]*)$/i);
  if (!m) return after;
  const own = before.toLowerCase();
  const words = m[2]!.toLowerCase().match(/[a-z]{4,}|\d+/g) ?? [];
  if (words.length > 0 && words.every((w) => own.includes(w))) return after;
  const cut = m[1]!.toLowerCase();
  return words.filter((w) => own.includes(w) && !cut.includes(w)).length >= 2 ? '' : m[1]!;
}

const ROLE = /\b(?:engineer|developer|scientist|analyst|architect|manager|lead|consultant|specialist|administrator|designer|researcher|intern|head|director|senior|junior|principal|founder)s?\b/gi;

/** A rewrite may not give the person a different job title or level, such as the title of the job itself. */
export const newRole = (before: string, after: string): string[] => {
  const own = before.toLowerCase();
  return (after.toLowerCase().match(ROLE) ?? []).filter((w) => !own.includes(w.replace(/s$/, '')));
};

/** True when the rewrite only moves the same words around. */
export const onlyReordered = (before: string, after: string) => {
  const key = (s: string) => (s.toLowerCase().match(/[a-z0-9+#.]*[a-z0-9+#]/g) ?? []).sort().join(' ');
  return key(before) === key(after);
};

/** Skills the line names now but the rewrite leaves out. */
export const lostSkills = (before: string, after: string, terms: string[]) =>
  [...terms, ...findSkills(before)].filter((t) => hasTerm(before, t) && !hasTerm(after, t));

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** Numbers the line has now but the rewrite leaves out. They are often the strongest part of a bullet. */
export const lostNumbers = (before: string, after: string) => {
  const kept = new Set(numbers(after));
  WORDS.forEach((w, n) => { if (new RegExp(`\\b${w}\\b`, 'i').test(after)) kept.add(n); });
  return numbers(before).filter((n) => !kept.has(n));
};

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

// lib/kit/score.ts
import { hasTerm } from '../jobs/rank';
import { findSkills } from '../resume/skills';

export interface Requirement { term: string; level: 'must' | 'nice' }
export interface AtsPart { label: string; weight: number; value: number; detail: string }
export interface AtsScore { total: number; parts: AtsPart[]; matched: string[]; missing: string[] }

export interface AtsInput {
  resume: string;            // redacted text, with [email] and [phone] markers
  jd: string;
  jobTitle: string;
  requirements: Requirement[];
  yearsExperience: number | null;
  requiredYears: number | null;
}

/** Keep only terms that really appear in the job description, once each. */
export function groundRequirements(reqs: Requirement[], jd: string): Requirement[] {
  const seen = new Set<string>();
  return reqs.filter((r) => {
    const k = r.term.toLowerCase().trim();
    if (!k || seen.has(k) || !hasTerm(jd, r.term)) return false;
    seen.add(k);
    return true;
  });
}

const NOT_SKILLS = /^(?:in[- ])?(?:office|remote|hybrid|on-?site|fresher|full[- ]?time|part[- ]?time)$/i;

/** Uses the model's list, or the portal tags and known skill names when the model gave nothing usable. */
export function pickRequirements(ai: Requirement[] | null, tags: string[], jd: string): Requirement[] {
  const clean = (list: Requirement[]) => groundRequirements(list, jd).filter((r) => !NOT_SKILLS.test(r.term.trim())).slice(0, 20);
  const fromAi = clean(ai ?? []);
  return fromAi.length ? fromAi : clean([...tags, ...findSkills(jd)].map((term) => ({ term, level: 'must' })));
}

export function atsScore(i: AtsInput): AtsScore {
  const has = (r: Requirement) => hasTerm(i.resume, r.term);
  const parts: AtsPart[] = [];
  const cover = (level: Requirement['level'], label: string, weight: number) => {
    const all = i.requirements.filter((r) => r.level === level);
    if (!all.length) return;
    const hit = all.filter(has).length;
    parts.push({ label, weight, value: hit / all.length, detail: `${hit} of ${all.length} found` });
  };
  cover('must', 'Required skills', 50);
  cover('nice', 'Preferred skills', 15);

  const titleWords = i.jobTitle.toLowerCase().split(/[^a-z0-9+#]+/).filter((w) => w.length > 1);
  if (titleWords.length) {
    const hit = titleWords.filter((w) => hasTerm(i.resume, w)).length;
    parts.push({ label: 'Job title words', weight: 10, value: hit / titleWords.length, detail: `${hit} of ${titleWords.length} found` });
  }
  if (i.requiredYears !== null && i.yearsExperience !== null) {
    const ok = i.requiredYears === 0 ? 1 : Math.min(1, i.yearsExperience / i.requiredYears);
    parts.push({ label: 'Experience', weight: 10, value: ok, detail: `${i.yearsExperience} of ${i.requiredYears} years` });
  }
  const checks: [string, boolean][] = [
    ['email', i.resume.includes('[email]')],
    ['phone', i.resume.includes('[phone]')],
    ['experience or projects section', /^\s*(?:work |professional )?(?:experience|projects|internships?)\b/im.test(i.resume)],
    ['education section', /^\s*education\b/im.test(i.resume)],
    ['skills section', /^\s*(?:technical |core |key )?skills\b/im.test(i.resume)],
    ['dates', /\b(?:19|20)\d{2}\b/.test(i.resume)],
  ];
  const absent = checks.filter(([, ok]) => !ok).map(([n]) => n);
  parts.push({
    label: 'Easy to parse', weight: 15, value: 1 - absent.length / checks.length,
    detail: absent.length ? `Not found: ${absent.join(', ')}` : 'All basics found',
  });

  const weight = parts.reduce((s, p) => s + p.weight, 0);
  return {
    total: Math.round((100 * parts.reduce((s, p) => s + p.weight * p.value, 0)) / weight),
    parts,
    matched: i.requirements.filter(has).map((r) => r.term),
    missing: i.requirements.filter((r) => !has(r)).map((r) => r.term),
  };
}

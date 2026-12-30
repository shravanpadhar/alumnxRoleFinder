// lib/jobs/rank.ts
import type { Job, Profile, RankedJob } from '../types';

const ALIASES: Record<string, string[]> = {
  'machine learning': ['ml', 'machine-learning'],
  'natural language processing': ['nlp'],
  'large language models': ['llm', 'llms', 'llm apis', 'large language model'],
  'retrieval augmented generation': ['rag', 'retrieval-augmented generation'],
  'model context protocol': ['mcp'],
  javascript: ['js'],
  typescript: ['ts'],
  'node.js': ['node', 'nodejs'],
  react: ['reactjs', 'react.js'],
  postgresql: ['postgres'],
  kubernetes: ['k8s'],
  'scikit-learn': ['sklearn', 'scikit learn'],
  'amazon web services': ['aws'],
  'google cloud': ['gcp', 'google cloud platform'],
};
const CANON = new Map(Object.entries(ALIASES).flatMap(([k, v]) => [[k, k], ...v.map((a) => [a, k])] as [string, string][]));
export const canon = (s: string) => {
  const k = s.toLowerCase().trim();
  return CANON.get(k) ?? k;
};

// Too ambiguous in prose; counted only when they appear as a tag.
const TAG_ONLY = new Set(['r', 'c', 'go', 'ts', 'js', 'node', 'excel']);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentions = (text: string, term: string) =>
  new RegExp(`(?<![\\w+#.])${esc(term)}(?![\\w+#])`, 'i').test(text);
const formsOf = (skill: string) => [skill, ...(ALIASES[skill] ?? [])];
/** True if the text names this term or one of its known aliases. */
export const hasTerm = (text: string, term: string) => {
  const t = canon(term);
  return [term.toLowerCase().trim(), ...formsOf(t)].some((f) => mentions(text, f));
};

/** Too broad to be a skill or a gap. */
const BROAD = new Set(['ai', 'ai/ml', 'artificial intelligence', 'it', 'software', 'tech', 'technology']);

/** Job tags that the resume names but the profile left out, so they are never shown as gaps. */
export const namedTags = (jobs: Job[], resume: string) =>
  jobs.flatMap((j) => j.tags).filter((t) => !TAG_ONLY.has(t.toLowerCase().trim()) && !BROAD.has(canon(t)) && hasTerm(resume, t));

function hasSkill(job: Job, skill: string): boolean {
  if (job.tags.some((t) => canon(t) === skill)) return true;
  const text = `${job.title}\n${job.description}`;
  return formsOf(skill).some((f) => !TAG_ONLY.has(f) && mentions(text, f));
}

export function requiredYears(text: string): number | null {
  const s = text.replace(/[\u2010-\u2015]/g, '-');
  if (/experience:\s*fresher/i.test(s)) return 0;
  const m = s.match(/(\d{1,2})\s*(?:\+|(?:-|to)\s*\d{1,2})?\s*\+?\s*(?:years|yrs)/i);
  return m ? Number(m[1]) : null;
}

const STOP = new Set(['senior', 'junior', 'lead', 'intern', 'the', 'and', 'of', 'for', 'associate', 'staff', 'principal']);
const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9+#]+/).filter((w) => w.length > 1 && !STOP.has(w)));

function titleFit(title: string, targets: string[]): number {
  const t = words(title);
  return Math.max(0, ...targets.map((x) => {
    const w = words(x);
    return w.size ? [...w].filter((v) => t.has(v)).length / w.size : 0;
  }));
}

const CITIES = [['bengaluru', 'bangalore'], ['gurugram', 'gurgaon'], ['mumbai', 'bombay'], ['chennai', 'madras'], ['delhi', 'ncr']];
/** True if the job is in this place, under any common name for it. */
export function inPlace(location: string | null, wanted: string): boolean {
  const loc = (location ?? '').toLowerCase(), w = wanted.toLowerCase().trim();
  const names = CITIES.find((c) => c.some((n) => w.includes(n))) ?? [w];
  return names.some((n) => n !== '' && loc.includes(n));
}

export const REMOTE = /\b(remote|work from home|wfh|anywhere)\b/i;
const US_ONLY = /\b(us|u\.s\.|united states|usa)[- ]*(?:based )?only\b|must be (?:based|located) in the (?:us|united states)|us work authorization/i;

export function rankJobs(jobs: Job[], profile: Profile, now = new Date()): RankedJob[] {
  // Compared in canonical form, shown in the resume's and the portal's own wording.
  const wording = new Map(profile.skills.map((s) => [canon(s), s.trim()]));
  const skills = [...wording.keys()];
  const ranked = jobs.map((job): RankedJob => {
    const text = `${job.title}\n${job.location ?? ''}\n${job.description}`;
    const matched = skills.filter((s) => hasSkill(job, s)).map((s) => wording.get(s)!);
    const missing = [...new Map(job.tags.map((t) => [canon(t), t])).entries()].filter(([t]) => !skills.includes(t) && !BROAD.has(t)).map(([, t]) => t).slice(0, 4);
    const notes: string[] = [];
    const parts: [weight: number, value: number][] = [];

    // A keyword search without a resume has no skills to compare.
    if (skills.length) parts.push([45, Math.min(1, matched.length / 5)]);
    if (profile.targetTitles.length) parts.push([25, titleFit(job.title, profile.targetTitles)]);

    let cap = 100;
    const need = requiredYears(job.description);
    if (need !== null && profile.yearsExperience !== null) {
      const gap = need - profile.yearsExperience;
      parts.push([15, gap <= 0 ? 1 : gap <= 1 ? 0.7 : gap <= 3 ? 0.3 : 0]);
      if (gap > 1) notes.push(`Asks for ${need}+ years`);
      if (gap > 3) cap = 40;
    }
    if (/\b(senior|staff|principal|lead|head|director)\b/i.test(job.title) && (profile.yearsExperience ?? 99) < 3) {
      cap = Math.min(cap, 45);
      notes.push('Senior role');
    }

    const country = profile.country?.toLowerCase() ?? null;
    if (country && !/^(us|usa|united states)$/.test(country) && US_ONLY.test(text)) {
      cap = Math.min(cap, 30);
      notes.push('US-based applicants only');
    } else if (job.location) {
      const loc = job.location.toLowerCase();
      const near = profile.preferredLocations.some((p) => inPlace(job.location, p));
      const home = country !== null && loc.includes(country);
      if (country || profile.preferredLocations.length) {
        parts.push([10, near || REMOTE.test(job.location) ? 1 : home ? 0.8 : 0]);
        if (!near && !home && !REMOTE.test(text)) notes.push(`Located in ${job.location}`);
      }
    }

    if (job.postedAt) {
      const days = (now.getTime() - new Date(job.postedAt).getTime()) / 86_400_000;
      if (Number.isFinite(days)) parts.push([5, days <= 7 ? 1 : days <= 30 ? 0.5 : 0]);
    }

    // Unknown facts are left out of the total instead of counted against the job.
    const total = parts.reduce((s, [w]) => s + w, 0) || 1;
    const raw = (100 * parts.reduce((s, [w, v]) => s + w * v, 0)) / total;
    const reason = matched.length
      ? `Your ${matched.slice(0, 3).join(', ')} experience matches this role.`
      : skills.length
        ? job.tags.length
          ? 'The title is close to your target roles, but few listed skills match.'
          : 'The title is close to your target roles. This listing does not show its skills here.'
        : 'The title matches your search. Send your resume for a personal match.';
    return { ...job, score: Math.round(Math.min(raw, cap)), matched, missing, notes, reason };
  });
  return ranked.sort((a, b) => b.score - a.score || a.url.localeCompare(b.url));
}

export const NO_COMPANY = 'Company not listed';

export function mergeJobs(lists: Job[][]): Job[] {
  const byUrl = new Map<string, Job>();
  for (const job of lists.flat()) {
    const key = job.url.split('#')[0]!.replace(/\/$/, '');
    const seen = byUrl.get(key);
    if (!seen) byUrl.set(key, { ...job, foundBy: [...job.foundBy] });
    else {
      seen.foundBy = [...new Set([...seen.foundBy, ...job.foundBy])];
      seen.tags = [...new Set([...seen.tags, ...job.tags])];
      if (seen.company === NO_COMPANY) seen.company = job.company;
      if (job.description.length > seen.description.length) seen.description = job.description;
    }
  }
  return [...byUrl.values()];
}

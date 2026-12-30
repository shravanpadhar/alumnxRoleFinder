import 'server-only';
import { createHash } from 'node:crypto';
import { callAI } from '../ai/gateway';
import { JOB_REVIEW_SYSTEM, esc } from '../ai/prompts';
import { JobReviewSchema } from '../ai/schemas';
import { q } from '../db/client';
import type { Job, Profile, RankedJob } from '../types';
import { callJobs } from './mcp';
import { normalizeJobs } from './normalize';
import { REMOTE, canon, hasTerm, inPlace, mergeJobs, namedTags, rankJobs } from './rank';
import { uniqueSkills } from '../resume/skills';

export async function searchKeyword(keyword: string, location: string | null): Promise<Job[]> {
  const key = createHash('sha256').update(`${keyword.toLowerCase()}|${location?.toLowerCase() ?? ''}`).digest('hex');
  const [hit] = await q<{ jobs: Job[] }>('select jobs from job_cache where key = $1 and expires_at > now()', [key]);
  if (hit) return hit.jobs;
  const search = async (text: string) => normalizeJobs(await callJobs('search_jobs_by_keyword', text, location), 'keyword');
  let jobs = await search(keyword);
  // The portal matches the exact phrase. "data analyst" can find nothing while "analyst" does; ranking then sorts by title.
  const last = keyword.trim().split(/\s+/).at(-1)!;
  if (!jobs.length && last !== keyword.trim() && last.length > 3) jobs = await search(last);
  if (jobs.length) {
    await q(
      `insert into job_cache (key, jobs, expires_at) values ($1, $2::jsonb, now() + interval '30 minutes')
       on conflict (key) do update set jobs = excluded.jobs, expires_at = excluded.expires_at`,
      [key, JSON.stringify(jobs)]);
  }
  return jobs;
}

/** Runs searches in parallel. Fails only when every search failed. */
async function gather(searches: Promise<Job[]>[]): Promise<Job[]> {
  const results = await Promise.allSettled(searches);
  const ok = results.filter((r) => r.status === 'fulfilled');
  if (!ok.length) throw (results[0] as PromiseRejectedResult | undefined)?.reason ?? new Error('JOBS_UNAVAILABLE');
  return mergeJobs(ok.map((r) => r.value));
}

export interface Recommendation { jobs: RankedJob[]; partial: boolean }

async function review(ranked: RankedJob[], profile: Profile, ids: { conversationId: string; turnId: string }): Promise<RankedJob[]> {
  const top = ranked.slice(0, 10);
  if (!top.length) return top;
  const jobs = top.map((j, index) => ({
    index, title: j.title, company: j.company, location: j.location, tags: j.tags.slice(0, 8), matched: j.matched, notes: j.notes,
    description: j.description.slice(0, 450),
  }));
  const result = await callAI({
    stage: 'job_review', system: JOB_REVIEW_SYSTEM, schema: JobReviewSchema, ...ids,
    user: `<profile>${esc(JSON.stringify(profile))}</profile>\n<jobs>${esc(JSON.stringify(jobs))}</jobs>`,
  });
  if (!result) return top;
  const byIndex = new Map(result.reviews.map((r) => [r.index, r]));
  return top.flatMap((job, i) => {
    const r = byIndex.get(i);
    if (!r) return [job];
    if (r.fit === 'poor') return [];
    return [reasonIsGrounded(r.reason, job) ? { ...job, reason: r.reason.trim().replace(/^[a-z]/, (c) => c.toUpperCase()) } : job];
  });
}

/** The AI's sentence is used only when it names a matched skill and no skill the person lacks. */
export function reasonIsGrounded(reason: string, job: RankedJob): boolean {
  if (/https?:|www\./i.test(reason) || reason.length > 260 || !job.matched.length) return false;
  const have = new Set(job.matched.map(canon));
  const lacks = job.tags.map(canon).filter((t) => !have.has(t));
  return job.matched.some((s) => hasTerm(reason, s)) && !lacks.some((t) => hasTerm(reason, t));
}

/** If the AI review rejects every job, the closest rule-ranked ones are shown as partial matches, not an empty list. */
export function chooseReviewed(ranked: RankedJob[], reviewed: RankedJob[]): Recommendation {
  if (reviewed.length || !ranked.length) return choose(reviewed);
  return { jobs: ranked.filter((j) => j.score > 0).slice(0, 3), partial: true };
}

export function choose(ranked: RankedJob[]): Recommendation {
  const good = ranked.filter((j) => j.score >= 45).slice(0, 5);
  if (good.length) return { jobs: good, partial: false };
  return { jobs: ranked.filter((j) => j.score > 0).slice(0, 3), partial: true };
}

const trim = (r: Recommendation): Recommendation => ({ ...r, jobs: r.jobs.map((j) => ({ ...j, description: j.description.slice(0, 4000) })) });

/** `resumeText` is redacted. Without it, matching uses the saved profile only. */
export async function recommendForProfile(
  profile: Profile, resumeText: string | null, ids: { conversationId: string; turnId: string }, onRank: () => void,
): Promise<Recommendation> {
  const keywords = [...new Set([...profile.targetTitles, ...profile.skills].map((s) => s.trim()).filter(Boolean))].slice(0, 4);
  const found = await gather([
    ...(resumeText ? [callJobs('search_jobs_by_resume', resumeText).then((r) => normalizeJobs(r, 'resume'))] : []),
    ...keywords.map((k) => searchKeyword(k, null)),
  ]);
  onRank();
  const full = resumeText ? { ...profile, skills: uniqueSkills([...profile.skills, ...namedTags(found, resumeText)]) } : profile;
  const ranked = rankJobs(found, full);
  const reviewed = await review(ranked, full, ids);
  if (ranked.length && !reviewed.length) console.warn(JSON.stringify({ where: 'jobs', code: 'REVIEW_REJECTED_ALL', count: ranked.length }));
  return trim(chooseReviewed(ranked, reviewed));
}

export async function recommendForKeywords(
  keywords: string[], location: string | null, profile: Profile | null, ids: { conversationId: string; turnId: string }, onRank: () => void,
): Promise<Recommendation> {
  const all = await gather(keywords.map((k) => searchKeyword(k, location)));
  // The portal has no location filter. If nothing is in that place, other places are shown with a note.
  const near = location ? all.filter((j) => inPlace(j.location, location) || REMOTE.test(j.location ?? '')) : all;
  const found = near.length ? near : all;
  onRank();
  const target: Profile = {
    headline: '', skills: [], yearsExperience: null, qualifications: [], country: null, preferredLocations: [], ...profile,
    targetTitles: keywords,
    ...(location ? { preferredLocations: [location] } : {}),
  };
  const ranked = rankJobs(found, target);
  return trim(profile ? chooseReviewed(ranked, await review(ranked, target, ids)) : choose(ranked));
}

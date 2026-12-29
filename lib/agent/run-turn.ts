import 'server-only';
import { addReply, loadContext, saveFacts, setCategory, type NewReply } from '../db/conversations';
import { recommendForKeywords, recommendForProfile, type Recommendation } from '../jobs/recommend';
import type { Stage, StoredMessage } from '../types';
import { answer } from './answer';
import { mergeFact } from './memory';
import { routeMessage } from './route';

export interface TurnInput {
  userId: string;
  conversationId: string;
  userMessageId: string;
  text: string;
  stage: (s: Stage) => void;
}

const HELP = "I can answer questions about Alumnx programs, fees, cohorts and AI careers, and find jobs on the Alumnx portal.";
export const NO_JOBS = "No close matches today. Try a job title, such as 'data analyst'.";

export function describeJobs(r: Recommendation, basis: 'resume' | 'profile' | 'search'): string {
  const n = r.jobs.length;
  if (!n) return NO_JOBS;
  const roles = `${n} ${n === 1 ? 'role' : 'roles'}`;
  if (r.partial) return `Partial matches: I didn't find a strong match today. ${r.jobs.length === 1 ? 'This role comes closest' : `These ${roles} come closest`}, with anything missing listed.`;
  if (basis === 'search') return `I found ${roles} for your search. Send your resume to see how well each one fits you.`;
  return `I found ${roles} that fit your ${basis === 'resume' ? 'resume' : 'saved profile'}, best match first.`;
}

/** Loads context, routes, runs one branch and saves the reply. */
export async function runTurn(t: TurnInput): Promise<StoredMessage> {
  t.stage('routing');
  const ids = { conversationId: t.conversationId, turnId: t.userMessageId };
  const ctx = await loadContext(t.userId, t.conversationId, t.userMessageId);
  const route = await routeMessage(t.text, ctx, ids);
  await setCategory(t.userMessageId, route.category);
  if (route.remember) {
    const facts = mergeFact(ctx.facts, route.remember);
    await saveFacts(t.userId, facts);
    ctx.facts = facts;
  }

  const save = (r: Omit<NewReply, 'category'>) => addReply(t.conversationId, t.userMessageId, { ...r, category: route.category });
  const say = (content: string) => save({ kind: 'text', content, status: null, sources: [] });
  const jobs = async (search: Promise<Recommendation>, basis: 'profile' | 'search') => {
    try {
      const r = await search;
      return await save({ kind: r.jobs.length ? 'jobs' : 'text', content: describeJobs(r, basis), status: null, sources: [], jobs: r.jobs.length ? r.jobs : undefined });
    } catch (e) {
      logJobs(e);
      return save({ kind: 'text', status: 'fallback', sources: [], content: "Alumnx Jobs isn't responding. You can ask again in a few minutes." });
    }
  };

  switch (route.intent) {
    case 'small_talk':
      return say(/thank|great|cool/i.test(t.text) ? "You're welcome. Ask me anything else about Alumnx or jobs." : /bye/i.test(t.text) ? 'Goodbye. Your chat is saved in this browser.' : `Hi! ${HELP}`);
    case 'off_topic':
      return say(`That's outside what I can help with. ${HELP}`);
    case 'resume_request':
      if (!ctx.profile) return say('Send your resume with the paperclip button below, as a PDF or Word file up to 4 MB. I\'ll read it once and look for matching jobs on the Alumnx portal.');
      t.stage('searching_jobs');
      return jobs(recommendForProfile(ctx.profile, null, ids, () => t.stage('ranking_jobs')), 'profile');
    case 'job_search': {
      t.stage('searching_jobs');
      const keywords = route.keywords.length ? route.keywords : [route.question.slice(0, 60)];
      return jobs(recommendForKeywords(keywords, route.location, ctx.profile, ids, () => t.stage('ranking_jobs')), ctx.profile ? 'profile' : 'search');
    }
    default: {
      if (route.intent === 'job_followup' && !ctx.jobs.length && !ctx.profile) {
        return say("I haven't shown you any jobs in this chat yet. Send your resume, or ask for a role such as 'find AI engineer jobs'.");
      }
      t.stage('reading_kb');
      const a = await answer(route, ctx, ids, () => t.stage('checking'));
      return save({ kind: 'text', content: a.text, status: a.status, sources: a.sources });
    }
  }
}

export const logJobs = (e: unknown) =>
  console.warn(JSON.stringify({ where: 'jobs', code: e instanceof Error && /^JOB/.test(e.message) ? e.message : 'JOBS_FAILED' }));


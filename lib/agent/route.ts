import 'server-only';
import type { z } from 'zod';
import { callAI } from '../ai/gateway';
import { ROUTER_SYSTEM, esc } from '../ai/prompts';
import { RouteSchema } from '../ai/schemas';
import type { TurnContext } from '../db/conversations';
import { sections } from '../kb/load';
import { searchKb } from '../kb/search';
import { redactText } from '../redact';

export type Route = z.infer<typeof RouteSchema>;

const base = (text: string): Route => ({
  intent: 'kb', category: 'other', question: text, keywords: [], location: null, language: 'English', remember: null,
});

const GREETING = /^(?:hi+|hello|hey+|namaste|good (?:morning|afternoon|evening)|thanks?|thank you(?: so much| very much)?|ok(?:ay)?|great|cool|bye|goodbye)[\s!.,🙏👍😊]*$/iu;

/** Plain greetings need no model call. */
export const isSmallTalk = (text: string) => GREETING.test(text.trim());

/** Keyword rules, used when no router model is available. */
export function routeByRules(text: string, hasJobs: boolean): Route {
  const t = text.toLowerCase();
  const r = base(text);
  if (isSmallTalk(text)) return { ...r, intent: 'small_talk' };
  if (/\b(my resume|my cv|match (?:my|me))\b/.test(t)) return { ...r, intent: 'resume_request', category: 'jobs' };
  if (hasJobs && /\b(these|those|this|that|first|second|third|which) (?:jobs?|roles?|one|skills?)\b/.test(t)) return { ...r, intent: 'job_followup', category: 'jobs' };
  const search = t.match(/\b(?:find|show|search|any|looking for|get)\b(?: me)?\s+(.*?)\s*\b(?:jobs?|openings?|roles?|vacancies)\b(?:\s+in\s+([a-z ]+))?/);
  if (search) {
    const keyword = search[1]!.replace(/\b(?:for|some|an?|the|latest|new)\b/g, ' ').replace(/\s+/g, ' ').trim();
    return { ...r, intent: 'job_search', category: 'jobs', keywords: [keyword || 'ai engineer'], location: search[2]?.trim() || null };
  }
  if (/\b(start|cohort|date|deadline|when|admission|success|alumni)\b/.test(t)) return { ...r, category: 'cohorts' };
  if (/\b(program|course|fee|cost|price|curriculum|accelerator|mentorship)\b/.test(t)) return { ...r, category: 'programs' };
  if (/\b(career|fde|engineer|interview|portfolio|roadmap)\b/.test(t)) return { ...r, category: 'career' };
  if (/\b(alumnx|vijender|founder|office|contact)\b/.test(t)) return { ...r, category: 'about' };
  return r;
}

/**
 * The model sometimes calls a real Alumnx question off-topic. In tests, those scored 8 to 13 in Knowledge Base search
 * and unrelated questions scored under 5. The answer step can still say that something is not in the Knowledge Base.
 */
export const matchesKb = (text: string) => (searchKb(sections, text, 1)[0]?.score ?? 0) >= 7;

export async function routeMessage(text: string, ctx: TurnContext, ids: { conversationId: string; turnId: string }): Promise<Route> {
  if (isSmallTalk(text)) return { ...base(text), intent: 'small_talk' };
  const history = ctx.history.map((m) => `${m.role}: ${m.content.slice(0, 600)}`).join('\n');
  const user = [
    `<memory>${esc([ctx.summary, ...ctx.facts].filter(Boolean).join('\n'))}</memory>`,
    `<history>${esc(history)}</history>`,
    `<message>${esc(text)}</message>`,
  ].join('\n');
  const ai = await callAI({ stage: 'route', system: ROUTER_SYSTEM, user, schema: RouteSchema, ...ids });
  if (!ai) return routeByRules(text, ctx.jobs.length > 0);
  return {
    ...ai,
    intent: ai.intent === 'off_topic' && matchesKb(text) ? 'kb' : ai.intent,
    question: ai.question.trim().slice(0, 1200) || text,
    keywords: ai.keywords.map((k) => k.trim().slice(0, 60)).filter(Boolean).slice(0, 3),
    location: ai.location?.trim().slice(0, 60) || null,
    language: ai.language.trim().slice(0, 30) || 'English',
    remember: ai.remember ? redactText(ai.remember.trim()).slice(0, 160) || null : null,
  };
}

import 'server-only';
import { callAI } from '../ai/gateway';
import { GPT_120, GPT_20 } from '../ai/models';
import { ANSWER_SYSTEM, esc } from '../ai/prompts';
import { AnswerSchema } from '../ai/schemas';
import type { TurnContext } from '../db/conversations';
import { env } from '../env';
import { contactEmail, fullKb, plainText, renderSections, resolveSources, sections, sourceList } from '../kb/load';
import { searchKb } from '../kb/search';
import type { AnswerStatus } from '../types';
import { checkAnswer } from './guard';
import type { Route } from './route';

export interface Answer { text: string; status: AnswerStatus; sources: { id: string; title: string }[] }

const sourceIds = new Set(sections.map((s) => s.id));
const SAFE = `I couldn't confirm that from the Alumnx Knowledge Base, so I won't guess. The team can help at ${contactEmail}.`;

const compactJobs = (ctx: TurnContext) =>
  ctx.jobs.map((j, i) => ({
    number: i + 1, title: j.title, company: j.company, location: j.location, score: j.score,
    matched: j.matched, missing: j.missing, notes: j.notes, tags: j.tags, url: j.url, description: j.description.slice(0, 700),
  }));

const HUNT_NOTE = 'Please confirm dates on the hunt page.';
const DATE = /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\b(?:january|february|march|april|june|july|august|september|october|november|december)\s+\d/i;

/** The published hunt dates conflict, so replies that give one carry a note. Models add or forget it, so code decides. */
export function huntNote(text: string): string {
  const body = text.replaceAll(HUNT_NOTE, '').replace(/[ \t]{2,}/g, ' ').trim();
  return /\bhunt\b/i.test(body) && DATE.test(body) ? `${body}\n\n${HUNT_NOTE}` : body;
}

export async function answer(route: Route, ctx: TurnContext, ids: { conversationId: string; turnId: string }, onCheck: () => void): Promise<Answer> {
  const followup = route.intent === 'job_followup';
  const top = searchKb(sections, route.question, 4);
  const career = sections.filter((s) => s.id.startsWith('4'));
  const profile = ctx.profile ? JSON.stringify(ctx.profile) : '';
  const jobs = followup && ctx.jobs.length ? JSON.stringify(compactJobs(ctx)) : '';

  const build = (kb: string) => ({
    // The guard's evidence leaves out the user's question, history and memory on purpose.
    evidence: `${kb}\n${profile}\n${jobs}`,
    user: [
      `<knowledge_base>\n${kb}\n</knowledge_base>`,
      `<memory>${esc([ctx.summary, ...ctx.facts].filter(Boolean).join('\n'))}</memory>`,
      `<profile>${esc(profile)}</profile>`,
      `<jobs>${esc(jobs)}</jobs>`,
      `<history>${esc(ctx.history.map((m) => `${m.role}: ${m.content.slice(0, 800)}`).join('\n'))}</history>`,
      `<language>${esc(route.language)}</language>`,
      `<question>${esc(route.question)}</question>`,
    ].join('\n'),
  });

  const small = renderSections(top.length ? top : sections.slice(0, 1));
  const main = build(followup ? renderSections(career) : env().KB_MODE === 'full' ? fullKb : small);
  const reduced = build(followup ? renderSections(career.slice(0, 3)) : small);

  const attempts = [{ input: main, models: undefined }, { input: reduced, models: [GPT_120, GPT_20] }];
  for (const { input, models } of attempts) {
    const first = await callAI({ stage: 'answer', system: ANSWER_SYSTEM, user: input.user, schema: AnswerSchema, models, ...ids });
    if (!first) continue;
    onCheck();
    let result = { ...first, sources: resolveSources(first.sources) };
    let check = checkAnswer(result, input.evidence, sourceIds, !followup);
    if (!check.ok) {
      console.warn(JSON.stringify({ where: 'guard', kinds: check.violations.map((v) => v.split(':')[0]) }));
      const again = await callAI({
        stage: 'answer', usageStage: 'answer_retry', system: ANSWER_SYSTEM, schema: AnswerSchema, models, ...ids,
        user: `${input.user}\nYour last reply contained details that are not in the sources: ${esc(check.violations.join(', '))}. Rewrite it using only supported details. Leave those details out completely, even to say that they are wrong: state only the correct fact.`,
      });
      if (!again) return { text: SAFE, status: 'fallback', sources: [] };
      result = { ...again, sources: resolveSources(again.sources) };
      check = checkAnswer(result, input.evidence, sourceIds, !followup);
    }
    if (!check.ok || !result.text.trim()) return { text: SAFE, status: 'fallback', sources: [] };
    return { text: huntNote(result.text), status: result.status, sources: result.status === 'not_in_kb' ? [] : sourceList(result.sources) };
  }

  // No model is available: show the closest section word for word.
  const best = top[0];
  if (followup || !best) return { text: `The AI service is busy right now. Please try again in a few minutes, or write to ${contactEmail}.`, status: 'fallback', sources: [] };
  return {
    text: `The AI service is busy, so here is the closest section from the Knowledge Base.\n\n${plainText(best.text)}`,
    status: 'fallback',
    sources: sourceList([best.id]),
  };
}

import 'server-only';
import { callAI } from '../ai/gateway';
import { ATS_REVIEW_SYSTEM, LAYOUT_SYSTEM, esc } from '../ai/prompts';
import { AtsReviewSchema, LayoutSchema } from '../ai/schemas';
import { q } from '../db/client';
import { budget, type KitInput } from './job';
import { applyLayout, clearLayout, editable, layoutByRules } from './layout';
import { atsScore, pickRequirements } from './score';
import { editClaims, lostNumbers, lostSkills, newRole, onlyReordered, overstates, trimTail } from './truth';
import type { KitReview } from './types';

export async function reviewResume(k: KitInput, conversationId: string): Promise<KitReview> {
  const ids = { conversationId, turnId: null };
  const resume = k.lines.join('\n');
  const byRules = layoutByRules(k.lines);
  const layout = clearLayout(byRules) ? null : await callAI({
    stage: 'resume_layout', system: LAYOUT_SYSTEM, schema: LayoutSchema, ...ids,
    user: `<resume>\n${esc(k.lines.map((l, i) => `${i}: ${l}`).join('\n').slice(0, 15_000))}\n</resume>`,
  });
  const blocks = (layout && applyLayout(k.lines, layout.blocks)) ?? byRules;

  const text = budget(blocks.map((b, i) => `${i} (${b.role}): ${b.text}`).join('\n'), k.jd);
  const ai = await callAI({
    stage: 'ats_review', system: ATS_REVIEW_SYSTEM, schema: AtsReviewSchema, ...ids,
    user: `<job>\n${esc(`${k.job.title}\n${text.jd}`)}\n</job>\n<resume>\n${esc(text.resume)}\n</resume>`,
  });
  const requirements = pickRequirements(ai?.requirements ?? null, k.tags, k.jd);
  const named = [...(ai?.requirements ?? []).map((r) => r.term), ...k.tags];

  const seen = new Set<number>();
  const edits = (ai?.edits ?? []).map((e) => ({ ...e, after: trimTail(blocks[e.block]?.text ?? '', e.after.trim().replace(/\s+/g, ' ')) })).filter((e) => {
    const b = blocks[e.block];
    const { after } = e;
    if (!editable(b) || seen.has(e.block) || !after || onlyReordered(b.text, after) || after.length > 600) return false;
    if (editClaims(after, resume, named).length || newRole(b.text, after).length || overstates(b.text, after, b.role === 'text').length || lostSkills(b.text, after, named).length || lostNumbers(b.text, after).length) return false;
    seen.add(e.block);
    return true;
  }).slice(0, 10).map((e) => ({ block: e.block, after: e.after, reason: e.reason.trim().slice(0, 160) }));

  // Scored on the blocks, exactly as the browser does after each change.
  const score = atsScore({ resume: blocks.map((b) => b.text).join('\n'), jd: k.jd, jobTitle: k.job.title, requirements, yearsExperience: k.yearsExperience, requiredYears: k.requiredYears });
  if (k.job.url) await saveScore(conversationId, k.job.url, score);
  return {
    job: k.job, jdText: k.jdText, blocks, requirements, yearsExperience: k.yearsExperience, requiredYears: k.requiredYears,
    score, edits, reviewed: ai !== null, shortDescription: k.shortDescription,
  };
}

/** Saves the score and terms only. Never the resume text, edits or drafts. */
async function saveScore(conversationId: string, url: string, s: { total: number; matched: string[]; missing: string[] }) {
  await q(
    `update messages set payload = jsonb_set(payload, '{kit}', coalesce(payload->'kit', '{}'::jsonb) || jsonb_build_object($2::text, $3::jsonb))
     where id = (select id from messages where conversation_id = $1::uuid and kind = 'jobs'
       and payload->'jobs' @> jsonb_build_array(jsonb_build_object('url', $2::text)) order by seq desc limit 1)`,
    [conversationId, url, JSON.stringify({ score: s.total, matched: s.matched, missing: s.missing })]);
}

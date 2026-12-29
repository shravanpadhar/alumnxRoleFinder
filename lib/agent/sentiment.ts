import 'server-only';
import { callAI } from '../ai/gateway';
import { SENTIMENT_SYSTEM, esc } from '../ai/prompts';
import { SentimentSchema } from '../ai/schemas';
import { q } from '../db/client';
import { redactText } from '../redact';

/** Chats with no human feedback and a user message newer than the last evaluation. */
const NEEDS = `not exists (select 1 from human_feedback h where h.conversation_id = c.id)
  and exists (select 1 from messages m where m.conversation_id = c.id and m.role = 'user'
    and m.seq > coalesce((select evaluated_through from ai_sentiment a where a.conversation_id = c.id), 0))`;

export async function evaluateSentiment(conversationId: string): Promise<boolean> {
  const [needed] = await q(`select 1 from conversations c where c.id = $1::uuid and ${NEEDS}`, [conversationId]);
  if (!needed) return false;
  const rows = await q<{ seq: number; role: string; content: string }>(
    `select seq::float8 as seq, role, content from messages where conversation_id = $1::uuid order by seq desc limit 20`, [conversationId]);
  const text = rows.reverse().map((m) => `${m.role}: ${redactText(m.content).slice(0, 600)}`).join('\n');
  const s = await callAI({
    stage: 'sentiment', system: SENTIMENT_SYSTEM, user: `<conversation>${esc(text)}</conversation>`,
    schema: SentimentSchema, conversationId, turnId: null,
  });
  if (!s) return false;
  await q(
    `insert into ai_sentiment (conversation_id, label, confidence, reason, evaluated_through)
     select id, $2, $3::real, $4, $5::bigint from conversations where id = $1::uuid
     on conflict (conversation_id) do update set label = excluded.label, confidence = excluded.confidence,
       reason = excluded.reason, evaluated_through = excluded.evaluated_through, updated_at = now()`,
    [conversationId, s.label, Math.min(1, Math.max(0, s.confidence)), redactText(s.reason).slice(0, 200), rows.at(-1)!.seq]);
  return true;
}

/** Short chats are evaluated straight away; longer ones after 10 idle minutes. */
const SWEEP = `from conversations c where not c.is_test and ${NEEDS}
  and (c.updated_at < now() - interval '10 minutes'
    or (select count(*) from messages m where m.conversation_id = c.id and m.role = 'user') < 3)`;

export async function evaluatePending(limit = 5): Promise<{ evaluated: number; remaining: number }> {
  const rows = await q<{ id: string }>(`select c.id ${SWEEP} order by c.updated_at desc limit ${Math.trunc(limit)}`);
  let evaluated = 0;
  for (const { id } of rows) if (await evaluateSentiment(id)) evaluated++;
  const [left] = await q<{ n: number }>(`select count(*)::int as n ${SWEEP}`);
  return { evaluated, remaining: left?.n ?? 0 };
}

export async function maybeEvaluate(conversationId: string): Promise<void> {
  const [row] = await q<{ n: number }>(
    `select count(*)::int as n from messages where conversation_id = $1::uuid and role = 'user'`, [conversationId]);
  if (row && row.n > 0 && row.n % 3 === 0) await evaluateSentiment(conversationId);
}

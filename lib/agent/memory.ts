import 'server-only';
import { callAI } from '../ai/gateway';
import { MEMORY_SYSTEM, esc } from '../ai/prompts';
import { SummarySchema } from '../ai/schemas';
import { q } from '../db/client';
import { redactText } from '../redact';

const KEEP = 8;
const bag = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) ?? []);

/** Adds a fact unless it is nearly the same as a saved one. Newest facts win; at most 10 are kept. */
export function mergeFact(facts: string[], fact: string): string[] {
  const a = bag(fact);
  if (!a.size) return facts;
  const similar = (other: string) => {
    const b = bag(other);
    const shared = [...a].filter((w) => b.has(w)).length;
    return shared / Math.max(1, Math.min(a.size, b.size)) >= 0.8;
  };
  return [...facts.filter((f) => !similar(f)), fact].slice(-10);
}

/** Folds older messages into the summary once more than 12 are waiting. The last 8 stay word for word. */
export async function updateSummary(conversationId: string): Promise<void> {
  const [c] = await q<{ summary: string | null; through: number }>(
    'select summary, summarized_through::float8 as through from conversations where id = $1::uuid', [conversationId]);
  if (!c) return;
  const rows = await q<{ seq: number; role: string; content: string }>(
    'select seq::float8 as seq, role, content from messages where conversation_id = $1::uuid and seq > $2::bigint order by seq limit 60',
    [conversationId, c.through]);
  if (rows.length <= 12) return;
  const old = rows.slice(0, -KEEP);
  const user = `<summary>${esc(c.summary ?? '')}</summary>\n<new_messages>${esc(
    old.map((m) => `${m.role}: ${m.content.slice(0, 600)}`).join('\n'))}</new_messages>`;
  const result = await callAI({ stage: 'memory', system: MEMORY_SYSTEM, user, schema: SummarySchema, conversationId, turnId: null });
  if (!result) return;
  await q(
    'update conversations set summary = $2, summarized_through = $3::bigint where id = $1::uuid and summarized_through = $4::bigint',
    [conversationId, redactText(result.summary).slice(0, 1200), old.at(-1)!.seq, c.through]);
}

import 'server-only';
import type { UsageRow, UsageTotals, UsageTree } from '../types';
import { q } from './client';

export interface UsageEvent {
  conversationId: string | null;
  turnId: string | null;
  stage: string;
  provider: string;
  model: string;
  input: number;
  cached: number;
  output: number;
  thinking: number;
  cost: number;
  latencyMs: number;
  ok: boolean;
  errorCode: string | null;
}

export async function recordUsage(e: UsageEvent): Promise<void> {
  // The conversation can be deleted while a reply is being written, so the links are looked up, not assumed.
  await q(
    `insert into usage_events (conversation_id, turn_id, stage, provider, model, input_tokens, cached_tokens,
       output_tokens, thinking_tokens, cost_usd, latency_ms, ok, error_code)
     values ((select id from conversations where id = $1::uuid), (select id from messages where id = $2::uuid),
       $3,$4,$5,$6::int,$7::int,$8::int,$9::int,$10::numeric,$11::int,$12::boolean,$13)`,
    [e.conversationId, e.turnId, e.stage, e.provider, e.model, e.input, e.cached, e.output, e.thinking,
      e.cost.toFixed(9), Math.round(e.latencyMs), e.ok, e.errorCode],
  );
}

const TOTALS = `coalesce(sum(input_tokens),0)::float8 as "inputTokens",
  coalesce(sum(output_tokens + thinking_tokens),0)::float8 as "outputTokens",
  coalesce(sum(cost_usd),0)::float8 as "costUsd"`;

export async function turnUsage(turnId: string): Promise<UsageTotals> {
  const [row] = await q<UsageTotals>(`select ${TOTALS} from usage_events where turn_id = $1::uuid`, [turnId]);
  return row ?? { inputTokens: 0, outputTokens: 0, costUsd: 0 };
}

const add = (rows: UsageRow[]): UsageTotals => ({
  inputTokens: rows.reduce((n, r) => n + r.inputTokens, 0),
  outputTokens: rows.reduce((n, r) => n + r.outputTokens, 0),
  costUsd: rows.reduce((n, r) => n + r.costUsd, 0),
});

export async function conversationUsage(conversationId: string): Promise<UsageTree> {
  const rows = await q<UsageRow & { turnId: string | null; question: string | null }>(
    `select u.turn_id as "turnId", m.content as question, u.stage, u.model,
       u.input_tokens as "inputTokens", u.cached_tokens as "cachedTokens",
       u.output_tokens + u.thinking_tokens as "outputTokens", u.cost_usd::float8 as "costUsd",
       u.latency_ms as "latencyMs", u.ok
     from usage_events u left join messages m on m.id = u.turn_id
     where u.conversation_id = $1::uuid order by u.id`,
    [conversationId],
  );
  const queries = new Map<string, UsageTree['queries'][number]>();
  const background: UsageRow[] = [];
  for (const { turnId, question, ...row } of rows) {
    if (!turnId) { background.push(row); continue; }
    const item = queries.get(turnId) ?? { turnId, question: question ?? '', stages: [], totals: add([]) };
    item.stages.push(row);
    item.totals = add(item.stages);
    queries.set(turnId, item);
  }
  return { totals: add(rows), queries: [...queries.values()], background };
}

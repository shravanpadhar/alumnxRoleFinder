import 'server-only';
import type { ConversationDetail, ConversationPage, ConversationRow, Summary } from '../dashboard-types';
import type { Category, Label } from '../types';
import { q } from './client';
import { listMessages } from './conversations';
import { conversationUsage } from './usage';

/** IST calendar days, both ends included. */
const inDays = (column: string) =>
  `${column} >= ($1::date)::timestamp at time zone 'Asia/Kolkata' and ${column} < ($2::date + 1)::timestamp at time zone 'Asia/Kolkata'`;

/** Chats with at least one user message in the range. */
const CHATS = `select distinct c.id from conversations c join messages m on m.conversation_id = c.id
  where not c.is_test and m.role = 'user' and ${inDays('m.created_at')}`;
/** Usage in the range. Rows from deleted chats stay, so cost totals remain correct. */
const USAGE = `from usage_events u left join conversations c on c.id = u.conversation_id
  where not coalesce(c.is_test, false) and ${inDays('u.created_at')}`;
const TOKENS = 'u.input_tokens + u.output_tokens + u.thinking_tokens';

const PAGE = 25;

export async function conversationPage(from: string, to: string, cursor: { at: string; id: string } | null): Promise<ConversationPage> {
  const rows = await q<ConversationRow & { cursorAt: string }>(
    `with chats as (${CHATS})
     select c.id, c.updated_at as "updatedAt", c.updated_at::text as "cursorAt",
       coalesce(f.content, c.title) as "firstQuestion", f.category, s.label, s.source,
       coalesce(u.tokens, 0)::float8 as tokens, coalesce(u.cost, 0)::float8 as "costUsd"
     from chats join conversations c on c.id = chats.id
     join conversation_sentiment s on s.conversation_id = c.id
     left join lateral (select content, category from messages where conversation_id = c.id and role = 'user' order by seq limit 1) f on true
     left join lateral (select sum(${TOKENS}) as tokens, sum(u.cost_usd) as cost from usage_events u where u.conversation_id = c.id) u on true
     where $3::timestamptz is null or (c.updated_at, c.id) < ($3::timestamptz, $4::uuid)
     order by c.updated_at desc, c.id desc limit ${PAGE + 1}`,
    [from, to, cursor?.at ?? null, cursor?.id ?? null],
  );
  const page = rows.slice(0, PAGE);
  const last = page.at(-1);
  return {
    rows: page.map(({ cursorAt: _, ...r }) => ({ ...r, updatedAt: new Date(r.updatedAt).toISOString() })),
    nextCursor: rows.length > PAGE && last ? `${last.cursorAt}|${last.id}` : null,
  };
}

export async function summary(from: string, to: string): Promise<Summary> {
  const range = [from, to];
  const [[chats], categories, feelings, days, stages, [replies], examples, table] = await Promise.all([
    q<{ n: number }>(`select count(*)::int as n from (${CHATS}) x`, range),
    q<{ category: Category; count: number }>(
      `select coalesce(m.category, 'other') as category, count(*)::int as count from messages m join conversations c on c.id = m.conversation_id
       where not c.is_test and m.role = 'user' and ${inDays('m.created_at')} group by 1 order by 2 desc`, range),
    q<{ source: 'human' | 'ai' | 'pending'; label: Label | null; n: number }>(
      `select s.source, s.label, count(*)::int as n from conversation_sentiment s where s.conversation_id in (${CHATS}) group by 1, 2`, range),
    q<{ day: string; tokens: number; costUsd: number }>(
      `select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(sum(x.tokens), 0)::float8 as tokens, coalesce(sum(x.cost), 0)::float8 as "costUsd"
       from generate_series($1::date, $2::date, interval '1 day') d(day)
       left join (select (u.created_at at time zone 'Asia/Kolkata')::date as day, ${TOKENS} as tokens, u.cost_usd as cost ${USAGE}) x on x.day = d.day::date
       group by d.day order by d.day`, range),
    q<{ stage: string; calls: number; tokens: number; costUsd: number }>(
      `select u.stage, count(*)::int as calls, sum(${TOKENS})::float8 as tokens, sum(u.cost_usd)::float8 as "costUsd" ${USAGE} group by 1 order by 4 desc`, range),
    q<{ missing: number; answered: number }>(
      `select (count(*) filter (where m.answer_status = 'not_in_kb'))::int as missing, count(m.answer_status)::int as answered
       from messages m join conversations c on c.id = m.conversation_id
       where not c.is_test and m.role = 'assistant' and ${inDays('m.created_at')}`, range),
    q<{ content: string }>(
      `select u.content from messages m join messages u on u.id = m.reply_to join conversations c on c.id = m.conversation_id
       where not c.is_test and m.answer_status = 'not_in_kb' and ${inDays('m.created_at')} order by m.seq desc limit 5`, range),
    conversationPage(from, to, null),
  ]);

  const empty = (): Record<Label, number> => ({ happy: 0, neutral: 0, not_happy: 0 });
  const sentiment = { human: empty(), ai: empty(), pending: 0 };
  for (const f of feelings) {
    if (f.source === 'pending' || !f.label) sentiment.pending += f.n;
    else sentiment[f.source][f.label] = f.n;
  }
  return {
    from, to,
    totals: {
      conversations: chats?.n ?? 0,
      questions: categories.reduce((n, c) => n + c.count, 0),
      tokens: days.reduce((n, d) => n + d.tokens, 0),
      costUsd: days.reduce((n, d) => n + d.costUsd, 0),
    },
    categories, sentiment, days, stages,
    notFound: { count: replies?.missing ?? 0, answered: replies?.answered ?? 0, examples: examples.map((e) => e.content) },
    table,
  };
}

export async function conversationDetail(id: string): Promise<ConversationDetail | null> {
  const [row] = await q<Omit<ConversationDetail, 'messages' | 'usage'>>(
    `select c.id, c.title, s.human_label as "humanLabel", s.ai_label as "aiLabel", s.ai_confidence::float8 as "aiConfidence", s.ai_reason as "aiReason"
     from conversations c join conversation_sentiment s on s.conversation_id = c.id where c.id = $1::uuid and not c.is_test`, [id]);
  if (!row) return null;
  const [messages, usage] = await Promise.all([listMessages(id), conversationUsage(id)]);
  return { ...row, messages, usage };
}

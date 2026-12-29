import 'server-only';
import type { AnswerStatus, Category, ConversationItem, Profile, RankedJob, StoredMessage } from '../types';
import { q } from './client';

const iso = (d: string | Date) => new Date(d).toISOString();

export async function listConversations(userId: string, search: string): Promise<ConversationItem[]> {
  const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  const rows = await q<ConversationItem>(
    `select c.id, c.title, coalesce(left(m.content, 120), '') as preview, c.updated_at as "updatedAt"
     from conversations c
     left join lateral (select content from messages where conversation_id = c.id order by seq desc limit 1) m on true
     where c.user_id = $1::uuid and not c.is_test and ($2 = '%%' or c.title ilike $2
       or exists (select 1 from messages x where x.conversation_id = c.id and x.content ilike $2))
     order by c.updated_at desc limit 100`,
    [userId, like],
  );
  return rows.map((r) => ({ ...r, updatedAt: iso(r.updatedAt) }));
}

export async function ownsConversation(userId: string, id: string): Promise<boolean> {
  return (await q('select 1 from conversations where id = $1::uuid and user_id = $2::uuid', [id, userId])).length > 0;
}

export async function createConversation(userId: string, title: string, isTest: boolean): Promise<string> {
  const [row] = await q<{ id: string }>(
    'insert into conversations (user_id, title, is_test) values ($1::uuid, $2, $3::boolean) returning id',
    [userId, title, isTest],
  );
  return row!.id;
}

export async function deleteConversation(userId: string, id: string): Promise<boolean> {
  return (await q('delete from conversations where id = $1::uuid and user_id = $2::uuid returning id', [id, userId])).length > 0;
}

/** A retried request carries the same client ID, so it finds the message it already created. */
export async function findUserMessage(userId: string, clientId: string): Promise<{ id: string; conversationId: string; content: string } | null> {
  const [row] = await q<{ id: string; conversationId: string; content: string }>(
    `select m.id, m.conversation_id as "conversationId", m.content from messages m
     join conversations c on c.id = m.conversation_id
     where c.user_id = $1::uuid and m.client_id = $2 and m.role = 'user' limit 1`,
    [userId, clientId],
  );
  return row ?? null;
}

export async function addUserMessage(conversationId: string, clientId: string, content: string, kind: 'text' | 'resume'): Promise<string> {
  const [row] = await q<{ id: string }>(
    `insert into messages (conversation_id, client_id, role, kind, content, category)
     values ($1::uuid, $2, 'user', $3, $4, $5)
     on conflict (conversation_id, client_id) do update set client_id = excluded.client_id returning id`,
    [conversationId, clientId, kind, content, kind === 'resume' ? 'jobs' : null],
  );
  await q('update conversations set updated_at = now() where id = $1::uuid', [conversationId]);
  return row!.id;
}

export const setCategory = (messageId: string, category: Category) =>
  q('update messages set category = $2 where id = $1::uuid', [messageId, category]);

export interface NewReply {
  kind: 'text' | 'jobs';
  content: string;
  status: AnswerStatus | null;
  category: Category;
  sources: { id: string; title: string }[];
  jobs?: RankedJob[];
}

/** One reply per question: if two retries race, the first saved reply wins. */
export async function addReply(conversationId: string, userMessageId: string, r: NewReply): Promise<StoredMessage> {
  await q(
    `insert into messages (conversation_id, reply_to, client_id, role, kind, content, category, answer_status, sources, payload)
     values ($1::uuid, $2::uuid, $3, 'assistant', $4, $5, $6, $7, $8::jsonb, $9::jsonb)
     on conflict (conversation_id, client_id) do nothing`,
    [conversationId, userMessageId, `reply:${userMessageId}`, r.kind, r.content, r.category, r.status,
      JSON.stringify(r.sources), r.jobs ? JSON.stringify({ jobs: r.jobs }) : null],
  );
  await q('update conversations set updated_at = now() where id = $1::uuid', [conversationId]);
  return (await findReply(userMessageId))!;
}

const MESSAGE = `m.id, m.role, m.kind, m.content, m.client_id as "clientId", m.reply_to as "replyTo",
  m.answer_status as status, m.sources, m.payload->'jobs' as jobs, f.label as feedback, m.created_at as "createdAt"`;
const tidy = (m: StoredMessage): StoredMessage => ({ ...m, jobs: m.jobs ?? undefined, createdAt: iso(m.createdAt) });

export async function findReply(userMessageId: string): Promise<StoredMessage | null> {
  const [row] = await q<StoredMessage>(
    `select ${MESSAGE} from messages m left join human_feedback f on f.message_id = m.id
     where m.reply_to = $1::uuid and m.role = 'assistant' limit 1`,
    [userMessageId],
  );
  return row ? tidy(row) : null;
}

export async function listMessages(conversationId: string): Promise<StoredMessage[]> {
  const rows = await q<StoredMessage>(
    `select ${MESSAGE} from messages m left join human_feedback f on f.message_id = m.id
     where m.conversation_id = $1::uuid order by m.seq limit 500`,
    [conversationId],
  );
  return rows.map(tidy);
}

export async function getConversation(userId: string, id: string) {
  const [row] = await q<{ id: string; title: string }>(
    'select id, title from conversations where id = $1::uuid and user_id = $2::uuid', [id, userId]);
  return row ? { ...row, messages: await listMessages(id) } : null;
}

export interface TurnContext {
  history: { role: 'user' | 'assistant'; content: string }[];
  summary: string | null;
  facts: string[];
  profile: Profile | null;
  jobs: RankedJob[];
}

export async function loadContext(userId: string, conversationId: string, beforeMessageId: string): Promise<TurnContext> {
  const [history, [conversation], user, [jobs]] = await Promise.all([
    q<TurnContext['history'][number]>(
      `select role, content from messages where conversation_id = $1::uuid
         and seq < (select seq from messages where id = $2::uuid) order by seq desc limit 8`,
      [conversationId, beforeMessageId]),
    q<{ summary: string | null }>('select summary from conversations where id = $1::uuid', [conversationId]),
    getMemory(userId),
    q<{ jobs: RankedJob[] }>(
      `select payload->'jobs' as jobs from messages where conversation_id = $1::uuid and kind = 'jobs'
         and seq < (select seq from messages where id = $2::uuid) order by seq desc limit 1`,
      [conversationId, beforeMessageId]),
  ]);
  return { history: history.reverse(), summary: conversation?.summary ?? null, ...user, jobs: jobs?.jobs ?? [] };
}

export async function getMemory(userId: string): Promise<{ profile: Profile | null; facts: string[] }> {
  const [row] = await q<{ profile: Profile | null; facts: string[] }>('select profile, facts from users where id = $1::uuid', [userId]);
  return row ?? { profile: null, facts: [] };
}

export const saveProfile = (userId: string, p: Profile) =>
  q('update users set profile = $2::jsonb, profile_updated_at = now() where id = $1::uuid', [userId, JSON.stringify(p)]);
export const saveFacts = (userId: string, facts: string[]) =>
  q('update users set facts = $2::jsonb where id = $1::uuid', [userId, JSON.stringify(facts)]);
export const deleteProfile = (userId: string) =>
  q('update users set profile = null, profile_updated_at = null where id = $1::uuid', [userId]);
export const deleteUser = (userId: string) => q('delete from users where id = $1::uuid', [userId]);

/** Finds a job that this user was really shown, so its text comes from the portal and not from the browser. */
export async function findShownJob(userId: string, conversationId: string, url: string): Promise<RankedJob | null> {
  const rows = await q<{ jobs: RankedJob[] }>(
    `select m.payload->'jobs' as jobs from messages m join conversations c on c.id = m.conversation_id
     where c.id = $1::uuid and c.user_id = $2::uuid and m.kind = 'jobs' order by m.seq desc limit 20`,
    [conversationId, userId],
  );
  return rows.flatMap((r) => r.jobs ?? []).find((j) => j.url === url) ?? null;
}

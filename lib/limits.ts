import 'server-only';
import { q } from './db/client';
import { errors, wait } from './errors';

/** Counts one hit in a fixed window with a single atomic upsert. */
export async function hit(key: string, windowSeconds: number, max: number, message?: (retry: string) => string): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const start = now - (now % windowSeconds);
  const [row] = await q<{ hits: number }>(
    `insert into rate_limits (key, window_start) values ($1, to_timestamp($2::float8))
     on conflict (key, window_start) do update set hits = rate_limits.hits + 1 returning hits`,
    [key, start],
  );
  if ((row?.hits ?? 0) > max) {
    const retryAfter = start + windowSeconds - now;
    throw errors.rateLimited(retryAfter, message?.(wait(retryAfter)));
  }
}

const DAY = 86_400;

export async function limitMessages(userId: string, ip: string): Promise<void> {
  await Promise.all([
    hit(`msg:m:${userId}`, 60, 10),
    hit(`msg:d:${userId}`, DAY, 60),
    hit(`msg:ip:${ip}`, DAY, 150),
  ]);
}
export const limitResumes = (userId: string) =>
  hit(`cv:${userId}`, DAY, 5, (t) => `You can send 5 resumes a day. Try again in ${t}.`);
export const limitKit = (kind: 'review' | 'outreach', userId: string) =>
  hit(`kit:${kind}:${userId}`, DAY, 5, (t) =>
    `${kind === 'review' ? 'Resume review' : 'Message drafting'} is limited to 5 a day. Try again in ${t}.`);
export const limitPasscode = (ip: string) =>
  hit(`pass:${ip}`, 900, 5, (t) => `Too many attempts. Try again in ${t}.`);

/** Start of the provider's quota day, in ISO form. Gemini resets at midnight Pacific. */
export function quotaDay(provider: 'gemini' | 'groq', now = new Date()): string {
  const timeZone = provider === 'gemini' ? 'America/Los_Angeles' : 'UTC';
  return `${new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(now)}T00:00:00Z`;
}

/** Models that may be called now: under the daily cap and with no 429 in the last 60 seconds. */
export async function usableModels(models: { id: string; provider: 'gemini' | 'groq'; dailyCap: number }[]): Promise<Set<string>> {
  const rows = await q<{ key: string; hits: number; at: string | Date }>(
    `select key, hits, window_start as at from rate_limits
     where key = any($1::text[]) and window_start > now() - interval '3 days'`,
    [models.flatMap((m) => [`model:${m.id}`, `cool:${m.id}`])],
  );
  return new Set(models.filter((m) => {
    const day = new Date(quotaDay(m.provider)).getTime();
    const used = rows.find((r) => r.key === `model:${m.id}` && new Date(r.at).getTime() === day)?.hits ?? 0;
    const cooling = rows.some((r) => r.key === `cool:${m.id}` && Date.now() - new Date(r.at).getTime() < 60_000);
    return used < m.dailyCap && !cooling;
  }).map((m) => m.id));
}

export async function countModelCall(id: string, provider: 'gemini' | 'groq'): Promise<void> {
  await q(
    `insert into rate_limits (key, window_start) values ($1, $2::timestamptz)
     on conflict (key, window_start) do update set hits = rate_limits.hits + 1`,
    [`model:${id}`, quotaDay(provider)],
  );
}

export async function coolModel(id: string): Promise<void> {
  await q('insert into rate_limits (key, window_start) values ($1, now()) on conflict do nothing', [`cool:${id}`]);
}

/** Cheap housekeeping on about 1 in 50 requests. */
export async function sweep(): Promise<void> {
  if (Math.random() > 0.02) return;
  await q(`delete from rate_limits where window_start < now() - interval '2 days'`);
  await q('delete from job_cache where expires_at < now()');
}

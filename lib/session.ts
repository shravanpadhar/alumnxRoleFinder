import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { q, uuid } from './db/client';
import { env } from './env';
import { errors } from './errors';

const USER_COOKIE = 'arf_session';
const DASH_COOKIE = 'arf_dashboard';
const USER_AGE = 180 * 24 * 3600;
const DASH_AGE = 12 * 3600;

const key = () => new TextEncoder().encode(env().SESSION_SECRET);
const sign = (audience: string, subject: string, age: number) =>
  new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setAudience(audience).setSubject(subject)
    .setIssuedAt().setExpirationTime(Math.floor(Date.now() / 1000) + age).sign(key());

async function verify(audience: string, token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { audience, algorithms: ['HS256'] });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

const options = (maxAge: number) => ({
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', maxAge,
});

/** The user ID from the signed cookie, or null for a first visit. Use for reads. */
export async function currentUser(): Promise<string | null> {
  const id = await verify('user', (await cookies()).get(USER_COOKIE)?.value);
  return id && uuid.test(id) ? id : null;
}

/** Returns the user ID, creating the user and renewing the cookie. Use for writes that need a user. */
export async function ensureUser(): Promise<string> {
  const id = (await currentUser()) ?? crypto.randomUUID();
  await q('insert into users (id) values ($1) on conflict (id) do update set last_seen_at = now()', [id]);
  (await cookies()).set(USER_COOKIE, await sign('user', id, USER_AGE), options(USER_AGE));
  return id;
}

export async function clearUser(): Promise<void> {
  (await cookies()).delete(USER_COOKIE);
}

/** Every write must come from our own pages. */
export function checkOrigin(req: Request): void {
  const origin = req.headers.get('origin');
  const allowed = [
    env().APP_URL,
    ...[process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
      .filter(Boolean).map((h) => `https://${h}`),
  ].map((u) => u.replace(/\/$/, ''));
  if (process.env.NODE_ENV === 'development') allowed.push(`http://${req.headers.get('host')}`);
  if (!origin || !allowed.includes(origin)) throw errors.badOrigin();
}

export function hashIp(req: Request): string {
  const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  return createHmac('sha256', env().IP_HASH_SECRET).update(ip).digest('hex').slice(0, 32);
}

const digest = (s: string) => createHash('sha256').update(s).digest();

export function passcodeMatches(given: string): boolean {
  const real = env().DASHBOARD_PASSCODE;
  return real !== undefined && timingSafeEqual(digest(given), digest(real));
}

export async function openDashboard(): Promise<void> {
  (await cookies()).set(DASH_COOKIE, await sign('dashboard', 'team', DASH_AGE), options(DASH_AGE));
}

export async function hasDashboard(): Promise<boolean> {
  return (await verify('dashboard', (await cookies()).get(DASH_COOKIE)?.value)) === 'team';
}

export async function requireDashboard(): Promise<void> {
  if (!(await hasDashboard())) throw errors.unauthorized();
}

import 'server-only';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { env } from '../env';

let sql: NeonQueryFunction<false, false> | undefined;

/** Runs one parameterised query. Reads are retried once, because Neon may be waking up. */
export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  sql ??= neon(env().DATABASE_URL);
  try {
    return (await sql.query(text, params)) as T[];
  } catch (e) {
    const fromPostgres = typeof (e as { code?: unknown }).code === 'string';
    if (fromPostgres || !/^\s*select/i.test(text)) throw e;
    return (await sql.query(text, params)) as T[];
  }
}

export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

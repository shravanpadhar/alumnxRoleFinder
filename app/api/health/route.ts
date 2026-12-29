import { q } from '@/lib/db/client';
import { kbDate, kbHash, sections } from '@/lib/kb/load';

export const dynamic = 'force-dynamic';

/** Booleans only. Never returns a value, a URL or an error message. */
export async function GET() {
  const set = (name: string) => Boolean(process.env[name]?.trim());
  let database: 'ok' | 'schema_missing' | 'error' | 'not_configured' = 'not_configured';
  if (set('DATABASE_URL')) {
    try {
      const [row] = await q<{ ready: boolean }>(`select to_regclass('public.usage_events') is not null as ready`);
      database = row?.ready ? 'ok' : 'schema_missing';
    } catch {
      database = 'error';
    }
  }
  const keys = Object.fromEntries(['GEMINI_API_KEY', 'GROQ_API_KEY', 'ALUMNX_MCP_URL', 'SESSION_SECRET', 'IP_HASH_SECRET', 'DASHBOARD_PASSCODE'].map((n) => [n, set(n)]));
  return Response.json({
    status: database === 'ok' && Object.values(keys).every(Boolean) ? 'ok' : 'incomplete',
    kb: { hash: kbHash, exportedAt: kbDate, sections: sections.length },
    database, keys,
  });
}

import 'server-only';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const ALLOWED = ['search_jobs_by_keyword', 'search_jobs_by_resume'] as const;
export type JobTool = (typeof ALLOWED)[number];

export function assertAllowed(tool: string): asserts tool is JobTool {
  if (!(ALLOWED as readonly string[]).includes(tool)) throw new Error('JOB_TOOL_NOT_ALLOWED');
}

interface InputSchema { properties?: Record<string, { type?: unknown }>; required?: string[] }

const MAIN: Record<JobTool, RegExp> = {
  search_jobs_by_keyword: /^(?:keywords?|query|search(?:_?(?:term|query|text))?|q|term|text)$/i,
  search_jobs_by_resume: /^(?:resume(?:_?(?:text|content|body))?|cv(?:_?text)?|text|content)$/i,
};
const isText = (p: { type?: unknown } | undefined) => p?.type === 'string' || (Array.isArray(p?.type) && p.type.includes('string'));

/**
 * Builds arguments from the schema the portal publishes, because the guide does not document the names.
 * Throws when no field clearly takes our text, instead of guessing.
 */
export function buildArgs(tool: JobTool, schema: InputSchema, text: string, location: string | null): Record<string, unknown> {
  const props = schema.properties ?? {};
  const required = schema.required ?? [];
  const names = Object.keys(props);
  const usable = names.filter((n) => isText(props[n]) || props[n]?.type === 'array');
  const requiredText = usable.filter((n) => required.includes(n));
  const main = usable.find((n) => MAIN[tool].test(n)) ?? (requiredText.length === 1 ? requiredText[0] : undefined);
  if (!main || required.some((n) => n !== main && !/location/i.test(n))) throw new Error('JOBS_SCHEMA_UNKNOWN');
  const args: Record<string, unknown> = { [main]: props[main]!.type === 'array' ? [text] : text };
  const place = names.find((n) => /^(?:location|city|place)$/i.test(n) && isText(props[n]));
  if (place && (location || required.includes(place))) args[place] = location ?? '';
  // The portal returns 10 by default. More gives the ranking a real choice.
  if (props.topN) args.topN = 30;
  return args;
}

const schemas = new Map<JobTool, InputSchema>();

/**
 * Searches that run at the same time share one connection, because the portal answers 503 to a burst of new ones.
 * It closes when the last search using it ends.
 */
let shared: { client: Client; ready: Promise<void>; users: number } | null = null;

function acquire(url: string) {
  if (!shared) {
    const client = new Client({ name: 'alumnx-role-finder', version: '1.0.0' });
    shared = { client, ready: client.connect(new StreamableHTTPClientTransport(new URL(url)), { timeout: 15_000 }), users: 0 };
  }
  shared.users++;
  return shared;
}

async function release(conn: NonNullable<typeof shared>, failed: boolean) {
  // A failed connection is not given to new searches.
  if (failed && shared === conn) shared = null;
  if (--conn.users > 0) return;
  if (shared === conn) shared = null;
  await conn.client.close().catch(() => undefined);
}

async function once(tool: JobTool, url: string, text: string, location: string | null): Promise<unknown> {
  const conn = acquire(url);
  let failed = true;
  try {
    await conn.ready;
    let schema = schemas.get(tool);
    if (!schema) {
      const { tools } = await conn.client.listTools(undefined, { timeout: 15_000 });
      schema = tools.find((t) => t.name === tool)?.inputSchema as InputSchema | undefined;
      if (!schema) throw new Error('JOBS_TOOL_MISSING');
      schemas.set(tool, schema);
    }
    const result = await conn.client.callTool({ name: tool, arguments: buildArgs(tool, schema, text, location) }, { timeout: 20_000 });
    failed = false;
    if (!('content' in result) || result.isError) throw new Error('JOBS_TOOL_ERROR');
    if (result.structuredContent !== undefined) return result.structuredContent;
    const body = result.content.map((c) => (c.type === 'text' ? c.text : '')).join('\n');
    try { return JSON.parse(body); } catch { return body; }
  } catch (e) {
    // The URL is a secret. Never rethrow or log the original error, which may contain it.
    const known = e instanceof Error && /^JOBS_[A-Z_]+$/.test(e.message);
    throw new Error(known ? (e as Error).message : 'JOBS_UNAVAILABLE');
  } finally {
    await release(conn, failed);
  }
}

/** Searches only read, so a quick failure is safe to repeat. Slow failures are not repeated, to keep the reply on time. */
export async function callJobs(tool: JobTool, text: string, location: string | null = null): Promise<unknown> {
  assertAllowed(tool);
  const url = process.env.ALUMNX_MCP_URL?.trim();
  if (!url) throw new Error('JOBS_NOT_CONFIGURED');
  for (const wait of [500, 1_500]) {
    const started = Date.now();
    try {
      return await once(tool, url, text, location);
    } catch (e) {
      if ((e as Error).message !== 'JOBS_UNAVAILABLE' || Date.now() - started > 5_000) throw e;
      await new Promise((r) => setTimeout(r, wait + Math.random() * 300));
    }
  }
  return once(tool, url, text, location);
}

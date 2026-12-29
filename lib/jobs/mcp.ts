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
  return args;
}

const schemas = new Map<JobTool, InputSchema>();

export async function callJobs(tool: JobTool, text: string, location: string | null = null): Promise<unknown> {
  assertAllowed(tool);
  const url = process.env.ALUMNX_MCP_URL?.trim();
  if (!url) throw new Error('JOBS_NOT_CONFIGURED');
  const client = new Client({ name: 'alumnx-role-finder', version: '1.0.0' });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(url)), { timeout: 15_000 });
    let schema = schemas.get(tool);
    if (!schema) {
      const { tools } = await client.listTools(undefined, { timeout: 15_000 });
      schema = tools.find((t) => t.name === tool)?.inputSchema as InputSchema | undefined;
      if (!schema) throw new Error('JOBS_TOOL_MISSING');
      schemas.set(tool, schema);
    }
    const result = await client.callTool({ name: tool, arguments: buildArgs(tool, schema, text, location) }, { timeout: 20_000 });
    if (!('content' in result) || result.isError) throw new Error('JOBS_TOOL_ERROR');
    if (result.structuredContent !== undefined) return result.structuredContent;
    const body = result.content.map((c) => (c.type === 'text' ? c.text : '')).join('\n');
    try { return JSON.parse(body); } catch { return body; }
  } catch (e) {
    // The URL is a secret. Never rethrow or log the original error, which may contain it.
    const known = e instanceof Error && /^JOBS_[A-Z_]+$/.test(e.message);
    throw new Error(known ? (e as Error).message : 'JOBS_UNAVAILABLE');
  } finally {
    await client.close().catch(() => undefined);
  }
}

// Lists the portal's tools and saves one small response per search tool. Never calls post_job.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const ALLOWED = ['search_jobs_by_keyword', 'search_jobs_by_resume'];
const url = process.env.ALUMNX_MCP_URL?.trim();
if (!url) { console.error('ALUMNX_MCP_URL is not set in .env.local'); process.exit(1); }
// The secret is not always the last part of the link, so every long part is hidden.
const link = new URL(url);
const secrets = [url, ...link.pathname.split('/'), ...link.searchParams.values()].filter((s) => s.length >= 12);
const redact = (s: string) => secrets.reduce((out, v) => out.replaceAll(v, '[redacted]'), s);

const RESUME = `Data Analyst
Summary: 2 years of experience in reporting for a made-up retail company in Pune, India.
Skills: SQL, Python, Excel, Power BI, statistics
Experience: Data Analyst, Example Retail, 2024 - 2026. Built weekly sales dashboards in Power BI.
Education: B.Sc Statistics, 2024`;

const client = new Client({ name: 'alumnx-role-finder', version: '1.0.0' });
try {
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  const { tools } = await client.listTools();
  console.log('Tools:', tools.map((t) => t.name).join(', '));
  mkdirSync('tests/fixtures', { recursive: true });
  for (const name of ALLOWED) {
    const tool = tools.find((t) => t.name === name);
    if (!tool) { console.log(`\n${name}: not offered by the portal`); continue; }
    const schema = tool.inputSchema as { properties?: Record<string, { type?: unknown }>; required?: string[] };
    console.log(`\n${name}\n${redact(JSON.stringify(schema, null, 2))}`);
    const props = Object.keys(schema.properties ?? {});
    const text = name.endsWith('keyword') ? 'data analyst' : RESUME;
    const field = props.find((p) => /keyword|query|search|resume|cv|text|content/i.test(p)) ?? schema.required?.[0];
    if (!field) { console.log('No text field found. Check the schema above.'); continue; }
    const value = schema.properties?.[field]?.type === 'array' ? [text] : text;
    const result = await client.callTool({ name, arguments: { [field]: value } }, { timeout: 30_000 });
    const body = redact(JSON.stringify(result, null, 2));
    writeFileSync(`tests/fixtures/${name}.json`, `${body}\n`);
    console.log(`Response (first 1,500 characters):\n${body.slice(0, 1500)}\nSaved tests/fixtures/${name}.json`);
  }
} catch (e) {
  console.error('Failed:', redact(e instanceof Error ? e.message : String(e)));
  process.exitCode = 1;
} finally {
  await client.close().catch(() => undefined);
}

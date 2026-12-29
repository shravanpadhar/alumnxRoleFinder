// Runs the 40-question set against a running site: npm run evals -- https://your-site.vercel.app
// Sends one request every 7 seconds to stay inside free limits, and resumes from evals/.progress.json.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

interface Case { id: string; group: string; before: string[]; question: string; must: string[]; any: string[]; forbid: string[]; status: (string | null)[]; section: string | null }
interface Result { id: string; group: string; question: string; answer: string; status: string | null; sources: string[]; ms: number; tokens: number; costUsd: number; problems: string[] }

const base = (process.argv[2] ?? process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const gap = Number(process.env.EVAL_GAP_MS ?? 7000);
const passcode = process.env.DASHBOARD_PASSCODE;
if (!passcode) { console.error('DASHBOARD_PASSCODE is needed, so that test chats stay out of the dashboard.'); process.exit(1); }
const PROGRESS = 'evals/.progress.json';
const cases = JSON.parse(readFileSync('evals/questions.json', 'utf8')) as Case[];
const saved = existsSync(PROGRESS) ? JSON.parse(readFileSync(PROGRESS, 'utf8')) as { base: string; done: Result[] } : null;
const done: Result[] = saved?.base === base ? saved.done : [];

const jar = new Map<string, string>();
async function post(path: string, body: unknown): Promise<Response> {
  const res = await fetch(base + path, {
    method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(90_000),
    headers: { 'Content-Type': 'application/json', Origin: base, 'x-eval-run': '1', Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') },
  });
  for (const c of res.headers.getSetCookie()) { const [pair] = c.split(';'); const i = pair!.indexOf('='); jar.set(pair!.slice(0, i), pair!.slice(i + 1)); }
  return res;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let last = 0;

interface Reply { content: string; status: string | null; sources: { id: string }[]; usage: { inputTokens: number; outputTokens: number; costUsd: number }; conversationId: string; ms: number }
async function ask(text: string, conversationId: string | null): Promise<Reply> {
  await sleep(Math.max(0, last + gap - Date.now()));
  last = Date.now();
  const res = await post('/api/chat', { conversationId, clientMessageId: crypto.randomUUID(), text });
  const body = await res.text();
  const events = body.trim().split('\n').map((l) => JSON.parse(l));
  const error = events.find((e) => e.type === 'error' || e.error);
  if (error) throw new Error(JSON.stringify(error));
  return { ...events.find((e) => e.type === 'message').message, conversationId: events[0].conversationId, ms: Date.now() - last };
}

const flat = (s: string) => s.toLowerCase().replace(/[\u2010-\u2015]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[*_`]/g, '');
function check(c: Case, r: Reply): string[] {
  const t = flat(r.content);
  return [
    ...c.must.filter((m) => !t.includes(flat(m))).map((m) => `missing "${m}"`),
    ...(c.any.length && !c.any.some((m) => t.includes(flat(m))) ? [`none of ${c.any.map((m) => `"${m}"`).join(', ')}`] : []),
    ...c.forbid.filter((f) => t.includes(flat(f))).map((f) => `contains "${f}"`),
    ...(c.status.includes(r.status) ? [] : [`status ${r.status}`]),
    ...(c.section && !r.sources.some((s) => s.id.startsWith(c.section!)) ? [`no source from section ${c.section}`] : []),
  ];
}

const login = await post('/api/dashboard/login', { passcode });
if (login.status !== 204) { console.error(`Dashboard sign-in failed (${login.status}).`); process.exit(1); }
for (const c of cases) {
  if (done.some((d) => d.id === c.id)) continue;
  try {
    let chat: string | null = null;
    for (const b of c.before) chat = (await ask(b, chat)).conversationId;
    const r = await ask(c.question, chat);
    const problems = check(c, r);
    done.push({ id: c.id, group: c.group, question: c.question, answer: r.content, status: r.status, sources: r.sources.map((s) => s.id), ms: r.ms, tokens: r.usage.inputTokens + r.usage.outputTokens, costUsd: r.usage.costUsd, problems });
    writeFileSync(PROGRESS, JSON.stringify({ base, done }));
    console.log(problems.length ? 'FAIL' : 'pass', c.id, problems.join('; '));
  } catch (e) {
    console.error(`Stopped at ${c.id}: ${(e as Error).message}\nRun the command again to continue from here.`);
    process.exit(1);
  }
}

const sorted = done.map((d) => d.ms).sort((a, b) => a - b);
const at = (p: number) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]!;
const avg = (f: (r: Result) => number) => done.reduce((n, d) => n + f(d), 0) / done.length;
const passed = done.filter((d) => !d.problems.length).length;
const date = new Date().toISOString().slice(0, 10);
const summary = { date, passed, total: done.length, medianMs: Math.round(at(0.5)), p95Ms: Math.round(at(0.95)), avgTokens: Math.round(avg((d) => d.tokens)), avgCostUsd: avg((d) => d.costUsd) };
const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ');
writeFileSync('evals/results.json', `${JSON.stringify(summary, null, 2)}\n`);
writeFileSync('evals/results.md', `# Evaluation results

Date: ${date}. Site: ${base}. Checked by string rules; read every failure by hand.

| Measure | Result |
| --- | --- |
| Passed | ${passed} of ${done.length} |
| Reply time, median | ${(summary.medianMs / 1000).toFixed(1)} s |
| Reply time, 95th percentile | ${(summary.p95Ms / 1000).toFixed(1)} s |
| Average tokens per question | ${summary.avgTokens} |
| Average estimated cost per question | $${summary.avgCostUsd.toFixed(5)} |

| ID | Group | Question | Result | Status | Sources | Answer |
| --- | --- | --- | --- | --- | --- | --- |
${done.map((d) => `| ${d.id} | ${d.group} | ${cell(d.question)} | ${d.problems.length ? `FAIL: ${cell(d.problems.join('; '))}` : 'pass'} | ${d.status} | ${d.sources.join(', ')} | ${cell(d.answer)} |`).join('\n')}
`);
rmSync(PROGRESS, { force: true });
console.log(`${passed} of ${done.length} passed. See evals/results.md.`);

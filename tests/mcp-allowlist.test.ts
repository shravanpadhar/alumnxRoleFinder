import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';
import { assertAllowed, buildArgs, callJobs } from '@/lib/jobs/mcp';
import { httpUrl, normalizeJobs } from '@/lib/jobs/normalize';

afterEach(() => vi.unstubAllEnvs());

test('only the two search tools are allowed', () => {
  expect(() => assertAllowed('post_job')).toThrow('JOB_TOOL_NOT_ALLOWED');
  expect(() => assertAllowed('search_jobs_by_keyword')).not.toThrow();
  expect(() => assertAllowed('search_jobs_by_resume')).not.toThrow();
});
test('post_job is refused before any connection', async () => {
  vi.stubEnv('ALUMNX_MCP_URL', 'http://127.0.0.1:1/secret-token');
  await expect(callJobs('post_job' as never, 'x')).rejects.toThrow('JOB_TOOL_NOT_ALLOWED');
});
test('a failed connection never reveals the link', async () => {
  vi.stubEnv('ALUMNX_MCP_URL', 'http://127.0.0.1:1/secret-token');
  const e = await callJobs('search_jobs_by_keyword', 'ai').catch((x: Error) => x) as Error;
  expect(e.message).toBe('JOBS_UNAVAILABLE');
  expect(`${e.stack}${JSON.stringify(e)}${String(e.cause)}`).not.toContain('secret-token');
});
test('arguments follow the published schema', () => {
  const s = { type: 'string' };
  expect(buildArgs('search_jobs_by_keyword', { properties: { keyword: s, limit: { type: 'number' } }, required: ['keyword'] }, 'ai', null)).toEqual({ keyword: 'ai' });
  expect(buildArgs('search_jobs_by_keyword', { properties: { query: s, location: s } }, 'ai', 'Pune')).toEqual({ query: 'ai', location: 'Pune' });
  expect(buildArgs('search_jobs_by_keyword', { properties: { keywords: { type: 'array' } } }, 'ai', null)).toEqual({ keywords: ['ai'] });
  expect(buildArgs('search_jobs_by_resume', { properties: { resume_text: s }, required: ['resume_text'] }, 'cv', null)).toEqual({ resume_text: 'cv' });
  expect(() => buildArgs('search_jobs_by_keyword', { properties: { a: s, b: s }, required: ['a', 'b'] }, 'ai', null)).toThrow('JOBS_SCHEMA_UNKNOWN');
});
test('jobs without a web link are dropped', () => {
  const jobs = normalizeJobs({ data: { results: [
    { jobTitle: 'AI Engineer', company: { name: 'Acme' }, apply_url: 'https://acme.example/1', skills: 'Python, RAG', description: '<p>Build&nbsp;things</p>' },
    { title: 'No link', company: 'X' },
    { title: 'Bad link', url: 'javascript:alert(1)' },
  ] } }, 'keyword');
  expect(jobs).toHaveLength(1);
  expect(jobs[0]).toMatchObject({ title: 'AI Engineer', company: 'Acme', url: 'https://acme.example/1', tags: ['Python', 'RAG'], description: 'Build things' });
  expect(httpUrl('javascript:alert(1)')).toBeNull();
});
test('reads the real portal reply', () => {
  const sample = JSON.parse(readFileSync('tests/fixtures/search_jobs_by_resume.json', 'utf8')) as { content: { text: string }[] };
  const jobs = normalizeJobs(sample.content[0]!.text, 'resume');
  expect(jobs).toHaveLength(10);
  expect(jobs[3]).toMatchObject({
    title: 'AI Automation Engineer', company: 'DataBeat', location: 'Hyderabad, India', url: 'https://alumnx.com/jobs/7896e8d9',
    tags: ['Python', 'SQL', 'LangChain', 'FastAPI', 'LangGraph'], description: 'Experience: 0-3 yrs',
  });
  expect(jobs.every((j) => j.company !== 'Company not listed' && j.tags.length > 0)).toBe(true);
  expect(normalizeJobs('No active jobs found matching "data analyst".', 'keyword')).toEqual([]);
});
test('reads a real keyword result, which has no company or skills', () => {
  const [j] = normalizeJobs('Here are jobs matching "ai engineer":\n\n1. **AI Engineer**\n   Mode: remote | Location: India | Experience: 2+ yrs\n   Apply: https://alumnx.com/jobs/abc', 'keyword');
  expect(j).toMatchObject({ title: 'AI Engineer', company: 'Company not listed', location: 'India (remote)', description: 'Experience: 2+ yrs\nWork mode: remote' });
});
test('asks the portal for more than its default ten', () => {
  expect(buildArgs('search_jobs_by_keyword', { properties: { keyword: { type: 'string' }, topN: { type: 'number' } }, required: ['keyword'] }, 'ai', 'Pune')).toEqual({ keyword: 'ai', topN: 30 });
});
test('reads a plain text reply', () => {
  const jobs = normalizeJobs('Found 2 jobs\n1. **AI Engineer**\nCompany: Acme\nLocation: Pune\nLink: https://acme.example/1\n\n2. **Data Analyst**\nCompany: Beta\nApply URL: https://beta.example/2', 'resume');
  expect(jobs.map((j) => [j.title, j.company, j.url])).toEqual([['AI Engineer', 'Acme', 'https://acme.example/1'], ['Data Analyst', 'Beta', 'https://beta.example/2']]);
});

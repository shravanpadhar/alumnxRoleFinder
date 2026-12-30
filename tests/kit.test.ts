import { expect, test } from 'vitest';
import { buildDocx, fileName } from '@/lib/kit/build-docx';
import { applyLayout, editable, layoutByRules } from '@/lib/kit/layout';
import { fitLinkedin, template } from '@/lib/kit/outreach';
import { atsScore, groundRequirements, pickRequirements, type Requirement } from '@/lib/kit/score';
import { editClaims, newClaims } from '@/lib/kit/truth';
import { readResume } from '@/lib/resume/read';

const LINES = ['[name]', '[email] | [phone]', '', 'EXPERIENCE', 'AI Intern, Example Labs, 2023 - 2024', '• Built a chatbot in Python', 'for 200 users', '• Made reports', 'EDUCATION', 'B.Tech, 2024', 'SKILLS', 'Python, LLMs'];
const resume = LINES.join('\n');
const jd = 'We need Python, Docker and RAG. Kubernetes is a plus.';
const reqs: Requirement[] = [{ term: 'Python', level: 'must' }, { term: 'Docker', level: 'must' }, { term: 'Kubernetes', level: 'nice' }];
const input = { resume, jd, jobTitle: 'AI Engineer', requirements: reqs, yearsExperience: 1, requiredYears: 2 };

test('the same input always gives the same score, explained by its parts', () => {
  const s = atsScore(input);
  expect(atsScore(input)).toEqual(s);
  const weight = s.parts.reduce((n, p) => n + p.weight, 0);
  expect(s.total).toBe(Math.round((100 * s.parts.reduce((n, p) => n + p.weight * p.value, 0)) / weight));
  expect(s.matched).toEqual(['Python']);
  expect(s.missing).toEqual(['Docker', 'Kubernetes']);
});
test('requirements must appear in the job description', () => {
  expect(groundRequirements([...reqs, { term: 'Terraform', level: 'must' }, { term: 'python', level: 'nice' }], jd)).toEqual(reqs);
});
test('the truth check blocks new skills and numbers', () => {
  expect(newClaims('Built a Python chatbot for 200 users', resume, reqs)).toEqual([]);
  expect(newClaims('Deployed with Docker', resume, reqs)).toEqual(['skill:Docker']);
  expect(newClaims('Cut costs by 40%', resume, reqs)).toEqual(['number:40']);
});
test('an edit cannot use a requirement the model made up', () => {
  expect(editClaims('Built distributed processing in Python', resume, ['Distributed Systems'])).toEqual(['word:distributed']);
  expect(editClaims('Built a chatbot with Docker', resume, [])).toEqual(['skill:Docker']);
  expect(editClaims('Developed a Python chatbot for 200 users', resume, ['Python'])).toEqual([]);
});
test('skills still count when the model is unavailable, and work mode is not a skill', () => {
  expect(pickRequirements(null, [], jd).map((r) => r.term)).toEqual(expect.arrayContaining(['Python', 'Docker', 'Kubernetes']));
  expect(pickRequirements([{ term: 'office', level: 'must' }], ['Java'], 'Java. Work mode: office').map((r) => r.term)).toEqual(['Java']);
});
test('rules group headings, entries and wrapped bullets', () => {
  const b = layoutByRules(LINES);
  expect(b.map((x) => x.role)).toEqual(['name', 'contact', 'heading', 'entry', 'bullet', 'bullet', 'heading', 'text', 'heading', 'text'].map((r, i) => (i === 7 ? 'entry' : r)));
  expect(b[4]!.text).toBe('• Built a chatbot in Python for 200 users');
  expect(editable(b[4])).toBe(true);
  expect(editable(b[1])).toBe(false);
});
test('an AI layout must cover every line once', () => {
  const ok = [{ role: 'name' as const, fromLine: 0, toLine: 1 }, { role: 'text' as const, fromLine: 3, toLine: 11 }];
  expect(applyLayout(LINES, ok)).toHaveLength(2);
  expect(applyLayout(LINES, ok.slice(1))).toBeNull();
  expect(applyLayout(LINES, [ok[1]!, ok[0]!])).toBeNull();
  expect(applyLayout(LINES, [{ ...ok[0]!, toLine: 5 }, ok[1]!])).toBeNull();
});
test('outreach stays within limits and uses placeholders', () => {
  const t = template('AI Engineer', 'Acme', ['Python']);
  expect(t.linkedin.length).toBeLessThanOrEqual(280);
  expect(t.linkedin).toContain('[Hiring manager]');
  const long = `${'One short sentence here. '.repeat(20)}`;
  expect(fitLinkedin(long).length).toBeLessThanOrEqual(280);
  expect(fitLinkedin(long)).toMatch(/\.$/);
});
test('file names keep only safe characters', () => {
  expect(fileName('Acme & Co. (India)', true)).toBe('Resume_Acme_Co_India_marked.docx');
  expect(fileName('../', false)).toBe('Resume_Edited.docx');
});
test('our own parser reads the downloaded file without losing text', async () => {
  const blocks = layoutByRules(LINES).map((b) => ({ ...b, changed: b.role === 'bullet' }));
  const file = await buildDocx(blocks, true);
  const { kind, text } = await readResume(Buffer.from(await file.arrayBuffer()));
  expect(kind).toBe('docx');
  for (const b of blocks) expect(text).toContain(b.text.replace(/^• /, ''));
});

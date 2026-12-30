import { expect, test } from 'vitest';
import { choose, chooseReviewed, reasonIsGrounded } from '@/lib/jobs/recommend';
import { inPlace, mergeJobs, namedTags, rankJobs, requiredYears } from '@/lib/jobs/rank';
import type { Job, Profile } from '@/lib/types';

const job = (o: Partial<Job>): Job => ({
  url: 'https://jobs.example.com/1', title: 'AI Engineer', company: 'Example', location: 'Mumbai, India', tags: ['Python', 'LLM', 'RAG'],
  description: 'Build Python services with FastAPI and LangChain.', postedAt: null, foundBy: ['keyword'], ...o,
});
const fresher: Profile = {
  headline: 'AI fresher', skills: ['Python', 'LLMs', 'RAG', 'FastAPI', 'LangChain'], targetTitles: ['AI Engineer'],
  yearsExperience: 0.5, qualifications: [], preferredLocations: ['Mumbai'], country: 'India',
};
const one = (o: Partial<Job>, p = fresher) => rankJobs([job(o)], p)[0]!;

test('a close match scores high and explains itself', () => {
  const r = one({});
  expect(r.score).toBeGreaterThan(85);
  expect(r.reason).toMatch(/Python/);
  expect(r.matched).toEqual(['Python', 'LLMs', 'RAG', 'FastAPI', 'LangChain']);
  expect(one({ tags: ['Docker', 'RAG'] }).missing).toEqual(['Docker']);
});
test('a US-only role is capped at 30 for someone in India', () => {
  const r = one({ location: 'New York', description: 'Python, LLM and RAG. United States only.' });
  expect(r.score).toBeLessThanOrEqual(30);
  expect(r.notes).toContain('US-based applicants only');
});
test('a senior role is capped at 45 for a fresher', () => {
  const r = one({ title: 'Senior AI Engineer' });
  expect(r.score).toBeLessThanOrEqual(45);
  expect(r.notes).toContain('Senior role');
});
test('a large experience gap is capped at 40', () => {
  const r = one({ description: 'Python and RAG. 5+ years of experience.' });
  expect(r.score).toBeLessThanOrEqual(40);
  expect(r.notes).toContain('Asks for 5+ years');
});
test('unknown experience is not punished', () => {
  const need = { description: 'Python, FastAPI, LangChain. 5+ years.' };
  expect(one(need, { ...fresher, yearsExperience: null }).score).toBeGreaterThan(85);
});
test('reads years written in different ways', () => {
  expect(requiredYears('3-5 years')).toBe(3);
  expect(requiredYears('2 – 4 yrs')).toBe(2);
  expect(requiredYears('5+ years')).toBe(5);
  expect(requiredYears('Great team')).toBeNull();
  expect(requiredYears('Experience: Fresher')).toBe(0);
});
test('Java does not match JavaScript, and C does not match prose', () => {
  const r = one({ tags: [], description: 'JavaScript and class C buildings.' }, { ...fresher, skills: ['Java', 'C'] });
  expect(r.matched).toEqual([]);
});
test('cities match under both names', () => {
  expect(inPlace('Bengaluru, India', 'Bangalore')).toBe(true);
  expect(inPlace('Pune, India', 'Bangalore')).toBe(false);
  expect(inPlace(null, 'Pune')).toBe(false);
});
test('duplicate links merge', () => {
  const merged = mergeJobs([[job({ foundBy: ['resume'], tags: ['A'] })], [job({ url: 'https://jobs.example.com/1/', tags: ['B'] })]]);
  expect(merged).toHaveLength(1);
  expect(merged[0]!.foundBy).toEqual(['resume', 'keyword']);
  expect(merged[0]!.tags).toEqual(['A', 'B']);
});
test('a keyword search without a profile ranks by title', () => {
  const none = { ...fresher, skills: [], targetTitles: ['data analyst'], yearsExperience: null, preferredLocations: [], country: null };
  const r = rankJobs([job({ url: 'https://a.example/1' }), job({ url: 'https://a.example/2', title: 'Data Analyst' })], none);
  expect(r[0]!.title).toBe('Data Analyst');
  expect(r[0]!.score).toBe(100);
});
test('weak jobs are never used as padding', () => {
  const good = one({});
  const weak = { ...good, score: 20 };
  expect(choose([good, weak])).toEqual({ jobs: [good], partial: false });
  expect(choose([weak, { ...weak, score: 0 }])).toEqual({ jobs: [weak], partial: true });
});
test('a review that rejects everything still shows the closest jobs as partial', () => {
  const good = one({});
  expect(chooseReviewed([good], [])).toEqual({ jobs: [good], partial: true });
  expect(chooseReviewed([good], [good])).toEqual({ jobs: [good], partial: false });
  expect(chooseReviewed([], [])).toEqual({ jobs: [], partial: true });
});
test('an AI reason is used only when it is grounded', () => {
  const r = one({ tags: ['Python', 'Docker'] });
  expect(reasonIsGrounded('You have used Python in projects like this.', r)).toBe(true);
  expect(reasonIsGrounded('You know Python and Docker well.', r)).toBe(false);
  expect(reasonIsGrounded('Python fits. See https://x.example', r)).toBe(false);
  expect(reasonIsGrounded('You are perfect for it.', r)).toBe(false);
});
test('a skill the resume names is never a gap, even if the profile missed it', () => {
  const jobs = [job({ tags: ['SQL', 'LangChain', 'Docker', 'Go', 'AI'] })];
  const extra = namedTags(jobs, 'Engineers SQL pipelines. LangGraph (LangChain ecosystem). Ready to go. AI intern.');
  expect(extra).toEqual(['SQL', 'LangChain']);
  expect(rankJobs(jobs, { ...fresher, skills: ['Python', ...extra] })[0]!.missing).toEqual(['Docker', 'Go']);
});

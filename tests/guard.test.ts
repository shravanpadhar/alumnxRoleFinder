import { expect, test } from 'vitest';
import { checkAnswer } from '@/lib/agent/guard';
import { fullKb, resolveSources, sections } from '@/lib/kb/load';

const ids = new Set(sections.map((s) => s.id));
const src = resolveSources(['3.1']);
const check = (text: string, sources = src, status = 'answered') => checkAnswer({ text, status, sources }, fullKb, ids, true);

test.each([
  'The Accelerator costs ₹20,060 including GST.',
  'It costs Rs. 20060 including 18% GST, or INR 25,000 with placement support.',
  'The mentorship is ₹1,25,000 and includes 6 months of priority support.',
  'It runs for 6 weeks, from 18 January to 26 February 2027.',
  'It starts on January 18, 2027. Demo day is 27 Feb.',
  'Live sessions are 9 to 10 PM IST, Monday to Friday.',
  'It is a 6-week program for people with 1 to 8 years of experience.',
  'Write to support@alumnx.com or see alumnx.com/jobs.',
  'WhatsApp +91 99490 14298.',
])('accepts supported details: %s', (t) => expect(check(t).violations).toEqual([]));

test.each([
  ['The program is 12 weeks long.', 'unit:12 week'],
  ['The next cohort starts on Jan 19, 2027.', 'date:19-1'],
  ['It costs ₹15,000.', 'money:15000'],
  ['Write to sales@alumnx.com.', 'email:sales@alumnx.com'],
  ['Apply at alumnx.com/apply-now.', 'link:alumnx.com/apply-now'],
  ['You get a 90% discount.', 'unit:90 %'],
])('rejects invented details: %s', (t, v) => expect(check(t).violations).toContain(v));

test('needs a real source for an answered question', () => {
  expect(check('Yes.', []).violations).toContain('source:missing');
  expect(check('Yes.', ['9.9']).violations).toContain('source:9.9');
  expect(check('I could not find that.', [], 'not_in_kb').ok).toBe(true);
});

test('a parent ID resolves to its stored parts', () => {
  expect(resolveSources(['3.1'])).toEqual(['3.1-a', '3.1-b', '3.1-c']);
  expect(resolveSources(['[4.2]'])).toEqual(['4.2']);
});

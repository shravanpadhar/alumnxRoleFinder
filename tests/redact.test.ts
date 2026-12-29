import { expect, test } from 'vitest';
import { redactLines, redactResume, redactText } from '@/lib/redact';

test('removes contact details and ID numbers', () => {
  const out = redactText('Mail asha@example.com, call +91 98765 43210 or 9876543210, see linkedin.com/in/asha, https://asha.dev, PAN ABCDE1234F, 1234 5678 9012');
  expect(out).not.toMatch(/asha@|98765|linkedin\.com|asha\.dev|ABCDE1234F|9012/);
});

test('keeps year ranges and ordinary numbers', () => {
  const s = 'Built for 10,000 users, 2021 - 2023, grew 35% over 18 months';
  expect(redactText(s)).toBe(s);
  expect(redactResume(s)).toBe(s);
});

const RESUME = `Asha Rao
Mumbai | asha@example.com | +91 98765 43210
Date of birth: 1 Jan 2003

Experience
Machine Learning Intern, Example Labs, 2021 - 2023
References: ASHA RAO`;

test('removes the name line everywhere and private lines', () => {
  const out = redactResume(RESUME);
  expect(out).not.toMatch(/asha|2003/i);
  expect(out).toContain('Machine Learning Intern, Example Labs, 2021 - 2023');
});

test('removes a name that shares its line with contact details', () => {
  expect(redactResume('Asha Rao | asha@example.com | 9876543210\nSkills\nPython')).not.toMatch(/asha/i);
});

test('does not mistake a job title or heading for a name', () => {
  expect(redactResume('Data Analyst\nSummary\nPython')).toBe('Data Analyst\nSummary\nPython');
});

test('line redaction keeps line numbers and returns the originals', () => {
  const { lines, removed } = redactLines(RESUME);
  const original = RESUME.split('\n');
  expect(lines).toHaveLength(original.length);
  expect(lines.join('\n')).not.toMatch(/asha|98765|2003/i);
  expect(removed.map((r) => r.line)).toEqual([0, 1, 2, 6]);
  for (const r of removed) expect(r.original).toBe(original[r.line]);
});

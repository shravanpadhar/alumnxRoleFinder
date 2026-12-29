import { expect, test } from 'vitest';
import { contactEmail, plainText, sections } from '@/lib/kb/load';
import { searchKb } from '@/lib/kb/search';

test.each([
  ['What does the Accelerator cost?', '3'],
  ['Who is the founder?', '2'],
  ['When does the cohort start?', '3'],
  ['What is an FDE?', '4'],
  ['Tell me about the drone project', '5.5'],
  ['What are the talent hunt prizes?', '6'],
  ['Alumni success stories', '5.6'],
])('%s finds section %s in the top 4', (question, id) => {
  expect(searchKb(sections, question).some((s) => s.id.startsWith(id))).toBe(true);
});

test('unknown words return nothing', () => expect(searchKb(sections, 'zzzz qqqq')).toEqual([]));
test('the contact address comes from the document', () => expect(contactEmail).toBe('support@alumnx.com'));
test('tables become readable lines with the same words', () => {
  expect(plainText('| Role | Tools |\n| :--- | :--- |\n| **FDE** | A \\| B |')).toBe('- Role · Tools\n- **FDE** · A | B');
});

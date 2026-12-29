// lib/agent/guard.ts
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?';
const RANGE = '\\s*(?:-|to|and)\\s*';

const clean = (s: string) =>
  s.toLowerCase().replace(/[\u2010-\u2015]/g, '-').replace(/[*_`\\]/g, '').replace(/(\d),(?=\d)/g, '$1');

function facts(input: string): Set<string> {
  const s = clean(input);
  const out = new Set<string>();
  const addDate = (d: string | undefined, m: string) => {
    if (d) out.add(`date:${Number(d)}-${MONTHS.indexOf(m.slice(0, 3)) + 1}`);
  };
  for (const m of s.matchAll(new RegExp(`\\b${DAY}(?:${RANGE}${DAY})?\\s+${MONTH}\\b`, 'g'))) {
    addDate(m[1], m[3]!);
    addDate(m[2], m[3]!);
  }
  for (const m of s.matchAll(new RegExp(`\\b${MONTH}\\s+${DAY}(?:${RANGE}${DAY})?(?!\\d)`, 'g'))) {
    addDate(m[2], m[1]!);
    addDate(m[3], m[1]!);
  }
  const unit = /(\d+(?:\.\d+)?)\s*\+?\s*-?\s*(week|month|day|hour|minute|year|lpa|%)/g;
  for (const m of s.matchAll(unit)) out.add(`unit:${m[1]} ${m[2]}`);
  for (const m of s.matchAll(/(?:₹|rs\.?|inr|\$)\s*(\d+(?:\.\d+)?)/g)) out.add(`money:${m[1]}`);
  for (const m of s.matchAll(/\b[\w.+-]+@[\w-]+\.[\w.-]*\w/g)) out.add(`email:${m[0]}`);
  for (const m of s.matchAll(/\b(?:https?:\/\/)?(?:www\.)?((?:[\w-]+\.)+(?:com|in|ai|org|io|dev|net)(?:\/[\w\-./]*[\w/])?)/g)) {
    if (s[(m.index ?? 0) - 1] !== '@') out.add(`link:${m[1]!.replace(/\/$/, '')}`);
  }
  const noList = s.replace(/^\s*\d+[.)]\s+/gm, '');
  for (const m of noList.matchAll(/\d+(?:\.\d+)?/g)) out.add(`number:${Number(m[0])}`);
  return out;
}

export interface GuardResult { ok: boolean; violations: string[] }

export function checkAnswer(
  answer: { text: string; status: string; sources: string[] },
  context: string,
  validSourceIds: ReadonlySet<string>,
  needsSource: boolean,
): GuardResult {
  const allowed = facts(context);
  const violations = [...facts(answer.text)].filter((f) => !allowed.has(f));
  for (const id of answer.sources) if (!validSourceIds.has(id)) violations.push(`source:${id}`);
  if (needsSource && answer.status === 'answered' && answer.sources.length === 0) violations.push('source:missing');
  return { ok: violations.length === 0, violations };
}

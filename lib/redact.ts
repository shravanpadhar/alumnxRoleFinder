// lib/redact.ts
const RULES: [RegExp, string][] = [
  [/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g, '[email]'],
  [/\b(?:https?:\/\/|www\.)\S+/gi, '[link]'],
  [/\b(?:linkedin|github|gitlab|kaggle|medium|behance)\.(?:com|in)\/\S+/gi, '[link]'],
  [/\+\d[\d\s()-]{8,16}\d/g, '[phone]'],
  [/(?<!\d)(?:0|91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, '[phone]'],
  [/(?<!\d)\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?!\d)/g, '[phone]'],
  [/(?<!\d)\d{4}\s\d{4}\s\d{4}(?!\d)/g, '[id number]'],
  [/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[id number]'],
];

/** For chat messages: removes contact details and ID numbers. */
export function redactText(text: string): string {
  return RULES.reduce((t, [re, label]) => t.replace(re, label), text);
}

const PRIVATE_LINE = /^[ \t]*(?:date of birth|dob|father'?s? name|mother'?s? name|marital status|gender|religion|nationality|passport|(?:permanent |current )?address)\b.*$/gim;
const HEADING = /^(?:curriculum vitae|resume|cv|summary|profile|objective|education|experience|skills)$/i;
const ROLE = /\b(?:engineer|developer|scientist|analyst|manager|designer|architect|intern|student|consultant|lead)\b/i;

/** The likely name: one of the first two lines, alone or before contact details on the same line. */
function nameLine(lines: string[]): string | undefined {
  return lines
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 2)
    .map((l) => (/\[(?:email|phone|link)\]/.test(l) ? l.split(/[|•·,[]/)[0]! : l).replace(/^(?:full )?name\s*[:-]\s*/i, '').trim())
    .find((l) => !HEADING.test(l) && !ROLE.test(l) && /^(?:[\p{L}.'-]+(?:\s+[\p{L}.'-]+){1,3}|\p{Lu}{8,})$/u.test(l));
}

const replaceName = (text: string, name: string) =>
  text.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'gi'), '[name]');

/** For resumes: also removes private lines and the likely name line, everywhere it repeats. */
export function redactResume(text: string): string {
  const out = redactText(text).replace(PRIVATE_LINE, '[removed]');
  const name = nameLine(out.split('\n'));
  return name ? replaceName(out, name) : out;
}

/**
 * For the Application Kit: redacts line by line, so line numbers stay the same, and lists what was removed.
 * The originals go back to the uploading browser only.
 */
export function redactLines(text: string): { lines: string[]; removed: { line: number; original: string }[] } {
  const name = nameLine(redactText(text).split('\n'));
  const original = text.split('\n');
  const lines = original.map((l) => {
    const clean = redactText(l).replace(PRIVATE_LINE, '[removed]');
    return name ? replaceName(clean, name) : clean;
  });
  return { lines, removed: original.flatMap((o, line) => (o === lines[line] ? [] : [{ line, original: o }])) };
}

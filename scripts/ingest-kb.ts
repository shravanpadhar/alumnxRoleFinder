// Downloads the public Alumnx Knowledge Base and writes kb/source.md and kb/kb.json.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const URL_MD = 'https://docs.google.com/document/d/12lz4L7rbOod86ouZ_ir5pd_uwySbnuw6uUKwNaZcd84/export?format=md';
const MAX_WORDS = 500;
interface Section { id: string; title: string; parent: string | null; text: string }

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

function clean(md: string): string {
  return md
    .replace(/\r/g, '')
    .replace(/^\[image\d+\]:.*$/gm, '')
    .replace(/!\[[^\]]*\](?:\[[^\]]*\]|\([^)]*\))/g, '')
    .replace(/\\([^|\w\s])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim() + '\n';
}

/** Splits long text at paragraph boundaries. A table or list item is never cut, and a heading stays with its text. */
function pieces(text: string): string[] {
  const out: string[] = [];
  let current: string[] = [];
  for (const block of text.split(/\n\n+/)) {
    const size = words(current.join(' '));
    if (current.length && size + words(block) > MAX_WORDS) {
      const carry = /^#{1,6} /.test(current.at(-1)!) ? [current.pop()!] : [];
      if (current.length) out.push(current.join('\n\n'));
      current = carry;
    }
    current.push(block);
  }
  if (current.length) out.push(current.join('\n\n'));
  return out;
}

function split(md: string): Section[] {
  const raw: { id: string; title: string; lines: string[] }[] = [];
  for (const line of md.split('\n')) {
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    const title = h?.[2]!.replace(/\*\*/g, '').trim();
    const top = h && h[1] === '#' ? title!.match(/^(\d+)\.\s+(.*)$/) : null;
    const sub = h && h[1] === '##' ? title!.match(/^(\d+\.\d+)\s+(.*)$/) : null;
    const m = top ?? sub;
    if (m) raw.push({ id: m[1]!, title: m[2]!, lines: [] });
    else raw.at(-1)?.lines.push(h ? `${h[1]} ${title}` : line);
  }
  return raw.flatMap(({ id, title, lines }) => {
    const text = lines.join('\n').trim();
    if (!text) return [];
    const parent = id.includes('.') ? id.split('.')[0]! : null;
    const parts = words(text) > MAX_WORDS ? pieces(text) : [text];
    return parts.map((t, i) => ({
      id: parts.length > 1 ? `${id}-${String.fromCharCode(97 + i)}` : id, title, parent, text: t,
    }));
  });
}

let raw: string;
try {
  const res = await fetch(URL_MD, { redirect: 'follow', signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  raw = await res.text();
  if (!raw.includes('About Alumnx')) throw new Error('unexpected content');
} catch (e) {
  if (!existsSync('kb/source.md')) throw e;
  console.warn(`Download failed (${(e as Error).message}). Using the saved kb/source.md.`);
  raw = readFileSync('kb/source.md', 'utf8');
}

const source = clean(raw);
const sections = split(source);
const EXPECTED = ['About Alumnx AI Labs', 'About Vijender Pochampally', 'Our programs and curriculum', 'AI and ML career advice', 'Projects and success stories', 'FDE Talent Hunt'];
EXPECTED.forEach((title, i) => {
  const ok = sections.some((s) => s.id.split(/[.-]/)[0] === String(i + 1) && (s.parent !== null || s.title === title));
  if (!ok) throw new Error(`Missing top-level section ${i + 1}: ${title}`);
});
if (!sections.some((s) => s.id.startsWith('3') && s.text.includes('₹20,060'))) throw new Error('Program fees not found in section 3');

const hash = createHash('sha256').update(source).digest('hex');
writeFileSync('kb/source.md', source);
writeFileSync('kb/kb.json', JSON.stringify({ hash, exportedAt: new Date().toISOString().slice(0, 10), sections }, null, 2) + '\n');
for (const s of sections) console.log(s.id.padEnd(7), String(words(s.text)).padStart(4), 'words ', s.title);
const total = sections.reduce((n, s) => n + words(s.text), 0);
console.log(`${sections.length} sections, ${total} words, about ${Math.round(source.length / 4)} tokens, hash ${hash.slice(0, 12)}`);

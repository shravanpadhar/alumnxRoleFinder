import data from '../../kb/kb.json';
import type { Section } from './search';

export const sections: Section[] = data.sections;
export const kbHash = data.hash;
export const kbDate = data.exportedAt;
const byId = new Map(sections.map((s) => [s.id, s]));

/** Rewrites Markdown tables as plain lines. The words are unchanged. */
export function plainText(md: string): string {
  return md
    .split('\n')
    .filter((l) => !/^\|\s*:?-+/.test(l))
    .map((l) => {
      if (!l.startsWith('|')) return l;
      const cells = l.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|')).filter(Boolean);
      return cells.length ? `- ${cells.join(' · ')}` : '';
    })
    .join('\n')
    .replace(/^(#{1,6}) /gm, '#### ');
}

const render = (list: Section[]) => list.map((s) => `[${s.id}] ${s.title}\n${s.text}`).join('\n\n');
export const fullKb = render(sections);
export const renderSections = render;

/** The support address as written in the document. */
export const contactEmail = fullKb.match(/[\w.+-]+@[\w-]+\.[\w.]*\w/)?.[0] ?? '';

/** Accepts exact IDs, and a parent such as "3.1" when the document stores it as 3.1-a, 3.1-b. */
export function resolveSources(ids: string[]): string[] {
  const out = ids.map((i) => i.trim().replace(/^\[|\]$/g, '')).flatMap((id) => {
    if (byId.has(id)) return [id];
    const parts = sections.filter((s) => s.id.startsWith(`${id}-`)).map((s) => s.id);
    return parts.length ? parts : [id];
  });
  return [...new Set(out)];
}

export const sourceList = (ids: string[]) =>
  ids.flatMap((id) => { const s = byId.get(id); return s ? [{ id, title: s.title }] : []; });

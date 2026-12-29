// lib/kb/search.ts
export interface Section { id: string; title: string; text: string }

const STOP = new Set('a an and are as at be by can do does for from how i in is it me my of on or the to was what when where which who will with you your'.split(' '));
const stem = (w: string) => (w.length > 4 ? w.replace(/(?:ies)$/, 'y').replace(/(?:s)$/, '') : w);
const tokens = (s: string) =>
  (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w)).map(stem);

const SYNONYMS: Record<string, string[]> = {
  price: ['fee'], cost: ['fee'], charge: ['fee'], founder: ['vijender', 'ceo'], ceo: ['founder', 'vijender'],
  start: ['jan', 'live'], duration: ['week'], long: ['week'], salary: ['lpa'], alumni: ['success', 'story'],
};

export function searchKb(sections: Section[], query: string, limit = 4): (Section & { score: number })[] {
  const docs = sections.map((s) => ({ s, t: [...tokens(s.title), ...tokens(s.title), ...tokens(s.text)] }));
  const avg = docs.reduce((n, d) => n + d.t.length, 0) / Math.max(1, docs.length);
  const base = tokens(query);
  const terms = new Set([...base, ...base.flatMap((w) => SYNONYMS[w] ?? []).map(stem)]);
  return docs
    .map(({ s, t }) => {
      let score = 0;
      for (const q of terms) {
        const tf = t.filter((w) => w === q).length;
        if (!tf) continue;
        const df = docs.filter((d) => d.t.includes(q)).length;
        const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
        score += (idf * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * t.length) / avg));
      }
      return { ...s, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

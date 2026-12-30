import type { Block, BlockRole } from './types';

const HEADING = /^(?:(?:professional |career )?(?:summary|profile|objective)|(?:work |professional )?experience|employment(?: history)?|internships?|(?:academic |personal |key )?projects|education|(?:technical |core |key )?skills|certifications?|achievements|awards|publications|languages|interests|volunteering|courses)(?: (?:and|&) [a-z]+)?\s*(?::|\|.*)?$/i;
const BULLET = /^[•●▪◦‣*–-]\s*/;
export const stripBullet = (s: string) => s.replace(BULLET, '');

const text = (lines: string[], from: number, to: number) => lines.slice(from, to + 1).map((l) => l.trim()).filter(Boolean).join(' ');

/** Checks that ranges are in order, do not overlap and cover every non-empty line. */
export function applyLayout(lines: string[], ranges: { role: BlockRole; fromLine: number; toLine: number }[]): Block[] | null {
  const covered = new Set<number>();
  let next = 0;
  for (const r of ranges) {
    if (!Number.isInteger(r.fromLine) || !Number.isInteger(r.toLine) || r.fromLine < next || r.toLine < r.fromLine || r.toLine >= lines.length) return null;
    for (let i = r.fromLine; i <= r.toLine; i++) covered.add(i);
    next = r.toLine + 1;
  }
  if (lines.some((l, i) => l.trim() && !covered.has(i))) return null;
  // The model sometimes puts several bullets in one range. Each bullet is its own block.
  const split = ranges.flatMap((r) => {
    if (r.role !== 'bullet' && r.role !== 'text') return [r];
    const starts = [r.fromLine];
    for (let i = r.fromLine + 1; i <= r.toLine; i++) if (BULLET.test(lines[i]!.trim())) starts.push(i);
    return starts.map((from, n) => ({ role: n ? 'bullet' as const : r.role, fromLine: from, toLine: (starts[n + 1] ?? r.toLine + 1) - 1 }));
  });
  return split.map((r) => ({ role: r.role, from: r.fromLine, to: r.toLine, text: text(lines, r.fromLine, r.toLine) })).filter((b) => b.text);
}

/** Heading and bullet rules, used when no model is available. */
export function layoutByRules(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let seenHeading = false;
  lines.forEach((raw, i) => {
    const l = raw.trim();
    if (!l) return;
    const previous = blocks.at(-1);
    let role: BlockRole;
    if (HEADING.test(l)) { role = 'heading'; seenHeading = true; }
    else if (!seenHeading && !blocks.length && /\[(?:name|removed)\]/.test(l) && !/\[(?:email|phone|link)\]/.test(l)) role = 'name';
    else if (/\[(?:email|phone|link|name|removed|id number)\]/.test(l) && !seenHeading) role = 'contact';
    else if (BULLET.test(l)) role = 'bullet';
    else if (previous?.role === 'bullet' && previous.to === i - 1 && /^[a-z(]/.test(l)) {
      previous.to = i;
      previous.text = `${previous.text} ${l}`;
      return;
    } else if (seenHeading && l.length < 90 && /\b(?:19|20)\d{2}\b/.test(l)) role = 'entry';
    else role = 'text';
    blocks.push({ role, from: i, to: i, text: l });
  });
  return blocks;
}

/** True when the rules clearly understood the resume, so no AI call is needed to group its lines. */
export const clearLayout = (blocks: Block[]) =>
  blocks.filter((b) => b.role === 'heading').length >= 2 && blocks.some((b) => b.role === 'bullet')
  && !blocks.some((b, i) => b.role === 'text' && blocks[i - 1]?.role === 'bullet' && blocks[i - 1]!.to === b.from - 1);

/** Only bullets and plain text without contact markers can be rewritten. */
export const editable = (b: Block | undefined): b is Block =>
  b !== undefined && (b.role === 'bullet' || b.role === 'text') && !/\[(?:email|phone|link|name|removed|id number)\]/.test(b.text);

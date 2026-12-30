import type { Block } from './types';

const inSection = (blocks: Block[], name: RegExp) => {
  let last = -1;
  let open = false;
  blocks.forEach((b, i) => {
    if (b.role === 'heading') open = name.test(b.text);
    else if (open) last = i;
  });
  return last;
};
/** The last line of the skills section, or -1. */
export const skillsLine = (blocks: Block[]) => inSection(blocks, /\bskills\b/i);

/**
 * The resume after the chosen changes. `skills` are ones the user confirmed they have.
 * `own` supplies the original text of a line, so contact details can return on the user's device.
 */
export function finalBlocks(blocks: Block[], changes: Record<number, string>, skills: string[], own: (b: Block) => string = (b) => b.text) {
  const at = skillsLine(blocks);
  const out = blocks.map((b, i) => {
    let text = changes[i] ?? own(b);
    if (i === at && skills.length) text = `${text.replace(/[\s.,;]+$/, '')}, ${skills.join(', ')}`;
    return { ...b, text, changed: changes[i] !== undefined || (i === at && skills.length > 0) };
  });
  if (at === -1 && skills.length) {
    out.push({ role: 'heading', from: -1, to: -1, text: 'SKILLS', changed: true }, { role: 'text', from: -1, to: -1, text: skills.join(', '), changed: true });
  }
  return out;
}

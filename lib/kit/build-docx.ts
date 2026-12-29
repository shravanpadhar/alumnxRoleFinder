// Runs in the browser, so real contact details never go back to the server.
import { stripBullet } from './layout';
import type { Block } from './types';

export interface FinalBlock extends Block { changed: boolean }

export const fileName = (company: string, marked: boolean) =>
  `Resume_${company.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Edited'}${marked ? '_marked' : ''}.docx`;

/** One column, standard headings, real Word bullets, contact details in the body. */
export async function buildDocx(blocks: FinalBlock[], marked: boolean): Promise<Blob> {
  const { AlignmentType, Document, HeadingLevel, LevelFormat, Packer, Paragraph, TextRun } = await import('docx');
  const paragraph = (b: FinalBlock) => {
    const shading = marked && b.changed ? { type: 'clear' as const, color: 'auto', fill: 'FBD0CC' } : undefined;
    const run = (text: string, extra: { bold?: boolean; size?: number } = {}) => new TextRun({ text, shading, ...extra });
    switch (b.role) {
      case 'name': return new Paragraph({ children: [run(b.text, { bold: true, size: 32 })], spacing: { after: 40 } });
      case 'heading': return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(b.text.replace(/:$/, ''))] });
      case 'entry': return new Paragraph({ children: [run(b.text, { bold: true })], spacing: { before: 100, after: 20 }, keepNext: true });
      case 'bullet': return new Paragraph({ children: [run(stripBullet(b.text))], numbering: { reference: 'bullets', level: 0 }, spacing: { after: 20 } });
      default: return new Paragraph({ children: [run(b.text)], spacing: { after: 40 } });
    }
  };
  const doc = new Document({
    styles: {
      default: {
        document: { run: { font: 'Calibri', size: 21 } },
        heading1: { run: { font: 'Calibri', size: 24, bold: true, color: '000000' }, paragraph: { spacing: { before: 200, after: 60 }, keepNext: true } },
      },
    },
    numbering: {
      config: [{
        reference: 'bullets',
        levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 200 } } } }],
      }],
    },
    sections: [{ properties: { page: { margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } }, children: blocks.map(paragraph) }],
  });
  return Packer.toBlob(doc);
}

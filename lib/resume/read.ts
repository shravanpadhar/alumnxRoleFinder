import 'server-only';
import { inflateRawSync } from 'node:zlib';
import { errors } from '../errors';

export type FileKind = 'pdf' | 'docx' | 'doc';
export const MAX_BYTES = 4 * 1024 * 1024;
const MAX_UNZIPPED = 30 * 1024 * 1024;
const MAX_PAGES = 10;
const MAX_CHARS = 14_000;

/** Trusts the bytes, not the file name. */
export function detect(b: Buffer): FileKind | null {
  if (b.subarray(0, 1024).includes('%PDF-')) return 'pdf';
  if (b.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4]))) return b.includes('word/document.xml') ? 'docx' : null;
  if (b.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]))) return 'doc';
  return null;
}

/** Unzips every entry against one shared budget, so sizes declared in the file are not trusted. */
export function assertZipSize(b: Buffer, budget = MAX_UNZIPPED): void {
  let left = budget;
  const start = Buffer.from([0x50, 0x4b, 1, 2]);
  let at = b.indexOf(start);
  while (at !== -1 && at + 46 <= b.length) {
    const method = b.readUInt16LE(at + 10);
    const packed = b.readUInt32LE(at + 20);
    const local = b.readUInt32LE(at + 42);
    if (local + 30 > b.length) throw errors.fileType();
    const from = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
    if (method === 0) left -= packed;
    else if (method === 8 && packed > 0) {
      try {
        left -= inflateRawSync(b.subarray(from, from + packed), { maxOutputLength: Math.max(1, left) }).length;
      } catch {
        throw errors.fileSize();
      }
    }
    if (left <= 0) throw errors.fileSize();
    at = b.indexOf(start, at + 46 + b.readUInt16LE(at + 28));
  }
}

async function readPdf(b: Buffer): Promise<string> {
  const { extractText, getDocumentProxy } = await import('unpdf');
  try {
    const pdf = await getDocumentProxy(new Uint8Array(b));
    if (pdf.numPages > MAX_PAGES) throw errors.filePages();
    const { text } = await extractText(pdf, { mergePages: false });
    return text.join('\n');
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw errors.fileLocked();
    if ((e as Error).name === 'InvalidPDFException') throw errors.fileType();
    throw e;
  }
}

/** Reads text in memory. Nothing is written to disk. */
export async function readResume(b: Buffer): Promise<{ kind: FileKind; text: string }> {
  if (b.length > MAX_BYTES) throw errors.fileSize();
  const kind = detect(b);
  if (!kind) throw errors.fileType();
  let text: string;
  if (kind === 'pdf') text = await readPdf(b);
  else if (kind === 'docx') {
    assertZipSize(b);
    const mammoth = await import('mammoth');
    text = (await mammoth.extractRawText({ buffer: b })).value;
  } else {
    const { default: WordExtractor } = await import('word-extractor');
    text = (await new WordExtractor().extract(b)).getBody();
  }
  return { kind, text: tidy(text) };
}

const HEADING_WORDS = /professional|certifications?|achievements?|publications?|volunteering|coursework|leadership|internships?|experience|employment|activities|education|languages|objective|technical|portfolio|interests|academic|projects?|personal|relevant|summary|history|profile|details|contact|career|skills|awards|links|work|core|key|and|&/gi;

/** Some PDFs space out headings: "S K I L L S". Joins the letters again, so headings are found and links can be redacted. */
export function unspace(line: string): string {
  const parts = line.split(' ').filter(Boolean);
  if (parts.length < 5 || parts.filter((p) => p.length === 1).length < parts.length * 0.8) return line;
  return line.trim().split(/ {2,}/).map((group) =>
    group.replace(/ /g, '').split('|').map((p) => (p.replace(HEADING_WORDS, '') ? p : (p.match(HEADING_WORDS) ?? [p]).join(' '))).join(' | '),
  ).join(' ');
}

export const tidy = (s: string) =>
  s.replace(/\r\n?/g, '\n').replace(/[\u00a0\u200b\t]/g, ' ').replace(/[\u0000-\u0008\u000b-\u001f]/g, '')
    .split('\n').map((l) => unspace(l).replace(/ {2,}/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_CHARS);

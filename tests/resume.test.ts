import { expect, test } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import { profileByRules } from '@/lib/resume/extract';
import { assertZipSize, detect, readResume } from '@/lib/resume/read';

/** Smallest valid one-entry zip. `claimed` lets a test lie about the size. */
export function zip(name: string, data: Buffer, claimed = data.length): Buffer {
  const packed = deflateRawSync(data);
  const n = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(claimed, 22); local.writeUInt16LE(n.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10);
  central.writeUInt32LE(packed.length, 20); central.writeUInt32LE(claimed, 24); central.writeUInt16LE(n.length, 28);
  return Buffer.concat([local, n, packed, central, n]);
}

test('trusts the bytes, not the name', () => {
  expect(detect(Buffer.from('%PDF-1.7'))).toBe('pdf');
  expect(detect(Buffer.from('just text'))).toBeNull();
  expect(detect(zip('word/document.xml', Buffer.from('x')))).toBe('docx');
  expect(detect(zip('xl/workbook.xml', Buffer.from('x')))).toBeNull();
});
test('a text file renamed .pdf gets the file type message', async () => {
  await expect(readResume(Buffer.from('Asha Rao'))).rejects.toMatchObject({ code: 'FILE_TYPE' });
});
test('a zip bomb is rejected even when it lies about its size', () => {
  expect(() => assertZipSize(zip('word/document.xml', Buffer.alloc(2_000_000), 10), 1_000_000)).toThrow('FILE_SIZE');
  expect(() => assertZipSize(zip('word/document.xml', Buffer.alloc(1000)), 1_000_000)).not.toThrow();
});
test('an oversized file is rejected', async () => {
  await expect(readResume(Buffer.alloc(4 * 1024 * 1024 + 1))).rejects.toMatchObject({ code: 'FILE_SIZE' });
});
test('rules find a profile without AI', () => {
  const p = profileByRules('Data Analyst\n2 years of experience\nSQL, Python, Power BI\nB.Sc Statistics\nPune, India');
  expect(p).toMatchObject({ targetTitles: ['Data Analyst'], yearsExperience: 2, country: 'India' });
  expect(p.skills).toEqual(expect.arrayContaining(['Python', 'SQL', 'Power BI']));
});

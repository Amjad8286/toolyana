import { PDFDocument, PDFRef, type PDFObject } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { joinBytes } from '@/lib/files/bytes';
import { compress } from './compress';
import { count, everything, pdf, stream, texts } from './fixtures';
import { openPdf } from './open';
import { writePdf } from './write';

const latin = (bytes: Uint8Array) => Buffer.from(bytes).toString('latin1');

/** A file of one page, with these objects after it, and where each of them is. */
async function file(...objects: string[]) {
  const { context } = await openPdf(
    pdf(
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 9 9] /Contents 4 0 R >>',
      stream('0 0 9 9 re f'),
      ...objects,
    ),
  );
  return { context, at: (i: number) => context.lookup(PDFRef.of(5 + i)) as PDFObject };
}

describe('writePdf', () => {
  it('starts as every PDF does, with bytes that say it isn’t text', async () => {
    const { context } = await file();
    expect(latin(joinBytes(writePdf(context))).slice(0, 15)).toBe('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n');
  });

  it('leaves out needless spaces, but nothing else', async () => {
    const objects = [
      '<< /A /B /C#20D [ /E 1 2.5 -.5 (f) (g) 3 <0A0B> 4 null true ] /H << /I 5 /J << >> /K [ ] >> /L 4 0 R /M (n) >>',
      '[ 1 [ 2 [ /A ] 3 ] 4 0 R 5 << /B (c) >> 6 false /D ]',
      String.raw`(brackets \( and ( inside ) \\ \n, and \351 or ` + '\xe9)',
      '-0.0001',
    ];
    const { context, at } = await file(...objects);
    const before = objects.map((_, i) => at(i).toString());
    const bytes = joinBytes(writePdf(context));
    const { context: after } = await PDFDocument.load(bytes);
    expect(objects.map((_, i) => after.lookup(PDFRef.of(5 + i))?.toString())).toEqual(before);
    const all = everything(bytes);
    expect(all).toContain(
      '/C#20D[/E 1 2.5 -0.5(f)(g)3<0A0B>4 null true]/H<</I 5/J<<>>/K[]>>/L 4 0 R/M(n)>>',
    );
    expect(all).toContain('[1[2[/A]3]4 0 R 5<</B(c)>>6 false/D]');
  });

  it('says where thousands of objects are in few bytes', async () => {
    const { context } = await file(...Array.from({ length: 5000 }, (_, i) => `<< /N ${i} >>`));
    const text = latin(joinBytes(writePdf(context)));
    const table = text.slice(text.lastIndexOf('/Type/XRef'));
    expect(table.length).toBeLessThan(1500);
    // To find one of them, a reader unpacks 200 and not all.
    expect(count(text, /\/Type\/ObjStm/g)).toBe(25);
    expect(await texts(joinBytes(writePdf(context)))).toHaveLength(1);
  });

  it('keeps pages in plain sight, unless every byte counts', async () => {
    const { context } = await file('<< /Type /Font >>');
    expect(latin(joinBytes(writePdf(context)))).toMatch(/\/Type\/Page\b/);
    const packed = joinBytes(writePdf(context, { packPages: true }));
    expect(latin(packed)).not.toMatch(/\/Type\/Page\b/);
    expect(latin(packed)).toMatch(/\/Type\/Catalog/);
    expect(everything(packed)).toMatch(/\/Type\/Page\b/);
    expect(await texts(packed)).toHaveLength(1);
  });

  it('can do without packing objects, as the rules of old ask', async () => {
    const { context, at } = await file('null', '<< /Kept (yes) >>');
    // A number that nothing has any more leaves a gap in the table.
    context.delete(PDFRef.of(5));
    const kept = at(1).toString();
    const bytes = joinBytes(writePdf(context, { packPages: true, unpacked: true }));
    const text = latin(bytes);
    expect(text).not.toMatch(/ObjStm|XRef/);
    expect(text).toMatch(
      /\nxref\n0 5\n0{10} 65535 f \n(\d{10} 00000 n \n){4}6 1\n\d{10} 00000 n \ntrailer\n<</,
    );
    // Each row leads to its object.
    const rows = [...text.matchAll(/(\d{10}) 00000 n /g)].map(([, start]) => Number(start));
    expect(rows.map((start) => text.slice(start, start + 7))).toEqual(
      [1, 2, 3, 4, 6].map((n) => `${n} 0 obj`),
    );
    expect(await texts(bytes)).toHaveLength(1);
    const { context: after } = await PDFDocument.load(bytes);
    expect(after.lookup(PDFRef.of(6))?.toString()).toBe(kept);
  });

  it('keeps the numbers of objects that took the place of deleted ones', async () => {
    // Object 4 was deleted once, so what has its number now is of the next generation.
    const old = latin(
      pdf(
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 99 99] /Contents 4 1 R /Resources << /Font << /F 5 1 R >> >> >>',
        stream('BT /F 9 Tf (Hello) Tj ET'),
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      ),
    )
      .replace('4 0 obj', '4 1 obj')
      .replace('5 0 obj', '5 1 obj')
      .replace(/(\d{10} )00000( n \n)(\d{10} )00000( n \ntrailer)/, '$100001$2$300001$4');
    const before = Uint8Array.from(Buffer.from(old, 'latin1'));
    expect(await texts(before)).toEqual(['Hello']);
    const { file: pieces } = await compress(
      await openPdf(before),
      { dpi: 100, quality: 50, atOnce: 1, mostPixels: 1 },
      async () => null,
    );
    expect(await texts(joinBytes(pieces))).toEqual(['Hello']);
    // Packs only hold objects of the first generation.
    expect(latin(joinBytes(pieces))).toContain('\n5 1 obj\n');
    const { context } = await openPdf(before);
    const plain = joinBytes(writePdf(context, { unpacked: true }));
    expect(await texts(plain)).toEqual(['Hello']);
    expect(count(latin(plain), /\d{10} 00001 n /g)).toBe(2);
  });
});

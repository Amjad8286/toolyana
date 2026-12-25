import { createCanvas, loadImage } from '@napi-rs/canvas';
import { deflateSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { joinBytes } from '@/lib/files/bytes';
import { compress, type Shrink } from './compress';
import { count, draw, everything, fixture, links, pdf, read, stream, texts } from './fixtures';
import { readJpeg } from './jpeg';
import { openPdf } from './open';

const SETTINGS = { dpi: 100, quality: 60, atOnce: 2, mostPixels: 40_000_000 };
const latin = (bytes: Uint8Array) => Buffer.from(bytes).toString('latin1');

/** Makes a picture smaller, as the image engine does in a browser. */
const shrink: Shrink = async ({ data, target }) => {
  const canvas = createCanvas(target.width, target.height);
  canvas.getContext('2d').drawImage(await loadImage(data), 0, 0, target.width, target.height);
  return new Uint8Array(canvas.toBuffer('image/jpeg', 80));
};
/** Leaves every picture alone. */
const none: Shrink = async () => null;

async function run(bytes: Uint8Array, by: Shrink = none, password?: string) {
  const done = await compress(await openPdf(bytes, password), SETTINGS, by);
  return { ...done, bytes: joinBytes(done.file) };
}

/** What a reader finds in a file, besides its pictures. */
async function contents(bytes: Uint8Array) {
  const doc = await read(bytes);
  const pages = await Promise.all(
    Array.from({ length: doc.numPages }, async (_, i) => {
      const page = await doc.getPage(i + 1);
      const { width, height, rotation } = page.getViewport({ scale: 1 });
      const annotations = await page.getAnnotations();
      return {
        size: [width, height, rotation],
        tags: await page.getStructTree(),
        annotations: annotations.map((a) => [a.subtype, a.fieldName, a.fieldValue, a.rect]),
      };
    }),
  );
  const { info, metadata } = await doc.getMetadata();
  const layers = await doc.getOptionalContentConfig();
  return {
    pages,
    texts: await texts(bytes),
    links: await links(bytes),
    bookmarks: await doc.getOutline(),
    attachments: await doc.getAttachments(),
    layers: [...layers].map(([, group]) => [group.name, group.visible]),
    title: (info as Record<string, unknown>).Title,
    metadata: metadata?.getRaw?.() ?? null,
  };
}

describe('compress', () => {
  it.each([
    'ten.pdf',
    'linked.pdf',
    'turned.pdf',
    'form.pdf',
    'bare-form.pdf',
    'layers.pdf',
    'attached.pdf',
    'shared-pictures.pdf',
  ])('keeps everything in %s', async (name) => {
    const bytes = fixture(name);
    const after = await run(bytes, shrink);
    expect(await contents(after.bytes)).toEqual(await contents(bytes));
  });

  it('keeps the tags that screen readers use, and the language', async () => {
    const tagged = pdf(
      '<< /Type /Catalog /Pages 2 0 R /MarkInfo << /Marked true >> /StructTreeRoot 6 0 R /Lang (hi-IN) >>',
      '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /StructParents 0 /Resources << /Font << /F1 5 0 R >> >> >>',
      stream(
        '/H1 << /MCID 0 >> BDC BT /F1 12 Tf 20 150 Td (Title) Tj ET EMC /Figure << /MCID 1 >> BDC 20 20 60 60 re f EMC',
      ),
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      '<< /Type /StructTreeRoot /K 7 0 R /ParentTree 10 0 R >>',
      '<< /Type /StructElem /S /Document /P 6 0 R /K [8 0 R 9 0 R] >>',
      '<< /Type /StructElem /S /H1 /P 7 0 R /Pg 3 0 R /K 0 >>',
      '<< /Type /StructElem /S /Figure /Alt (A square) /P 7 0 R /Pg 3 0 R /K 1 >>',
      '<< /Nums [0 [8 0 R 9 0 R]] >>',
    );
    const before = await contents(tagged);
    expect(JSON.stringify(before.pages[0]!.tags)).toMatch(/"H1".*"Figure".*"A square"/);
    const { bytes } = await run(tagged);
    expect(await contents(bytes)).toEqual(before);
    expect(everything(bytes)).toMatch(/\/Lang ?\(hi-IN\)/);
  });

  it('opens a locked file and writes it unlocked', async () => {
    const { bytes } = await run(fixture('locked-aes256.pdf'), none, 'open');
    expect(await texts(bytes)).toEqual(await texts(fixture('three.pdf')));
    expect(everything(bytes)).not.toMatch(/\/Encrypt/);
  });
});

const CATALOG = '<< /Type /Catalog /Pages 2 0 R >>';
const PAGES = '<< /Type /Pages /Count 1 /Kids [3 0 R] >>';
const PAGE = '/Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R';
const notes = (text: string) => stream(`<x>${text}</x>`, '/Type /Metadata /Subtype /XML');

describe('what goes', () => {
  it('is what no reader shows', async () => {
    const { bytes } = await run(
      pdf(
        '<< /Type /Catalog /Pages 2 0 R /Metadata 8 0 R /PieceInfo << /App << /Private (secret1) >> >> >>',
        PAGES,
        `<< ${PAGE} /Thumb 5 0 R /PieceInfo << /App << /Private 6 0 R >> >> /Resources << /XObject << /A 7 0 R >> /Properties << /MC0 << /Metadata 9 0 R >> >> >> >>`,
        stream('/A Do'),
        stream('secret2'),
        stream('secret3'),
        stream(
          '0 0 9 9 re f',
          '/Subtype /Form /BBox [0 0 9 9] /Metadata 9 0 R /PieceInfo << /App 6 0 R >>',
        ),
        notes('about the file. '.repeat(40)),
        notes('secret4'),
        // Nothing points at this one: an older version of something, perhaps.
        '(secret5)',
      ),
    );
    const all = everything(bytes);
    expect(all).not.toMatch(/secret|Thumb|PieceInfo/);
    // The file's own description stays, and in plain sight, where other programs look for it.
    expect(latin(bytes)).toContain('<x>about the file. ');
  });

  it('isn’t a picture that is called what those things are called', async () => {
    const { bytes } = await run(
      pdf(
        CATALOG,
        PAGES,
        `<< ${PAGE} /Resources << /XObject << /Metadata 5 0 R >> >> >>`,
        stream('/Metadata Do'),
        stream('0 0 9 9 re f', '/Type /XObject /Subtype /Form /BBox [0 0 9 9]'),
      ),
    );
    expect(everything(bytes)).toMatch(/\/XObject\s*<<\s*\/Metadata \d+ 0 R/);
    expect(latin(bytes)).toContain('0 0 9 9 re f');
  });

  it('keeps who made the file, and when', async () => {
    const ID = '00112233445566778899aabbccddeeff';
    const plain = latin(
      pdf(CATALOG, PAGES, `<< ${PAGE} >>`, stream(''), '<< /Title (My report) /Author (A. Rao) >>'),
    ).replace('/Root 1 0 R', `/Root 1 0 R /Info 5 0 R /ID [<${ID}> <${ID}>]`);
    const { bytes } = await run(Uint8Array.from(Buffer.from(plain, 'latin1')));
    const doc = await read(bytes);
    expect((await doc.getMetadata()).info).toMatchObject({ Title: 'My report', Author: 'A. Rao' });
    expect(doc.fingerprints[0]).toBe(ID);
  });

  it('isn’t the plain form that the first archive standard asks for', async () => {
    const make = (part: number) =>
      pdf(
        '<< /Type /Catalog /Pages 2 0 R /Metadata 5 0 R >>',
        PAGES,
        `<< ${PAGE} >>`,
        stream('0 0 9 9 re f\n'.repeat(99)),
        notes(`<rdf:Description pdfaid:part="${part}" pdfaid:conformance="B"/>`),
      );
    const [first, second] = [await run(make(1)), await run(make(2))];
    expect(latin(first.bytes)).not.toMatch(/ObjStm|XRef/);
    expect(first.bytes.length).toBeLessThan(make(1).length);
    expect(latin(second.bytes)).toMatch(/XRef/);
    // Every byte counts here, so pages are packed as well.
    expect(latin(second.bytes)).not.toMatch(/\/Type\/Page\b/);
    expect(await texts(first.bytes)).toHaveLength(1);
  });

  it('keeps everything if part of the file can’t be read, as it may point anywhere', async () => {
    const { bytes } = await run(
      pdf(
        '<< /Type /Catalog /Pages 2 0 R /Odd 5 0 R >>',
        PAGES,
        `<< ${PAGE} >>`,
        stream(''),
        '<< /Broken [6 0 R >>',
        '(kept)',
      ),
    );
    expect(everything(bytes)).toContain('(kept)');
    // As it was found, and apart from the others, so that it can't spoil them.
    expect(latin(bytes)).toContain('<< /Broken [6 0 R >>');
  });
});

describe('what is packed', () => {
  const content = '0 0 10 10 re f\n'.repeat(500);
  const page = (body: string) => pdf(CATALOG, PAGES, `<< ${PAGE} >>`, body);

  it('is data in plain or wordy form', async () => {
    for (const body of [
      stream(content),
      stream(`${Buffer.from(content).toString('hex')}>`, '/Filter /ASCIIHexDecode'),
      stream(
        `${deflateSync(content).toString('hex')}>`,
        '/Filter [/AHx /Fl]'.replace('/AHx /Fl', '/ASCIIHexDecode /FlateDecode'),
      ),
    ]) {
      const { bytes } = await run(page(body));
      expect(bytes.length).toBeLessThan(1000);
      expect(everything(bytes)).toContain(content);
      expect(latin(bytes)).not.toContain('ASCIIHexDecode');
    }
  });

  it('isn’t what would only get larger', async () => {
    const { bytes } = await run(page(stream('0 0 9 9 re f')));
    expect(latin(bytes)).toContain('stream\n0 0 9 9 re f\n');
  });

  it('is a JPG wrapped in letters, or in packing that only adds to it', async () => {
    const photo = fixture('photo.jpg');
    const { width, height } = readJpeg(photo)!;
    for (const [filter, data] of [
      ['ASCIIHexDecode', `${Buffer.from(photo).toString('hex')}>`],
      ['FlateDecode', latin(deflateSync(photo, { level: 0 }))],
    ] as const) {
      const { bytes } = await run(
        pdf(
          CATALOG,
          PAGES,
          `<< ${PAGE} /Resources << /XObject << /A 5 0 R >> >> >>`,
          stream('q 9 0 0 9 0 0 cm /A Do Q'),
          stream(
            data,
            `/Subtype /Image /Width ${width} /Height ${height} /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter [/${filter} /DCTDecode] /DecodeParms [null << /ColorTransform 1 >>]`,
          ),
        ),
      );
      expect(latin(bytes)).toContain(latin(photo));
      expect(latin(bytes)).toMatch(/\/Filter\/DCTDecode/);
      expect(latin(bytes)).toMatch(/\/DecodeParms<<\/ColorTransform 1>>/);
    }
  });
});

describe('what is shared', () => {
  const long = (seed: number) =>
    Array.from({ length: 400 }, (_, i) => `${(i * seed) % 997} ${i} m`).join('\n');
  const form = (content: string, entries = '') =>
    stream(content, `/Subtype /Form /BBox [0 0 9 9] ${entries}`);

  it('is the same thing saved twice, also when only its parts were', async () => {
    const { bytes } = await run(
      pdf(
        CATALOG,
        PAGES,
        `<< ${PAGE} /Resources << /XObject << /A 5 0 R /B 6 0 R /C 7 0 R /D 10 0 R >> >> >>`,
        stream('/A Do /B Do /C Do /D Do'),
        form(long(7), '/Resources << /XObject << /X 8 0 R >> >>'),
        form(long(7), '/Resources << /XObject << /X 9 0 R >> >>'),
        // The same data, but drawn in another way.
        form(long(7), '/Matrix [2 0 0 2 0 0]'),
        form(long(3)),
        form(long(3)),
        form(long(5)),
      ),
    );
    const all = everything(bytes);
    expect(count(all, new RegExp(long(7), 'g'))).toBe(2);
    expect(count(all, new RegExp(long(3), 'g'))).toBe(1);
    expect(count(all, new RegExp(long(5), 'g'))).toBe(1);
    const list = await (await read(bytes)).getPage(1);
    expect(await list.getOperatorList()).toBeTruthy();
    expect(all).toMatch(/\/A (\d+) 0 R\s*\/B \1 0 R/);
  });

  it('is the same thing in a list, and with its length kept apart from it', async () => {
    const apart = (length: number) =>
      stream(long(7)).replace(/\/Length \d+/, `/Length ${length} 0 R`);
    const { bytes } = await run(
      pdf(
        CATALOG,
        PAGES,
        `<< ${PAGE.replace('4 0 R', '[4 0 R 5 0 R 4 0 R]')} >>`,
        apart(6),
        apart(7),
        `${long(7).length}`,
        `${long(7).length}`,
      ),
    );
    const all = everything(bytes);
    expect(count(all, new RegExp(long(7), 'g'))).toBe(1);
    expect(all).toMatch(/\/Contents\[(\d+ 0 R) \1 \1\]/);
    // Nothing needs the lengths any more.
    expect(all).not.toMatch(new RegExp(`[ \n]${long(7).length}[ \n]`));
  });

  it('isn’t the look of an empty form field, which a program may fill in on its own', async () => {
    const field = (name: string, look: number) =>
      `<< /Type /Annot /Subtype /Widget /FT /Tx /T (${name}) /Rect [0 0 9 9] /AP << /N ${look} 0 R >> >>`;
    const { bytes } = await run(
      pdf(
        '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 6 0 R] >> >>',
        PAGES,
        `<< ${PAGE} /Annots [5 0 R 6 0 R] >>`,
        stream(''),
        field('a', 7),
        field('b', 8),
        form('/Tx BMC EMC'),
        form('/Tx BMC EMC'),
      ),
    );
    expect(count(everything(bytes), /\/Tx BMC EMC/g)).toBe(2);
  });
});

describe('signatures', () => {
  it('become plain stamps, and nothing vouches for the file any more', async () => {
    const { bytes } = await run(fixture('signed.pdf'));
    const doc = await read(bytes);
    const annotations = await (await doc.getPage(1)).getAnnotations();
    expect(annotations.map((a) => [a.subtype, a.fieldType, a.hasAppearance])).toEqual([
      ['Stamp', undefined, true],
      ['Widget', 'Sig', false],
    ]);
    const all = everything(bytes);
    expect(all).toContain('Signed by A. Rao');
    expect(all).not.toMatch(/ByteRange|adbe\.pkcs7|SigFlags/);
  });

  it('go without a trace when they were invisible, with whatever was built on them', async () => {
    const signature = '/FT /Sig /V << /Type /Sig /ByteRange [0 1 2 3] >>';
    const { bytes } = await run(
      pdf(
        '<< /Type /Catalog /Pages 2 0 R /AcroForm << /SigFlags 3 /Fields [5 0 R 7 0 R] >> /Perms << /UR3 9 0 R >> /DSS << /Certs [9 0 R] >> >>',
        PAGES,
        `<< ${PAGE} /Annots [6 0 R 8 0 R] >>`,
        stream(''),
        // A field with its box apart from it, in a group of its own.
        `<< /T (group) /Kids [10 0 R] >>`,
        `<< /Type /Annot /Subtype /Widget /Parent 10 0 R /Rect [0 0 0 0] /AP << /N 11 0 R >> >>`,
        `<< /T (name) /FT /Tx /V (kept) /Kids [8 0 R] >>`,
        `<< /Type /Annot /Subtype /Widget /Parent 7 0 R /Rect [0 0 50 10] >>`,
        '<< /Type /Sig /ByteRange [4 5 6 7] >>',
        `<< /T (signature) /Parent 5 0 R ${signature} /Kids [6 0 R] >>`,
        stream('', '/Subtype /Form /BBox [0 0 0 0]'),
      ),
    );
    const doc = await read(bytes);
    const annotations = await (await doc.getPage(1)).getAnnotations();
    expect(annotations.map((a) => [a.fieldName, a.fieldValue])).toEqual([['name', 'kept']]);
    expect(everything(bytes)).not.toMatch(/ByteRange|SigFlags|Perms|DSS|group/);
  });

  it('are looked for only once in a form that leads back to itself', async () => {
    const { bytes } = await run(
      pdf(
        '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] >> >>',
        PAGES,
        `<< ${PAGE} >>`,
        stream(''),
        '<< /T (loop) /Kids [6 0 R] >>',
        '<< /T (inner) /Kids [5 0 R] >>',
      ),
    );
    expect(everything(bytes)).toContain('(inner)');
  });
});

describe('pictures', () => {
  /** A photo of 600 by 400 that fades from red to blue. */
  const raw = new Uint8Array(600 * 400 * 3).map((_, i) => {
    const x = Math.floor(i / 3) % 600;
    return [250 - x / 3, 90, 40 + x / 3][i % 3]!;
  });
  const image = (data: Uint8Array, entries: string) =>
    stream(latin(data), `/Type /XObject /Subtype /Image /BitsPerComponent 8 ${entries}`);
  const file = (picture: string, content = 'q 150 0 0 100 20 20 cm /A Do Q', more: string[] = []) =>
    pdf(
      CATALOG,
      PAGES,
      `<< ${PAGE} /Resources << /XObject << /A 5 0 R >> >> >>`,
      stream(content),
      picture,
      ...more,
    );
  const colours = image(raw, '/Width 600 /Height 400 /ColorSpace /DeviceRGB');

  it('get smaller, and look the same on the page', async () => {
    const before = file(colours);
    const { bytes, pictures, shrunk, left } = await run(before, shrink);
    expect({ pictures, shrunk, left }).toEqual({ pictures: 1, shrunk: 1, left: 0 });
    expect(bytes.length).toBeLessThan(6000);
    // 150 by 100 points at 100 dots an inch.
    expect(everything(bytes)).toMatch(/\/Width 208\s*\/Height 139/);
    const [a, b] = [await draw(before, 1), await draw(bytes, 1)];
    for (const [x, y] of [
      [30, 100],
      [95, 130],
      [160, 170],
      [10, 10],
    ] as const)
      b.at(x, y).forEach((value, i) => expect(Math.abs(value - a.at(x, y)[i]!)).toBeLessThan(8));
  });

  it('get smaller together with what lets part of them show through', async () => {
    const entries = '/Width 600 /Height 400 /ColorSpace';
    const fade = new Uint8Array(600 * 400).map((_, i) => (i % 600) / 3);
    const before = file(
      image(raw, `${entries} /DeviceRGB /SMask 6 0 R`),
      '0 1 0 rg 0 0 200 200 re f q 150 0 0 100 20 20 cm /A Do Q',
      [image(fade, `${entries} /DeviceGray`)],
    );
    const { bytes } = await run(before, shrink);
    expect(count(everything(bytes), /\/Width 208\s*\/Height 139/g)).toBe(2);
    const [a, b] = [await draw(before, 1), await draw(bytes, 1)];
    for (const x of [30, 95, 160])
      b.at(x, 130).forEach((value, i) =>
        expect(Math.abs(value - a.at(x, 130)[i]!)).toBeLessThan(8),
      );

    // One that hides nothing isn't worth a byte.
    const solid = file(image(raw, `${entries} /DeviceRGB /SMask 6 0 R`), undefined, [
      image(new Uint8Array(600 * 400).fill(255), `${entries} /DeviceGray`),
    ]);
    const { bytes: after } = await run(solid, shrink);
    expect(count(everything(after), /\/Subtype\/Image/g)).toBe(1);
  });

  it('that take up next to nothing aren’t tried, nor counted', async () => {
    let seed = 1;
    const dots = new Uint8Array(30 * 30 * 3).map(() => (seed = (seed * 48271) % 2147483647) % 256);
    const asked = vi.fn(shrink);
    const small = file(image(dots, '/Width 30 /Height 30 /ColorSpace /DeviceRGB'));
    expect(await run(small, asked)).toMatchObject({ pictures: 0, shrunk: 0, left: 0 });
    expect(asked).not.toHaveBeenCalled();
  });

  it('in printing inks don’t need the page', async () => {
    let seed = 1;
    const inks = new Uint8Array(300 * 300 * 4).map((_, i) => {
      seed = (seed * 48271) % 2147483647;
      return [20, 180, 90, 10][i % 4]! + (seed % 23);
    });
    const before = file(image(inks, '/Width 300 /Height 300 /ColorSpace /DeviceCMYK'));
    const { bytes, shrunk } = await run(before, () => {
      throw new Error('not asked for');
    });
    expect(shrunk).toBe(1);
    const [a, b] = [await draw(before, 1), await draw(bytes, 1)];
    b.at(90, 130).forEach((value, i) =>
      expect(Math.abs(value - a.at(90, 130)[i]!)).toBeLessThan(8),
    );
  });

  it('stay as they are when they can’t be made smaller, or the answer is no JPG of the same kind', async () => {
    for (const answer of [null, new Uint8Array(50), fixture('grey.jpg')]) {
      const before = file(colours);
      const { bytes, shrunk, left } = await run(before, async () => answer);
      expect({ shrunk, left }).toEqual({ shrunk: 0, left: 1 });
      const [a, b] = [await draw(before, 1), await draw(bytes, 1)];
      expect(b.at(95, 130)).toEqual(a.at(95, 130));
    }
  });

  it('that no setting could make smaller are told apart from those that one might', async () => {
    const scan = image(
      new Uint8Array(9000),
      '/Width 600 /Height 400 /ColorSpace /DeviceGray /Filter /JBIG2Decode',
    );
    expect(await run(file(scan), shrink)).toMatchObject({ pictures: 1, shrunk: 0, left: 0 });
  });

  it('are counted as they are done', async () => {
    const steps: number[] = [];
    const open = await openPdf(file(colours));
    await compress(open, SETTINGS, shrink, (progress) => steps.push(progress));
    expect(steps.at(-1)).toBe(1);
  });
});

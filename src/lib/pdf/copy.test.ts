import { PDFRawStream } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { joinBytes } from '@/lib/files/bytes';
import { Assembly } from './copy';
import { count, everything, fixture, links, pdf, read, stream, texts } from './fixtures';
import { openPdf } from './open';

/** A new PDF from pages (from 1) of fixtures. */
async function make(...parts: [name: string, pages: number[] | 'all', password?: string][]) {
  const assembly = await Assembly.create();
  for (const [name, pages, password] of parts) {
    const source = await openPdf(fixture(name), password);
    assembly.add(source, pages === 'all' ? source.pages.map((_, i) => i) : pages.map((p) => p - 1));
  }
  return joinBytes(assembly.finish());
}

const sizes = async (bytes: Uint8Array) => {
  const doc = await read(bytes);
  return Promise.all(
    Array.from({ length: doc.numPages }, async (_, i) => {
      const { width, height } = (await doc.getPage(i + 1)).getViewport({ scale: 1 });
      return [Math.round(width), Math.round(height)];
    }),
  );
};

describe('pages', () => {
  it('joins files in order, whole or in part', async () => {
    const bytes = await make(['ten.pdf', [2, 3]], ['three.pdf', 'all'], ['ten.pdf', [10]]);
    expect(await texts(bytes)).toEqual([
      'Page 2',
      'Page 3',
      'Sheet 1',
      'Sheet 2',
      'Sheet 3',
      'Page 10',
    ]);
    expect(await sizes(bytes)).toEqual([
      [595, 842],
      [595, 842],
      [612, 792],
      [612, 792],
      [612, 792],
      [595, 842],
    ]);
  });

  it('takes pages in any order, and more than once', async () => {
    expect(await texts(await make(['ten.pdf', [5, 1, 5]]))).toEqual(['Page 5', 'Page 1', 'Page 5']);
  });

  it('keeps the size, crop, turn and fonts a page takes from the page tree', async () => {
    const bytes = await make(['turned.pdf', 'all']);
    expect(await texts(bytes)).toEqual(['Turned 1', 'Turned 2']);
    expect(await sizes(bytes)).toEqual([
      [280, 360],
      [200, 500],
    ]);
    expect(await sizes(await make(['turned.pdf', [1]]))).toEqual([[280, 360]]);
  });

  it.each([
    ['locked-rc4.pdf', 'open'],
    ['locked-aes128.pdf', 'open'],
    ['locked-aes256.pdf', 'open'],
    ['locked-hindi.pdf', 'पासवर्ड'],
    ['limits-rc4.pdf', undefined],
    ['limits-aes256.pdf', undefined],
  ])('unlocks %s, so the new file opens without a password', async (name, password) => {
    const bytes = await make([name, [3, 1], password]);
    expect(await texts(bytes)).toEqual(['Sheet 3', 'Sheet 1']);
    expect(everything(bytes)).not.toContain('/Encrypt');
  });

  it('hands over large data as it is, and gathers what is small', async () => {
    const big = 'x'.repeat(100_000);
    const source = await openPdf(
      pdf(
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /Contents 4 0 R >>',
        stream(`% ${big}`),
      ),
    );
    const assembly = await Assembly.create();
    assembly.add(source, [0]);
    const pieces = assembly.finish();
    expect(pieces.map(({ length }) => length > 60_000)).toEqual([false, true, false]);
    const [content] = [...source.context.enumerateIndirectObjects()]
      .map(([, object]) => object)
      .filter((object) => object instanceof PDFRawStream);
    expect(pieces[1]).toBe(content!.contents);
    expect((await read(joinBytes(pieces))).numPages).toBe(1);
  });

  it('writes nothing about the maker, the time or the source', async () => {
    const all = everything(await make(['ten.pdf', 'all']));
    expect(all).not.toMatch(/pdf-lib|Hopding|ReportLab|CreationDate|Producer/i);
  });
});

describe('what stays behind', () => {
  it('a page taken out carries nothing of the pages it linked to', async () => {
    const bytes = await make(['linked.pdf', [1]]);
    expect(await texts(bytes)).toEqual(['Chapter 1']);
    const all = everything(bytes);
    for (let i = 2; i <= 6; i++) expect(all).not.toContain(`Chapter ${i}`);
    expect(count(all, /\/Type\s*\/Page\b(?!s)/g)).toBe(1);
    // Article threads lead from page to page as well.
    expect(all).not.toContain('/Bead');
  });

  it('a page taken out carries only its own pictures', async () => {
    const one = everything(await make(['shared-pictures.pdf', [2]]));
    expect(count(one, /\/DCTDecode/g)).toBe(1);
    expect(one).not.toContain('Picture 1');
    const whole = everything(await make(['shared-pictures.pdf', 'all']));
    expect(count(whole, /\/DCTDecode/g)).toBe(3);
  });

  it('keeps what a drawing without a resource list of its own takes from the page', async () => {
    const all = everything(await make(['bare-form.pdf', [1]]));
    expect(all).toMatch(/\/F1\b/);
    expect(all).toMatch(/\/F2\b/);
    expect(all).not.toMatch(/\/F3\b/);
  });
});

describe('links', () => {
  it('lead to their page in the new file, and are dropped when it isn’t there', async () => {
    const web = 'https://example.com/';
    expect((await links(await make(['linked.pdf', 'all'])))[0]).toEqual([2, 3, 4, 5, 6, web]);
    expect((await links(await make(['linked.pdf', [1, 3, 5]])))[0]).toEqual([2, 3, web]);
    expect((await links(await make(['linked.pdf', [1]])))[0]).toEqual([web]);
    // Behind another file, and with the contents page last.
    const moved = await links(await make(['three.pdf', 'all'], ['linked.pdf', [6, 2, 1]]));
    expect(moved[5]).toEqual([5, 4, web]);
  });
});

describe('forms', () => {
  /** The boxes and buttons of each field. PDF.js also lists a group of buttons by itself. */
  const fields = async (bytes: Uint8Array) => {
    const all = (await (await read(bytes)).getFieldObjects()) ?? new Map();
    return new Map(
      [...all].map(([key, parts]) => [
        key as string,
        (parts as { page: number }[])
          .filter(({ page }) => page >= 0)
          .map((part) => ({ ...part, id: undefined })),
      ]),
    );
  };

  it('stay filled in and fillable', async () => {
    const all = await fields(await make(['form.pdf', 'all']));
    expect(all).toEqual(await fields(fixture('form.pdf')));
    expect(all.get('name')).toMatchObject([{ type: 'text', value: 'Asha Rao', page: 0 }]);
    // One group of buttons over two pages: choosing one still clears the other.
    expect(all.get('plan')).toMatchObject([
      { type: 'radiobutton', exportValues: 'basic', page: 0 },
      { type: 'radiobutton', exportValues: 'full', page: 1, value: 'full' },
    ]);
  });

  it('leave out the fields of pages that weren’t taken', async () => {
    const bytes = await make(['form.pdf', [2]]);
    const all = await fields(bytes);
    expect([...all.keys()].sort()).toEqual(['city', 'plan']);
    expect(all.get('plan')).toHaveLength(1);
    expect(everything(bytes)).not.toContain('Asha');
  });

  it('get names of their own when the same form is added twice', async () => {
    const all = await fields(await make(['form.pdf', [1]], ['form.pdf', 'all']));
    expect([...all.keys()].sort()).toEqual([
      'agree',
      'agree_2',
      'city',
      'name',
      'name_2',
      'plan',
      'plan_2',
    ]);
    expect(all.get('name_2')).toMatchObject([{ value: 'Asha Rao', page: 1 }]);
    const twice = await fields(await make(['form.pdf', [2, 2]]));
    expect([...twice.keys()].sort()).toEqual(['city', 'city_2', 'plan', 'plan_2']);
  });
});

describe('signatures', () => {
  it('leave their stamp on the page, but not the signature; an empty box stays a box', async () => {
    const bytes = await make(['signed.pdf', 'all']);
    const doc = await read(bytes);
    const annotations = await (await doc.getPage(1)).getAnnotations();
    expect(annotations.map((a) => [a.subtype, a.fieldType, a.hasAppearance])).toEqual([
      ['Stamp', undefined, true],
      ['Widget', 'Sig', false],
    ]);
    const all = everything(bytes);
    expect(all).toContain('Signed by A. Rao');
    expect(all).not.toMatch(/ByteRange|adbe\.pkcs7/);
  });
});

describe('layers', () => {
  it('stay on or off as the author left them', async () => {
    const doc = await read(await make(['ten.pdf', [1]], ['layers.pdf', 'all']));
    const layers = await doc.getOptionalContentConfig();
    const shown = [...layers].map(([, group]) => [group.name, group.visible]);
    expect(shown).toEqual([
      ['Drawing', true],
      ['Draft', false],
    ]);
  });
});

describe('odd files', () => {
  const HELVETICA = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  const write = (text: string) => stream(`BT /F1 18 Tf 20 150 Td (${text}) Tj ET`);

  const take = async (bytes: Uint8Array, pages: number[], places?: number[]) => {
    const assembly = await Assembly.create();
    assembly.add(
      await openPdf(bytes),
      pages.map((p) => p - 1),
      places,
    );
    return joinBytes(assembly.finish());
  };

  /** Two pages of 300 × 200 that share fonts. Objects from 9 on are the caller's. */
  const twoPages = (catalog: string, first: string, second: string, ...more: string[]) =>
    pdf(
      `<< /Type /Catalog /Pages 2 0 R ${catalog} >>`,
      '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 /MediaBox [0 0 300 200] /Resources 5 0 R >>',
      `<< /Type /Page /Parent 2 0 R /Contents 7 0 R ${first} >>`,
      `<< /Type /Page /Parent 2 0 R /Contents 8 0 R ${second} >>`,
      '<< /Font << /F1 6 0 R >> >>',
      HELVETICA,
      write('One'),
      write('Two'),
      ...more,
    );

  it('puts pages at the places asked for, so parts of one file can stand apart', async () => {
    const assembly = await Assembly.create();
    const ten = await openPdf(fixture('ten.pdf'));
    assembly.add(ten, [0, 1, 2], [0, 1, 5]);
    assembly.add(await openPdf(fixture('three.pdf')), [0, 1, 2], [2, 3, 4]);
    expect(await texts(joinBytes(assembly.finish()))).toEqual([
      'Page 1',
      'Page 2',
      'Sheet 1',
      'Sheet 2',
      'Sheet 3',
      'Page 3',
    ]);
  });

  it('a button that hides a field on another page doesn’t bring that field along', async () => {
    const bytes = twoPages(
      '/AcroForm << /Fields [9 0 R 10 0 R] >>',
      '/Annots [9 0 R]',
      '/Annots [10 0 R]',
      '<< /Type /Annot /Subtype /Widget /FT /Btn /Ff 65536 /T (hide) /Rect [0 0 50 20] /A << /S /Hide /T 10 0 R >> >>',
      '<< /Type /Annot /Subtype /Widget /FT /Tx /T (salary) /V (Secret) /Rect [0 0 50 20] >>',
    );
    expect(everything(await take(bytes, [1]))).not.toMatch(/Secret|salary/);
    // With both pages there, the button still works.
    expect(everything(await take(bytes, [1, 2]))).toMatch(/\/S\s*\/Hide\s*\/T \d+ 0 R/);
  });

  it('keeps all fonts and pictures of a page whose content can’t be read', async () => {
    const bytes = pdf(
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 /MediaBox [0 0 300 200] /Resources 5 0 R >>',
      '<< /Type /Page /Parent 2 0 R /Contents 7 0 R >>',
      '<< /Type /Page /Parent 2 0 R >>',
      '<< /Font << /F1 6 0 R /F2 6 0 R >> >>',
      HELVETICA,
      stream('not deflated', '/Filter /FlateDecode'),
    );
    const all = everything(await take(bytes, [1]));
    expect(all).toMatch(/\/F1 \d/);
    expect(all).toMatch(/\/F2 \d/);
  });

  it('keeps what drawn letters and drawings inside drawings take from the page', async () => {
    const bytes = pdf(
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 /MediaBox [0 0 300 200] /Resources 5 0 R >>',
      '<< /Type /Page /Parent 2 0 R /Contents 7 0 R >>',
      '<< /Type /Page /Parent 2 0 R /Contents 7 0 R >>',
      `<< /Font << /T3 9 0 R /Inner 6 0 R /Letter 6 0 R /Masked 6 0 R /Unused 6 0 R >>
          /XObject << /Outer 8 0 R /Leftover 10 0 R >> /ExtGState << /Fade 12 0 R /Gone 12 0 R >>
          /ColorSpace << /DefaultRGB 14 0 R /Extra 14 0 R >> >>`,
      HELVETICA,
      stream('/Fade gs BT /T3 1 Tf (a) Tj ET /Outer Do'),
      stream(
        '/Nested Do',
        '/Type /XObject /Subtype /Form /BBox [0 0 9 9] /Resources << /XObject << /Nested 10 0 R >> >>',
      ),
      '<< /Type /Font /Subtype /Type3 /FontBBox [0 0 1 1] /FontMatrix [1 0 0 1 0 0] /FirstChar 97 /LastChar 97 /Widths [1] /Encoding << /Differences [97 /a] >> /CharProcs << /a 11 0 R >> >>',
      stream('BT /Inner 9 Tf (x) Tj ET', '/Type /XObject /Subtype /Form /BBox [0 0 9 9]'),
      stream('1 0 d0 BT /Letter 1 Tf (x) Tj ET'),
      '<< /SMask << /S /Luminosity /G 13 0 R >> >>',
      stream('BT /Masked 9 Tf (x) Tj ET', '/Type /XObject /Subtype /Form /BBox [0 0 9 9]'),
      '[/CalRGB << /WhitePoint [0.95 1 1.09] >>]',
    );
    const all = everything(await take(bytes, [1]));
    const listed = [...all.matchAll(/\/(\w+) \d+ 0 R/g)].map(([, text]) => text);
    expect(listed).toEqual(
      expect.arrayContaining(['T3', 'Inner', 'Letter', 'Masked', 'Outer', 'Fade', 'DefaultRGB']),
    );
    for (const gone of ['Unused', 'Leftover', 'Gone', 'Extra']) expect(listed).not.toContain(gone);
  });

  it('keeps a note and its pop-up together on each copy of the page', async () => {
    const bytes = twoPages(
      '',
      '/Annots [9 0 R 10 0 R]',
      '',
      '<< /Type /Annot /Subtype /Text /Rect [0 0 20 20] /Contents (Hello) /Popup 10 0 R /P 3 0 R >>',
      '<< /Type /Annot /Subtype /Popup /Rect [30 0 90 60] /Parent 9 0 R /P 3 0 R >>',
    );
    const doc = await read(await take(bytes, [1, 1]));
    const popups = await Promise.all(
      [1, 2].map(async (n) => {
        const annotations = await (await doc.getPage(n)).getAnnotations();
        const text = annotations.find((a) => a.subtype === 'Text');
        expect(text.contentsObj.str).toBe('Hello');
        return text.popupRef as string;
      }),
    );
    expect(popups[0]).toMatch(/^\d+R$/);
    expect(new Set(popups).size).toBe(2);
  });

  it('gives fields of two files their own fonts when the names clash', async () => {
    const form = (font: string, value: string) =>
      twoPages(
        `/AcroForm << /Fields [9 0 R] /DA (/F1 0 Tf 0 g) /DR << /Font << /F1 10 0 R /Unused 6 0 R >> >> >>`,
        '/Annots [9 0 R]',
        '',
        `<< /Type /Annot /Subtype /Widget /FT /Tx /T (${value}) /V (${value}) /Rect [0 0 50 20] >>`,
        `<< /Type /Font /Subtype /Type1 /BaseFont /${font} >>`,
      );
    const assembly = await Assembly.create();
    for (const [font, value] of [
      ['Courier', 'a'],
      ['Times-Roman', 'b'],
      ['Courier', 'c'],
    ] as const)
      assembly.add(await openPdf(form(font, value)), [0]);
    const bytes = joinBytes(assembly.finish());
    const doc = await read(bytes);
    const fonts = await Promise.all(
      [1, 2, 3].map(async (n) => {
        const [field] = await (await doc.getPage(n)).getAnnotations();
        return field.defaultAppearanceData.fontName;
      }),
    );
    expect(fonts).toEqual(['F1', 'F1_2', 'F1']);
    expect(count(everything(bytes), /\/BaseFont\s*\/(Courier|Times-Roman)/g)).toBe(2);
    expect(everything(bytes)).not.toContain('/Unused');
  });

  it('follows links by page number and by the names of the oldest files', async () => {
    const link = (goal: string) =>
      `<< /Type /Annot /Subtype /Link /Rect [0 0 20 20] /Dest ${goal} >>`;
    const bytes = twoPages(
      '/Dests << /second [4 0 R /Fit] >>',
      '/Annots [9 0 R 10 0 R 11 0 R]',
      '',
      link('[1 /Fit]'),
      link('/second'),
      link('/nowhere'),
    );
    expect(await links(await take(bytes, [2, 1]))).toEqual([[], [1, 1]]);
    expect(await links(await take(bytes, [1]))).toEqual([[]]);
  });

  it('copes with a page without size, content or resources, and with dangling references', async () => {
    const bytes = pdf(
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
      '<< /Type /Page /Parent 2 0 R >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [200 300 0 0] /CropBox [5 5 5 5] /Rotate -90 /Contents [99 0 R 5 0 R] /Annots [98 0 R null] /Group 97 0 R /Resources << /Font << /F1 6 0 R /F2 96 0 R >> >> >>',
      write('Odd'),
      HELVETICA,
    );
    const made = await take(bytes, [1, 2]);
    expect(await sizes(made)).toEqual([
      [612, 792],
      [300, 200],
    ]);
    expect(await texts(made)).toEqual(['', 'Odd']);
  });
});

import { PDFRawStream } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { pdf, stream } from './fixtures';
import { numberAt } from './objects';
import { openPdf } from './open';
import { shownSizes } from './placements';

/** A picture, told from the others by its width. */
const picture = (width: number) =>
  stream('x', `/Type /XObject /Subtype /Image /Width ${width} /Height 1`);
const form = (content: string, entries = '') => stream(content, `/Subtype /Form ${entries}`);

interface Parts {
  /** The page's content, one stream or several. */
  content: string | string[];
  /** In the dictionaries of those streams. */
  filter?: string;
  /** In the page's dictionary. */
  page?: string;
  resources: string;
  /** Objects from number 10 on. */
  objects: string[];
}

/** Each picture's size on the page, by its width in pixels. */
async function sizes({ content, filter, page = '', resources, objects }: Parts) {
  const contents = [content].flat();
  const bytes = pdf(
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents [${contents.map((_, i) => `${4 + i} 0 R`).join(' ')}] /Resources << ${resources} >> ${page} >>`,
    ...contents.map((text) => stream(text, filter)),
    ...Array.from({ length: 6 - contents.length }, () => 'null'),
    ...objects,
  );
  const open = await openPdf(bytes);
  const shown: Record<string, [width: number, height: number]> = {};
  for (const [image, { width, height }] of shownSizes(open)) {
    expect(image).toBeInstanceOf(PDFRawStream);
    const round = (value: number) => Math.round(value * 100) / 100;
    shown[numberAt(image.dict, 'Width')!] = [round(width), round(height)];
  }
  return shown;
}

describe('shownSizes', () => {
  it('follows the instructions that place a picture', async () => {
    const shown = await sizes({
      content: [
        'q 2 0 0 2 10 10 cm q 100 0 0 50 0 0',
        'cm /A Do Q /B Do Q 300 0 0 400 0 0 cm /C Do',
      ],
      resources: '/XObject << /A 10 0 R /B 11 0 R /C 12 0 R >>',
      objects: [picture(10), picture(11), picture(12)],
    });
    expect(shown).toEqual({ 10: [200, 100], 11: [2, 2], 12: [300, 400] });
  });

  it('measures along the picture when it is turned or mirrored', async () => {
    const shown = await sizes({
      // The last is turned first, and then stretched sideways.
      content:
        'q 0 200 -100 0 0 0 cm /A Do Q q -30 0 0 -40 0 0 cm /B Do Q q 2 0 0 1 0 0 cm 0 1 -1 0 0 0 cm /C Do Q',
      resources: '/XObject << /A 10 0 R /B 11 0 R /C 12 0 R >>',
      objects: [picture(10), picture(11), picture(12)],
    });
    expect(shown).toEqual({ 10: [200, 100], 11: [30, 40], 12: [1, 2] });
  });

  it('isn’t thrown by a Q too many', async () => {
    const shown = await sizes({
      content: '2 0 0 2 0 0 cm Q 10 0 0 10 0 0 cm /A Do',
      resources: '/XObject << /A 10 0 R >>',
      objects: [picture(10)],
    });
    expect(shown).toEqual({ 10: [20, 20] });
  });

  it('takes the largest use, each way', async () => {
    const shown = await sizes({
      content: 'q 100 0 0 10 0 0 cm /A Do Q q 20 0 0 90 0 0 cm /A Do Q',
      resources: '/XObject << /A 10 0 R >>',
      objects: [picture(10)],
    });
    expect(shown).toEqual({ 10: [100, 90] });
  });

  it('goes into forms, and forms in forms, with their own way of measuring', async () => {
    const shown = await sizes({
      content: '2 0 0 2 0 0 cm /F Do',
      resources: '/XObject << /F 10 0 R /A 12 0 R >>',
      objects: [
        form(
          '10 0 0 10 0 0 cm /G Do',
          '/Matrix [3 0 0 1 0 0] /Resources << /XObject << /G 11 0 R >> >>',
        ),
        // Without a list of its own, as in old files: it takes the page's.
        form('q 5 0 0 5 0 0 cm /A Do Q'),
        picture(12),
      ],
    });
    // The inner form can't see the page's list through the outer one, which has its own.
    expect(shown).toEqual({});
    const old = await sizes({
      content: '2 0 0 2 0 0 cm /F Do',
      resources: '/XObject << /F 10 0 R /A 11 0 R >>',
      objects: [form('q 5 0 0 7 0 0 cm /A Do Q', '/Matrix [3 0 0 1 0 0]'), picture(11)],
    });
    expect(old).toEqual({ 11: [30, 14] });
  });

  it('counts a form each time it is used, at its size there', async () => {
    const shown = await sizes({
      content: 'q /F Do Q q 9 0 0 9 0 0 cm /F Do Q q 4 0 0 4 0 0 cm /F Do Q',
      resources: '/XObject << /F 10 0 R >>',
      objects: [
        form('10 0 0 20 0 0 cm /A Do', '/Resources << /XObject << /A 11 0 R >> >>'),
        picture(11),
      ],
    });
    expect(shown).toEqual({ 11: [90, 180] });
  });

  it('reads a form again for each list that it takes its pictures from', async () => {
    const shown = await sizes({
      content: '/F Do /G Do',
      resources: '/XObject << /F 10 0 R /G 11 0 R /A 12 0 R >>',
      objects: [
        form('3 0 0 3 0 0 cm /A Do'),
        form('2 0 0 2 0 0 cm /F Do', '/Resources << /XObject << /F 10 0 R /A 13 0 R >> >>'),
        picture(12),
        picture(13),
      ],
    });
    expect(shown).toEqual({ 12: [3, 3], 13: [6, 6] });
  });

  it('ends when a form holds itself, or forms multiply without end', async () => {
    const loop = await sizes({
      content: '/F Do',
      resources: '/XObject << /F 10 0 R >>',
      objects: [
        form(
          'q 8 0 0 8 0 0 cm /A Do Q /F Do',
          '/Resources << /XObject << /F 10 0 R /A 11 0 R >> >>',
        ),
        picture(11),
      ],
    });
    expect(loop[11]).toEqual([8, 8]);

    // Each form draws the next at 40 different sizes, twelve deep.
    const many = Array.from({ length: 40 }, (_, i) => `q ${i + 1}.7 0 0 ${i + 1}.3 0 0 cm /F Do Q`);
    const deep = Array.from({ length: 12 }, (_, i) =>
      form(many.join(' '), `/Resources << /XObject << /F ${11 + i} 0 R >> >>`),
    );
    const bomb = await sizes({
      content: '/F Do /B Do',
      resources: '/XObject << /F 10 0 R /B 23 0 R >>',
      objects: [...deep, picture(22), picture(23)],
    });
    // It gives up, and then no size is certain.
    expect(bomb).toEqual({});

    // Each draws the next one twice, forty deep. Following each use would take years.
    const twice = Array.from({ length: 40 }, (_, i) =>
      form('/F Do /F Do', `/Resources << /XObject << /F ${11 + i} 0 R >> >>`),
    );
    const quick = await sizes({
      content: '3 0 0 3 0 0 cm /F Do',
      resources: '/XObject << /F 10 0 R >>',
      objects: [...twice, picture(50)],
    });
    expect(quick).toEqual({ 50: [3, 3] });
  });

  it('counts in the page’s own units', async () => {
    const shown = await sizes({
      content: '10 0 0 10 0 0 cm /A Do',
      page: '/UserUnit 72',
      resources: '/XObject << /A 10 0 R >>',
      objects: [picture(10)],
    });
    expect(shown).toEqual({ 10: [720, 720] });
  });

  it('finds pictures in patterns and in soft masks', async () => {
    const shown = await sizes({
      content: '5 0 0 5 0 0 cm /Pattern cs /P scn 0 0 10 10 re f /S gs',
      resources:
        '/Pattern << /P 10 0 R >> /ExtGState << /S << /SMask << /S /Luminosity /G 12 0 R >> >> >>',
      objects: [
        // A pattern is measured from the page's corner, whatever the content did before.
        stream(
          '30 0 0 40 0 0 cm /A Do',
          '/PatternType 1 /Matrix [2 0 0 2 0 0] /Resources << /XObject << /A 11 0 R >> >>',
        ),
        picture(11),
        form('6 0 0 7 0 0 cm /B Do', '/Resources << /XObject << /B 13 0 R >> >>'),
        picture(13),
      ],
    });
    expect(shown).toEqual({ 11: [60, 80], 13: [30, 35] });
  });

  it('finds pictures in stamps, fitted to their place on the page', async () => {
    const shown = await sizes({
      content: '',
      page: '/Annots [10 0 R 13 0 R]',
      resources: '',
      objects: [
        '<< /Subtype /Stamp /Rect [100 100 300 200] /AP << /N 11 0 R >> >>',
        form(
          '40 0 0 40 0 0 cm /A Do',
          '/BBox [0 0 40 40] /Resources << /XObject << /A 12 0 R >> >>',
        ),
        picture(12),
        // Drawn upright, and turned to lie in its place.
        '<< /Subtype /Widget /Rect [0 0 40 20] /AP << /N << /On 14 0 R /Off null >> >> >>',
        form(
          '10 0 0 20 0 0 cm /B Do',
          '/BBox [0 0 10 20] /Matrix [0 1 -1 0 0 0] /Resources << /XObject << /B 15 0 R >> >>',
        ),
        picture(15),
      ],
    });
    expect(shown).toEqual({ 12: [200, 100], 15: [20, 40] });
  });

  it('doesn’t guess about letters made of pictures, or content it can’t read', async () => {
    const letters = await sizes({
      content: 'BT /T 12 Tf (a) Tj ET 5 0 0 5 0 0 cm /A Do',
      resources: '/Font << /T 10 0 R >> /XObject << /A 11 0 R >>',
      objects: [
        // Its own list leads back to it.
        '<< /Type /Font /Subtype /Type3 /FontMatrix [1 0 0 1 0 0] /CharProcs << >> /Resources << /Font << /T 10 0 R >> /XObject << /A 11 0 R /F 12 0 R >> >> >>',
        picture(11),
        form('', '/Resources << /XObject << /B 13 0 R >> >>'),
        picture(13),
      ],
    });
    expect(letters).toEqual({});

    // The form may show B at any size.
    const inForm = await sizes({
      content: '5 0 0 5 0 0 cm /A Do /B Do /F Do',
      resources: '/XObject << /A 11 0 R /B 12 0 R /F 10 0 R >>',
      objects: [
        form('zzz', '/Filter /Unknown /Resources << /XObject << /B 12 0 R >> >>'),
        picture(11),
        picture(12),
      ],
    });
    expect(inForm).toEqual({ 11: [5, 5] });

    const stamp = (entries: string) => [
      '<< /Subtype /Stamp /Rect [0 0 20 20] /AP << /N 11 0 R >> >>',
      form('9 0 0 9 0 0 cm /A Do', `${entries} /Resources << /XObject << /A 12 0 R >> >>`),
      picture(12),
    ];
    const onPage = await sizes({
      content: 'zzz',
      filter: '/Filter /Unknown',
      page: '/Annots [10 0 R]',
      resources: '/XObject << /A 12 0 R >>',
      objects: stamp('/BBox [0 0 9 9]'),
    });
    expect(onPage).toEqual({});

    // A stamp that doesn't say how large it is.
    const inStamp = await sizes({
      content: '5 0 0 5 0 0 cm /A Do',
      page: '/Annots [10 0 R]',
      resources: '/XObject << /A 12 0 R >>',
      objects: stamp(''),
    });
    expect(inStamp).toEqual({});
  });

  it('knows nothing of a picture that is never drawn', async () => {
    const shown = await sizes({
      content: 'q Q',
      resources: '/XObject << /A 10 0 R >>',
      objects: [picture(10)],
    });
    expect(shown).toEqual({});
  });
});

import { deflateSync } from 'node:zlib';
import { PDFRawStream } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { fixture, pdf, stream } from './fixtures';
import { readJpeg } from './jpeg';
import { at, dictAt, name, nameAt, numberAt } from './objects';
import { openPdf } from './open';
import { picturesIn, shrinkMasks, type PictureJob } from './pictures';
import { decoded } from './streams';

const text = (bytes: Uint8Array) => Buffer.from(bytes).toString('latin1');
const image = (data: Uint8Array | string, entries: string) =>
  stream(typeof data === 'string' ? data : text(data), `/Type /XObject /Subtype /Image ${entries}`);
const MANY = 40_000_000;

/** A page that shows a picture (object 5) at a size in points. Other objects follow, from 6. */
async function page(picture: string, others: string[] = [], [width, height] = [72, 72]) {
  const open = await openPdf(
    pdf(
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Resources << /XObject << /A 5 0 R >> >> >>',
      stream(`q ${width} 0 0 ${height} 0 0 cm /A Do Q`),
      picture,
      ...others,
    ),
  );
  const shown = () => {
    const list = dictAt(dictAt(open.pages[0]!.dict, 'Resources')!, 'XObject')!;
    return at(list, 'A') as PDFRawStream;
  };
  return { open, shown };
}

async function job(picture: string, others?: string[], size?: [number, number], dpi = 100) {
  const { open } = await page(picture, others, size);
  const found = picturesIn(open);
  expect(found).toHaveLength(1);
  return found[0]!.job(dpi, MANY);
}

const size = (width: number, height: number) => ({ width, height });
const photo = fixture('photo.jpg');
const { width: W, height: H } = readJpeg(photo)!;
const photoEntries = `/Width ${W} /Height ${H} /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode`;

/** The dots of a BMP, from the top, as the PDF has them: red first. */
function dots({ data, size: { width, height } }: PictureJob) {
  const row = Math.ceil((width * 3) / 4) * 4;
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const i = 54 + (height - 1 - y) * row + x * 3;
      return [data[i + 2]!, data[i + 1]!, data[i]!];
    }),
  );
}

describe('a picture that can shrink', () => {
  it('goes out as it is when it is a JPG', async () => {
    const found = await job(image(photo, photoEntries));
    expect(found).toMatchObject({ kind: 'colour', format: 'jpeg', size: size(W, H) });
    expect(readJpeg(found!.data)).toMatchObject({ width: W, height: H, components: 3 });
  });

  it('is found under another layer of packing', async () => {
    const packed = image(
      deflateSync(photo),
      photoEntries.replace('/DCTDecode', '[/FlateDecode /DCTDecode] /DecodeParms [null null]'),
    );
    const found = await job(packed);
    expect(found).toMatchObject({ kind: 'colour', format: 'jpeg' });
    expect(found!.data).toEqual(readJpeg(photo)!.data);
  });

  it('is unpacked when it is stored without loss', async () => {
    const colours = Uint8Array.of(1, 2, 3, 4, 5, 6, /**/ 7, 8, 9, 10, 11, 12);
    const found = await job(
      image(
        deflateSync(colours),
        '/Width 2 /Height 2 /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /FlateDecode',
      ),
    );
    expect(found).toMatchObject({ kind: 'colour', format: 'bmp', size: size(2, 2) });
    expect(dots(found!)).toEqual([
      [
        [1, 2, 3],
        [4, 5, 6],
      ],
      [
        [7, 8, 9],
        [10, 11, 12],
      ],
    ]);
  });

  it('keeps the values of grey, of 16 bits a colour, and of a profile’s colours', async () => {
    const grey = await job(
      image(
        Uint8Array.of(9, 200),
        '/Width 2 /Height 1 /BitsPerComponent 8 /ColorSpace [/CalGray << >>]',
      ),
    );
    expect(grey).toMatchObject({ kind: 'grey', format: 'bmp' });
    expect(dots(grey!)).toEqual([
      [
        [9, 9, 9],
        [200, 200, 200],
      ],
    ]);
    const deep = await job(
      image(
        Uint8Array.of(1, 255, 2, 255, 3, 255),
        '/Width 1 /Height 1 /BitsPerComponent 16 /ColorSpace [/ICCBased 6 0 R]',
      ),
      [stream('profile', '/N 3')],
    );
    expect(deep).toMatchObject({ kind: 'colour' });
    expect(dots(deep!)).toEqual([[[1, 2, 3]]]);
  });

  it('gets the colours of its palette', async () => {
    const entries = '/Width 3 /Height 1 /BitsPerComponent 8';
    const colour = await job(
      image(
        Uint8Array.of(1, 0, 9),
        `${entries} /ColorSpace [/Indexed /DeviceRGB 1 <0A0B0C0D0E0F>]`,
      ),
    );
    // A number past the palette's end stands for its last colour.
    expect(dots(colour!)).toEqual([
      [
        [13, 14, 15],
        [10, 11, 12],
        [13, 14, 15],
      ],
    ]);
    const ink = await job(
      // A byte too many, as when the data ends with a new line.
      image(Uint8Array.of(1, 0, 1, 10), `${entries} /ColorSpace [/Indexed /DeviceCMYK 1 6 0 R]`),
      [stream(text(Uint8Array.of(1, 2, 3, 4, 5, 6, 7, 8)))],
    );
    expect(ink).toMatchObject({ kind: 'ink', format: 'samples' });
    expect([...ink!.data]).toEqual([5, 6, 7, 8, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('is told apart when it is in printing inks', async () => {
    const jpg = fixture('cmyk-adobe.jpg');
    const { width, height } = readJpeg(jpg)!;
    const found = await job(
      image(
        jpg,
        `/Width ${width} /Height ${height} /BitsPerComponent 8 /ColorSpace /DeviceCMYK /Filter /DCTDecode /Decode [1 0 1 0 1 0 1 0]`,
      ),
    );
    expect(found).toMatchObject({ kind: 'ink', format: 'jpeg' });
  });
});

it('comes before the smaller ones, which take less time', async () => {
  const { open } = await page(image('small', '/Width 1 /Height 5'), [
    image('the largest', '/Width 1 /Height 11'),
    image('in between', '/Width 1 /Height 10'),
  ]);
  expect(picturesIn(open).map(({ bytes }) => bytes)).toEqual([11, 10, 5]);
});

describe('how small it gets', () => {
  const raw = (width: number, height: number) =>
    image(
      deflateSync(new Uint8Array(width * height)),
      `/Width ${width} /Height ${height} /BitsPerComponent 8 /ColorSpace /DeviceGray /Filter /FlateDecode`,
    );

  it('follows its size on the page', async () => {
    // Three inches by two, at 100 dots an inch.
    expect((await job(raw(900, 600), [], [216, 144]))!.target).toEqual(size(300, 200));
    // Stretched: neither way may get too few dots.
    expect((await job(raw(900, 600), [], [216, 72]))!.target).toEqual(size(300, 200));
    expect((await job(raw(900, 1), [], [72, 72]))!.target).toEqual(size(900, 1));
    // Drawn without any size.
    expect((await job(raw(900, 600), [], [0, 0]))!.target).toEqual(size(900, 600));
  });

  it('stays the same for a small difference, which would only blur it', async () => {
    expect((await job(raw(120, 120)))!.target).toEqual(size(120, 120));
    expect((await job(raw(126, 126)))!.target).toEqual(size(100, 100));
  });

  it('stays the same when its size on the page isn’t known', async () => {
    const { open } = await page(raw(900, 900));
    const list = dictAt(dictAt(open.pages[0]!.dict, 'Resources')!, 'XObject')!;
    const kept = list.entries()[0]!;
    list.delete(kept[0]);
    expect(picturesIn(open)[0]!.job(100, MANY)!.target).toEqual(size(900, 900));
  });

  it('isn’t tried for one too large to unpack', async () => {
    const { open } = await page(raw(900, 600));
    expect(picturesIn(open)[0]!.job(100, 500_000)).toBeNull();
    // Browsers unpack JPGs, and know their own limits. Those in inks are unpacked here.
    const jpg = async (name: string, colours: string) => {
      const data = fixture(name);
      const { width, height } = readJpeg(data)!;
      const entries = `/Width ${width} /Height ${height} /BitsPerComponent 8 /ColorSpace /${colours} /Filter /DCTDecode`;
      const { open: other } = await page(image(data, entries));
      return picturesIn(other)[0]!.job(100, width * height - 1);
    };
    expect(await jpg('photo.jpg', 'DeviceRGB')).not.toBeNull();
    expect(await jpg('cmyk.jpg', 'DeviceCMYK')).toBeNull();
  });
});

describe('a picture that stays as it is', () => {
  const inks = fixture('cmyk.jpg');
  const grey = (entries: string) =>
    image(deflateSync(new Uint8Array(64)), `/Width 8 /Height 8 /Filter /FlateDecode ${entries}`);
  it.each<[what: string, picture: string, other?: string]>([
    ['a stencil', grey('/ImageMask true /BitsPerComponent 1')],
    [
      'a stencil that says it has colours',
      grey('/ImageMask true /BitsPerComponent 8 /ColorSpace /DeviceGray'),
    ],
    ['black and white', grey('/BitsPerComponent 1 /ColorSpace /DeviceGray')],
    [
      'a small palette',
      grey('/BitsPerComponent 4 /ColorSpace [/Indexed /DeviceRGB 1 <000000FFFFFF>]'),
    ],
    [
      'JPEG 2000',
      image(
        'x'.repeat(200),
        '/Width 8 /Height 8 /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /JPXDecode',
      ),
    ],
    [
      'a fax',
      image(
        'x',
        '/Width 8 /Height 8 /BitsPerComponent 1 /ColorSpace /DeviceGray /Filter /CCITTFaxDecode',
      ),
    ],
    ['see-through by colour', grey('/BitsPerComponent 8 /ColorSpace /DeviceGray /Mask [0 5]')],
    ['a colour space of its own kind', grey('/BitsPerComponent 8 /ColorSpace [/Lab << >>]')],
    [
      'a profile that doesn’t say how many colours it has',
      grey('/BitsPerComponent 8 /ColorSpace [/ICCBased 6 0 R]'),
      stream('profile'),
    ],
    [
      'a palette without its colours',
      grey('/BitsPerComponent 8 /ColorSpace [/Indexed /DeviceGray 1]'),
    ],
    [
      'a palette that ends before it starts',
      grey('/BitsPerComponent 8 /ColorSpace [/Indexed /DeviceGray -5 <00FF>]'),
    ],
    [
      'a palette of palettes',
      grey('/BitsPerComponent 8 /ColorSpace [/Indexed [/Indexed /DeviceGray 1 <00FF>] 1 <0001>]'),
    ],
    [
      'a palette read backwards',
      grey('/BitsPerComponent 8 /ColorSpace [/Indexed /DeviceGray 1 <00FF>] /Decode [255 0]'),
    ],
    [
      'too little data',
      image('x', '/Width 8 /Height 8 /BitsPerComponent 8 /ColorSpace /DeviceGray'),
    ],
    ['a JPG of another size', image(photo, photoEntries.replace(`/Width ${W}`, `/Width ${W + 1}`))],
    ['a JPG with other colours', image(photo, photoEntries.replace('DeviceRGB', 'DeviceGray'))],
    [
      'a JPG with colours stored in another way',
      image(photo, `${photoEntries} /DecodeParms << /ColorTransform 0 >>`),
    ],
    [
      'a JPG with inks stored in another way',
      image(
        inks,
        `/Width ${readJpeg(inks)!.width} /Height ${readJpeg(inks)!.height} /BitsPerComponent 8 /ColorSpace /DeviceCMYK /Filter /DCTDecode /DecodeParms << /ColorTransform 1 >>`,
      ),
    ],
    ['a damaged JPG', image(photo.subarray(0, 100), photoEntries)],
  ])('%s', async (_, picture, other) => {
    expect(await job(picture, other === undefined ? [] : [other])).toBeNull();
  });

  it('one whose colours were mixed with what is behind it', async () => {
    const mask = image(
      new Uint8Array(1),
      '/Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceGray /Matte [0 0 0]',
    );
    expect(await job(image(photo, `${photoEntries} /SMask 6 0 R`), [mask])).toBeNull();
  });
});

describe('putting a picture back', () => {
  /** A JPG of 30 by 20 or so, filled up to a length: what it shows doesn't matter here. */
  const jpg = (length: number, model = photo) => {
    const { data } = readJpeg(model)!;
    expect(length).toBeGreaterThan(data.length);
    const longer = new Uint8Array(length);
    longer.set(data.subarray(0, -2));
    longer.set([0xff, 0xd9], length - 2);
    return longer;
  };
  const noise = (length: number) =>
    Uint8Array.from({ length }, (_, i) => (i * i * 31 + i * 7) >> 3);

  it('changes what the PDF says about it, and nothing else', async () => {
    const mask = image(
      Uint8Array.of(5),
      '/Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceGray',
    );
    const { open, shown } = await page(
      image(
        noise(30_000),
        '/Width 100 /Height 100 /BitsPerComponent 16 /ColorSpace /DeviceRGB /SMask 6 0 R /Decode [1 0 1 0 1 0] /Intent /Perceptual /DecodeParms << /Columns 7 >>',
      ),
      [mask],
    );
    const [picture] = picturesIn(open);
    expect(picture!.replace(jpg(5000))).toBe(true);
    const { dict, contents } = shown();
    expect(contents).toEqual(jpg(5000));
    expect([numberAt(dict, 'Width'), numberAt(dict, 'Height')]).toEqual([W, H]);
    expect(numberAt(dict, 'BitsPerComponent')).toBe(8);
    expect(nameAt(dict, 'Filter')).toBe('DCTDecode');
    expect(nameAt(dict, 'ColorSpace')).toBe('DeviceRGB');
    expect(at(dict, 'DecodeParms')).toBeUndefined();
    expect(at(dict, 'Decode')?.toString()).toBe('[ 1 0 1 0 1 0 ]');
    expect(nameAt(dict, 'Intent')).toBe('Perceptual');
    expect(at(dict, 'SMask')).toBeInstanceOf(PDFRawStream);
  });

  it('gives one with a palette the colours the palette was made of', async () => {
    const { open, shown } = await page(
      image(
        noise(10_000),
        '/Width 100 /Height 100 /BitsPerComponent 8 /ColorSpace [/Indexed [/ICCBased 6 0 R] 255 7 0 R]',
      ),
      [stream('profile', '/N 3'), stream(text(noise(768)))],
    );
    const picture = picturesIn(open)[0]!;
    expect(picture.job(300, MANY)).toMatchObject({ kind: 'colour' });
    expect(picture.replace(jpg(2000))).toBe(true);
    expect(at(shown().dict, 'ColorSpace')?.toString()).toBe('[ /ICCBased 6 0 R ]');
  });

  it('happens only when it is worth it', async () => {
    const long = jpg(10_000);
    const { open } = await page(image(long, photoEntries));
    const lossy = picturesIn(open)[0]!;
    expect(lossy.job(300, MANY)).not.toBeNull();
    expect(lossy.replace(jpg(9100))).toBe(false);
    expect(lossy.replace(jpg(8900))).toBe(true);
    // A picture without any loss has to give up more for it.
    const { open: other } = await page(
      image(noise(10_000), '/Width 100 /Height 100 /BitsPerComponent 8 /ColorSpace /DeviceGray'),
    );
    const lossless = picturesIn(other)[0]!;
    const grey = fixture('grey.jpg');
    expect(lossless.job(300, MANY)).not.toBeNull();
    expect(lossless.replace(jpg(5100, grey))).toBe(false);
    expect(lossless.replace(jpg(4900))).toBe(false);
    expect(lossless.replace(jpg(4900, grey))).toBe(true);
  });
});

describe('shrinkMasks', () => {
  const masked = (data: Uint8Array, side: number, entries = '') =>
    [
      image(photo, `${photoEntries} /SMask 6 0 R`),
      [
        image(
          deflateSync(data),
          `/Width ${side} /Height ${side} /BitsPerComponent 8 /ColorSpace /DeviceGray /Filter /FlateDecode ${entries}`,
        ),
      ],
    ] as const;
  const maskOf = (picture: PDFRawStream) => at(picture.dict, 'SMask') as PDFRawStream | undefined;

  it('takes out one that hides nothing', async () => {
    const [picture, others] = masked(new Uint8Array(100).fill(255), 10);
    const { open, shown } = await page(picture, [...others]);
    shrinkMasks(open, 100);
    expect(maskOf(shown())).toBeUndefined();
  });

  /** Hides the left half. */
  const half = new Uint8Array(400 * 400).map((_, i) => (i % 400 < 200 ? 0 : 255 - (i % 5)));

  it('shrinks one to the size its picture needs', async () => {
    const [picture, others] = masked(half, 400);
    const { open, shown } = await page(picture, [...others]);
    shrinkMasks(open, 100);
    const mask = maskOf(shown())!;
    expect([numberAt(mask.dict, 'Width'), numberAt(mask.dict, 'Height')]).toEqual([100, 100]);
    const samples = decoded(mask)!;
    expect(samples).toHaveLength(10_000);
    expect([samples[49], samples[50]! > 250]).toEqual([0, true]);
  });

  it('leaves one that it can’t judge', async () => {
    for (const entries of ['/Decode [1 0]', '/Matte [0 0 0]']) {
      const [picture, others] = masked(new Uint8Array(400 * 400).fill(255), 400, entries);
      const { open, shown } = await page(picture, [...others]);
      shrinkMasks(open, 100);
      expect(numberAt(maskOf(shown())!.dict, 'Width')).toBe(400);
    }
    const [picture, [deep]] = masked(new Uint8Array(400 * 400 * 2).fill(7), 400);
    const { open, shown } = await page(picture, [
      deep!.replace('/BitsPerComponent 8', '/BitsPerComponent 16'),
    ]);
    shrinkMasks(open, 100);
    expect(numberAt(maskOf(shown())!.dict, 'Width')).toBe(400);
  });

  it('leaves the size of one whose picture’s own size on the page isn’t known', async () => {
    const [picture, others] = masked(half, 400);
    const { open, shown } = await page(picture, [...others]);
    const image = shown();
    const list = dictAt(dictAt(open.pages[0]!.dict, 'Resources')!, 'XObject')!;
    list.delete(name('A'));
    shrinkMasks(open, 100);
    expect(numberAt(maskOf(image)!.dict, 'Width')).toBe(400);
  });
});

import { crc32, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { joinBytes } from '@/lib/files/bytes';
import { Assembly } from './copy';
import { count, draw, everything, fixture } from './fixtures';
import { canHold } from './holds';
import { readJpeg } from './jpeg';

const PAGE = { page: { width: 64, height: 32 }, image: { x: 0, y: 0, width: 64, height: 32 } };

async function make(...pictures: [bytes: Uint8Array, orientation?: number][]) {
  const assembly = await Assembly.create();
  for (const [bytes, orientation = 1] of pictures)
    await assembly.addImage(bytes, orientation, PAGE);
  return joinBytes(assembly.finish());
}

/** The colour in the middle of each quarter of a page, by the nearest name. */
async function quarters(pdf: Uint8Array, page = 1) {
  const { width, height, at } = await draw(pdf, page);
  const names = {
    red: [220, 30, 30],
    green: [30, 160, 60],
    blue: [30, 60, 200],
    yellow: [240, 210, 40],
    black: [0, 0, 0],
    dark: [90, 90, 90],
    light: [180, 180, 180],
    white: [255, 255, 255],
    cyan: [0, 172, 235],
    magenta: [236, 0, 140],
  };
  return [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ].map(([x, y]) => {
    const colour = at(Math.floor(width * x!), Math.floor(height * y!));
    const far = (other: number[]) => Math.hypot(...other.map((v, i) => v - colour[i]!));
    const [name, value] = Object.entries(names).sort((a, b) => far(a[1]) - far(b[1]))[0]!;
    return far(value) < 40 ? name : colour.join();
  });
}

const RGBY = ['red', 'green', 'blue', 'yellow'];

describe('JPG', () => {
  it('goes in unchanged, without what the camera wrote around it', async () => {
    const photo = fixture('photo.jpg');
    const made = await make([photo]);
    // From the quantisation tables to the end of the picture, nothing differs.
    const file = Buffer.from(photo);
    const end = file.indexOf(Buffer.from([0xff, 0xd9]), file.indexOf(Buffer.from([0xff, 0xda])));
    const picture = file.subarray(file.indexOf(Buffer.from([0xff, 0xdb])), end + 2);
    expect(Buffer.from(made).includes(picture)).toBe(true);
    const all = everything(made);
    expect(all).not.toMatch(/SecretCam|Secret note|secret video|Exif/);
    // The colour profile isn't about the photographer: it says what the colours are.
    expect(all).toContain('/ICCBased');
    expect(all).toContain('acsp');
    expect(await quarters(made)).toEqual(RGBY);
  });

  it.each([
    [1, 'red', 'green', 'blue', 'yellow'],
    [2, 'green', 'red', 'yellow', 'blue'],
    [3, 'yellow', 'blue', 'green', 'red'],
    [4, 'blue', 'yellow', 'red', 'green'],
    [5, 'red', 'blue', 'green', 'yellow'],
    [6, 'blue', 'red', 'yellow', 'green'],
    [7, 'yellow', 'green', 'blue', 'red'],
    [8, 'green', 'yellow', 'red', 'blue'],
  ])('is turned upright by the page (EXIF %i)', async (orientation, ...expected) => {
    expect(await quarters(await make([fixture('photo.jpg'), orientation]))).toEqual(expected);
  });

  it.each([
    ['progressive.jpg', RGBY],
    ['plain-rgb.jpg', RGBY],
    ['grey.jpg', ['black', 'dark', 'light', 'white']],
    ['cmyk.jpg', ['cyan', 'magenta', 'yellow', 'black']],
    ['cmyk-adobe.jpg', ['cyan', 'magenta', 'yellow', 'black']],
  ])('%s keeps its colours', async (name, expected) => {
    const colours = await quarters(await make([fixture(name)]));
    if (name.startsWith('cmyk')) {
      // Every reader mixes inks its own way: only the kind of colour is sure.
      const { at } = await draw(await make([fixture(name)]), 1);
      const [[r1, , b1], [r2, g2], [r3, g3, b3], black] = [
        at(16, 8),
        at(48, 8),
        at(16, 24),
        at(48, 24),
      ] as [number[], number[], number[], number[]];
      expect(b1! - r1!).toBeGreaterThan(150);
      expect(r2! - g2!).toBeGreaterThan(150);
      expect(Math.min(r3!, g3!) - b3!).toBeGreaterThan(150);
      expect(Math.max(...black!)).toBeLessThan(60);
    } else expect(colours).toEqual(expected);
  });

  it('that holds plain red, green and blue says so, as readers expect something else', async () => {
    const colourTransform = /\/ColorTransform 0\b/;
    expect(everything(await make([fixture('plain-rgb.jpg')]))).toMatch(colourTransform);
    expect(everything(await make([fixture('progressive.jpg')]))).not.toMatch(colourTransform);
  });

  it('loses the small picture inside it, which can show what was cropped away', () => {
    const plain = fixture('grey.jpg');
    const [start, jfif, rest] = [plain.slice(0, 2), plain.slice(2, 20), plain.slice(20)];
    jfif.set([0, 19], 2);
    jfif.set([1, 1], 16);
    const withThumbnail = Uint8Array.from([...start, ...jfif, 1, 2, 3, ...rest]);
    expect(readJpeg(withThumbnail)!.data).toEqual(readJpeg(plain)!.data);
  });

  it('that breaks off half way is closed properly, and still shows what it has', async () => {
    const photo = fixture('progressive.jpg');
    const cut = readJpeg(photo.subarray(0, photo.length - 40))!;
    expect([...cut.data.slice(-2)]).toEqual([0xff, 0xd9]);
    expect(await draw(await make([cut.data]), 1)).toMatchObject({ width: 64 });
  });

  it('knows which JPGs a PDF can’t hold', () => {
    const photo = fixture('photo.jpg');
    const at = Buffer.from(photo).indexOf(Buffer.from([0xff, 0xc0]));
    const changed = (offset: number, value: number) => {
      const copy = photo.slice();
      copy[at + offset] = value;
      return copy;
    };
    expect(canHold(photo)).toBe(true);
    expect(canHold(changed(1, 0xc9))).toBe(false); // arithmetic coding
    expect(canHold(changed(4, 12))).toBe(false); // 12 bits a colour
    expect(canHold(photo.subarray(0, 100))).toBe(false); // no picture
  });

  it('shares one colour profile between the photos of one camera', async () => {
    const bytes = await make([fixture('photo.jpg')], [fixture('photo.jpg'), 6]);
    expect(count(everything(bytes), /acsp/g)).toBe(1);
  });
});

describe('PNG', () => {
  const chunk = (type: string, data: Uint8Array) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };

  /** A 64 × 32 PNG: `sample` gives a pixel's values, one for each channel. */
  function png(
    type: number,
    depth: number,
    sample: (x: number, y: number) => number[],
    extra: [string, Uint8Array][] = [],
  ) {
    const rows = Array.from({ length: 32 }, (_, y) => {
      const bits = Array.from({ length: 64 }, (_, x) =>
        sample(x, y).map((value) => value.toString(2).padStart(depth, '0')),
      )
        .flat()
        .join('');
      const bytes = bits.match(/.{1,8}/g)!.map((byte) => parseInt(byte.padEnd(8, '0'), 2));
      return Buffer.from([0, ...bytes]);
    });
    const header = Buffer.alloc(13);
    header.writeUInt32BE(64, 0);
    header.writeUInt32BE(32, 4);
    header.set([depth, type], 8);
    const data = deflateSync(Buffer.concat(rows));
    return new Uint8Array(
      Buffer.concat([
        Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
        chunk('IHDR', header),
        ...extra.map(([name, value]) => chunk(name, value)),
        // Split in two, as large ones are.
        chunk('IDAT', data.subarray(0, 20)),
        chunk('IDAT', data.subarray(20)),
        chunk('IEND', Buffer.alloc(0)),
      ]),
    );
  }

  const COLOURS = [
    [220, 30, 30],
    [30, 160, 60],
    [30, 60, 200],
    [240, 210, 40],
  ];
  const quarter = (x: number, y: number) => (x >= 32 ? 1 : 0) + (y >= 16 ? 2 : 0);
  const palette = Buffer.from(COLOURS.flat());
  const GREYS = ['black', 'dark', 'light', 'white'];

  it.each([
    ['colour', png(2, 8, (x, y) => COLOURS[quarter(x, y)]!), RGBY],
    ['16-bit colour', png(2, 16, (x, y) => COLOURS[quarter(x, y)]!.map((v) => v * 257)), RGBY],
    ['a palette of 4', png(3, 2, (x, y) => [quarter(x, y)], [['PLTE', palette]]), RGBY],
    ['grey', png(0, 8, (x, y) => [[0, 90, 180, 255][quarter(x, y)]!]), GREYS],
    ['black and white', png(0, 1, (x) => [x >= 32 ? 1 : 0]), ['black', 'white', 'black', 'white']],
  ])('%s goes in as it is', async (_, bytes, expected) => {
    const made = await make([bytes]);
    expect(await quarters(made)).toEqual(expected);
    // Not packed again: the file's own data is in there.
    const data = Buffer.from(bytes);
    const first = data.indexOf('IDAT') + 4;
    expect(Buffer.from(made).includes(data.subarray(first, first + 20))).toBe(true);
  });

  it('with clear parts shows the paper through them', async () => {
    const see = (x: number, y: number) => [
      ...COLOURS[quarter(x, y)]!,
      quarter(x, y) === 1 ? 0 : 255,
    ];
    expect(await quarters(await make([png(6, 8, see)]))).toEqual([
      'red',
      'white',
      'blue',
      'yellow',
    ]);
    const clear = png(3, 8, (x, y) => [quarter(x, y)], [
      ['PLTE', palette],
      ['tRNS', Buffer.from([255, 0])],
    ]);
    expect(await quarters(await make([clear]))).toEqual(['red', 'white', 'blue', 'yellow']);
  });

  it('that moves gives its still picture, and notes in it stay out', async () => {
    const control = Buffer.alloc(26);
    const bytes = png(6, 8, (x, y) => [...COLOURS[quarter(x, y)]!, 255], [
      ['tEXt', Buffer.from('Comment\0Secret note', 'latin1')],
      ['acTL', Buffer.from([0, 0, 0, 1, 0, 0, 0, 0])],
      ['fcTL', control],
    ]);
    const made = await make([bytes]);
    expect(await quarters(made)).toEqual(RGBY);
    expect(everything(made)).not.toContain('Secret note');
  });

  it('knows which PNGs a PDF can’t hold', () => {
    const plain = png(2, 8, () => [1, 2, 3]);
    expect(canHold(plain)).toBe(true);
    // Apple's own kind, which only Apple's programs open.
    expect(canHold(png(2, 8, () => [1, 2, 3], [['CgBI', Buffer.alloc(4)]]))).toBe(false);
    expect(canHold(plain.subarray(0, 60))).toBe(false);
  });
});

it('other kinds of picture have to be converted first', () => {
  expect(canHold(new Uint8Array(Buffer.from('GIF89a')))).toBe(false);
});

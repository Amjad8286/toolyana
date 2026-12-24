import { describe, expect, it } from 'vitest';
import { withExifOrientation } from './orientation';
import { detectFormat, readImageInfo } from './sniff';

// Byte builders for minimal but valid headers.
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const u16be = (n: number) => [(n >> 8) & 255, n & 255];
const u16le = (n: number) => [n & 255, (n >> 8) & 255];
const u24le = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];
const u32be = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u32le = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
const bytes = (...parts: number[][]) => Uint8Array.from(parts.flat());
const text = (s: string) => new TextEncoder().encode(s);

/** A TIFF block (the body of an EXIF segment) with an orientation and/or a GPS IFD. */
function tiff({
  orientation,
  gps = false,
  le = false,
}: {
  orientation?: number;
  gps?: boolean;
  le?: boolean;
}) {
  const u16 = le ? u16le : u16be;
  const u32 = le ? u32le : u32be;
  const count = (orientation ? 1 : 0) + (gps ? 1 : 0);
  const gpsOffset = 8 + 2 + 12 * count + 4;
  const entries: number[] = [];
  if (orientation) entries.push(...u16(0x0112), ...u16(3), ...u32(1), ...u16(orientation), 0, 0);
  if (gps) entries.push(...u16(0x8825), ...u16(4), ...u32(1), ...u32(gpsOffset));
  const gpsIfd = gps ? [...u16(1), ...u16(0), ...u16(1), ...u32(4), 2, 2, 0, 0, ...u32(0)] : [];
  return [
    ...ascii(le ? 'II' : 'MM'),
    ...u16(42),
    ...u32(8),
    ...u16(count),
    ...entries,
    ...u32(0),
    ...gpsIfd,
  ];
}

function jpeg({
  width,
  height,
  exif,
  pad = 0,
}: {
  width: number;
  height: number;
  exif?: number[];
  pad?: number;
}) {
  const out = [0xff, 0xd8];
  if (exif) {
    const payload = [...ascii('Exif'), 0, 0, ...exif];
    out.push(0xff, 0xe1, ...u16be(payload.length + 2), ...payload);
  }
  if (pad) out.push(0xff, 0xe2, ...u16be(pad + 2), ...new Array<number>(pad).fill(0));
  out.push(
    0xff,
    0xc2,
    ...u16be(17),
    8,
    ...u16be(height),
    ...u16be(width),
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
  );
  out.push(0xff, 0xda, ...u16be(12), 3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0, 0x12, 0x34, 0xff, 0xd9);
  return Uint8Array.from(out);
}

const pngChunk = (type: string, data: number[]) => [
  ...u32be(data.length),
  ...ascii(type),
  ...data,
  0,
  0,
  0,
  0,
];
function png(width: number, height: number, extra: number[][] = []) {
  return bytes(
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    pngChunk('IHDR', [...u32be(width), ...u32be(height), 8, 6, 0, 0, 0]),
    ...extra,
    pngChunk('IDAT', [1, 2, 3]),
    pngChunk('IEND', []),
  );
}

function gif(width: number, height: number, { frames = 1, netscape = false } = {}) {
  const out = [
    ...ascii('GIF89a'),
    ...u16le(width),
    ...u16le(height),
    0x80,
    0,
    0,
    0,
    0,
    0,
    255,
    255,
    255,
  ];
  if (netscape) out.push(0x21, 0xff, 11, ...ascii('NETSCAPE2.0'), 3, 1, 0, 0, 0);
  for (let i = 0; i < frames; i++) {
    out.push(0x21, 0xf9, 4, 0, 10, 0, 0, 0);
    out.push(0x2c, 0, 0, 0, 0, ...u16le(width), ...u16le(height), 0, 2, 2, 0x4c, 0x01, 0);
  }
  out.push(0x3b);
  return Uint8Array.from(out);
}

const webpChunk = (type: string, data: number[]) => [
  ...ascii(type),
  ...u32le(data.length),
  ...data,
  ...(data.length % 2 ? [0] : []),
];
function webp(...chunks: number[][]) {
  const body = [...ascii('WEBP'), ...chunks.flat()];
  return bytes(ascii('RIFF'), u32le(body.length), body);
}
const vp8 = (w: number, h: number) =>
  webpChunk('VP8 ', [0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, ...u16le(w), ...u16le(h), 0, 0]);
const vp8l = (w: number, h: number) =>
  webpChunk('VP8L', [0x2f, ...u32le((w - 1) | ((h - 1) << 14)), 0]);
const vp8x = (w: number, h: number, flags: number) =>
  webpChunk('VP8X', [flags, 0, 0, 0, ...u24le(w - 1), ...u24le(h - 1)]);

function bmp(width: number, height: number) {
  return bytes(
    ascii('BM'),
    u32le(70),
    [0, 0, 0, 0],
    u32le(54),
    u32le(40),
    u32le(width),
    u32le(height >>> 0),
    u16le(1),
    u16le(24),
    new Array<number>(24).fill(0),
  );
}

const box = (type: string, payload: number[]) => [
  ...u32be(payload.length + 8),
  ...ascii(type),
  ...payload,
];
const fullBox = (type: string, payload: number[]) => box(type, [0, 0, 0, 0, ...payload]);
function heif(major: string, compatible: string[], sizes: [number, number][], irot?: number) {
  const props = sizes.map(([w, h]) => fullBox('ispe', [...u32be(w), ...u32be(h)]));
  if (irot !== undefined) props.push(box('irot', [irot]));
  return bytes(
    box('ftyp', [...ascii(major), 0, 0, 0, 0, ...compatible.flatMap(ascii)]),
    fullBox('meta', [
      ...fullBox('hdlr', [0, 0, 0, 0, ...ascii('pict'), ...new Array<number>(13).fill(0)]),
      ...box('iprp', box('ipco', props.flat())),
    ]),
  );
}

/**
 * A HEIC laid out the way iPhones write it: an `iinf` naming an image and an Exif item, an `iloc`
 * pointing at the Exif payload in `mdat`, and that payload: a 4-byte offset, "Exif\0\0", TIFF.
 */
function heicWithExif({
  gps = false,
  orientation,
}: Partial<{ gps: boolean; orientation: number }> = {}) {
  const infe = (id: number, type: string) =>
    box('infe', [2, 0, 0, 0, ...u16be(id), ...u16be(0), ...ascii(type), 0]);
  const payload = [...u32be(6), ...ascii('Exif'), 0, 0, ...tiff({ gps, orientation })];
  const meta = (exifAt: number) =>
    fullBox('meta', [
      ...fullBox('hdlr', [0, 0, 0, 0, ...ascii('pict'), ...new Array<number>(13).fill(0)]),
      ...fullBox('iinf', [...u16be(2), ...infe(1, 'hvc1'), ...infe(2, 'Exif')]),
      ...fullBox('iloc', [
        0x44,
        0x00,
        ...u16be(2),
        ...[...u16be(1), ...u16be(0), ...u16be(1), ...u32be(0), ...u32be(0)],
        ...[...u16be(2), ...u16be(0), ...u16be(1), ...u32be(exifAt), ...u32be(payload.length)],
      ]),
      ...box('iprp', box('ipco', fullBox('ispe', [...u32be(4032), ...u32be(3024)]))),
    ]);
  const ftyp = box('ftyp', [...ascii('heic'), 0, 0, 0, 0, ...ascii('mif1')]);
  const exifAt = ftyp.length + meta(0).length + 8;
  return bytes(ftyp, meta(exifAt), box('mdat', payload));
}

describe('detectFormat', () => {
  it('recognises each raster format by its first bytes', () => {
    expect(detectFormat(jpeg({ width: 1, height: 1 }))).toBe('jpeg');
    expect(detectFormat(png(1, 1))).toBe('png');
    expect(detectFormat(gif(1, 1))).toBe('gif');
    expect(detectFormat(webp(vp8(1, 1)))).toBe('webp');
    expect(detectFormat(bmp(1, 1))).toBe('bmp');
  });

  it('tells AVIF from HEIC by the ftyp brands', () => {
    expect(detectFormat(heif('avif', ['mif1', 'miaf'], [[10, 10]]))).toBe('avif');
    expect(detectFormat(heif('mif1', ['avif'], [[10, 10]]))).toBe('avif');
    expect(detectFormat(heif('heic', ['mif1'], [[10, 10]]))).toBe('heic');
    expect(detectFormat(heif('mif1', ['heic'], [[10, 10]]))).toBe('heic');
  });

  it('recognises SVG after a BOM, an XML declaration, comments and a doctype', () => {
    expect(detectFormat(text('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe('svg');
    expect(
      detectFormat(
        text(
          '\uFEFF<?xml version="1.0"?>\n<!-- made by hand -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x">\n  <svg></svg>',
        ),
      ),
    ).toBe('svg');
  });

  it('returns null for TIFF, ICO, HTML and random bytes', () => {
    expect(detectFormat(Uint8Array.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0]))).toBeNull();
    expect(detectFormat(Uint8Array.from([0, 0, 1, 0, 1, 0, 16, 16]))).toBeNull();
    expect(detectFormat(text('<html><body><svg></svg></body></html>'))).toBeNull();
    expect(detectFormat(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBeNull();
    expect(detectFormat(new Uint8Array(0))).toBeNull();
  });
});

describe('readImageInfo', () => {
  it('reads JPEG dimensions even after a large APP segment', () => {
    expect(readImageInfo(jpeg({ width: 4032, height: 3024, pad: 60_000 }))).toMatchObject({
      format: 'jpeg',
      width: 4032,
      height: 3024,
      orientation: 1,
      animated: false,
      hasExif: false,
      hasGps: false,
    });
  });

  it('reads EXIF orientation and GPS in both byte orders', () => {
    expect(
      readImageInfo(jpeg({ width: 40, height: 30, exif: tiff({ orientation: 6, gps: true }) })),
    ).toMatchObject({
      orientation: 6,
      hasExif: true,
      hasGps: true,
    });
    expect(
      readImageInfo(jpeg({ width: 40, height: 30, exif: tiff({ orientation: 8, le: true }) })),
    ).toMatchObject({
      orientation: 8,
      hasExif: true,
      hasGps: false,
    });
  });

  it('reads the orientation that withExifOrientation writes', () => {
    const rotated = withExifOrientation(jpeg({ width: 2, height: 1 }), 6);
    expect(readImageInfo(rotated)).toMatchObject({
      format: 'jpeg',
      width: 2,
      height: 1,
      orientation: 6,
    });
  });

  it('ignores an orientation outside 1–8', () => {
    expect(
      readImageInfo(jpeg({ width: 4, height: 3, exif: tiff({ orientation: 12 }) }))?.orientation,
    ).toBe(1);
  });

  it('reads PNG size, APNG animation and the eXIf chunk', () => {
    expect(readImageInfo(png(800, 600))).toMatchObject({
      format: 'png',
      width: 800,
      height: 600,
      animated: false,
    });
    expect(readImageInfo(png(8, 8, [pngChunk('acTL', [...u32be(2), ...u32be(0)])]))?.animated).toBe(
      true,
    );
    expect(readImageInfo(png(8, 8, [pngChunk('eXIf', tiff({ orientation: 3 }))]))).toMatchObject({
      orientation: 3,
      hasExif: true,
    });
  });

  it('reads GIF size and tells animated GIFs apart', () => {
    expect(readImageInfo(gif(320, 240))).toMatchObject({
      format: 'gif',
      width: 320,
      height: 240,
      animated: false,
    });
    expect(readImageInfo(gif(16, 16, { frames: 3 }))?.animated).toBe(true);
    // Cut off before the second frame: the looping extension is enough to tell.
    expect(readImageInfo(gif(16, 16, { frames: 2, netscape: true }).slice(0, 60))?.animated).toBe(
      true,
    );
  });

  it('reads WebP size from lossy, lossless and extended headers', () => {
    expect(readImageInfo(webp(vp8(640, 480)))).toMatchObject({
      format: 'webp',
      width: 640,
      height: 480,
    });
    expect(readImageInfo(webp(vp8l(1000, 3)))).toMatchObject({ width: 1000, height: 3 });
    expect(readImageInfo(webp(vp8x(5000, 4000, 0x10), vp8(5000, 4000)))).toMatchObject({
      width: 5000,
      height: 4000,
      animated: false,
    });
    expect(readImageInfo(webp(vp8x(10, 10, 0x02)))?.animated).toBe(true);
    expect(
      readImageInfo(
        webp(vp8x(10, 10, 0x08), vp8(10, 10), webpChunk('EXIF', tiff({ orientation: 6 }))),
      ),
    ).toMatchObject({
      orientation: 6,
      hasExif: true,
    });
  });

  it('reads BMP size, including top-down files with a negative height', () => {
    expect(readImageInfo(bmp(30, 20))).toMatchObject({ format: 'bmp', width: 30, height: 20 });
    expect(readImageInfo(bmp(30, -20))).toMatchObject({ width: 30, height: 20 });
  });

  it('reads the largest ispe of an AVIF or HEIC, rotated by irot', () => {
    expect(
      readImageInfo(
        heif(
          'heic',
          ['mif1'],
          [
            [512, 512],
            [4032, 3024],
            [320, 240],
          ],
        ),
      ),
    ).toMatchObject({
      format: 'heic',
      width: 4032,
      height: 3024,
    });
    expect(readImageInfo(heif('avif', ['mif1'], [[4000, 3000]], 1))).toMatchObject({
      width: 3000,
      height: 4000,
    });
    expect(readImageInfo(heif('avis', ['avif'], [[100, 100]]))?.animated).toBe(true);
  });

  it('finds the EXIF item of a HEIC, and whether it holds a location', () => {
    expect(readImageInfo(heicWithExif({ gps: true }))).toMatchObject({
      format: 'heic',
      hasExif: true,
      hasGps: true,
    });
    expect(readImageInfo(heicWithExif())).toMatchObject({ hasExif: true, hasGps: false });
    expect(readImageInfo(heif('heic', ['mif1'], [[10, 10]]))).toMatchObject({
      hasExif: false,
      hasGps: false,
    });
  });

  it('knows a HEIC has EXIF even when the EXIF lies past the bytes that were read', () => {
    const file = heicWithExif({ gps: true });
    expect(readImageInfo(file.subarray(0, file.length - 20), file.length)).toMatchObject({
      hasExif: true,
      hasGps: false,
    });
  });

  it('tells when a HEIC ends before the data its header lists, as when a copy was cut off', () => {
    const file = heicWithExif();
    expect(readImageInfo(file)?.truncated).toBeUndefined();
    expect(readImageInfo(file.subarray(0, file.length - 1))?.truncated).toBe(true);
    // Only the first bytes were read, from a file that is long enough.
    expect(
      readImageInfo(file.subarray(0, file.length - 20), file.length)?.truncated,
    ).toBeUndefined();
    // A header with no item locations can't say.
    expect(readImageInfo(heif('heic', ['mif1'], [[10, 10]]))?.truncated).toBeUndefined();
  });

  it('leaves a HEIC upright: its decoder already turns it by irot, not by EXIF', () => {
    expect(readImageInfo(heicWithExif({ orientation: 6 }))?.orientation).toBe(1);
  });

  it('reads SVG size from width and height, a viewBox, or neither', () => {
    expect(
      readImageInfo(text('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80px">')),
    ).toMatchObject({
      format: 'svg',
      width: 120,
      height: 80,
    });
    expect(readImageInfo(text('<svg viewBox="0 0 300 150">'))).toMatchObject({
      width: 300,
      height: 150,
    });
    expect(readImageInfo(text('<svg width="600" viewBox="0,0,300,150">'))).toMatchObject({
      width: 600,
      height: 300,
    });
    expect(readImageInfo(text('<svg width="1in" height="2cm">'))).toMatchObject({
      width: 96,
      height: 76,
    });
    const none = readImageInfo(
      text('<svg xmlns="http://www.w3.org/2000/svg"><rect width="5" height="5"/></svg>'),
    );
    expect(none?.format).toBe('svg');
    expect(none?.width).toBeUndefined();
    expect(none?.height).toBeUndefined();
  });

  it('returns null for anything it cannot open', () => {
    expect(readImageInfo(text('just some text'))).toBeNull();
  });
});

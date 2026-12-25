import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { withDpi } from './density';

/** One marker of a JPG: its number and what it holds, without the two bytes for the length. */
const segment = (marker: number, body: string | number[]) => {
  const bytes = typeof body === 'string' ? Buffer.from(body, 'latin1') : Buffer.from(body);
  const length = bytes.length + 2;
  return Buffer.concat([Buffer.from([0xff, marker, length >> 8, length & 255]), bytes]);
};
const START = Buffer.from([0xff, 0xd8]);
const JFIF_72 = segment(0xe0, 'JFIF\0\x01\x01\x01\0\x48\0\x48\0\0');
const EXIF = segment(0xe1, 'Exif\0\0II*\0 says it is 72 DPI');
const PROFILE = segment(0xe2, 'ICC_PROFILE\0\x01\x01 the colours');
/** Tables, the frame and the picture. An 0xFF 0xE0 in it is not a header. */
const PICTURE = Buffer.concat([
  segment(0xdb, 'a table'),
  segment(0xc0, 'the frame'),
  segment(0xda, 'the scan'),
  Buffer.from([1, 2, 0xff, 0, 3, 0xff, 0xe0, 0, 16, 9]),
  Buffer.from([0xff, 0xd9]),
]);

const blob = (type: string, ...parts: Buffer[]) => new Blob([Buffer.concat(parts)], { type });
const bytesOf = async (file: Blob) => Buffer.from(await file.arrayBuffer());
const NEW_HEADER = segment(0xe0, 'JFIF\0\x01\x02\x01\x01\x2c\x01\x2c\0\0');

describe('withDpi on a JPG', () => {
  const jpg = (...parts: Buffer[]) => blob('image/jpeg', START, ...parts);

  it('puts the number in the header, in place of the one that was there', async () => {
    const made = await withDpi(jpg(JFIF_72, PICTURE), 300);
    expect(made.type).toBe('image/jpeg');
    expect(await bytesOf(made)).toEqual(Buffer.concat([START, NEW_HEADER, PICTURE]));
  });

  it('adds a header where there was none', async () => {
    const made = await withDpi(jpg(PICTURE), 300);
    expect(await bytesOf(made)).toEqual(Buffer.concat([START, NEW_HEADER, PICTURE]));
  });

  it('takes out EXIF, which may say something else, and keeps the colour profile', async () => {
    for (const headers of [
      [JFIF_72, EXIF, PROFILE],
      [JFIF_72, PROFILE, EXIF],
    ]) {
      const made = await withDpi(jpg(...headers, PICTURE), 300);
      expect(await bytesOf(made)).toEqual(Buffer.concat([START, NEW_HEADER, PROFILE, PICTURE]));
    }
  });
});

describe('withDpi on a PNG', () => {
  const chunk = (type: string, body: number[]) => {
    const named = Buffer.concat([Buffer.from(type), Buffer.from(body)]);
    const out = Buffer.alloc(named.length + 8);
    out.writeUInt32BE(body.length, 0);
    named.copy(out, 4);
    out.writeUInt32BE(crc32(named), named.length + 4);
    return out;
  };
  const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const HEAD = chunk('IHDR', [0, 0, 0, 2, 0, 0, 0, 1, 8, 0, 0, 0, 0]);
  const DATA = chunk('IDAT', [0x78, 0x9c, 0x63, 0x60, 0xf8, 0x0f, 0, 1, 2, 1, 0]);
  const END = chunk('IEND', []);
  /** 300 DPI is 11,811 pixels a metre. */
  const NEW = chunk('pHYs', [0, 0, 0x2e, 0x23, 0, 0, 0x2e, 0x23, 1]);

  it('adds the number after the header', async () => {
    const made = await withDpi(blob('image/png', SIGNATURE, HEAD, DATA, END), 300);
    expect(made.type).toBe('image/png');
    expect(await bytesOf(made)).toEqual(Buffer.concat([SIGNATURE, HEAD, NEW, DATA, END]));
  });

  it('puts it in place of the one that was there', async () => {
    const old = chunk('pHYs', [0, 0, 0x0b, 0x13, 0, 0, 0x0b, 0x13, 1]);
    const made = await withDpi(blob('image/png', SIGNATURE, HEAD, old, DATA, END), 300);
    expect(await bytesOf(made)).toEqual(Buffer.concat([SIGNATURE, HEAD, NEW, DATA, END]));
  });
});

it('leaves any other file alone', async () => {
  const other = blob('image/webp', Buffer.from('RIFF....WEBP'));
  expect(await withDpi(other, 300)).toBe(other);
});

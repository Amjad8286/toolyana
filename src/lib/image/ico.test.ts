import { describe, expect, it } from 'vitest';
import { ICO_MAX, encodeIco, icoSizes } from './ico';

const u16 = (b: Uint8Array, at: number) => b[at]! | (b[at + 1]! << 8);
const u32 = (b: Uint8Array, at: number) =>
  (b[at]! | (b[at + 1]! << 8) | (b[at + 2]! << 16) | (b[at + 3]! << 24)) >>> 0;

describe('icoSizes', () => {
  it('gives the image its own size and every standard size below it, largest first', () => {
    expect(icoSizes({ width: 100, height: 100 })).toEqual([
      { width: 100, height: 100 },
      { width: 64, height: 64 },
      { width: 48, height: 48 },
      { width: 32, height: 32 },
      { width: 16, height: 16 },
    ]);
  });

  it('keeps the proportions of an image that is not square', () => {
    expect(icoSizes({ width: 256, height: 128 })).toEqual([
      { width: 256, height: 128 },
      { width: 128, height: 64 },
      { width: 64, height: 32 },
      { width: 48, height: 24 },
      { width: 32, height: 16 },
      { width: 16, height: 8 },
    ]);
  });

  it('has a single entry for an image smaller than 16 px', () => {
    expect(icoSizes({ width: 10, height: 12 })).toEqual([{ width: 10, height: 12 }]);
  });

  it('refuses an image over the ICO limit', () => {
    expect(ICO_MAX).toBe(256);
    expect(() => icoSizes({ width: 257, height: 10 })).toThrow();
  });
});

describe('encodeIco', () => {
  const png = (n: number, fill: number) => new Uint8Array(n).fill(fill);

  it('writes the header, one directory entry per image and the images after them', () => {
    const entries = [
      { width: 256, height: 256, png: png(10, 1) },
      { width: 32, height: 16, png: png(4, 2) },
    ];
    const ico = encodeIco(entries);
    expect([u16(ico, 0), u16(ico, 2), u16(ico, 4)]).toEqual([0, 1, 2]);

    // 256 is written as 0 in the one-byte width and height.
    expect([ico[6], ico[7], ico[8], ico[9]]).toEqual([0, 0, 0, 0]);
    expect([u16(ico, 10), u16(ico, 12)]).toEqual([1, 32]);
    expect(u32(ico, 14)).toBe(10);
    expect(u32(ico, 18)).toBe(6 + 2 * 16);

    expect([ico[22], ico[23]]).toEqual([32, 16]);
    expect(u32(ico, 30)).toBe(4);
    expect(u32(ico, 34)).toBe(6 + 2 * 16 + 10);

    expect(ico.length).toBe(6 + 2 * 16 + 14);
    expect([...ico.subarray(38, 48)]).toEqual(Array(10).fill(1));
    expect([...ico.subarray(48)]).toEqual(Array(4).fill(2));
  });

  it('refuses an empty icon or an entry over 256 px', () => {
    expect(() => encodeIco([])).toThrow();
    expect(() => encodeIco([{ width: 300, height: 10, png: png(1, 0) }])).toThrow();
  });
});

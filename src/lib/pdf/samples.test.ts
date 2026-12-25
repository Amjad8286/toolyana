import { describe, expect, it } from 'vitest';
import { bmpFrom, shrink } from './samples';

const size = (width: number, height: number) => ({ width, height });

describe('shrink', () => {
  it('gives each new pixel the average of the area it covers', () => {
    const grey = Uint8Array.of(0, 10, 20, 30, /**/ 40, 50, 60, 70);
    expect([...shrink(grey, 1, size(4, 2), size(2, 1))]).toEqual([25, 45]);
    // Three pixels into two: the middle one is shared.
    expect([...shrink(Uint8Array.of(0, 90, 240), 1, size(3, 1), size(2, 1))]).toEqual([30, 190]);
    expect([...shrink(Uint8Array.of(0, 90, 240), 1, size(1, 3), size(1, 2))]).toEqual([30, 190]);
  });

  it('keeps the colours of a pixel apart', () => {
    const inks = Uint8Array.of(0, 100, 200, 255, /**/ 10, 110, 210, 255);
    expect([...shrink(inks, 4, size(2, 1), size(1, 1))]).toEqual([5, 105, 205, 255]);
  });

  it('neither darkens nor lightens a picture, whatever the sizes', () => {
    const [width, height] = [97, 61];
    const flat = new Uint8Array(width * height).fill(255);
    const waves = Uint8Array.from(flat, (_, i) => 128 + 100 * Math.sin(i / 9));
    const mean = (data: Uint8Array) => data.reduce((sum, v) => sum + v, 0) / data.length;
    for (const to of [size(96, 60), size(50, 7), size(13, 61), size(1, 1)]) {
      expect(new Set(shrink(flat, 1, size(width, height), to))).toEqual(new Set([255]));
      const small = shrink(waves, 1, size(width, height), to);
      expect(small).toHaveLength(to.width * to.height);
      expect(Math.abs(mean(small) - mean(waves))).toBeLessThan(1);
    }
  });
});

describe('bmpFrom', () => {
  const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset);

  it('writes colours blue first, from the bottom row up, in rows of whole words', () => {
    const colours = Uint8Array.of(
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      /**/ 11,
      12,
      13,
      14,
      15,
      16,
      17,
      18,
      19,
    );
    const bmp = bmpFrom(colours, 3, size(3, 2));
    expect(String.fromCharCode(bmp[0]!, bmp[1]!)).toBe('BM');
    expect(view(bmp).getUint32(2, true)).toBe(bmp.length);
    expect([view(bmp).getInt32(18, true), view(bmp).getInt32(22, true)]).toEqual([3, 2]);
    const start = view(bmp).getUint32(10, true);
    expect([...bmp.subarray(start)]).toEqual(
      [13, 12, 11, 16, 15, 14, 19, 18, 17, 0, 0, 0].concat([3, 2, 1, 6, 5, 4, 9, 8, 7, 0, 0, 0]),
    );
  });

  it('writes grey as three equal colours', () => {
    const bmp = bmpFrom(Uint8Array.of(7, 200), 1, size(1, 2));
    expect([...bmp.subarray(54)]).toEqual([200, 200, 200, 0, 7, 7, 7, 0]);
  });
});

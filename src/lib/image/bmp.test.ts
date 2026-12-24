import { describe, expect, it } from 'vitest';
import { encodeBmp } from './bmp';

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

describe('encodeBmp', () => {
  // 2×2 RGBA, top row red then green, bottom row blue then half-transparent black.
  const rgba = Uint8Array.from([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 0, 0, 0, 128]);
  const bmp = encodeBmp(rgba, 2, 2, [255, 255, 255]);

  it('writes a 24-bit BMP with headers the size of the file', () => {
    expect(bmp.length).toBe(70);
    expect(String.fromCharCode(bmp[0]!, bmp[1]!)).toBe('BM');
    const v = view(bmp);
    expect(v.getUint32(2, true)).toBe(70);
    expect(v.getUint32(10, true)).toBe(54);
    expect(v.getUint32(14, true)).toBe(40);
    expect(v.getInt32(18, true)).toBe(2);
    expect(v.getInt32(22, true)).toBe(2);
    expect(v.getUint16(28, true)).toBe(24);
    expect(v.getUint32(34, true)).toBe(16);
  });

  it('stores rows bottom-up in BGR order, padded to 4 bytes, with alpha on the background', () => {
    // Bottom row first: blue, then black at 50% over white (127), then 2 bytes of padding.
    expect([...bmp.slice(54, 62)]).toEqual([255, 0, 0, 127, 127, 127, 0, 0]);
    // Top row: red, green.
    expect([...bmp.slice(62, 70)]).toEqual([0, 0, 255, 0, 255, 0, 0, 0]);
  });
});

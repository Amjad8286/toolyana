import { describe, expect, it } from 'vitest';
import { encodeGif } from './gif';
import { readImageInfo } from './sniff';

/** RGBA pixels of one colour. */
function solid(width: number, height: number, rgba: [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set(rgba, i);
  return data;
}

/** The packed flags byte of the frame's Graphic Control Extension, or null when there is none. */
function controlFlags(gif: Uint8Array): number | null {
  for (let i = 0; i + 3 < gif.length; i++) {
    if (gif[i] === 0x21 && gif[i + 1] === 0xf9 && gif[i + 2] === 0x04) return gif[i + 3]!;
  }
  return null;
}

describe('encodeGif', () => {
  it('writes a GIF of the right size', () => {
    const gif = encodeGif(solid(30, 20, [200, 40, 40, 255]), 30, 20);
    expect(String.fromCharCode(...gif.subarray(0, 6))).toBe('GIF89a');
    expect(readImageInfo(gif)).toMatchObject({ format: 'gif', width: 30, height: 20 });
  });

  it('leaves transparency off for an opaque image', () => {
    const gif = encodeGif(solid(8, 8, [0, 0, 255, 255]), 8, 8);
    expect((controlFlags(gif) ?? 0) & 1).toBe(0);
  });

  it('keeps see-through pixels see-through', () => {
    const data = solid(8, 8, [0, 128, 0, 255]);
    for (let i = 0; i < 32 * 4; i += 4) data[i + 3] = 0;
    const gif = encodeGif(data, 8, 8);
    expect((controlFlags(gif) ?? 0) & 1).toBe(1);
  });

  it('refuses pixels that do not match the size', () => {
    expect(() => encodeGif(new Uint8ClampedArray(12), 2, 2)).toThrow();
  });
});

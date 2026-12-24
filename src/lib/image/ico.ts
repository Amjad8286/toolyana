import { fitWithin } from './geometry';
import type { Size } from './types';

/** The largest icon an .ico file can describe: its directory stores each side in one byte. */
export const ICO_MAX = 256;

/** The sizes Windows and browsers look for, largest first. */
const STANDARD = [256, 128, 64, 48, 32, 16];

/**
 * The images an icon holds: the image's own size, then each standard size below its longest side,
 * each keeping the image's proportions. `size` must already fit within 256 × 256.
 */
export function icoSizes(size: Size): Size[] {
  if (size.width > ICO_MAX || size.height > ICO_MAX || size.width < 1 || size.height < 1) {
    throw new RangeError(`An icon is at most ${ICO_MAX} px on each side.`);
  }
  const longest = Math.max(size.width, size.height);
  const sizes: Size[] = [size];
  for (const s of STANDARD) {
    if (s < longest) sizes.push(fitWithin(size, { width: s, height: s }));
  }
  return sizes;
}

export interface IcoEntry {
  width: number;
  height: number;
  /** A complete PNG file of this size. */
  png: Uint8Array;
}

/**
 * Packs PNG images into one .ico file. PNG entries are what Windows Vista and later, and every
 * browser, read; they keep transparency and stay small.
 */
export function encodeIco(entries: readonly IcoEntry[]): Uint8Array {
  if (entries.length === 0) throw new RangeError('An icon needs at least one image.');
  const headerBytes = 6 + entries.length * 16;
  const total = entries.reduce((sum, e) => sum + e.png.length, headerBytes);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // 1 = icon
  view.setUint16(4, entries.length, true);
  let offset = headerBytes;
  entries.forEach((entry, i) => {
    const { width, height, png } = entry;
    if (width < 1 || height < 1 || width > ICO_MAX || height > ICO_MAX) {
      throw new RangeError(`An icon is at most ${ICO_MAX} px on each side.`);
    }
    const at = 6 + i * 16;
    out[at] = width === ICO_MAX ? 0 : width;
    out[at + 1] = height === ICO_MAX ? 0 : height;
    out[at + 2] = 0; // no palette
    out[at + 3] = 0; // reserved
    view.setUint16(at + 4, 1, true); // colour planes
    view.setUint16(at + 6, 32, true); // bits per pixel
    view.setUint32(at + 8, png.length, true);
    view.setUint32(at + 12, offset, true);
    out.set(png, offset);
    offset += png.length;
  });
  return out;
}

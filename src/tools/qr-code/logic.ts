import { encodeQr, MARGIN, type QrCode } from './matrix';

/**
 * The code for a text, or null when it is too long. 15% of it can be damaged, and 30% with a logo,
 * which covers a part itself. Text that doesn't fit that way gets a code that repairs 7%.
 */
export function makeQr(text: string, hasLogo: boolean): QrCode | null {
  return hasLogo ? encodeQr(text, 'H') : (encodeQr(text, 'M') ?? encodeQr(text, 'L'));
}

/** The smallest square that phones, and the scanners of shops, read well. In millimetres. */
const SQUARE = { phones: 0.4, tills: 0.495 };
const LEAST = 20;

/** How wide to print a code at least, with its margin. */
export function printSize(size: number, forTills: boolean) {
  const square = forTills ? SQUARE.tills : SQUARE.phones;
  const mm = Math.max(LEAST, Math.ceil((size + 2 * MARGIN) * square - 1e-9));
  return { mm, cm: String(mm / 10), inches: String(Math.ceil((mm / 25.4) * 10) / 10) };
}

/** The width of an SVG with its margin, unless the code needs more. In millimetres. */
const SVG_WIDTH = 50;

/** The size of a square in an SVG, in millimetres. */
export const svgUnit = (size: number, forTills: boolean): number =>
  Math.max(SVG_WIDTH, printSize(size, forTills).mm) / (size + 2 * MARGIN);

/**
 * A PNG about `wanted` pixels wide, with whole pixels for each square, so that they are sharp. Put
 * into a document it is 300 dots an inch, or larger when the code needs that to be read.
 */
export function pngSize(size: number, forTills: boolean, wanted: number) {
  const squares = size + 2 * MARGIN;
  const pixels = Math.max(1, Math.round(wanted / squares));
  return {
    /** For each square. */
    pixels,
    width: pixels * squares,
    /** The size of a square, in millimetres. */
    unit: Math.max((pixels / 300) * 25.4, printSize(size, forTills).mm / squares),
  };
}

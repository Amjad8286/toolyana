import { short, type Drawing } from '@/lib/codes/drawing';
import { encodeBars } from './bars';
import { DIGIT_HEIGHT, GLYPHS } from './glyphs';
import { KINDS, type Kind } from './kinds';

/**
 * Barcodes as shapes, measured in narrow bars. The sizes and places come from the GS1 General
 * Specifications, sections 5.2.5 (digits), 5.3.2.4 (the bars around an ITF-14) and 4.14 (text).
 */

export interface BarcodeSize {
  /** The width of the narrowest bar, in millimetres. */
  bar: number;
  /** The height of the bars, in millimetres. */
  height: number;
  /** Whether the number is shown under the bars. */
  text: boolean;
}

/**
 * How many pixels wide the narrowest bar is in a PNG: at least 600 dots an inch, and even, so that
 * the wide bars of an ITF-14 are whole pixels too.
 */
export const pixelsPerBar = (bar: number): number => 2 * Math.ceil((bar * 600) / 25.4 / 2 - 1e-9);

/** Text sizes are the height of a line; digits are `DIGIT` of it. */
const DIGIT = DIGIT_HEIGHT / 1000;
/** How far the tallest characters reach above the line and the lowest below it. */
const ABOVE = 0.84;
const BELOW = 0.24;
/** Round digits reach a little below the line. */
const DIGIT_BELOW = 0.01;

/** Digits of an EAN or a UPC, in narrow bars: one bar's width below the bars, 2.7 mm at 100%. */
const RETAIL_GAP = 1;
const RETAIL_TEXT = 8.2 / DIGIT;
/** How much lower the guard bars go. */
const GUARD = 5;
/** The first and last digit of a UPC-A are four narrow bars wide. */
const SMALL_TEXT = 4 / textWidth('0', 1);

/** Under the other kinds, in millimetres. */
const GAP = 1.02;
const TEXT_HEIGHT = { itf14: 3, 'gs1-128': 3, code128: 2.5 };

/** The bars along the top and bottom of an ITF-14: at least twice the narrow bar. */
const BEARER = 3;

/** Where the longer bars are, from the first bar on, and the middle of each digit. */
const RETAIL = {
  ean13: {
    long: [
      [0, 3],
      [45, 50],
      [92, 95],
    ],
    digits: [-7, ...row(6.5, 6), ...row(53.5, 6)],
  },
  ean8: {
    long: [
      [0, 3],
      [31, 36],
      [64, 67],
    ],
    digits: [...row(6.5, 4), ...row(39.5, 4)],
  },
  upca: {
    long: [
      [0, 10],
      [45, 50],
      [85, 95],
    ],
    digits: [-7, ...row(13.5, 5), ...row(53.5, 5), 102],
  },
} as const;

/** The middles of digits side by side. Each is seven narrow bars wide. */
function row(first: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => first + 7 * i);
}

export function barcodeDrawing(
  kind: Kind,
  data: string,
  { bar, height, text }: BarcodeSize,
): Drawing {
  const widths = encodeBars(kind, data);
  const [left, right] = KINDS[kind].margins;
  const length = widths.reduce((sum, width) => sum + width, 0);
  const width = left + length + right;

  // Whole pixels in the PNG. That is at most a hundredth of a millimetre or two.
  const pixels = pixelsPerBar(bar);
  const snap = (n: number) => Math.round(n * pixels) / pixels;
  const snapUp = (n: number) => Math.ceil(n * pixels) / pixels;
  const tall = snap(height / bar);
  const top = kind === 'itf14' ? BEARER : 0;
  const retail = kind in RETAIL ? RETAIL[kind as keyof typeof RETAIL] : null;

  let bars = top ? box(0, 0, width, top) : '';
  let at = 0;
  widths.forEach((size, i) => {
    const long = text && retail?.long.some(([from, to]) => at >= from && at < to);
    if (i % 2 === 0) bars += box(left + at, top, size, tall + (long ? GUARD : 0));
    at += size;
  });
  if (top) bars += box(0, top + tall, width, top);

  let label = '';
  let bottom = top + tall + top;
  if (text && retail) {
    const line = bottom + RETAIL_GAP + RETAIL_TEXT * DIGIT;
    label = [...data]
      .map((digit, i) => {
        const outer = kind === 'upca' && (i === 0 || i === data.length - 1);
        return textShape(digit, left + retail.digits[i]!, line, outer ? SMALL_TEXT : RETAIL_TEXT);
      })
      .join('');
    bottom = snapUp(line + RETAIL_TEXT * DIGIT_BELOW);
  } else if (text) {
    const shown =
      kind === 'itf14' ? data.replace(/^(.)(..)(.{5})(.{5})(.)$/, '$1 $2 $3 $4 $5') : data;
    const usual = TEXT_HEIGHT[kind as keyof typeof TEXT_HEIGHT] / DIGIT / bar;
    const size = Math.min(usual, length / textWidth(shown, 1));
    const [above, below] = kind === 'itf14' ? [DIGIT + DIGIT_BELOW, DIGIT_BELOW] : [ABOVE, BELOW];
    const line = bottom + GAP / bar + size * above;
    label = textShape(shown, left + length / 2, line, size);
    bottom = snapUp(line + size * below);
  }

  return {
    width,
    height: bottom,
    shapes: [
      { d: box(0, 0, width, bottom), color: '#ffffff' },
      { d: bars, color: '#000000' },
      ...(label ? [{ d: label, color: '#000000' }] : []),
    ],
  };
}

const box = (x: number, y: number, width: number, height: number) =>
  `M${short(x)} ${short(y)}h${short(width)}v${short(height)}h${short(-width)}z`;

function textWidth(text: string, size: number): number {
  let width = 0;
  for (const c of text) width += GLYPHS[c]![0];
  return (width * size) / 1000;
}

/** One line of text as a shape. `middle` is the middle of it, `line` what it stands on. */
function textShape(text: string, middle: number, line: number, size: number): string {
  const scale = size / 1000;
  let x = middle - textWidth(text, size) / 2;
  let d = '';
  for (const c of text) {
    const [advance, shape] = GLYPHS[c]!;
    d += shape.replace(/([Mlq])([^Mlq]*)/g, (_, type: string, points: string) => {
      const numbers = points.match(/-?\d+/g)!.map((n, i) => {
        const offset = type !== 'M' ? 0 : i === 0 ? x : line;
        return short(Number(n) * scale + offset, 2);
      });
      return type + numbers.join(' ');
    });
    x += advance * scale;
  }
  return d;
}

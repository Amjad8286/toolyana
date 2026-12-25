import { CodeError, encodeWith, numbers } from '@/lib/codes/bwipp';
import type { Drawing } from '@/lib/codes/drawing';
import { bwipp_encode, bwipp_qrcode } from '../../../node_modules/bwip-js/dist/bwipp.mjs?qr';

/** How much of the code may be damaged and still be read: 7%, 15%, 25% or 30%. */
export type Level = 'L' | 'M' | 'Q' | 'H';

export interface QrCode {
  /** Squares along each side, without the margin: 21 to 177, always an odd number. */
  size: number;
  /** Row by row, 1 for a dark square. */
  dark: Uint8Array;
}

/** The smallest QR code that holds the text, or null when it doesn't fit into any. */
export function encodeQr(text: string, level: Level): QrCode | null {
  try {
    const code = encodeWith(bwipp_encode, bwipp_qrcode, text, { eclevel: level });
    return { size: Number(code.get('pixx')), dark: Uint8Array.from(numbers(code.get('pixs'))) };
  } catch (error) {
    if (error instanceof CodeError) return null;
    throw error;
  }
}

/** The empty edge that scanners need around a code, in squares. */
export const MARGIN = 4;

export type LogoSize = 'small' | 'medium' | 'large';

export interface Logo {
  /** The picture itself, as a data URL. */
  href: string;
  width: number;
  height: number;
  size: LogoSize;
}

/**
 * How much of the code's width the logo takes. At 22% it never uses up more than half of what
 * level H can repair, whatever the code's size, so there is room left for dirt and wear. At 25%
 * it can use three quarters.
 */
const LOGO_SHARE: Record<LogoSize, number> = { small: 0.14, medium: 0.18, large: 0.22 };

export function qrDrawing(
  code: QrCode,
  colors: { dark: string; light: string },
  logo?: Logo | null,
): Drawing {
  const { size } = code;
  const width = size + 2 * MARGIN;
  // An odd number of squares, so that it sits right in the middle.
  const cleared = logo ? Math.max(3, 2 * Math.ceil((size * LOGO_SHARE[logo.size]) / 2) - 1) : 0;
  const from = (size - cleared) / 2;
  const isCleared = (n: number) => n >= from && n < from + cleared;
  const dark = logo
    ? code.dark.map((d, i) => (isCleared(i % size) && isCleared(Math.floor(i / size)) ? 0 : d))
    : code.dark;
  return {
    width,
    height: width,
    shapes: [
      { d: `M0 0h${width}v${width}h-${width}z`, color: colors.light },
      { d: outline(dark, size), color: colors.dark },
    ],
    ...(logo && { logo: placed(logo, width / 2, cleared - 1) }),
  };
}

/** The logo as large as fits into a box, in the middle of the code. */
function placed({ href, width, height }: Logo, middle: number, box: number) {
  const scale = box / Math.max(width, height);
  const [w, h] = [width * scale, height * scale];
  return { href, x: middle - w / 2, y: middle - h / 2, width: w, height: h };
}

/** Right, down, left, up. */
const STEPS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

/**
 * The outline of the dark squares, with those that touch joined into one shape. Drawn square by
 * square, thin light lines would show between them at most sizes.
 */
function outline(dark: Uint8Array, size: number): string {
  const isDark = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < size && y < size && dark[y * size + x] === 1;

  // The edges between dark and light, by the corner they start from and the way they go. The dark
  // side is always on the right, so holes run the other way round and stay empty when filled.
  const side = size + 1;
  const edges = new Uint8Array(side * side);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (!isDark(x, y)) continue;
      if (!isDark(x, y - 1)) edges[y * side + x]! |= 1;
      if (!isDark(x + 1, y)) edges[y * side + x + 1]! |= 2;
      if (!isDark(x, y + 1)) edges[(y + 1) * side + x + 1]! |= 4;
      if (!isDark(x - 1, y)) edges[(y + 1) * side + x]! |= 8;
    }

  let d = '';
  for (let start = 0; start < edges.length; start++) {
    while (edges[start]) {
      let at = start;
      let way = Math.log2(edges[at]! & -edges[at]!);
      d += `M${(start % side) + MARGIN} ${Math.floor(start / side) + MARGIN}`;
      do {
        const [dx, dy] = STEPS[way]!;
        let length = 0;
        while (edges[at]! & (1 << way)) {
          edges[at]! &= ~(1 << way);
          at += dx + dy * side;
          length++;
        }
        d += dx ? `h${dx * length}` : `v${dy * length}`;
        // Where two dark squares meet at a corner only, stay with the same one: turn right.
        const right = (way + 1) % 4;
        way = edges[at]! & (1 << right) ? right : (way + 3) % 4;
      } while (at !== start);
      d += 'z';
    }
  }
  return d;
}

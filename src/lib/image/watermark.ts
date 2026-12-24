import { parseHexColor } from './formats';
import type { Size, Watermark, WatermarkPosition } from './types';

/**
 * Where a watermark goes and how big it is, for any image size. Pure, so the page (which draws
 * the mark) and the worker (which places it) agree, and the tests can check it.
 */

export interface Point {
  x: number;
  y: number;
}

/** Tiled copies drawn at most: past this, they are spread further apart. */
export const MAX_TILES = 10_000;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The upright box a `size` rectangle takes up when turned by `degrees`. */
export function rotatedBox(size: Size, degrees: number): Size {
  const a = radians(degrees);
  const cos = Math.abs(Math.cos(a));
  const sin = Math.abs(Math.sin(a));
  if (sin < 1e-12) return { width: size.width, height: size.height };
  return {
    width: size.width * cos + size.height * sin,
    height: size.width * sin + size.height * cos,
  };
}

const shorterSide = (image: Size) => Math.min(image.width, image.height);

/**
 * How much to scale a mark measured at `natural` to draw it on `image`. `base` is the length its
 * size stands for: the font size the text was measured at, or the logo's longer side. The size is
 * a fraction of the image's shorter side, and the mark is shrunk to fit inside the margins, or
 * inside the image when it is tiled, so it is never cut off.
 */
export function markScale(image: Size, natural: Size, base: number, mark: Watermark): number {
  const k = (mark.size * shorterSide(image)) / base;
  const box = rotatedBox({ width: natural.width * k, height: natural.height * k }, mark.rotation);
  const margin = mark.tiled ? 0 : mark.margin * shorterSide(image);
  const room = {
    width: Math.max(1, image.width - 2 * margin),
    height: Math.max(1, image.height - 2 * margin),
  };
  return k * Math.min(1, room.width / box.width, room.height / box.height);
}

/** Across and down, 0 to 2, for each of the nine places. */
const CELLS: Record<WatermarkPosition, readonly [number, number]> = {
  'top-left': [0, 0],
  top: [1, 0],
  'top-right': [2, 0],
  left: [0, 1],
  center: [1, 1],
  right: [2, 1],
  'bottom-left': [0, 2],
  bottom: [1, 2],
  'bottom-right': [2, 2],
};

/** Where to put one copy: its turned box sits inside the margins, in its place. */
function single(image: Size, drawn: Size, mark: Watermark): Point {
  const box = rotatedBox(drawn, mark.rotation);
  const margin = mark.margin * shorterSide(image);
  const [across, down] = CELLS[mark.position];
  const along = (length: number, side: number, step: number) =>
    step === 0 ? margin + side / 2 : step === 1 ? length / 2 : length - margin - side / 2;
  return { x: along(image.width, box.width, across), y: along(image.height, box.height, down) };
}

/**
 * Copies in rows turned with the mark, centred on the image, each row offset by half a copy.
 * Only copies that can touch the image are kept.
 */
function tiled(image: Size, drawn: Size, mark: Watermark): Point[] {
  const gap = mark.margin * shorterSide(image);
  const a = radians(mark.rotation);
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const half = Math.hypot(drawn.width, drawn.height) / 2;
  const reach = Math.hypot(image.width, image.height) / 2 + half;
  let stepX = Math.max(1, drawn.width + gap);
  let stepY = Math.max(1, drawn.height + gap);
  const counts = () => [Math.ceil(reach / stepX) + 1, Math.ceil(reach / stepY)] as const;
  let [across, down] = counts();
  while ((2 * across + 1) * (2 * down + 1) > MAX_TILES) {
    stepX *= 1.1;
    stepY *= 1.1;
    [across, down] = counts();
  }

  const cx = image.width / 2;
  const cy = image.height / 2;
  const centres: Point[] = [];
  for (let j = -down; j <= down; j++) {
    const offset = Math.abs(j) % 2 === 1 ? stepX / 2 : 0;
    for (let i = -across; i <= across; i++) {
      const u = i * stepX + offset;
      const v = j * stepY;
      const x = cx + u * cos - v * sin;
      const y = cy + u * sin + v * cos;
      if (x >= -half && x <= image.width + half && y >= -half && y <= image.height + half)
        centres.push({ x, y });
    }
  }
  return centres;
}

/** Where each copy's centre goes, for a mark drawn at `drawn` on `image`. */
export function markCentres(image: Size, drawn: Size, mark: Watermark): Point[] {
  return mark.tiled ? tiled(image, drawn, mark) : [single(image, drawn, mark)];
}

/** A shadow that sets text apart from the image: dark under light text, light under dark. */
export function shadowColour(textColour: string): string {
  const [r, g, b] = parseHexColor(textColour);
  const lightness = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lightness >= 0.5 ? 'rgba(0, 0, 0, 0.55)' : 'rgba(255, 255, 255, 0.55)';
}

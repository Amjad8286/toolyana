import { aspectTarget, cropRect, largestCrop } from '@/lib/image/geometry';
import { ASPECT_RATIOS, type AspectRatioId } from '@/lib/image/presets';
import type { CropOperation, FormatChoice, OutputSettings, Rect, Size } from '@/lib/image/types';
import { imageCount } from '@/lib/image/words';

export type CropRatio = 'free' | AspectRatioId;

/** A crop in fractions (0–1) of the image, so the same box fits an image of any size. */
export type CropBox = Rect;

export interface CropSettings {
  ratio: CropRatio;
  /** The box to keep; null for the default, which is the largest area of the ratio. */
  crop: CropBox | null;
  format: FormatChoice;
  /** 1–100. */
  quality: number;
  /** What transparency is filled with in formats without it. */
  background: string;
}

/** A first visit keeps the whole image until the box is moved or a ratio is chosen. */
export const DEFAULT_CROP_SETTINGS: CropSettings = {
  ratio: 'free',
  crop: null,
  format: 'original',
  quality: 90,
  background: '#ffffff',
};

/** Width ÷ height, or null for a free crop. */
export function ratioValue(ratio: CropRatio): number | null {
  return ASPECT_RATIOS.find((a) => a.id === ratio)?.ratio ?? null;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A crop in pixels as fractions of the image. */
export function toBox(rect: Rect, size: Size): CropBox {
  return {
    x: rect.x / size.width,
    y: rect.y / size.height,
    width: rect.width / size.width,
    height: rect.height / size.height,
  };
}

/** The largest centred area of the ratio inside `rect`. */
function fitRatio(rect: Rect, ratio: number): Rect {
  const inner = aspectTarget(rect, ratio, 'crop');
  return {
    x: rect.x + Math.round((rect.width - inner.width) / 2),
    y: rect.y + Math.round((rect.height - inner.height) / 2),
    ...inner,
  };
}

/**
 * The pixels to keep. A stored box is used as it is; with a ratio, the largest centred area of
 * the ratio inside it, so a box shared with an image of another shape keeps the ratio.
 */
export function resolveCrop(size: Size, s: CropSettings): Rect {
  const ratio = ratioValue(s.ratio);
  if (!s.crop) return largestCrop(size, ratio);
  const rect = cropRect(size, s.crop);
  return ratio ? fitRatio(rect, ratio) : rect;
}

export function buildCropJob(
  size: Size,
  s: CropSettings,
): { operations: CropOperation[]; output: OutputSettings; suffix: string } {
  return {
    operations: [{ kind: 'crop', ...toBox(resolveCrop(size, s), size) }],
    output: { format: s.format, quality: s.quality / 100, background: s.background },
    suffix: '-cropped',
  };
}

export type Corner = 'nw' | 'ne' | 'se' | 'sw';
export type Handle = Corner | 'n' | 'e' | 's' | 'w';

/** Moves the box by whole pixels, stopping at the edges. */
export function moveCrop(size: Size, rect: Rect, dx: number, dy: number): Rect {
  return {
    ...rect,
    x: clamp(Math.round(rect.x + dx), 0, size.width - rect.width),
    y: clamp(Math.round(rect.y + dy), 0, size.height - rect.height),
  };
}

/**
 * The dragged sides move; the others stay. Never outside, and never smaller than `min` (or than
 * the box already was, so a tiny box doesn't jump).
 */
function resizeFree(size: Size, start: Rect, handle: Handle, dx: number, dy: number, min: number) {
  const minWidth = Math.min(min, start.width);
  const minHeight = Math.min(min, start.height);
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;
  if (handle.includes('w')) left = clamp(left + dx, 0, right - minWidth);
  if (handle.includes('e')) right = clamp(right + dx, left + minWidth, size.width);
  if (handle.includes('n')) top = clamp(top + dy, 0, bottom - minHeight);
  if (handle.includes('s')) bottom = clamp(bottom + dy, top + minHeight, size.height);
  left = Math.round(left);
  top = Math.round(top);
  return { x: left, y: top, width: Math.round(right) - left, height: Math.round(bottom) - top };
}

/** With a ratio, an edge acts as the corner after it, clockwise. */
const CORNER_OF: Record<Handle, Corner> = {
  n: 'ne',
  e: 'se',
  s: 'sw',
  w: 'nw',
  nw: 'nw',
  ne: 'ne',
  se: 'se',
  sw: 'sw',
};

/**
 * The opposite corner stays. The pointer is projected onto the line of the ratio from that
 * corner, so dragging in any direction grows or shrinks the box smoothly.
 */
function resizeLocked(
  size: Size,
  start: Rect,
  handle: Handle,
  dx: number,
  dy: number,
  ratio: number,
  min: number,
) {
  const corner = CORNER_OF[handle];
  const sx = corner.includes('e') ? 1 : -1;
  const sy = corner.includes('s') ? 1 : -1;
  const ax = sx > 0 ? start.x : start.x + start.width;
  const ay = sy > 0 ? start.y : start.y + start.height;
  const wanted = (sx * dx + start.width) * ratio + (sy * dy + start.height);
  const room = Math.min(sy > 0 ? size.height - ay : ay, (sx > 0 ? size.width - ax : ax) / ratio);
  const least = Math.min(Math.max(min, min / ratio), start.height);
  const h = Math.min(room, Math.max(least, wanted / (ratio * ratio + 1)));
  const width = Math.round(h * ratio);
  const height = Math.round(h);
  return {
    x: sx > 0 ? ax : ax - width,
    y: sy > 0 ? ay : ay - height,
    width,
    height,
  };
}

/** The box after dragging one of its handles by (dx, dy) image pixels from `start`. */
export function resizeCrop(
  size: Size,
  start: Rect,
  handle: Handle,
  dx: number,
  dy: number,
  ratio: number | null,
  min = 1,
): Rect {
  return ratio
    ? resizeLocked(size, start, handle, dx, dy, ratio, min)
    : resizeFree(size, start, handle, dx, dy, min);
}

export type ArrowKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';

/** An arrow key moves the box 1 % of the image, or 10 % with Shift; at least 1 pixel. */
export function nudgeCrop(size: Size, rect: Rect, key: ArrowKey, big: boolean): Rect {
  const share = big ? 0.1 : 0.01;
  const step = (side: number) => Math.max(1, Math.round(side * share));
  const dx = key === 'ArrowLeft' ? -step(size.width) : key === 'ArrowRight' ? step(size.width) : 0;
  const dy = key === 'ArrowUp' ? -step(size.height) : key === 'ArrowDown' ? step(size.height) : 0;
  return moveCrop(size, rect, dx, dy);
}

const SCALE_STEP = 0.05;

/** Grows (1) or shrinks (−1) the box 5 % around its centre, at least 1 pixel, inside the image. */
export function scaleCrop(size: Size, rect: Rect, direction: 1 | -1): Rect {
  const step = Math.max(SCALE_STEP, 1 / Math.min(rect.width, rect.height));
  const k = Math.min(1 + direction * step, size.width / rect.width, size.height / rect.height);
  const width = clamp(Math.round(rect.width * k), 1, size.width);
  const height = clamp(Math.round(rect.height * k), 1, size.height);
  return {
    x: clamp(Math.round(rect.x + (rect.width - width) / 2), 0, size.width - width),
    y: clamp(Math.round(rect.y + (rect.height - height) / 2), 0, size.height - height),
    width,
    height,
  };
}

export type CropField = keyof Rect;

/**
 * A typed value for one field. A side moves the box back inside before it is shortened; with a
 * ratio, the other side follows, and both shrink together if the image is too small.
 */
export function setCropField(
  size: Size,
  rect: Rect,
  field: CropField,
  value: number,
  ratio: number | null,
): Rect {
  if (field === 'x' || field === 'y') {
    const dx = field === 'x' ? value - rect.x : 0;
    const dy = field === 'y' ? value - rect.y : 0;
    return moveCrop(size, rect, dx, dy);
  }
  let width = field === 'width' ? Math.max(1, value) : rect.width;
  let height = field === 'height' ? Math.max(1, value) : rect.height;
  if (ratio) {
    if (field === 'width') height = width / ratio;
    else width = height * ratio;
    const k = Math.min(1, size.width / width, size.height / height);
    width *= k;
    height *= k;
  }
  width = clamp(Math.round(width), 1, size.width);
  height = clamp(Math.round(height), 1, size.height);
  return {
    x: clamp(rect.x, 0, size.width - width),
    y: clamp(rect.y, 0, size.height - height),
    width,
    height,
  };
}

/**
 * The box for a new ratio: the same centre and area, moved and then shrunk to stay inside. Going
 * back to the old ratio gives back the old box.
 */
export function reshapeCrop(size: Size, rect: Rect, ratio: number | null): Rect {
  if (!ratio) return rect;
  const h = Math.sqrt((rect.width * rect.height) / ratio);
  const k = Math.min(1, size.width / (h * ratio), size.height / h);
  const width = clamp(Math.round(h * ratio * k), 1, size.width);
  const height = clamp(Math.round(h * k), 1, size.height);
  return {
    x: clamp(Math.round(rect.x + (rect.width - width) / 2), 0, size.width - width),
    y: clamp(Math.round(rect.y + (rect.height - height) / 2), 0, size.height - height),
    width,
    height,
  };
}

/** The main button: "Crop 12 images". */
export const actionLabel = (count: number) => `Crop ${imageCount(count)}`;

/** While working: "Cropping 12 images…". */
export const busyLabel = (count: number) => `Cropping ${imageCount(count)}…`;

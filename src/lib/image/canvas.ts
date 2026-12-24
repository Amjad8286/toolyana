import type { AnyCanvas, AnyContext } from './encode';
import { ImageError } from './errors';
import { downscaleSteps, planResize, roundSize } from './geometry';
import { checkCanvasSize, largestFitting, type CanvasLimit } from './limits';
import type { Rect, Size } from './types';

/** A canvas and its 2D context, in a worker (OffscreenCanvas) or on the page. */
export interface Surface {
  canvas: AnyCanvas;
  ctx: AnyContext;
}

export type Drawable = ImageBitmap | AnyCanvas;

function contextOf(canvas: AnyCanvas): AnyContext | null {
  return canvas.getContext('2d') as AnyContext | null;
}

/** A blank surface. Prefers OffscreenCanvas; old Safari has one without a 2D context. */
export function createSurface(width: number, height: number): Surface {
  let canvas: AnyCanvas | null = null;
  let ctx: AnyContext | null = null;
  if (typeof OffscreenCanvas !== 'undefined') {
    canvas = new OffscreenCanvas(width, height);
    ctx = contextOf(canvas);
  }
  if (!ctx && typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    ctx = contextOf(canvas);
  }
  if (!canvas || !ctx) throw new ImageError('too-large');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

/** Frees a surface's memory now rather than at garbage collection (Safari counts it until then). */
export function releaseSurface(surface: Surface | null | undefined): void {
  if (!surface) return;
  surface.canvas.width = 0;
  surface.canvas.height = 0;
}

/**
 * True when a canvas really has pixels. Over the limit, iOS Safari hands back a canvas that
 * silently draws nothing; a pixel written in the far corner then reads back empty.
 */
export function surfaceWorks({ canvas, ctx }: Surface): boolean {
  const x = canvas.width - 1;
  const y = canvas.height - 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(x, y, 1, 1);
  const works = ctx.getImageData(x, y, 1, 1).data[3] === 255;
  ctx.clearRect(x, y, 1, 1);
  return works;
}

/** A checked surface: refused before drawing when it would be too large, never a blank result. */
export function newSurface(size: Size, limit: CanvasLimit): Surface {
  const check = checkCanvasSize(size, limit);
  if (!check.ok) throw new ImageError('too-large', check.suggestion);
  const surface = createSurface(size.width, size.height);
  if (!surfaceWorks(surface)) {
    releaseSurface(surface);
    throw new ImageError('too-large', largestFitting(size, limit.maxSide, limit.fallbackArea));
  }
  return surface;
}

/** Draws `src` of `image` into `dst`, halving step by step when shrinking a lot. */
export function drawStepped(
  target: AnyContext,
  image: Drawable,
  src: Rect,
  dst: Rect,
  maxArea: number,
): void {
  const steps = downscaleSteps(src, dst, maxArea);
  let current: Drawable = image;
  let rect: Rect = src;
  let previous: Surface | null = null;
  for (const step of steps.slice(0, -1)) {
    const next = createSurface(step.width, step.height);
    next.ctx.drawImage(
      current,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      step.width,
      step.height,
    );
    releaseSurface(previous);
    previous = next;
    current = next.canvas;
    rect = { x: 0, y: 0, ...step };
  }
  target.drawImage(
    current,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    dst.x,
    dst.y,
    dst.width,
    dst.height,
  );
  releaseSurface(previous);
}

const BLUR_FACTOR = 24;

/**
 * Fills a canvas with a blurred copy of the image, for "blurred bars". Canvas `filter` is
 * missing in Safari, so the blur comes from a strong downscale followed by a smooth upscale.
 */
export function drawBlurredCover(
  target: AnyContext,
  image: Drawable,
  src: Size,
  canvas: Size,
  maxArea: number,
): void {
  const cover = planResize(src, { ...canvas, fit: 'crop' });
  const tiny = roundSize(canvas.width / BLUR_FACTOR, canvas.height / BLUR_FACTOR);
  const mid = roundSize(tiny.width * 4, tiny.height * 4);
  const small = createSurface(tiny.width, tiny.height);
  const medium = createSurface(mid.width, mid.height);
  drawStepped(small.ctx, image, cover.source, { x: 0, y: 0, ...tiny }, maxArea);
  medium.ctx.drawImage(small.canvas, 0, 0, mid.width, mid.height);
  target.drawImage(medium.canvas, 0, 0, canvas.width, canvas.height);
  releaseSurface(small);
  releaseSurface(medium);
}

/** Whether any pixel is not fully opaque. Reads in strips so a large canvas never doubles memory. */
export function hasTransparency({ canvas, ctx }: Surface): boolean {
  const rows = Math.max(1, Math.floor(1_000_000 / canvas.width));
  for (let y = 0; y < canvas.height; y += rows) {
    const h = Math.min(rows, canvas.height - y);
    const { data } = ctx.getImageData(0, y, canvas.width, h);
    for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return true;
  }
  return false;
}

/** Paints `color` behind what is already drawn (for formats without transparency). */
export function flatten({ canvas, ctx }: Surface, color: string): void {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

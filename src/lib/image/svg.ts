import { createSurface, releaseSurface } from './canvas';
import { ImageError } from './errors';
import { planResize, roundSize } from './geometry';
import { largestFitting, type CanvasLimit } from './limits';
import type { ImageInfo, Operation, Size } from './types';

/**
 * SVG, on the page only. An SVG can contain scripts, so it is never put in the page: it is
 * parsed as data, given an explicit size, and loaded through an <img> from a blob URL (images
 * run no scripts and load nothing from the network), then drawn at the size the job needs.
 */

/** Long side used when an SVG says nothing about its size. */
export const SVG_DEFAULT_SIZE = 1024;

/** The SVG's own size, or 1024 px wide when it has none (`defaulted` says so). */
export function svgSize(info: ImageInfo): { size: Size; defaulted: boolean } {
  if (info.width && info.height)
    return { size: { width: info.width, height: info.height }, defaulted: false };
  return { size: { width: SVG_DEFAULT_SIZE, height: SVG_DEFAULT_SIZE }, defaulted: true };
}

/** How much larger than its own size an SVG must be drawn for the job's first resize to stay sharp. */
export function svgScaleFor(size: Size, operations: readonly Operation[]): number {
  const resize = operations.find((op) => op.kind === 'resize');
  if (!resize) return 1;
  const plan = planResize(size, resize);
  return Math.max(plan.dest.width / plan.source.width, plan.dest.height / plan.source.height);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ImageError('decode-failed'));
    img.src = url;
  });
}

/** Draws an SVG file at `target` pixels and returns it as a bitmap (transferable to a worker). */
export async function rasteriseSvg(
  file: Blob,
  own: Size,
  target: Size,
  limit: CanvasLimit,
): Promise<ImageBitmap> {
  const size = largestFitting(
    roundSize(target.width, target.height),
    limit.maxSide,
    limit.fallbackArea,
  );
  const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
  const root = doc.documentElement;
  if (root.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length > 0) {
    throw new ImageError('decode-failed');
  }
  // Without a viewBox, changing width and height would crop instead of scale.
  if (!root.hasAttribute('viewBox')) root.setAttribute('viewBox', `0 0 ${own.width} ${own.height}`);
  root.setAttribute('width', String(size.width));
  root.setAttribute('height', String(size.height));

  const blob = new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const surface = createSurface(size.width, size.height);
  try {
    const img = await loadImage(url);
    surface.ctx.drawImage(img, 0, 0, size.width, size.height);
    return await createImageBitmap(surface.canvas);
  } catch (error) {
    throw error instanceof ImageError ? error : new ImageError('decode-failed');
  } finally {
    URL.revokeObjectURL(url);
    releaseSurface(surface);
  }
}

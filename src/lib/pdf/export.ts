import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { withDpi } from '@/lib/files/density';
import { CancelledError } from '@/lib/files/pool';
import { drawStepped } from '@/lib/image/canvas';
import { fitWithin } from '@/lib/image/geometry';
import {
  canvasLimitFor,
  checkCanvasSize,
  deviceEnvFrom,
  largestFitting,
  type CanvasLimit,
} from '@/lib/image/limits';
import type { Size } from '@/lib/image/types';
import { emptyCanvas, saveCanvas } from './canvas';
import { PdfError } from './errors';
import { showDocument } from './pdfjs';
import type { PdfSource } from './protocol';

/** Saves pages of a PDF as pictures. Browser only. */

export interface ExportSettings {
  format: 'jpeg' | 'png';
  dpi: number;
}

export interface Exported extends Size {
  blob: Blob;
  /** A small copy of it, to show on the page. */
  small: Blob;
  /** Less than was asked for if the page is too large for the browser's canvas. */
  dpi: number;
}

/** A page that can't be drawn, from 0. */
export class PageFailed extends Error {
  constructor(readonly page: number) {
    super();
  }
}

/** High enough that nobody sees a difference on text, at a third of the size of a perfect copy. */
const QUALITY = 0.92;
/** The long side of the small copy, in pixels. */
const SMALL = 200;

type Limit = Pick<CanvasLimit, 'maxSide' | 'maxArea'>;

/** The pixels a page of this size in points gets: at `dpi`, or at the most a canvas can hold. */
export function pixelsAt(
  { width, height }: Size,
  dpi: number,
  limit: Limit,
): Size & { dpi: number } {
  const wanted = {
    width: Math.max(1, Math.round((width * dpi) / 72)),
    height: Math.max(1, Math.round((height * dpi) / 72)),
  };
  if (checkCanvasSize(wanted, { ...limit, fallbackArea: limit.maxArea }).ok)
    return { ...wanted, dpi };
  const largest = largestFitting(wanted, limit.maxSide, limit.maxArea);
  const part = Math.max(largest.width / wanted.width, largest.height / wanted.height);
  return { ...largest, dpi: Math.max(1, Math.floor(dpi * part)) };
}

/**
 * Makes the canvas this size. False if it only seems to: over their limit, iPhones hand out a
 * canvas that draws nothing and says nothing.
 */
function resizeCanvas(canvas: HTMLCanvasElement, { width, height }: Size): boolean {
  canvas.width = width;
  canvas.height = height;
  // The way PDF.js asks for it: the first call decides.
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!context) return false;
  context.fillStyle = '#fff';
  context.fillRect(width - 1, height - 1, 1, 1);
  return context.getImageData(width - 1, height - 1, 1, 1).data[0] === 255;
}

/** Does the work as soon as the browser has a moment. In a background tab, timers take a second. */
function soon(work: () => void) {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    work();
  };
  port2.postMessage(null);
}

/**
 * PDF.js draws in short steps, and waits for the screen to refresh before each one. A tab in the
 * background has no refreshes, so the work would stop until the visitor comes back. This gives it
 * the next step as soon as the browser has a moment. It asks for that while `go` runs, so nothing
 * else on the page ever sees the stand-in.
 */
function withoutWaiting(task: RenderTask) {
  task.onContinue = (go: () => void) => {
    const { requestAnimationFrame } = window;
    window.requestAnimationFrame = (step) => {
      soon(() => step(performance.now()));
      return 0;
    };
    try {
      go();
    } finally {
      window.requestAnimationFrame = requestAnimationFrame;
    }
  };
}

async function drawPage(
  pdf: PDFDocumentProxy,
  index: number,
  canvas: HTMLCanvasElement,
  { format, dpi: wanted }: ExportSettings,
  stopped: Promise<never>,
): Promise<Exported> {
  const page = await Promise.race([pdf.getPage(index + 1), stopped]);
  const limit = canvasLimitFor(deviceEnvFrom(navigator));
  const full = page.getViewport({ scale: 1 });
  let pixels = pixelsAt(full, wanted, limit);
  if (!resizeCanvas(canvas, pixels)) {
    pixels = pixelsAt(full, wanted, { ...limit, maxArea: limit.fallbackArea });
    if (!resizeCanvas(canvas, pixels)) throw new PdfError('out-of-memory');
  }
  const { width, height, dpi } = pixels;
  const viewport = page.getViewport({ scale: width / full.width });
  // A page is seldom a whole number of pixels. It is stretched by a hair to fill them, or its last
  // row would be half white.
  const transform = [1, 0, 0, height / viewport.height, 0, 0];
  const task = page.render({ canvas, viewport, transform });
  withoutWaiting(task);
  try {
    await Promise.race([task.promise, stopped]);
  } catch (error) {
    task.cancel();
    task.promise.catch(() => {});
    throw error;
  }
  const type = format === 'png' ? 'image/png' : 'image/jpeg';
  const picture = await saveCanvas(canvas, type, QUALITY);
  const small = await smallCopy(canvas);
  page.cleanup();
  return { blob: await withDpi(picture, dpi), small, width, height, dpi };
}

async function smallCopy(canvas: HTMLCanvasElement): Promise<Blob> {
  const from = { width: canvas.width, height: canvas.height };
  const to = fitWithin(from, { width: SMALL, height: SMALL });
  const small = document.createElement('canvas');
  small.width = to.width;
  small.height = to.height;
  try {
    const context = small.getContext('2d')!;
    const whole = (size: Size) => ({ x: 0, y: 0, ...size });
    drawStepped(context, canvas, whole(from), whole(to), from.width * from.height);
    return await saveCanvas(small, 'image/jpeg', 0.85);
  } finally {
    emptyCanvas(small);
  }
}

/** Draws the pages (from 0) one after the other, and gives each picture as soon as it's there. */
export async function exportPages(
  source: PdfSource,
  pages: readonly number[],
  settings: ExportSettings,
  { signal, onPage }: { signal: AbortSignal; onPage: (picture: Exported, page: number) => void },
): Promise<void> {
  const aborted = new Promise<never>((_, reject) => {
    if (signal.aborted) reject(new CancelledError());
    signal.addEventListener('abort', () => reject(new CancelledError()), { once: true });
  });
  aborted.catch(() => {});
  const opening = showDocument(source);
  const {
    document: pdf,
    lost,
    close,
  } = await Promise.race([opening, aborted]).catch((error) => {
    // It may still open, after the visitor has gone on to something else.
    opening.then(
      (opened) => opened.close(),
      () => {},
    );
    throw error;
  });
  const stopped = Promise.race([lost, aborted]);
  stopped.catch(() => {});
  const canvas = document.createElement('canvas');
  try {
    for (const page of pages) {
      let picture: Exported;
      try {
        picture = await drawPage(pdf, page, canvas, settings, stopped);
      } catch (error) {
        if (error instanceof CancelledError || error instanceof PdfError) throw error;
        throw new PageFailed(page);
      }
      if (signal.aborted) throw new CancelledError();
      onPage(picture, page);
    }
  } finally {
    emptyCanvas(canvas);
    close();
  }
}

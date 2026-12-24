import {
  createSurface,
  drawBlurredCover,
  drawStepped,
  flatten,
  hasTransparency,
  newSurface,
  releaseSurface,
  type Drawable,
  type Surface,
} from './canvas';
import { encodeCanvas } from './encode';
import { FORMATS, keepOriginal, resolveOutputFormat } from './formats';
import { fitWithin, isIdentityPlan, planResize } from './geometry';
import type { CanvasLimit } from './limits';
import type {
  ImageInfo,
  JobDone,
  Notice,
  Operation,
  OutputFormat,
  OutputSettings,
  Size,
} from './types';

export interface PipelineInput {
  /** The decoded, upright image. The caller closes it. */
  source: ImageBitmap;
  info: ImageInfo;
  operations: readonly Operation[];
  output: OutputSettings;
  /** Notices the tool already knows about (a size it chose not to enlarge). */
  notices?: readonly Notice[];
  limit: CanvasLimit;
  /** Longest side of the thumbnail to return; 0 for none. */
  thumbnailSize: number;
  /** For previews: encode as PNG or JPEG for speed instead of the chosen format. */
  fast?: boolean;
  /** The file the image came from: returned instead when the result is the same picture, only bigger. */
  original?: Blob;
}

export type PipelineResult = Omit<JobDone, 'status'>;

/** Inputs that can hold transparency, so the result must be checked for it. */
const MAY_HAVE_ALPHA = new Set(['png', 'webp', 'gif', 'avif', 'heic', 'svg', 'bmp']);

interface Current {
  image: Drawable;
  size: Size;
  surface: Surface | null;
}

/** Draws one operation onto a new canvas; null when it would change nothing. */
function applyOperation(current: Current, op: Operation, limit: CanvasLimit): Current | null {
  const plan = planResize(current.size, op);
  if (isIdentityPlan(current.size, plan)) return null;
  const out = newSurface(plan.canvas, limit);
  if (plan.background === 'color') {
    out.ctx.fillStyle = op.barColor;
    out.ctx.fillRect(0, 0, plan.canvas.width, plan.canvas.height);
  } else if (plan.background === 'blur') {
    drawBlurredCover(out.ctx, current.image, current.size, plan.canvas, limit.maxArea);
  }
  drawStepped(out.ctx, current.image, plan.source, plan.dest, limit.maxArea);
  return { image: out.canvas, size: plan.canvas, surface: out };
}

/**
 * Decoded image in, encoded file out: applies the operations in order, picks the output format,
 * flattens transparency for formats without it, encodes, and makes a thumbnail. Every canvas is
 * released before returning, whatever happens.
 */
export async function runPipeline(
  input: PipelineInput,
  onProgress: (p: number) => void = () => {},
): Promise<PipelineResult> {
  const { source, info, operations, output, limit } = input;
  const notices: Notice[] = [...(input.notices ?? [])];
  if (info.animated) notices.push({ code: 'animated-first-frame' });

  let current: Current = {
    image: source,
    size: { width: source.width, height: source.height },
    surface: null,
  };
  let thumb: Surface | null = null;
  let pixelsChanged = false;
  try {
    for (const [i, op] of operations.entries()) {
      const next = applyOperation(current, op, limit);
      if (next) {
        releaseSurface(current.surface);
        current = next;
        pixelsChanged = true;
      }
      onProgress(0.2 + (0.5 * (i + 1)) / operations.length);
    }
    if (!current.surface) {
      const copy = newSurface(current.size, limit);
      copy.ctx.drawImage(current.image, 0, 0);
      current = { image: copy.canvas, size: current.size, surface: copy };
    }
    const surface = current.surface!;

    const transparentBars = operations.some(
      (op) => op.kind === 'resize' && op.fit === 'transparent-bars',
    );
    const alpha = (MAY_HAVE_ALPHA.has(info.format) || transparentBars) && hasTransparency(surface);
    const resolved = resolveOutputFormat(output.format, info.format, alpha);
    let format: OutputFormat = resolved.format;
    if (resolved.fallback) notices.push({ code: 'format-fallback', from: info.format, format });
    if (input.fast) format = alpha ? 'png' : 'jpeg';
    const flattened = !FORMATS[format].alpha && alpha;
    if (flattened) {
      flatten(surface, output.background);
      if (!input.fast) notices.push({ code: 'transparency-flattened', format });
    }
    onProgress(0.75);

    let blob = await encodeCanvas(
      surface.canvas,
      surface.ctx,
      format,
      output.quality,
      output.background,
    );
    const original = input.original;
    const kept =
      !!original &&
      keepOriginal({
        pixelsChanged,
        flattened,
        animated: info.animated,
        input: info.format,
        output: format,
        resultBytes: blob.size,
        originalBytes: original.size,
      });
    if (kept) {
      blob = original;
      notices.push({ code: 'kept-original' });
    }
    onProgress(0.95);

    let thumbnail: Blob | undefined;
    if (input.thumbnailSize > 0) {
      const t = fitWithin(current.size, {
        width: input.thumbnailSize,
        height: input.thumbnailSize,
      });
      thumb = createSurface(t.width, t.height);
      drawStepped(
        thumb.ctx,
        surface.canvas,
        { x: 0, y: 0, ...current.size },
        { x: 0, y: 0, ...t },
        limit.maxArea,
      );
      thumbnail = await encodeCanvas(
        thumb.canvas,
        thumb.ctx,
        FORMATS[format].alpha ? 'png' : 'jpeg',
        0.8,
        output.background,
      );
    }
    return {
      blob,
      width: current.size.width,
      height: current.size.height,
      format,
      notices,
      thumbnail,
      ...(kept && { keptOriginal: true }),
    };
  } finally {
    releaseSurface(current.surface);
    releaseSurface(thumb);
  }
}

/** A small upright copy of a decoded image, for the file grid. */
export async function makeThumbnail(
  source: ImageBitmap,
  size: number,
  limit: CanvasLimit,
): Promise<Blob> {
  const full = { width: source.width, height: source.height };
  const t = fitWithin(full, { width: size, height: size });
  const surface = createSurface(t.width, t.height);
  try {
    drawStepped(surface.ctx, source, { x: 0, y: 0, ...full }, { x: 0, y: 0, ...t }, limit.maxArea);
    const alpha = hasTransparency(surface);
    return await encodeCanvas(surface.canvas, surface.ctx, alpha ? 'png' : 'jpeg', 0.8, '#ffffff');
  } finally {
    releaseSurface(surface);
  }
}

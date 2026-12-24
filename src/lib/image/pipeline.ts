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
import { FORMATS, keepOriginal, resolveOutputFormat, samePicture } from './formats';
import { fitWithin, isIdentityPlan, planResize, roundSize } from './geometry';
import { ICO_MAX } from './ico';
import type { CanvasLimit } from './limits';
import { QUALITY_TRIES, SCALE_TRIES, searchTargetSize } from './target';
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

    const transparentBars = operations.some(
      (op) => op.kind === 'resize' && op.fit === 'transparent-bars',
    );
    const alpha =
      (MAY_HAVE_ALPHA.has(info.format) || transparentBars) && hasTransparency(current.surface!);
    const resolved = resolveOutputFormat(output.format, info.format, alpha, output.keepFormats);
    let format: OutputFormat = resolved.format;
    if (resolved.fallback) notices.push({ code: 'format-fallback', from: info.format, format });

    // An icon can be at most 256 × 256: anything bigger is shrunk to fit, keeping its shape.
    if (format === 'ico' && (current.size.width > ICO_MAX || current.size.height > ICO_MAX)) {
      const size = fitWithin(current.size, { width: ICO_MAX, height: ICO_MAX });
      const icon = newSurface(size, limit);
      drawStepped(
        icon.ctx,
        current.image,
        { x: 0, y: 0, ...current.size },
        { x: 0, y: 0, ...size },
        limit.maxArea,
      );
      releaseSurface(current.surface);
      current = { image: icon.canvas, size, surface: icon };
      pixelsChanged = true;
      if (!input.fast) notices.push({ code: 'ico-limited', size });
    }
    const surface = current.surface!;

    const flattened = !FORMATS[format].alpha && alpha;
    if (flattened) {
      flatten(surface, output.background);
      if (!input.fast) notices.push({ code: 'transparency-flattened', format });
    }
    // A preview is encoded quickly, but still shows the fill a format without transparency gets.
    if (input.fast) format = alpha && !flattened ? 'png' : 'jpeg';
    onProgress(0.75);

    const original = input.original;
    const change = { pixelsChanged, flattened, animated: info.animated, input: info.format };
    // The original already meets the target with the same picture: it is never shrunk to get
    // there, since the original itself is then the better result.
    const originalFits =
      !!original &&
      !!output.maxBytes &&
      original.size <= output.maxBytes &&
      samePicture({ ...change, output: format });

    const encoded = await encodeResult(
      surface,
      current.size,
      format,
      input,
      originalFits,
      onProgress,
    );
    let blob = encoded.blob;
    const size = encoded.size;
    notices.push(...encoded.notices);

    const kept =
      !!original &&
      !encoded.resized &&
      keepOriginal({
        ...change,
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
      width: size.width,
      height: size.height,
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

/** Never shrink below this longest side to reach a target size: the picture would be lost. */
const MIN_TARGET_SIDE = 64;

interface Encoded {
  blob: Blob;
  /** The result's size: smaller than the surface when it was shrunk to reach a target. */
  size: Size;
  resized: boolean;
  notices: Notice[];
}

/**
 * Encodes the finished surface. With a target size, lossy formats search for the best quality
 * that fits and shrink the image when even the lowest is too big; lossless ones are encoded once
 * and told when they can't get there. `originalFits`: the original already meets the target and
 * will be kept if nothing smaller turns up, so the image is never shrunk and no miss is reported.
 */
async function encodeResult(
  surface: Surface,
  full: Size,
  format: OutputFormat,
  { output, limit, fast }: PipelineInput,
  originalFits: boolean,
  onProgress: (p: number) => void,
): Promise<Encoded> {
  const encode = (s: Surface, quality: number) =>
    encodeCanvas(s.canvas, s.ctx, format, quality, output.background, output.optimize && !fast);
  const maxBytes = fast ? undefined : output.maxBytes;
  if (!maxBytes) {
    return { blob: await encode(surface, output.quality), size: full, resized: false, notices: [] };
  }

  if (!FORMATS[format].lossy) {
    const blob = await encode(surface, output.quality);
    const notices: Notice[] =
      blob.size <= maxBytes || originalFits
        ? []
        : [{ code: format === 'png' ? 'target-needs-lossy' : 'target-missed', bytes: maxBytes }];
    return { blob, size: full, resized: false, notices };
  }

  let tries = 0;
  const outcome = await searchTargetSize({
    maxBytes,
    minScale: originalFits ? 1 : Math.min(1, MIN_TARGET_SIDE / Math.max(full.width, full.height)),
    encode: async (quality, scale) => {
      onProgress(0.75 + 0.2 * Math.min(1, ++tries / (QUALITY_TRIES + SCALE_TRIES)));
      if (scale === 1) {
        const blob = await encode(surface, quality);
        return { result: { blob, size: full }, bytes: blob.size };
      }
      const size = roundSize(full.width * scale, full.height * scale);
      const small = newSurface(size, limit);
      try {
        drawStepped(
          small.ctx,
          surface.canvas,
          { x: 0, y: 0, ...full },
          { x: 0, y: 0, ...size },
          limit.maxArea,
        );
        const blob = await encode(small, quality);
        return { result: { blob, size }, bytes: blob.size };
      } finally {
        releaseSurface(small);
      }
    },
  });
  const { blob, size } = outcome.result;
  const resized = outcome.scale < 1;
  const notices: Notice[] = [];
  if (resized) notices.push({ code: 'resized-for-target', bytes: maxBytes, size });
  if (!outcome.met && !originalFits) notices.push({ code: 'target-missed', bytes: maxBytes });
  return { blob, size, resized, notices };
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

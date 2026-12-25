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
import { adjustPixels, adjustReach, planStrips } from './adjust';
import { encodeCanvas } from './encode';
import { ImageError } from './errors';
import { FORMATS, keepOriginal, resolveOutputFormat, samePicture } from './formats';
import {
  cropRect,
  fitWithin,
  isIdentityStep,
  isRightAngle,
  planResize,
  rotatedSize,
  roundSize,
} from './geometry';
import { ICO_MAX } from './ico';
import type { CanvasLimit } from './limits';
import { QUALITY_TRIES, SCALE_TRIES, searchTargetSize } from './target';
import { markCentres, shadowColour } from './watermark';
import type {
  AdjustOperation,
  CropOperation,
  ImageInfo,
  JobDone,
  Notice,
  Operation,
  OutputFormat,
  OutputSettings,
  ResizeOperation,
  RotateOperation,
  Size,
  WatermarkOperation,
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

function resize(current: Current, op: ResizeOperation, limit: CanvasLimit): Current {
  const plan = planResize(current.size, op);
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

/** Copies the kept part pixel for pixel. */
function crop(current: Current, op: CropOperation, limit: CanvasLimit): Current {
  const { x, y, width, height } = cropRect(current.size, op);
  const out = newSurface({ width, height }, limit);
  out.ctx.drawImage(current.image, x, y, width, height, 0, 0, width, height);
  return { image: out.canvas, size: { width, height }, surface: out };
}

/** cos and sin of a quarter turn, exactly: Math.cos(π / 2) is not quite 0. */
const QUARTERS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

/** Turns about the centre, then mirrors as seen. */
function rotate(current: Current, op: RotateOperation, limit: CanvasLimit): Current {
  const size = rotatedSize(current.size, op.degrees, op.corners);
  const out = newSurface(size, limit);
  const { ctx } = out;
  const right = isRightAngle(op.degrees);
  const turn = (((op.degrees % 360) + 360) % 360) * (Math.PI / 180);
  const [cos, sin] = right
    ? QUARTERS[Math.round(turn / (Math.PI / 2)) % 4]!
    : [Math.cos(turn), Math.sin(turn)];
  if (!right && op.corners === 'color') {
    ctx.fillStyle = op.cornerColor;
    ctx.fillRect(0, 0, size.width, size.height);
  }
  const fx = op.flipX ? -1 : 1;
  const fy = op.flipY ? -1 : 1;
  // Quarter turns and flips move whole pixels, which smoothing would only blur.
  ctx.imageSmoothingEnabled = !right;
  ctx.setTransform(fx * cos, fy * sin, -fx * sin, fy * cos, size.width / 2, size.height / 2);
  ctx.drawImage(current.image, -current.size.width / 2, -current.size.height / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  return { image: out.canvas, size, surface: out };
}

/**
 * The photo editor's changes, worked through in strips with the rows around them, so a large
 * image is never read into memory whole. Each strip's own rows go onto a new canvas.
 */
function adjust(current: Current, op: AdjustOperation, limit: CanvasLimit): Current {
  const { size } = current;
  const strips = planStrips(size.width, size.height, adjustReach(op.values, size));
  const tallest = Math.max(...strips.map((s) => s.bottom - s.top));
  const out = newSurface(size, limit);
  const strip = newSurface({ width: size.width, height: tallest }, limit);
  try {
    for (const s of strips) {
      const height = s.bottom - s.top;
      strip.ctx.clearRect(0, 0, size.width, tallest);
      strip.ctx.drawImage(current.image, 0, s.top, size.width, height, 0, 0, size.width, height);
      const pixels = strip.ctx.getImageData(0, 0, size.width, height);
      adjustPixels(pixels.data, size.width, height, op.values, size, s.top);
      out.ctx.putImageData(pixels, 0, s.top, 0, s.from - s.top, size.width, s.to - s.from);
    }
  } catch (error) {
    releaseSurface(out);
    throw error;
  } finally {
    releaseSurface(strip);
  }
  return { image: out.canvas, size, surface: out };
}

/**
 * Places the mark the page drew, once or tiled, over a copy of the image. The mark was drawn for
 * an image of `drawn.image`'s size, so it is scaled if this one turned out different.
 */
function watermark(current: Current, op: WatermarkOperation, limit: CanvasLimit): Current {
  if (!op.drawn) throw new ImageError('unknown');
  const { bitmap, image } = op.drawn;
  const { size } = current;
  const k = Math.min(size.width / image.width, size.height / image.height);
  const drawn = { width: bitmap.width * k, height: bitmap.height * k };
  const out = newSurface(size, limit);
  const { ctx } = out;
  ctx.drawImage(current.image, 0, 0);
  ctx.save();
  ctx.globalAlpha = op.mark.opacity;
  const { content, rotation } = op.mark;
  if (content.type === 'text' && content.shadow) {
    ctx.shadowColor = shadowColour(content.color);
    ctx.shadowBlur = drawn.height * 0.12;
    ctx.shadowOffsetY = drawn.height * 0.03;
  }
  const straight = rotation % 360 === 0;
  const turn = (rotation * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  for (const c of markCentres(size, drawn, op.mark)) {
    if (straight) {
      // Whole pixels, so a mark drawn at its own size stays crisp.
      const x = Math.round(c.x - drawn.width / 2);
      const y = Math.round(c.y - drawn.height / 2);
      ctx.drawImage(bitmap, x, y, drawn.width, drawn.height);
    } else {
      ctx.setTransform(cos, sin, -sin, cos, c.x, c.y);
      ctx.drawImage(bitmap, -drawn.width / 2, -drawn.height / 2, drawn.width, drawn.height);
    }
  }
  ctx.restore();
  return { image: out.canvas, size, surface: out };
}

/** Draws one operation onto a new canvas; null when it would change nothing. */
function applyOperation(current: Current, op: Operation, limit: CanvasLimit): Current | null {
  if (isIdentityStep(current.size, op)) return null;
  switch (op.kind) {
    case 'resize':
      return resize(current, op, limit);
    case 'crop':
      return crop(current, op, limit);
    case 'rotate':
      return rotate(current, op, limit);
    case 'adjust':
      return adjust(current, op, limit);
    case 'watermark':
      return watermark(current, op, limit);
  }
}

/** Steps that can make an opaque image partly transparent. */
const addsTransparency = (op: Operation) =>
  (op.kind === 'resize' && op.fit === 'transparent-bars') ||
  (op.kind === 'rotate' && op.corners === 'transparent' && !isRightAngle(op.degrees));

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

    const alpha =
      (MAY_HAVE_ALPHA.has(info.format) || operations.some(addsTransparency)) &&
      hasTransparency(current.surface!);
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
    encodeCanvas(s.canvas, s.ctx, format, quality, output.background, {
      optimize: output.optimize && !fast,
      grey: output.grey,
    });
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

import type {
  AdjustOperation,
  CornerFill,
  FitMethod,
  Operation,
  Rect,
  Size,
  WatermarkOperation,
} from './types';

export type Unit = 'px' | 'cm' | 'mm' | 'in';

/** Whole pixels, at least one. */
export const roundSize = (width: number, height: number): Size => ({
  width: Math.max(1, Math.round(width)),
  height: Math.max(1, Math.round(height)),
});

/**
 * A length in pixels. DPI only converts physical units here; it is not written into the file.
 */
export function toPixels(value: number, unit: Unit, dpi: number): number {
  const inches =
    unit === 'in' ? value : unit === 'cm' ? value / 2.54 : unit === 'mm' ? value / 25.4 : null;
  return Math.max(1, Math.round(inches === null ? value : inches * dpi));
}

/** The "dimensions" mode: an empty side follows the original ratio; no side keeps the size. */
export function dimensionsTarget(src: Size, box: { width?: number; height?: number }): Size {
  const { width, height } = box;
  if (width && height) return roundSize(width, height);
  if (width) return roundSize(width, (width * src.height) / src.width);
  if (height) return roundSize((height * src.width) / src.height, height);
  return roundSize(src.width, src.height);
}

export function percentTarget(src: Size, percent: number): Size {
  return roundSize((src.width * percent) / 100, (src.height * percent) / 100);
}

/**
 * The "aspect ratio" mode. Crop: the largest area of the ratio inside the image. Bars: the
 * smallest canvas of the ratio that contains the image. Stretch: keep the width, change the height.
 */
export function aspectTarget(src: Size, ratio: number, fit: FitMethod): Size {
  const wider = src.width / src.height > ratio;
  if (fit === 'stretch') return roundSize(src.width, src.width / ratio);
  if (fit === 'crop') {
    return wider
      ? roundSize(src.height * ratio, src.height)
      : roundSize(src.width, src.width / ratio);
  }
  return wider
    ? roundSize(src.width, src.width / ratio)
    : roundSize(src.height * ratio, src.height);
}

export interface RenderPlan {
  canvas: Size;
  /** The part of the source to draw, in source pixels. */
  source: Rect;
  /** Where it goes on the canvas. */
  dest: Rect;
  /** What fills the canvas around `dest`. */
  background: 'none' | 'color' | 'blur' | 'transparent';
}

const BACKGROUND: Record<FitMethod, RenderPlan['background']> = {
  crop: 'none',
  stretch: 'none',
  'color-bars': 'color',
  'blur-bars': 'blur',
  'transparent-bars': 'transparent',
};

/** How to draw a `src`-sized image into a `width` × `height` box with a fit method. */
export function planResize(
  src: Size,
  box: { width: number; height: number; fit: FitMethod },
): RenderPlan {
  const canvas = { width: box.width, height: box.height };
  const full = { x: 0, y: 0, width: src.width, height: src.height };
  const whole = { x: 0, y: 0, ...canvas };
  const srcRatio = src.width / src.height;
  const boxRatio = box.width / box.height;
  const background = BACKGROUND[box.fit];

  if (box.fit === 'stretch') return { canvas, source: full, dest: whole, background };

  if (box.fit === 'crop') {
    const width = srcRatio > boxRatio ? src.height * boxRatio : src.width;
    const height = srcRatio > boxRatio ? src.height : src.width / boxRatio;
    return {
      canvas,
      source: { x: (src.width - width) / 2, y: (src.height - height) / 2, width, height },
      dest: whole,
      background,
    };
  }

  const width =
    srcRatio > boxRatio ? box.width : Math.min(box.width, Math.round(box.height * srcRatio));
  const height =
    srcRatio > boxRatio ? Math.min(box.height, Math.round(box.width / srcRatio)) : box.height;
  return {
    canvas,
    source: full,
    dest: {
      x: Math.round((box.width - width) / 2),
      y: Math.round((box.height - height) / 2),
      width: Math.max(1, width),
      height: Math.max(1, height),
    },
    background,
  };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A crop given in fractions, in whole pixels of `size`: inside the image and at least 1 × 1. */
export function cropRect(size: Size, crop: Rect): Rect {
  const x = clamp(Math.round(crop.x * size.width), 0, size.width - 1);
  const y = clamp(Math.round(crop.y * size.height), 0, size.height - 1);
  return {
    x,
    y,
    width: clamp(Math.round(crop.width * size.width), 1, size.width - x),
    height: clamp(Math.round(crop.height * size.height), 1, size.height - y),
  };
}

/** The largest centred area of `ratio` (width ÷ height) inside the image; all of it for none. */
export function largestCrop(size: Size, ratio: number | null): Rect {
  if (!ratio) return { x: 0, y: 0, width: size.width, height: size.height };
  const inner = aspectTarget(size, ratio, 'crop');
  return {
    x: Math.round((size.width - inner.width) / 2),
    y: Math.round((size.height - inner.height) / 2),
    ...inner,
  };
}

/** An angle as a clockwise turn in [0, 360). */
const turnOf = (degrees: number) => ((degrees % 360) + 360) % 360;

/** True for whole quarter turns, which only swap or keep the sides. */
export function isRightAngle(degrees: number): boolean {
  return turnOf(degrees) % 90 === 0;
}

/**
 * The largest axis-aligned rectangle inside a `w` × `h` rectangle turned by an angle with these
 * |sin| and |cos|.
 */
function largestInside(w: number, h: number, sin: number, cos: number): Size {
  const wide = w >= h;
  const long = wide ? w : h;
  const short = wide ? h : w;
  if (short <= 2 * sin * cos * long || Math.abs(sin - cos) < 1e-10) {
    // Two corners touch the long sides; the other two lie on the line halfway between them.
    const half = short / 2;
    return wide
      ? { width: half / sin, height: half / cos }
      : { width: half / cos, height: half / sin };
  }
  // It touches all four sides.
  const cos2 = cos * cos - sin * sin;
  return { width: (w * cos - h * sin) / cos2, height: (h * cos - w * sin) / cos2 };
}

/**
 * The size a rotation makes. Quarter turns swap or keep the sides exactly. Other angles give the
 * turned image's bounding box, or, with the corners cut off, the largest rectangle inside it,
 * 1 px in from each side so that no pixel is only partly covered.
 */
export function rotatedSize(size: Size, degrees: number, corners: CornerFill): Size {
  const turn = turnOf(degrees);
  if (turn % 90 === 0) {
    return turn % 180 === 0
      ? { width: size.width, height: size.height }
      : { width: size.height, height: size.width };
  }
  const a = (turn * Math.PI) / 180;
  const sin = Math.abs(Math.sin(a));
  const cos = Math.abs(Math.cos(a));
  const { width: w, height: h } = size;
  if (corners !== 'crop') return roundSize(w * cos + h * sin, w * sin + h * cos);
  const inside = largestInside(w, h, sin, cos);
  const side = (v: number) => Math.max(1, Math.floor(v + 1e-6) - 2);
  return { width: side(inside.width), height: side(inside.height) };
}

/** The size one step makes from `size`. */
export function stepSize(size: Size, op: Operation): Size {
  switch (op.kind) {
    case 'resize':
      return planResize(size, op).canvas;
    case 'crop': {
      const rect = cropRect(size, op);
      return { width: rect.width, height: rect.height };
    }
    case 'rotate':
      return rotatedSize(size, op.degrees, op.corners);
    case 'adjust':
    case 'watermark':
      return size;
  }
}

/** Steps that paint over the image without changing its size. */
export const isPaintStep = (op: Operation): op is AdjustOperation | WatermarkOperation =>
  op.kind === 'adjust' || op.kind === 'watermark';

/** The size a list of operations makes from `size`. */
export function outputSize(size: Size, operations: readonly Operation[]): Size {
  return operations.reduce<Size>(stepSize, size);
}

/**
 * The same steps for an image and result `k` times the size, as previews draw them. Only resize
 * steps have sizes to scale: crops are fractions, rotations have none, and paint steps measure
 * everything against the image they get.
 */
export function scaleOperations(operations: readonly Operation[], k: number): Operation[] {
  return operations.map((op) =>
    op.kind === 'resize'
      ? {
          ...op,
          width: Math.max(1, Math.round(op.width * k)),
          height: Math.max(1, Math.round(op.height * k)),
        }
      : op,
  );
}

/**
 * The steps that draw a preview of a `size` image from a smaller `copy` of it, at most `box` on
 * its longest side. Resize steps are scaled to the preview, and a shrink brings crops and
 * rotations (which follow the copy's size) down to it, so a preview never draws more than it
 * shows. Paint steps at the end come after the shrink: a smaller image is quicker to paint.
 */
export function previewOperations(
  size: Size,
  copy: Size,
  operations: readonly Operation[],
  box: number,
): Operation[] {
  const final = outputSize(size, operations);
  const shown = fitWithin(final, { width: box, height: box });
  const steps = scaleOperations(operations, shown.width / final.width);
  let end = steps.length;
  while (end > 0 && isPaintStep(steps[end - 1]!)) end--;
  const shape = steps.slice(0, end);
  const drawn = outputSize(copy, shape);
  if (drawn.width > shown.width || drawn.height > shown.height) {
    shape.push({ kind: 'resize', ...shown, fit: 'stretch', barColor: '#ffffff' });
  }
  return [...shape, ...steps.slice(end)];
}

/** True when a step would leave the image as it is. */
export function isIdentityStep(size: Size, op: Operation): boolean {
  switch (op.kind) {
    case 'resize':
      return isIdentityPlan(size, planResize(size, op));
    case 'crop': {
      const r = cropRect(size, op);
      return r.x === 0 && r.y === 0 && r.width === size.width && r.height === size.height;
    }
    case 'rotate':
      return turnOf(op.degrees) === 0 && !op.flipX && !op.flipY;
    case 'adjust':
      return Object.values(op.values).every((value) => value === 0);
    case 'watermark':
      return (
        !(op.mark.opacity > 0) ||
        (op.mark.content.type === 'text' && op.mark.content.text.trim() === '')
      );
  }
}

/** True when a plan would draw the whole image at its own size: nothing to do. */
export function isIdentityPlan(src: Size, plan: RenderPlan): boolean {
  const { canvas, source, dest } = plan;
  const whole = (r: Rect, s: Size) =>
    r.x === 0 && r.y === 0 && r.width === s.width && r.height === s.height;
  return (
    canvas.width === src.width &&
    canvas.height === src.height &&
    whole(source, src) &&
    whole(dest, canvas)
  );
}

/**
 * Sizes to draw through when shrinking a lot: one halving at a time looks smoother than a single
 * big step. Steps over `maxArea` are skipped. Always ends with `to`.
 */
export function downscaleSteps(from: Size, to: Size, maxArea = Infinity): Size[] {
  const steps: Size[] = [];
  let current = from;
  while (current.width / 2 >= to.width && current.height / 2 >= to.height) {
    current = roundSize(current.width / 2, current.height / 2);
    if (current.width * current.height <= maxArea) steps.push(current);
  }
  const last = steps[steps.length - 1];
  if (!last || last.width !== to.width || last.height !== to.height) steps.push(to);
  return steps;
}

/** Shrinks `size` to fit inside `box`, keeping its ratio. Never enlarges. */
export function fitWithin(size: Size, box: Size): Size {
  const k = Math.min(1, box.width / size.width, box.height / size.height);
  return roundSize(size.width * k, size.height * k);
}

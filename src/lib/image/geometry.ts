import type { FitMethod, Operation, Rect, Size } from './types';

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

/** The size a list of operations makes from `size`. */
export function outputSize(size: Size, operations: readonly Operation[]): Size {
  return operations.reduce<Size>((s, op) => planResize(s, op).canvas, size);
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

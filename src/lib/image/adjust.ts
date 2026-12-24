import type { Adjustments, Size } from './types';

/**
 * The photo editor's pixel maths, on RGBA arrays. Canvas `filter` is missing in Safari, so
 * nothing here uses it. Radii follow the whole image's size, so a strip of it, or a smaller
 * preview, gets the same look.
 */

export const NO_ADJUSTMENTS: Adjustments = {
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  fade: 0,
  saturation: 0,
  vibrance: 0,
  warmth: 0,
  tint: 0,
  blur: 0,
  sharpen: 0,
  greyscale: 0,
  sepia: 0,
  vignette: 0,
};

/**
 * `v + k·v(1 − v)³`, on 0–1: lifts (k > 0) or deepens (k < 0) the dark tones most, around a
 * quarter, and keeps black and white. It never reverses two tones while −1 < k < 4.
 */
const darks = (v: number, k: number) => v + k * v * (1 - v) ** 3;

/** The same for the light tones, around three quarters: never reverses while −4 < k < 1. */
const lights = (v: number, k: number) => v + k * v ** 3 * (1 - v);

/** How far black is lifted at full fade, as a part of white. */
const FADE_LIFT = 0.24;

/**
 * Brightness, then shadows and highlights, then contrast, then fade: each channel value's new
 * value. Each step is left out at 0, so no change is exactly no change.
 */
export function toneTable(values: Adjustments): Uint8ClampedArray {
  const { brightness, contrast, highlights, shadows, fade } = values;
  // A gamma curve lightens or darkens the middle tones and keeps black and white.
  const gamma = 2 ** -brightness;
  const factor = contrast >= 0 ? 1 + contrast : 1 + 0.75 * contrast;
  // Lifting shadows and toning down highlights can go further than the other way round
  // before two tones would swap.
  const ks = shadows >= 0 ? 2.5 * shadows : 0.95 * shadows;
  const kh = highlights <= 0 ? 2.5 * highlights : 0.95 * highlights;
  const lift = 255 * FADE_LIFT * fade;
  const table = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    let x = (v / 255) ** gamma;
    if (ks !== 0) x = darks(x, ks);
    if (kh !== 0) x = lights(x, kh);
    let y = (255 * x - 127.5) * factor + 127.5;
    if (lift !== 0) y = lift + Math.min(255, Math.max(0, y)) * (1 - FADE_LIFT * fade);
    table[v] = y;
  }
  return table;
}

/** Steps of the tone table: any of them set means a table to apply. */
const hasTone = (values: Adjustments) =>
  values.brightness !== 0 ||
  values.contrast !== 0 ||
  values.highlights !== 0 ||
  values.shadows !== 0 ||
  values.fade !== 0;

type Matrix = number[];

const IDENTITY: Matrix = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** `a × b`, both 3 × 3, row by row. */
function multiply(a: Matrix, b: Matrix): Matrix {
  const out: Matrix = [];
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++)
      out.push(
        a[row * 3]! * b[col]! + a[row * 3 + 1]! * b[3 + col]! + a[row * 3 + 2]! * b[6 + col]!,
      );
  return out;
}

/** The CSS filters' matrices: saturate(s), grayscale(g) and sepia(p). */
const saturate = (s: number): Matrix => [
  0.213 + 0.787 * s,
  0.715 - 0.715 * s,
  0.072 - 0.072 * s,
  0.213 - 0.213 * s,
  0.715 + 0.285 * s,
  0.072 - 0.072 * s,
  0.213 - 0.213 * s,
  0.715 - 0.715 * s,
  0.072 + 0.928 * s,
];

const grayscale = (g: number): Matrix => {
  const t = 1 - g;
  return [
    0.2126 + 0.7874 * t,
    0.7152 - 0.7152 * t,
    0.0722 - 0.0722 * t,
    0.2126 - 0.2126 * t,
    0.7152 + 0.2848 * t,
    0.0722 - 0.0722 * t,
    0.2126 - 0.2126 * t,
    0.7152 - 0.7152 * t,
    0.0722 + 0.9278 * t,
  ];
};

const sepiaMatrix = (p: number): Matrix => {
  const t = 1 - p;
  return [
    0.393 + 0.607 * t,
    0.769 - 0.769 * t,
    0.189 - 0.189 * t,
    0.349 - 0.349 * t,
    0.686 + 0.314 * t,
    0.168 - 0.168 * t,
    0.272 - 0.272 * t,
    0.534 - 0.534 * t,
    0.131 + 0.869 * t,
  ];
};

/** Warmer: more red and less blue, as a white balance shift does. */
const warm = (w: number): Matrix => [1 + 0.15 * w, 0, 0, 0, 1, 0, 0, 0, 1 - 0.15 * w];

/** More magenta (less green, a little more red and blue), or greener: white balance's other axis. */
const tinted = (t: number): Matrix => [1 + 0.05 * t, 0, 0, 0, 1 - 0.12 * t, 0, 0, 0, 1 + 0.05 * t];

/**
 * Saturation, then warmth, then tint, then greyscale, then sepia, as one 3 × 3 matrix, row by
 * row. Steps that change nothing are left out, so no change is exactly the identity.
 */
export function colourMatrix(values: Adjustments): Matrix {
  let m = IDENTITY;
  if (values.saturation !== 0) m = multiply(saturate(1 + values.saturation), m);
  if (values.warmth !== 0) m = multiply(warm(values.warmth), m);
  if (values.tint !== 0) m = multiply(tinted(values.tint), m);
  if (values.greyscale !== 0) m = multiply(grayscale(values.greyscale), m);
  if (values.sepia !== 0) m = multiply(sepiaMatrix(values.sepia), m);
  return m;
}

/**
 * The colour changes, in place: the tone table, then vibrance, then the colour matrix. Alpha is
 * kept.
 */
export function applyColour(data: Uint8ClampedArray, values: Adjustments): void {
  const tone = hasTone(values) ? toneTable(values) : null;
  const m = colourMatrix(values);
  const mixes = m !== IDENTITY;
  const vibrance = values.vibrance;
  if (!tone && !mixes && vibrance === 0) return;
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = m as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i]!;
    let g = data[i + 1]!;
    let b = data[i + 2]!;
    if (tone) {
      r = tone[r]!;
      g = tone[g]!;
      b = tone[b]!;
    }
    if (vibrance !== 0) {
      // Away from (or towards) the pixel's own grey, by more the duller it is.
      const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const k = 1 + vibrance * (1 - (Math.max(r, g, b) - Math.min(r, g, b)) / 255);
      r = Math.min(255, Math.max(0, grey + (r - grey) * k));
      g = Math.min(255, Math.max(0, grey + (g - grey) * k));
      b = Math.min(255, Math.max(0, grey + (b - grey) * k));
    }
    if (mixes) {
      data[i] = m0 * r + m1 * g + m2 * b;
      data[i + 1] = m3 * r + m4 * g + m5 * b;
      data[i + 2] = m6 * r + m7 * g + m8 * b;
    } else {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }
  }
}

/**
 * Radii of the box blurs whose passes, one after another, come close to a Gaussian blur of
 * `sigma` ("fast almost-Gaussian" boxes). A box blur costs the same at any radius.
 */
export function boxRadii(sigma: number, passes = 3): number[] {
  if (!(sigma > 0)) return Array<number>(passes).fill(0);
  let low = Math.floor(Math.sqrt((12 * sigma * sigma) / passes + 1));
  if (low % 2 === 0) low--;
  const high = low + 2;
  const lowCount = Math.round(
    (12 * sigma * sigma - passes * low * low - 4 * passes * low - 3 * passes) / (-4 * low - 4),
  );
  return Array.from({ length: passes }, (_, i) => ((i < lowCount ? low : high) - 1) / 2);
}

/** Averages each value with `r` on either side along each row. Edges repeat outwards. */
function blurRows(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  width: number,
  height: number,
  r: number,
) {
  const inv = 1 / (2 * r + 1);
  const last = width - 1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let c = 0; c < 4; c++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) acc += src[row + Math.min(last, Math.max(0, k)) * 4 + c]!;
      for (let x = 0; x < width; x++) {
        dst[row + x * 4 + c] = acc * inv;
        acc +=
          src[row + Math.min(last, x + r + 1) * 4 + c]! - src[row + Math.max(0, x - r) * 4 + c]!;
      }
    }
  }
}

/** The same down each column, a row at a time so memory is read in order. */
function blurColumns(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  width: number,
  height: number,
  r: number,
) {
  const inv = 1 / (2 * r + 1);
  const stride = width * 4;
  const last = height - 1;
  const acc = new Float64Array(stride);
  for (let k = -r; k <= r; k++) {
    const row = Math.min(last, Math.max(0, k)) * stride;
    for (let i = 0; i < stride; i++) acc[i]! += src[row + i]!;
  }
  for (let y = 0; y < height; y++) {
    const out = y * stride;
    const add = Math.min(last, y + r + 1) * stride;
    const drop = Math.max(0, y - r) * stride;
    for (let i = 0; i < stride; i++) {
      dst[out + i] = acc[i]! * inv;
      acc[i]! += src[add + i]! - src[drop + i]!;
    }
  }
}

/** One box blur of radius `r`, along the rows and then the columns, in place. */
export function boxBlur(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  r: number,
  temp: Uint8ClampedArray = new Uint8ClampedArray(data.length),
): void {
  if (r < 1) return;
  blurRows(data, temp, width, height, r);
  blurColumns(temp, data, width, height, r);
}

/** The blur's sigma in pixels: up to 2 % of the shorter side, finer at small amounts. */
export function blurSigma(amount: number, size: Size): number {
  return 0.02 * Math.min(size.width, size.height) * amount * amount;
}

/** The sharpen's radius: a pixel or two, a little wider on large images. */
export function sharpenRadius(size: Size): number {
  return Math.max(1, Math.round(Math.min(size.width, size.height) / 1500));
}

/** At full strength, an edge's contrast grows by this much of itself. */
const SHARPEN_MAX = 1.5;

const blurPasses = (values: Adjustments, size: Size) =>
  values.blur > 0 ? boxRadii(blurSigma(values.blur, size)).filter((r) => r > 0) : [];
const sharpenPass = (values: Adjustments, size: Size) =>
  values.sharpen > 0 ? sharpenRadius(size) : 0;

/** How many rows above and below a row its result depends on. */
export function adjustReach(values: Adjustments, size: Size): number {
  return blurPasses(values, size).reduce((sum, r) => sum + r, 0) + 2 * sharpenPass(values, size);
}

function hasAlpha(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return true;
  return false;
}

function premultiply(data: Uint8ClampedArray) {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]! / 255;
    data[i] = data[i]! * a;
    data[i + 1] = data[i + 1]! * a;
    data[i + 2] = data[i + 2]! * a;
  }
}

function unpremultiply(data: Uint8ClampedArray) {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]!;
    const k = a === 0 ? 0 : 255 / a;
    data[i] = data[i]! * k;
    data[i + 1] = data[i + 1]! * k;
    data[i + 2] = data[i + 2]! * k;
  }
}

/** Where the vignette starts, as a part of the way from the middle to a corner. */
const VIGNETTE_START = 0.35;
/** How much of their brightness the corners lose at full strength. */
const VIGNETTE_MAX = 0.7;

/**
 * Darkens towards the edges, most in the corners, in an ellipse of the image's own shape. `top`
 * is the first row's place in the whole image, so a strip gets its part of the same vignette.
 */
function vignette(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number,
  size: Size,
  top: number,
) {
  const cx = size.width / 2;
  const cy = size.height / 2;
  const across = new Float64Array(width);
  for (let x = 0; x < width; x++) across[x] = ((x + 0.5 - cx) / cx) ** 2;
  for (let y = 0; y < height; y++) {
    const down = ((top + y + 0.5 - cy) / cy) ** 2;
    for (let x = 0; x < width; x++) {
      // 0 in the middle, 1 in the corners.
      const d = Math.sqrt((across[x]! + down) / 2);
      if (d <= VIGNETTE_START) continue;
      const t = Math.min(1, (d - VIGNETTE_START) / (1 - VIGNETTE_START));
      const k = 1 - VIGNETTE_MAX * amount * t * t * (3 - 2 * t);
      const i = (y * width + x) * 4;
      data[i] = data[i]! * k;
      data[i + 1] = data[i + 1]! * k;
      data[i + 2] = data[i + 2]! * k;
    }
  }
}

/**
 * Adjusts RGBA pixels in place: colour, then blur, then sharpen, then the vignette. `size` is
 * the whole image's, which sets the radii, and `top` is where these rows start in it. Pixels
 * with alpha are blurred premultiplied, so clear neighbours don't darken the edges.
 */
export function adjustPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  values: Adjustments,
  size: Size,
  top = 0,
): void {
  applyColour(data, values);
  detail(data, width, height, values, size);
  if (values.vignette > 0) vignette(data, width, height, values.vignette, size, top);
}

/** The blur and the sharpen, in place. */
function detail(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  values: Adjustments,
  size: Size,
) {
  const blur = blurPasses(values, size);
  const sharp = sharpenPass(values, size);
  if (blur.length === 0 && sharp === 0) return;
  const alpha = hasAlpha(data);
  if (alpha) premultiply(data);
  const temp = new Uint8ClampedArray(data.length);
  for (const r of blur) boxBlur(data, width, height, r, temp);
  if (sharp > 0) {
    // Unsharp mask: push each value away from a softened copy of itself.
    const soft = data.slice();
    boxBlur(soft, width, height, sharp, temp);
    boxBlur(soft, width, height, sharp, temp);
    const k = SHARPEN_MAX * values.sharpen;
    for (let i = 0; i < data.length; i++) data[i] = data[i]! + k * (data[i]! - soft[i]!);
  }
  if (alpha) unpremultiply(data);
}

/** Rows to read (`top`–`bottom`) to get the rows `from`–`to` right. */
export interface Strip {
  top: number;
  bottom: number;
  from: number;
  to: number;
}

/** About this many pixels are read at a time, so a large image never doubles in memory. */
export const STRIP_PIXELS = 2_000_000;

/**
 * Horizontal strips covering an image, each with `reach` extra rows on either side. A strip
 * keeps at least twice the reach, so the extra rows never cost more than the strip itself.
 */
export function planStrips(
  width: number,
  height: number,
  reach: number,
  maxPixels = STRIP_PIXELS,
): Strip[] {
  const rows = Math.max(1, 2 * reach, Math.floor(maxPixels / width) - 2 * reach);
  const strips: Strip[] = [];
  for (let from = 0; from < height; from += rows) {
    const to = Math.min(height, from + rows);
    strips.push({ top: Math.max(0, from - reach), bottom: Math.min(height, to + reach), from, to });
  }
  return strips;
}

import type { FormatChoice, InputFormat, OutputFormat } from './types';

export interface FormatInfo {
  mime: string;
  /** File extension without the dot. */
  ext: string;
  /** Short name for people ("JPG"). */
  label: string;
  /** Can store transparency. */
  alpha: boolean;
  /** Has a quality setting. */
  lossy: boolean;
}

export const FORMATS: Record<OutputFormat, FormatInfo> = {
  jpeg: { mime: 'image/jpeg', ext: 'jpg', label: 'JPG', alpha: false, lossy: true },
  png: { mime: 'image/png', ext: 'png', label: 'PNG', alpha: true, lossy: false },
  webp: { mime: 'image/webp', ext: 'webp', label: 'WebP', alpha: true, lossy: true },
  avif: { mime: 'image/avif', ext: 'avif', label: 'AVIF', alpha: true, lossy: true },
  gif: { mime: 'image/gif', ext: 'gif', label: 'GIF', alpha: true, lossy: false },
  bmp: { mime: 'image/bmp', ext: 'bmp', label: 'BMP', alpha: false, lossy: false },
  ico: { mime: 'image/x-icon', ext: 'ico', label: 'ICO', alpha: true, lossy: false },
};

export const INPUT_LABELS: Record<InputFormat, string> = {
  jpeg: 'JPG',
  png: 'PNG',
  webp: 'WebP',
  avif: 'AVIF',
  gif: 'GIF',
  bmp: 'BMP',
  svg: 'SVG',
  heic: 'HEIC',
};

/** The formats this build can write: AVIF through WASM, GIF and ICO through our own encoders. */
export const WRITABLE: ReadonlySet<OutputFormat> = new Set<OutputFormat>([
  'jpeg',
  'png',
  'webp',
  'avif',
  'gif',
  'bmp',
  'ico',
]);

/** The writable formats, in the order people look for them. */
export const FORMAT_ORDER: readonly OutputFormat[] = [
  'jpeg',
  'png',
  'webp',
  'avif',
  'gif',
  'bmp',
  'ico',
];

const asOutput = (input: InputFormat): OutputFormat | null =>
  input === 'svg' || input === 'heic' ? null : input;

/**
 * The format a result is saved in. "Original" keeps the input's format when it can be written
 * and the tool allows it (`keep`, all writable formats by default); otherwise GIF and SVG become
 * PNG, and photo formats become JPG (PNG when the image has transparency). `fallback` says the
 * user must be told.
 */
export function resolveOutputFormat(
  choice: FormatChoice,
  input: InputFormat,
  hasAlpha: boolean,
  keep?: readonly OutputFormat[],
): { format: OutputFormat; fallback: boolean } {
  if (choice !== 'original') return { format: choice, fallback: false };
  const same = asOutput(input);
  if (same && WRITABLE.has(same) && (!keep || keep.includes(same))) {
    return { format: same, fallback: false };
  }
  if (input === 'gif' || input === 'svg') return { format: 'png', fallback: true };
  return { format: hasAlpha ? 'png' : 'jpeg', fallback: true };
}

/** True when every result would keep transparency (for "transparent bars"). */
export function canHoldTransparency(choice: FormatChoice, inputs: readonly InputFormat[]): boolean {
  if (choice !== 'original') return FORMATS[choice].alpha;
  if (inputs.length === 0) return false;
  return inputs.every(
    (input) => FORMATS[resolveOutputFormat('original', input, true).format].alpha,
  );
}

/** `#rgb` or `#rrggbb` to [r, g, b]; anything else is white. */
export function parseHexColor(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [255, 255, 255];
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

export interface PictureChange {
  pixelsChanged: boolean;
  flattened: boolean;
  /** Only the first frame of an animation is used, so the original shows more. */
  animated: boolean;
  input: InputFormat;
  output: OutputFormat;
}

/** The result shows the original's picture in the original's format: the original could stand in. */
export function samePicture(r: PictureChange): boolean {
  return !r.pixelsChanged && !r.flattened && !r.animated && asOutput(r.input) === r.output;
}

/**
 * "Already optimised": the result shows the same picture in the same format as the original but
 * is no smaller, so the original file is the better result.
 */
export function keepOriginal(
  r: PictureChange & { resultBytes: number; originalBytes: number },
): boolean {
  return samePicture(r) && r.resultBytes >= r.originalBytes;
}

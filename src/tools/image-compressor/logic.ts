import { resolveOutputFormat } from '@/lib/image/formats';
import type { InputFormat, Operation, OutputFormat, OutputSettings } from '@/lib/image/types';
import { imageCount } from '@/lib/image/words';

export type CompressMode = 'quality' | 'size';

/** The sizes people are asked for most, in KB. */
export const TARGET_PRESETS = [20, 50, 100, 200] as const;
export type TargetPreset = (typeof TARGET_PRESETS)[number];

export type CompressFormat = 'original' | 'jpeg' | 'webp' | 'avif' | 'png';

export interface CompressSettings {
  mode: CompressMode;
  /** 1–100, in quality mode. */
  quality: number;
  /** In file size mode: a preset size in KB, or the custom one. */
  target: TargetPreset | 'custom';
  /** KB, where 1 KB is 1,000 bytes. */
  customKb: number | '';
  format: CompressFormat;
  /** What transparency is filled with when saving as JPG. */
  background: string;
}

export const DEFAULT_COMPRESS_SETTINGS: CompressSettings = {
  mode: 'quality',
  quality: 75,
  target: 100,
  customKb: 500,
  format: 'original',
  background: '#ffffff',
};

export const MIN_TARGET_KB = 5;
export const MAX_TARGET_KB = 50_000;

/** "Same as original" keeps these; GIF and SVG become PNG, and BMP and HEIC become JPG. */
export const COMPRESS_KEEPS: readonly OutputFormat[] = ['jpeg', 'png', 'webp', 'avif'];

const n = (value: number) => value.toLocaleString('en-US');

/**
 * The target as a maximum in bytes (1 KB = 1,000 bytes, so it also passes forms that count
 * 1,024), or null in quality mode or when no size is entered.
 */
export function targetBytes(s: CompressSettings): number | null {
  if (s.mode !== 'size') return null;
  const kb = s.target === 'custom' ? s.customKb : s.target;
  if (kb === '' || !Number.isFinite(kb) || kb <= 0) return null;
  // Fractions of a byte round down, so the target stays a maximum. The tiny nudge undoes
  // floating-point error: 1.005 × 1,000 is 1,004.999….
  return Math.max(1, Math.floor(kb * 1000 + 1e-6));
}

export interface CompressJob {
  operations: Operation[];
  output: OutputSettings;
  suffix: string;
}

export function buildCompressJob(s: CompressSettings): CompressJob {
  const maxBytes = targetBytes(s);
  return {
    operations: [],
    output: {
      format: s.format,
      quality: s.quality / 100,
      background: s.background,
      optimize: true,
      keepFormats: COMPRESS_KEEPS,
      ...(maxBytes !== null && { maxBytes }),
    },
    suffix: '-compressed',
  };
}

/** What is wrong with the settings, in plain words, or null. */
export function validateCompress(s: CompressSettings): string | null {
  if (s.mode === 'quality' && !(s.quality >= 1 && s.quality <= 100)) {
    return 'Choose a quality from 1 to 100.';
  }
  if (s.mode === 'size' && s.target === 'custom') {
    const kb = s.customKb;
    if (kb === '' || !(kb >= MIN_TARGET_KB && kb <= MAX_TARGET_KB)) {
      return `Enter a size from ${n(MIN_TARGET_KB)} to ${n(MAX_TARGET_KB)} KB.`;
    }
  }
  return null;
}

/**
 * Some results will be PNG, which is compressed without losing detail, so quality doesn't apply
 * to them. `inputs` are the formats of the files added.
 */
export function writesPng(format: CompressFormat, inputs: readonly InputFormat[]): boolean {
  if (format !== 'original') return format === 'png';
  return inputs.some(
    (input) => resolveOutputFormat('original', input, false, COMPRESS_KEEPS).format === 'png',
  );
}

/** PNG stays lossless, so with a target size some results may stay too big: worth saying first. */
export function pngMayMissTarget(s: CompressSettings, inputs: readonly InputFormat[]): boolean {
  return s.mode === 'size' && writesPng(s.format, inputs);
}

/** The main button: "Compress 12 images". */
export function actionLabel(count: number): string {
  return `Compress ${imageCount(count)}`;
}

/** While working: "Compressing 12 images…". */
export function busyLabel(count: number): string {
  return `Compressing ${imageCount(count)}…`;
}

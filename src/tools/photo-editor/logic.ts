import type { AdjustOperation, Adjustments, FormatChoice, OutputSettings } from '@/lib/image/types';
import { imageCount } from '@/lib/image/words';

export type Effect = 'none' | 'greyscale' | 'sepia';

export interface EditSettings {
  /** −100 to 100. */
  brightness: number;
  /** −100 to 100. */
  contrast: number;
  /** −100 to 100. */
  saturation: number;
  /** −100 (cooler) to 100 (warmer). */
  warmth: number;
  /** 0 to 100. */
  sharpen: number;
  /** 0 to 100. */
  blur: number;
  effect: Effect;
  format: FormatChoice;
  /** 1–100. */
  quality: number;
  /** What transparency is filled with in formats without it. */
  background: string;
}

/** Nothing changes until the visitor moves a slider or picks an effect. */
export const DEFAULT_EDIT_SETTINGS: EditSettings = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  sharpen: 0,
  blur: 0,
  effect: 'none',
  format: 'original',
  quality: 90,
  background: '#ffffff',
};

const SLIDERS = ['brightness', 'contrast', 'saturation', 'warmth', 'sharpen', 'blur'] as const;

/** The engine's values: −1 to 1, or 0 to 1. */
export function toAdjustments(s: EditSettings): Adjustments {
  return {
    brightness: s.brightness / 100,
    contrast: s.contrast / 100,
    saturation: s.saturation / 100,
    warmth: s.warmth / 100,
    blur: s.blur / 100,
    sharpen: s.sharpen / 100,
    greyscale: s.effect === 'greyscale' ? 1 : 0,
    sepia: s.effect === 'sepia' ? 1 : 0,
  };
}

/** True when the settings would leave every pixel as it is. */
export const isUnchanged = (s: EditSettings) =>
  s.effect === 'none' && SLIDERS.every((key) => s[key] === 0);

export function buildEditJob(s: EditSettings): {
  operations: AdjustOperation[];
  output: OutputSettings;
  suffix: string;
} {
  return {
    operations: [{ kind: 'adjust', values: toAdjustments(s) }],
    output: { format: s.format, quality: s.quality / 100, background: s.background },
    suffix: '-edited',
  };
}

/** What to do before there is anything to save, or null. */
export function missingEdit(s: EditSettings): string | null {
  return isUnchanged(s) ? 'Move a slider or choose an effect to change your images.' : null;
}

/** Back to no change, keeping the output settings. */
export function resetAdjustments(s: EditSettings): EditSettings {
  return {
    ...DEFAULT_EDIT_SETTINGS,
    format: s.format,
    quality: s.quality,
    background: s.background,
  };
}

/** The main button: "Apply edits to 12 images". */
export function actionLabel(count: number): string {
  return `Apply edits to ${imageCount(count)}`;
}

/** While working: "Editing 12 images…". */
export function busyLabel(count: number): string {
  return `Editing ${imageCount(count)}…`;
}

/** A slider's value with its sign: "+20", "−20" or "0". */
export function signed(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return '0';
}

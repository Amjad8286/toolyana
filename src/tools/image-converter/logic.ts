import { FORMATS, FORMAT_ORDER } from '@/lib/image/formats';
import type { Operation, OutputFormat, OutputSettings } from '@/lib/image/types';
import { imageCount } from '@/lib/image/words';

export interface ConvertSettings {
  format: OutputFormat;
  /** 1–100, for JPG, WebP and AVIF. */
  quality: number;
  /** What transparency is filled with in JPG and BMP. */
  background: string;
}

export const DEFAULT_CONVERT_SETTINGS: ConvertSettings = {
  format: 'jpeg',
  quality: 90,
  background: '#ffffff',
};

/** The formats to convert to, most asked-for first. */
export const CONVERT_FORMATS: readonly OutputFormat[] = FORMAT_ORDER;

export interface ConvertJob {
  operations: Operation[];
  output: OutputSettings;
  suffix: string;
}

/** Same picture, new format: the name keeps its stem and gets the new extension. */
export function buildConvertJob(s: ConvertSettings): ConvertJob {
  return {
    operations: [],
    output: { format: s.format, quality: s.quality / 100, background: s.background },
    suffix: '',
  };
}

/** What is wrong with the settings, in plain words, or null. */
export function validateConvert(s: ConvertSettings): string | null {
  if (FORMATS[s.format].lossy && !(s.quality >= 1 && s.quality <= 100)) {
    return 'Choose a quality from 1 to 100.';
  }
  return null;
}

/** The main button: "Convert 12 images to WebP". */
export function actionLabel(count: number, s: ConvertSettings): string {
  return `Convert ${imageCount(count)} to ${FORMATS[s.format].label}`;
}

/** While working: "Converting 12 images to WebP…". */
export function busyLabel(count: number, s: ConvertSettings): string {
  return `Converting ${imageCount(count)} to ${FORMATS[s.format].label}…`;
}

export type ResizeMode = 'pixels' | 'percent';
export type OutputFormat = 'image/jpeg' | 'image/png' | 'image/webp';

export interface Size {
  width: number;
  height: number;
}

export const MAX_DIMENSION = 12_000;

/** Fill in the missing side from the aspect ratio. */
export function fitAspect(original: Size, target: Partial<Size>): Size {
  const ratio = original.width / original.height;
  if (target.width && !target.height) {
    return { width: target.width, height: Math.max(1, Math.round(target.width / ratio)) };
  }
  if (target.height && !target.width) {
    return { width: Math.max(1, Math.round(target.height * ratio)), height: target.height };
  }
  return { width: target.width ?? original.width, height: target.height ?? original.height };
}

export function scaleByPercent(original: Size, percent: number): Size {
  const f = Math.max(1, percent) / 100;
  return {
    width: Math.max(1, Math.round(original.width * f)),
    height: Math.max(1, Math.round(original.height * f)),
  };
}

export function clampSize(size: Size): Size {
  return {
    width: Math.min(MAX_DIMENSION, Math.max(1, Math.round(size.width))),
    height: Math.min(MAX_DIMENSION, Math.max(1, Math.round(size.height))),
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function outputFileName(original: string, size: Size, format: OutputFormat): string {
  const base = original.replace(/\.[^.]+$/, '') || 'image';
  const ext = format === 'image/jpeg' ? 'jpg' : format.split('/')[1];
  return `${base}-${size.width}x${size.height}.${ext}`;
}

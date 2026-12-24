import type { Size } from './types';

export const MB = 1024 * 1024;

/** Every limit the image tools apply, in one place. */
export const LIMITS = {
  /** Files above this are refused with a clear message. */
  maxFileBytes: 50 * MB,
  /** Above this many files, warn that the browser may slow down. */
  warnFileCount: 100,
  /** Above this total size, warn as well. */
  warnTotalBytes: 500 * MB,
  /** Longest side of the grid thumbnails, in pixels. */
  thumbnailSize: 320,
  /** Longest side of the live preview, in pixels. */
  previewSize: 1200,
} as const;

export interface BatchCheck {
  /** Indexes of files over `maxFileBytes`. */
  oversized: number[];
  totalBytes: number;
  manyFiles: boolean;
  manyBytes: boolean;
}

export function checkBatch(files: readonly { size: number }[]): BatchCheck {
  const oversized: number[] = [];
  let totalBytes = 0;
  files.forEach((f, i) => {
    totalBytes += f.size;
    if (f.size > LIMITS.maxFileBytes) oversized.push(i);
  });
  return {
    oversized,
    totalBytes,
    manyFiles: files.length > LIMITS.warnFileCount,
    manyBytes: totalBytes > LIMITS.warnTotalBytes,
  };
}

export interface CanvasLimit {
  /** Longest side a canvas may have. */
  maxSide: number;
  /** Most pixels this device is expected to allow. */
  maxArea: number;
  /** What to suggest when a canvas fails anyway (older iOS allows only 16.7 million pixels). */
  fallbackArea: number;
}

/**
 * Canvas size limits. Going over them on iOS gives a blank image with no error, so every canvas
 * is checked against these first, and probed before it is used (see canvas.ts).
 */
export function canvasLimitFor(env: { ios: boolean; mobile: boolean }): CanvasLimit {
  if (env.ios || env.mobile)
    return { maxSide: 16_384, maxArea: 67_108_864, fallbackArea: 16_777_216 };
  return { maxSide: 16_384, maxArea: 268_435_456, fallbackArea: 67_108_864 };
}

/** The largest size of the same ratio inside `maxSide` and `area`. */
export function largestFitting(size: Size, maxSide: number, area: number): Size {
  const k = Math.min(
    1,
    maxSide / size.width,
    maxSide / size.height,
    Math.sqrt(area / (size.width * size.height)),
  );
  let width = Math.max(1, Math.floor(size.width * k + 1e-6));
  let height = Math.max(1, Math.floor(size.height * k + 1e-6));
  while (width * height > area && width > 1 && height > 1) {
    width -= 1;
    height = Math.max(1, Math.floor((width * size.height) / size.width));
  }
  return { width, height };
}

export function checkCanvasSize(
  size: Size,
  limit: CanvasLimit,
): { ok: true } | { ok: false; suggestion: Size } {
  const fits =
    size.width <= limit.maxSide &&
    size.height <= limit.maxSide &&
    size.width * size.height <= limit.maxArea;
  return fits
    ? { ok: true }
    : { ok: false, suggestion: largestFitting(size, limit.maxSide, limit.maxArea) };
}

export interface DeviceEnv {
  ios: boolean;
  mobile: boolean;
  hardwareConcurrency?: number;
  /** GB, rounded down by the browser (Chromium only). */
  deviceMemory?: number;
}

/** What the engine needs to know about the device, from `navigator`. */
export function deviceEnvFrom(nav: {
  userAgent: string;
  maxTouchPoints?: number;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  userAgentData?: { mobile?: boolean };
}): DeviceEnv {
  const ua = nav.userAgent;
  // iPadOS asks for desktop sites with a Mac user agent; only touch gives it away.
  const ios =
    /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1);
  const mobile = ios || nav.userAgentData?.mobile === true || /Android|Mobi/i.test(ua);
  const env: DeviceEnv = { ios, mobile };
  if (nav.hardwareConcurrency) env.hardwareConcurrency = nav.hardwareConcurrency;
  if (nav.deviceMemory) env.deviceMemory = nav.deviceMemory;
  return env;
}

/** Jobs at once: one fewer than the cores, 1 to 4, and only 1 on phones or low-memory devices. */
export function concurrencyFor(env: Omit<DeviceEnv, 'ios'>): number {
  if (env.mobile || (env.deviceMemory !== undefined && env.deviceMemory <= 4)) return 1;
  return Math.max(1, Math.min(4, (env.hardwareConcurrency ?? 2) - 1));
}

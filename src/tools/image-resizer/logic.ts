import {
  aspectTarget,
  dimensionsTarget,
  percentTarget,
  toPixels,
  type Unit,
} from '@/lib/image/geometry';
import {
  ASPECT_RATIOS,
  DEVICE_WIDTHS,
  SOCIAL_PRESETS,
  type AspectRatioId,
  type DeviceId,
  type SocialPresetId,
} from '@/lib/image/presets';
import type {
  FitMethod,
  FormatChoice,
  Notice,
  OutputSettings,
  ResizeOperation,
  Size,
} from '@/lib/image/types';

export type ResizeMode = 'dimensions' | 'percent' | 'aspect' | 'device' | 'social';

export interface ResizeSettings {
  mode: ResizeMode;
  /** Dimensions mode: an empty side follows the original ratio. */
  width: number | '';
  height: number | '';
  unit: Unit;
  /** Converts cm, mm and inches to pixels. It is not written into the file. */
  dpi: number | '';
  percent: number | '';
  aspect: AspectRatioId;
  device: DeviceId;
  social: SocialPresetId;
  /** How the image meets a new shape (both sides set, aspect ratio and social modes). */
  fit: FitMethod;
  barColor: string;
  /** Keep images that are already smaller than a one-sided size or a device width. */
  noEnlarge: boolean;
  format: FormatChoice;
  /** 1–100. */
  quality: number;
  /** What transparency is filled with in formats without it. */
  background: string;
}

export const DEFAULT_RESIZE_SETTINGS: ResizeSettings = {
  mode: 'dimensions',
  width: 1920,
  height: '',
  unit: 'px',
  dpi: 300,
  percent: 50,
  aspect: '1:1',
  device: 'desktop',
  social: 'instagram-post',
  fit: 'crop',
  barColor: '#ffffff',
  noEnlarge: true,
  format: 'original',
  quality: 85,
  background: '#ffffff',
};

/** The largest side any browser here can draw (see canvasLimitFor). */
export const MAX_SIDE = 16_384;
const MAX_DPI = 2_400;

export interface ResizeTarget {
  size: Size;
  fit: FitMethod;
  /** The image was kept at its size because it is already smaller. */
  notEnlarged: boolean;
}

const side = (value: number | '', s: ResizeSettings) =>
  value === '' || value <= 0 ? undefined : toPixels(value, s.unit, s.dpi === '' ? 0 : s.dpi);

/** One-sided sizes keep the ratio, so they stretch nothing; smaller images may be left alone. */
function keepRatio(src: Size, size: Size, noEnlarge: boolean): ResizeTarget {
  if (noEnlarge && (size.width > src.width || size.height > src.height)) {
    return { size: src, fit: 'stretch', notEnlarged: true };
  }
  return { size, fit: 'stretch', notEnlarged: false };
}

/** The size one image gets from the settings, and how it is fitted. */
export function resizeTarget(src: Size, s: ResizeSettings): ResizeTarget {
  switch (s.mode) {
    case 'dimensions': {
      const width = side(s.width, s);
      const height = side(s.height, s);
      if (width && height) return { size: { width, height }, fit: s.fit, notEnlarged: false };
      return keepRatio(src, dimensionsTarget(src, { width, height }), s.noEnlarge);
    }
    case 'percent':
      return {
        size: percentTarget(src, s.percent === '' ? 100 : s.percent),
        fit: 'stretch',
        notEnlarged: false,
      };
    case 'aspect': {
      const ratio = ASPECT_RATIOS.find((a) => a.id === s.aspect)?.ratio ?? 1;
      return { size: aspectTarget(src, ratio, s.fit), fit: s.fit, notEnlarged: false };
    }
    case 'device': {
      const width = DEVICE_WIDTHS.find((d) => d.id === s.device)?.width ?? src.width;
      return keepRatio(src, dimensionsTarget(src, { width }), s.noEnlarge);
    }
    case 'social': {
      const preset = SOCIAL_PRESETS.find((p) => p.id === s.social) ?? SOCIAL_PRESETS[0];
      return {
        size: { width: preset.width, height: preset.height },
        fit: s.fit,
        notEnlarged: false,
      };
    }
  }
}

/** Whether the fit method matters: only when the new shape can differ from the image's. */
export function fitApplies(s: ResizeSettings): boolean {
  if (s.mode === 'aspect' || s.mode === 'social') return true;
  return (
    s.mode === 'dimensions' && side(s.width, s) !== undefined && side(s.height, s) !== undefined
  );
}

/** Whether "don't enlarge" matters for these settings. */
export function noEnlargeApplies(s: ResizeSettings): boolean {
  return s.mode === 'device' || (s.mode === 'dimensions' && !fitApplies(s));
}

export interface ResizeJob {
  operations: ResizeOperation[];
  output: OutputSettings;
  suffix: string;
  notices: Notice[];
}

export function buildResizeJob(src: Size, s: ResizeSettings): ResizeJob {
  const t = resizeTarget(src, s);
  return {
    operations: [
      {
        kind: 'resize',
        width: t.size.width,
        height: t.size.height,
        fit: t.fit,
        barColor: s.barColor,
      },
    ],
    output: { format: s.format, quality: s.quality / 100, background: s.background },
    suffix: `-${t.size.width}x${t.size.height}`,
    notices: t.notEnlarged ? [{ code: 'not-enlarged' }] : [],
  };
}

const n = (value: number) => value.toLocaleString('en-US');

/** What is wrong with the settings, in plain words, or null. */
export function validateResize(s: ResizeSettings): string | null {
  switch (s.mode) {
    case 'dimensions': {
      if (s.width === '' && s.height === '') return 'Enter a width, a height or both.';
      if ((s.width !== '' && s.width <= 0) || (s.height !== '' && s.height <= 0))
        return 'Sizes must be more than 0.';
      if (s.unit !== 'px' && !(s.dpi !== '' && s.dpi >= 1 && s.dpi <= MAX_DPI))
        return `Enter a DPI from 1 to ${n(MAX_DPI)}.`;
      const sides = [side(s.width, s), side(s.height, s)];
      if (sides.some((v) => v !== undefined && v > MAX_SIDE))
        return `Use ${n(MAX_SIDE)} px or less for each side.`;
      return null;
    }
    case 'percent':
      return s.percent !== '' && s.percent >= 1 && s.percent <= 400
        ? null
        : 'Use a percentage from 1 to 400.';
    default:
      return null;
  }
}

const images = (count: number) => `${n(count)} ${count === 1 ? 'image' : 'images'}`;

/** The main button: "Resize 12 images". */
export function actionLabel(count: number): string {
  return `Resize ${images(count)}`;
}

/** While working: "Resizing 12 images…". */
export function busyLabel(count: number): string {
  return `Resizing ${images(count)}…`;
}

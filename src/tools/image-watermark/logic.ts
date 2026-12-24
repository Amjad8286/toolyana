import type {
  FormatChoice,
  LogoFile,
  OutputSettings,
  TextContent,
  WatermarkFont,
  WatermarkOperation,
  WatermarkPosition,
} from '@/lib/image/types';
import { imageCount } from '@/lib/image/words';

/** The visitor's logo, with what the panel shows of it. */
export interface WatermarkLogo extends LogoFile {
  name: string;
  /** A small PNG of it, as a data URL, so nothing needs revoking. */
  thumb: string;
}

export interface WatermarkSettings {
  type: 'text' | 'logo';
  text: string;
  font: WatermarkFont;
  bold: boolean;
  color: string;
  shadow: boolean;
  logo: WatermarkLogo | null;
  position: WatermarkPosition;
  tiled: boolean;
  /** 10–100 (%). */
  opacity: number;
  /** 1–20: the font size, as a % of the image's shorter side. */
  textSize: number;
  /** 5–100: the logo's longer side, as a % of the image's shorter side. */
  logoSize: number;
  /** −90 to 90 degrees, clockwise. */
  rotation: number;
  /** 0–20: the space from the edges, as a % of the shorter side. */
  margin: number;
  /** 0–50: the space between tiled copies, as a % of the shorter side. */
  spacing: number;
  format: FormatChoice;
  /** 1–100. */
  quality: number;
  /** What transparency is filled with in formats without it. */
  background: string;
}

/** White, bold text with a soft shadow shows on most photos; the visitor types the words. */
export const DEFAULT_WATERMARK_SETTINGS: WatermarkSettings = {
  type: 'text',
  text: '',
  font: 'sans-serif',
  bold: true,
  color: '#ffffff',
  shadow: true,
  logo: null,
  position: 'bottom-right',
  tiled: false,
  opacity: 60,
  textSize: 5,
  logoSize: 20,
  rotation: 0,
  margin: 3,
  spacing: 8,
  format: 'original',
  quality: 90,
  background: '#ffffff',
};

export const MAX_TEXT = 100;

/** What to choose before there is a watermark to add, or null. */
export function missingWatermark(s: WatermarkSettings): string | null {
  if (s.type === 'logo') return s.logo ? null : 'Choose a logo image.';
  return s.text.trim() ? null : 'Type the text for your watermark.';
}

function contentOf(s: WatermarkSettings): TextContent | { type: 'logo'; logo: LogoFile } {
  if (s.type === 'logo' && s.logo) {
    const { id, file, info, width, height } = s.logo;
    return { type: 'logo', logo: { id, file, info, width, height } };
  }
  return {
    type: 'text',
    text: s.text,
    font: s.font,
    bold: s.bold,
    color: s.color,
    shadow: s.shadow,
  };
}

/** One watermark step, or none while there is nothing to draw: the preview then shows the image. */
export function buildWatermarkJob(s: WatermarkSettings): {
  operations: WatermarkOperation[];
  output: OutputSettings;
  suffix: string;
} {
  const output = { format: s.format, quality: s.quality / 100, background: s.background };
  if (missingWatermark(s)) return { operations: [], output, suffix: '-watermarked' };
  const operations: WatermarkOperation[] = [
    {
      kind: 'watermark',
      mark: {
        content: contentOf(s),
        position: s.position,
        tiled: s.tiled,
        opacity: s.opacity / 100,
        size: (s.type === 'logo' ? s.logoSize : s.textSize) / 100,
        rotation: s.rotation,
        margin: (s.tiled ? s.spacing : s.margin) / 100,
      },
    },
  ];
  return { operations, output, suffix: '-watermarked' };
}

/** The nine places, row by row, as the grid shows them. */
export const POSITIONS: readonly { value: WatermarkPosition; label: string }[] = [
  { value: 'top-left', label: 'Top left' },
  { value: 'top', label: 'Top' },
  { value: 'top-right', label: 'Top right' },
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Centre' },
  { value: 'right', label: 'Right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'bottom-right', label: 'Bottom right' },
];

export const positionLabel = (position: WatermarkPosition) =>
  POSITIONS.find((p) => p.value === position)!.label;

const MOVES: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

/** Where a key moves the choice in the 3 × 3 grid, or null for keys that don't move it. */
export function movePosition(position: WatermarkPosition, key: string): WatermarkPosition | null {
  if (key === 'Home') return POSITIONS[0]!.value;
  if (key === 'End') return POSITIONS[POSITIONS.length - 1]!.value;
  const move = MOVES[key];
  if (!move) return null;
  const at = POSITIONS.findIndex((p) => p.value === position);
  const clamp = (v: number) => Math.min(2, Math.max(0, v));
  const col = clamp((at % 3) + move[0]);
  const row = clamp(Math.floor(at / 3) + move[1]);
  return POSITIONS[row * 3 + col]!.value;
}

/** The main button: "Watermark 12 images". */
export function actionLabel(count: number): string {
  return `Watermark ${imageCount(count)}`;
}

/** While working: "Watermarking 12 images…". */
export function busyLabel(count: number): string {
  return `Watermarking ${imageCount(count)}…`;
}

/** The tilt in words: "30° right". */
export function tiltLabel(degrees: number): string {
  if (degrees === 0) return '0°';
  return `${Math.abs(degrees)}° ${degrees > 0 ? 'right' : 'left'}`;
}

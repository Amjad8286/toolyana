import type { CornerFill, FormatChoice, OutputSettings, RotateOperation } from '@/lib/image/types';
import { imageCount } from '@/lib/image/words';

export interface RotateSettings {
  /** Quarter turns clockwise, 0–3. */
  turns: number;
  /** A free angle on top, from −45 to 45 degrees, clockwise. */
  angle: number;
  /** Mirror left to right, as seen after turning. */
  flipX: boolean;
  /** Mirror top to bottom, as seen after turning. */
  flipY: boolean;
  /** What a free angle does with the corners it leaves. */
  corners: CornerFill;
  cornerColor: string;
  format: FormatChoice;
  /** 1–100. */
  quality: number;
  /** What transparency is filled with in formats without it. */
  background: string;
}

/** A first visit turns photos the most common way: a quarter to the right. */
export const DEFAULT_ROTATE_SETTINGS: RotateSettings = {
  turns: 1,
  angle: 0,
  flipX: false,
  flipY: false,
  corners: 'crop',
  cornerColor: '#ffffff',
  format: 'original',
  quality: 90,
  background: '#ffffff',
};

export const MAX_ANGLE = 45;

/** A quarter turn left (−1) or right (1), all the way round. */
export const turn = (turns: number, by: 1 | -1) => (((turns + by) % 4) + 4) % 4;

/** The whole rotation, clockwise. */
export const totalDegrees = (s: RotateSettings) => s.turns * 90 + s.angle;

const turns = (s: RotateSettings) => s.turns % 4 !== 0 || s.angle !== 0;

export function buildRotateJob(s: RotateSettings): {
  operations: RotateOperation[];
  output: OutputSettings;
  suffix: string;
} {
  return {
    operations: [
      {
        kind: 'rotate',
        degrees: totalDegrees(s),
        flipX: s.flipX,
        flipY: s.flipY,
        corners: s.corners,
        cornerColor: s.cornerColor,
      },
    ],
    output: { format: s.format, quality: s.quality / 100, background: s.background },
    suffix: turns(s) ? '-rotated' : '-flipped',
  };
}

/** What is wrong with the settings, in plain words, or null. */
export function validateRotate(s: RotateSettings): string | null {
  if (!(Math.abs(s.angle) <= MAX_ANGLE)) return 'Use an angle from −45° to 45°.';
  if (!turns(s) && !s.flipX && !s.flipY) return 'Choose a turn, an angle or a flip.';
  return null;
}

/** The main button: "Rotate 12 images", or "Flip 12 images" when nothing turns. */
export function actionLabel(count: number, s: RotateSettings): string {
  return `${turns(s) ? 'Rotate' : 'Flip'} ${imageCount(count)}`;
}

/** While working: "Rotating 12 images…". */
export function busyLabel(count: number, s: RotateSettings): string {
  return `${turns(s) ? 'Rotating' : 'Flipping'} ${imageCount(count)}…`;
}

/** The quarter turns in words: "90° right". */
export function turnLabel(turns: number): string {
  return ['Not turned', '90° right', '180°', '90° left'][((turns % 4) + 4) % 4]!;
}

/** The free angle in words: "2.5° right". */
export function angleLabel(angle: number): string {
  if (angle === 0) return '0°';
  return `${Math.abs(angle).toLocaleString('en-US')}° ${angle > 0 ? 'right' : 'left'}`;
}

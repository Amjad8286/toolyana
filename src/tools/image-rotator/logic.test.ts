import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROTATE_SETTINGS,
  actionLabel,
  angleLabel,
  buildRotateJob,
  busyLabel,
  totalDegrees,
  turn,
  turnLabel,
  validateRotate,
  type RotateSettings,
} from './logic';

const settings = (over: Partial<RotateSettings> = {}): RotateSettings => ({
  ...DEFAULT_ROTATE_SETTINGS,
  ...over,
});

describe('buildRotateJob', () => {
  it('turns 90° right by default, keeping the format, with the corners cut off', () => {
    expect(buildRotateJob(DEFAULT_ROTATE_SETTINGS)).toEqual({
      operations: [
        {
          kind: 'rotate',
          degrees: 90,
          flipX: false,
          flipY: false,
          corners: 'crop',
          cornerColor: '#ffffff',
        },
      ],
      output: { format: 'original', quality: 0.9, background: '#ffffff' },
      suffix: '-rotated',
    });
  });

  it('adds the free angle to the quarter turns', () => {
    const job = buildRotateJob(settings({ turns: 3, angle: -2.5, corners: 'transparent' }));
    expect(job.operations[0]).toMatchObject({ degrees: 267.5, corners: 'transparent' });
  });

  it('names flipped images that don’t turn "-flipped"', () => {
    const job = buildRotateJob(settings({ turns: 0, flipX: true }));
    expect(job.operations[0]).toMatchObject({ degrees: 0, flipX: true, flipY: false });
    expect(job.suffix).toBe('-flipped');
  });
});

describe('turn', () => {
  it('steps a quarter left or right, all the way round', () => {
    expect(turn(0, 1)).toBe(1);
    expect(turn(3, 1)).toBe(0);
    expect(turn(0, -1)).toBe(3);
    expect(turn(2, -1)).toBe(1);
  });
});

describe('totalDegrees', () => {
  it('is the quarter turns plus the angle, clockwise', () => {
    expect(totalDegrees(settings({ turns: 1, angle: -2.5 }))).toBe(87.5);
    expect(totalDegrees(settings({ turns: 0, angle: 12 }))).toBe(12);
  });
});

describe('validateRotate', () => {
  it('needs something to change', () => {
    expect(validateRotate(settings({ turns: 0 }))).toBe('Choose a turn, an angle or a flip.');
    expect(validateRotate(settings({ turns: 0, flipY: true }))).toBeNull();
    expect(validateRotate(settings({ turns: 0, angle: 0.5 }))).toBeNull();
    expect(validateRotate(DEFAULT_ROTATE_SETTINGS)).toBeNull();
  });

  it('keeps the angle within 45° either way', () => {
    expect(validateRotate(settings({ angle: 46 }))).toBe('Use an angle from −45° to 45°.');
  });
});

describe('labels', () => {
  it('says rotate, or flip when nothing turns', () => {
    expect(actionLabel(3, DEFAULT_ROTATE_SETTINGS)).toBe('Rotate 3 images');
    expect(busyLabel(1, DEFAULT_ROTATE_SETTINGS)).toBe('Rotating 1 image…');
    expect(actionLabel(2, settings({ turns: 0, flipX: true }))).toBe('Flip 2 images');
    expect(busyLabel(2, settings({ turns: 0, flipX: true }))).toBe('Flipping 2 images…');
  });

  it('describes the turn and the angle in words', () => {
    expect([0, 1, 2, 3].map(turnLabel)).toEqual(['Not turned', '90° right', '180°', '90° left']);
    expect(angleLabel(0)).toBe('0°');
    expect(angleLabel(2.5)).toBe('2.5° right');
    expect(angleLabel(-30)).toBe('30° left');
  });
});

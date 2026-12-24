import { describe, expect, it } from 'vitest';
import { NO_ADJUSTMENTS } from '@/lib/image/adjust';
import {
  DEFAULT_EDIT_SETTINGS,
  actionLabel,
  buildEditJob,
  busyLabel,
  missingEdit,
  resetAdjustments,
  signed,
  toAdjustments,
  type EditSettings,
} from './logic';

const edit = (patch: Partial<EditSettings>): EditSettings => ({
  ...DEFAULT_EDIT_SETTINGS,
  ...patch,
});

describe('photo editor settings', () => {
  it('change nothing by default, and say what to do first', () => {
    expect(toAdjustments(DEFAULT_EDIT_SETTINGS)).toEqual(NO_ADJUSTMENTS);
    expect(missingEdit(DEFAULT_EDIT_SETTINGS)).toBe(
      'Move a slider or choose an effect to change your images.',
    );
    expect(missingEdit(edit({ blur: 1 }))).toBeNull();
    expect(missingEdit(edit({ effect: 'sepia' }))).toBeNull();
  });

  it('turn slider values into the engine’s −1 to 1 and the effect into an amount', () => {
    expect(
      toAdjustments(
        edit({ brightness: 20, contrast: -50, saturation: 100, warmth: -100, sharpen: 30 }),
      ),
    ).toEqual({
      ...NO_ADJUSTMENTS,
      brightness: 0.2,
      contrast: -0.5,
      saturation: 1,
      warmth: -1,
      sharpen: 0.3,
    });
    expect(toAdjustments(edit({ blur: 40, effect: 'greyscale' }))).toEqual({
      ...NO_ADJUSTMENTS,
      blur: 0.4,
      greyscale: 1,
    });
    expect(toAdjustments(edit({ effect: 'sepia' }))).toEqual({ ...NO_ADJUSTMENTS, sepia: 1 });
  });

  it('build one adjust step, saved in the same format at 90 % by default', () => {
    expect(buildEditJob(edit({ contrast: 10 }))).toEqual({
      operations: [{ kind: 'adjust', values: { ...NO_ADJUSTMENTS, contrast: 0.1 } }],
      output: { format: 'original', quality: 0.9, background: '#ffffff' },
      suffix: '-edited',
    });
  });

  it('reset the adjustments but keep the output', () => {
    const changed = edit({ brightness: 40, effect: 'sepia', format: 'webp', quality: 70 });
    expect(resetAdjustments(changed)).toEqual({
      ...DEFAULT_EDIT_SETTINGS,
      format: 'webp',
      quality: 70,
    });
  });
});

describe('photo editor words', () => {
  it('labels the button and the work', () => {
    expect(actionLabel(1)).toBe('Apply edits to 1 image');
    expect(actionLabel(12)).toBe('Apply edits to 12 images');
    expect(busyLabel(3)).toBe('Editing 3 images…');
  });

  it('signs slider values', () => {
    expect(signed(20)).toBe('+20');
    expect(signed(-35)).toBe('−35');
    expect(signed(0)).toBe('0');
  });
});

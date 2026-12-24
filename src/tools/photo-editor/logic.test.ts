import { describe, expect, it } from 'vitest';
import { NO_ADJUSTMENTS } from '@/lib/image/adjust';
import {
  DEFAULT_EDIT_SETTINGS,
  LOOKS,
  SLIDERS,
  TABS,
  actionLabel,
  applyLook,
  buildEditJob,
  busyLabel,
  changesIn,
  lookOf,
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
      'Choose a look or move a slider to change your images.',
    );
    expect(missingEdit(edit({ blur: 1 }))).toBeNull();
    expect(missingEdit(edit({ effect: 'sepia' }))).toBeNull();
    expect(missingEdit(edit({ vignette: 10 }))).toBeNull();
    expect(missingEdit(edit({ tint: -1 }))).toBeNull();
  });

  it('turn the light, colour and finishing sliders into the engine’s values too', () => {
    expect(
      toAdjustments(
        edit({ highlights: -40, shadows: 60, fade: 30, vibrance: 50, tint: -20, vignette: 70 }),
      ),
    ).toEqual({
      ...NO_ADJUSTMENTS,
      highlights: -0.4,
      shadows: 0.6,
      fade: 0.3,
      vibrance: 0.5,
      tint: -0.2,
      vignette: 0.7,
    });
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

describe('photo editor controls', () => {
  it('list every slider once, each under a tab, with its range', () => {
    const keys = SLIDERS.map((slider) => slider.key);
    expect([...keys].sort()).toEqual([
      'blur',
      'brightness',
      'contrast',
      'fade',
      'highlights',
      'saturation',
      'shadows',
      'sharpen',
      'tint',
      'vibrance',
      'vignette',
      'warmth',
    ]);
    for (const slider of SLIDERS) expect(TABS.map((t) => t.id)).toContain(slider.tab);
    expect(
      SLIDERS.filter((slider) => slider.min === 0)
        .map((slider) => slider.key)
        .sort(),
    ).toEqual(['blur', 'fade', 'sharpen', 'vignette']);
  });

  it('count the changes under each tab, the effect and the output included', () => {
    for (const tab of TABS) expect(changesIn(tab.id, DEFAULT_EDIT_SETTINGS)).toBe(0);
    const s = edit({ brightness: 10, shadows: -5, warmth: 3, effect: 'sepia', format: 'webp' });
    expect(changesIn('light', s)).toBe(2);
    expect(changesIn('colour', s)).toBe(1);
    expect(changesIn('effects', s)).toBe(1);
    expect(changesIn('detail', s)).toBe(0);
    expect(changesIn('output', s)).toBe(1);
    expect(changesIn('looks', s)).toBe(0);
  });
});

describe('looks', () => {
  const look = (id: string) => LOOKS.find((l) => l.id === id)!;

  it('start with the photo as it is, and are all different', () => {
    expect(LOOKS[0]!.id).toBe('original');
    expect(applyLook(DEFAULT_EDIT_SETTINGS, LOOKS[0]!)).toEqual(DEFAULT_EDIT_SETTINGS);
    const made = LOOKS.map((l) => JSON.stringify(applyLook(DEFAULT_EDIT_SETTINGS, l)));
    expect(new Set(made).size).toBe(LOOKS.length);
    expect(new Set(LOOKS.map((l) => l.name)).size).toBe(LOOKS.length);
  });

  it('replace the adjustments and keep the output', () => {
    const s = edit({ brightness: 40, vignette: 20, format: 'png', quality: 70 });
    const next = applyLook(s, look('mono'));
    expect(next.effect).toBe('greyscale');
    expect(next.brightness).toBe(0);
    expect(next.vignette).toBe(0);
    expect(next.format).toBe('png');
    expect(next.quality).toBe(70);
  });

  it('are known again from the settings they make, until a slider moves', () => {
    for (const l of LOOKS) expect(lookOf(applyLook(DEFAULT_EDIT_SETTINGS, l))).toBe(l.id);
    const vivid = applyLook(DEFAULT_EDIT_SETTINGS, look('vivid'));
    expect(lookOf({ ...vivid, brightness: vivid.brightness + 1 })).toBeNull();
    expect(lookOf({ ...vivid, format: 'webp' })).toBe('vivid');
  });

  it('keep every value whole and in its slider’s range', () => {
    for (const l of LOOKS) {
      const s = applyLook(DEFAULT_EDIT_SETTINGS, l);
      for (const slider of SLIDERS) {
        expect(Number.isInteger(s[slider.key])).toBe(true);
        expect(s[slider.key]).toBeGreaterThanOrEqual(slider.min);
        expect(s[slider.key]).toBeLessThanOrEqual(100);
      }
    }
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

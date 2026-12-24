import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RESIZE_SETTINGS,
  actionLabel,
  buildResizeJob,
  busyLabel,
  fitApplies,
  resizeTarget,
  validateResize,
  type ResizeSettings,
} from './logic';

const photo = { width: 4000, height: 3000 };
const small = { width: 800, height: 600 };
const settings = (s: Partial<ResizeSettings>): ResizeSettings => ({
  ...DEFAULT_RESIZE_SETTINGS,
  ...s,
});

describe('defaults', () => {
  it('start at 1920 px wide, keep the format, never enlarge', () => {
    expect(DEFAULT_RESIZE_SETTINGS).toMatchObject({
      mode: 'dimensions',
      width: 1920,
      height: '',
      unit: 'px',
      noEnlarge: true,
      format: 'original',
      quality: 85,
      background: '#ffffff',
    });
  });
});

describe('resizeTarget: dimensions', () => {
  it('lets an empty side follow the original ratio', () => {
    expect(resizeTarget(photo, settings({ width: 1920, height: '' }))).toEqual({
      size: { width: 1920, height: 1440 },
      fit: 'stretch',
      notEnlarged: false,
    });
    expect(resizeTarget(photo, settings({ width: '', height: 300 })).size).toEqual({
      width: 400,
      height: 300,
    });
  });

  it('uses the fit method when both sides are set', () => {
    expect(resizeTarget(photo, settings({ width: 1080, height: 1080, fit: 'blur-bars' }))).toEqual({
      size: { width: 1080, height: 1080 },
      fit: 'blur-bars',
      notEnlarged: false,
    });
  });

  it('keeps smaller images at their size unless enlarging is allowed', () => {
    expect(resizeTarget(small, settings({ width: 1920 }))).toEqual({
      size: small,
      fit: 'stretch',
      notEnlarged: true,
    });
    expect(resizeTarget(small, settings({ width: 1920, noEnlarge: false })).size).toEqual({
      width: 1920,
      height: 1440,
    });
  });

  it('converts cm, mm and inches at the given DPI', () => {
    expect(
      resizeTarget(photo, settings({ width: 3.5, height: 4.5, unit: 'cm', dpi: 300, fit: 'crop' }))
        .size,
    ).toEqual({
      width: 413,
      height: 531,
    });
    expect(
      resizeTarget(photo, settings({ width: 2, height: '', unit: 'in', dpi: 300 })).size,
    ).toEqual({
      width: 600,
      height: 450,
    });
  });
});

describe('resizeTarget: other modes', () => {
  it('scales by a percentage, enlarging when asked', () => {
    expect(resizeTarget(photo, settings({ mode: 'percent', percent: 25 })).size).toEqual({
      width: 1000,
      height: 750,
    });
    expect(resizeTarget(small, settings({ mode: 'percent', percent: 200 })).size).toEqual({
      width: 1600,
      height: 1200,
    });
  });

  it('crops to an aspect ratio, or adds bars around it', () => {
    expect(
      resizeTarget(photo, settings({ mode: 'aspect', aspect: '1:1', fit: 'crop' })).size,
    ).toEqual({
      width: 3000,
      height: 3000,
    });
    expect(
      resizeTarget(photo, settings({ mode: 'aspect', aspect: '1:1', fit: 'color-bars' })).size,
    ).toEqual({
      width: 4000,
      height: 4000,
    });
    expect(
      resizeTarget(photo, settings({ mode: 'aspect', aspect: '16:9', fit: 'stretch' })).size,
    ).toEqual({
      width: 4000,
      height: 2250,
    });
  });

  it('sizes for a device width without enlarging', () => {
    expect(resizeTarget(photo, settings({ mode: 'device', device: 'mobile' })).size).toEqual({
      width: 320,
      height: 240,
    });
    expect(resizeTarget(small, settings({ mode: 'device', device: 'desktop' }))).toEqual({
      size: small,
      fit: 'stretch',
      notEnlarged: true,
    });
  });

  it('makes the exact size of a social post with the fit method', () => {
    expect(
      resizeTarget(photo, settings({ mode: 'social', social: 'instagram-story', fit: 'crop' })),
    ).toEqual({
      size: { width: 1080, height: 1920 },
      fit: 'crop',
      notEnlarged: false,
    });
  });
});

describe('fitApplies', () => {
  it('is true only when the new shape can differ from the image', () => {
    expect(fitApplies(settings({ width: 1920, height: '' }))).toBe(false);
    expect(fitApplies(settings({ width: 1920, height: 1080 }))).toBe(true);
    expect(fitApplies(settings({ mode: 'percent' }))).toBe(false);
    expect(fitApplies(settings({ mode: 'device' }))).toBe(false);
    expect(fitApplies(settings({ mode: 'aspect' }))).toBe(true);
    expect(fitApplies(settings({ mode: 'social' }))).toBe(true);
  });
});

describe('buildResizeJob', () => {
  it('makes one resize operation, the output settings and a size suffix', () => {
    const job = buildResizeJob(
      photo,
      settings({ width: 1080, height: 1080, fit: 'color-bars', barColor: '#000000', quality: 70 }),
    );
    expect(job).toEqual({
      operations: [
        { kind: 'resize', width: 1080, height: 1080, fit: 'color-bars', barColor: '#000000' },
      ],
      output: { format: 'original', quality: 0.7, background: '#ffffff' },
      suffix: '-1080x1080',
      notices: [],
    });
  });

  it('tells the user when an image was kept at its size', () => {
    expect(buildResizeJob(small, settings({ width: 1920 })).notices).toEqual([
      { code: 'not-enlarged' },
    ]);
  });
});

describe('validateResize', () => {
  it('accepts the defaults', () => {
    expect(validateResize(DEFAULT_RESIZE_SETTINGS)).toBeNull();
  });

  it('asks for at least one side, above zero, within the browser limit', () => {
    expect(validateResize(settings({ width: '', height: '' }))).toBe(
      'Enter a width, a height or both.',
    );
    expect(validateResize(settings({ width: 0 }))).toBe('Sizes must be more than 0.');
    expect(validateResize(settings({ width: 20000 }))).toBe('Use 16,384 px or less for each side.');
    expect(validateResize(settings({ width: 200, unit: 'cm', dpi: 300 }))).toBe(
      'Use 16,384 px or less for each side.',
    );
  });

  it('checks the percentage and the DPI', () => {
    expect(validateResize(settings({ mode: 'percent', percent: 0 }))).toBe(
      'Use a percentage from 1 to 400.',
    );
    expect(validateResize(settings({ mode: 'percent', percent: 401 }))).toBe(
      'Use a percentage from 1 to 400.',
    );
    expect(validateResize(settings({ mode: 'percent', percent: '' }))).toBe(
      'Use a percentage from 1 to 400.',
    );
    expect(validateResize(settings({ unit: 'mm', width: 50, dpi: 0 }))).toBe(
      'Enter a DPI from 1 to 2,400.',
    );
    expect(validateResize(settings({ unit: 'mm', width: 50, dpi: '' }))).toBe(
      'Enter a DPI from 1 to 2,400.',
    );
    expect(validateResize(settings({ unit: 'px', width: 50, dpi: '' }))).toBeNull();
  });
});

describe('actionLabel', () => {
  it('names the action and the count', () => {
    expect(actionLabel(1)).toBe('Resize 1 image');
    expect(actionLabel(12)).toBe('Resize 12 images');
    expect(actionLabel(1200)).toBe('Resize 1,200 images');
  });

  it('says what is happening while it works', () => {
    expect(busyLabel(1)).toBe('Resizing 1 image…');
    expect(busyLabel(20)).toBe('Resizing 20 images…');
  });
});

import { describe, expect, it } from 'vitest';
import {
  CONVERT_FORMATS,
  DEFAULT_CONVERT_SETTINGS,
  actionLabel,
  buildConvertJob,
  busyLabel,
  validateConvert,
  type ConvertSettings,
} from './logic';

const settings = (over: Partial<ConvertSettings> = {}): ConvertSettings => ({
  ...DEFAULT_CONVERT_SETTINGS,
  ...over,
});

describe('DEFAULT_CONVERT_SETTINGS', () => {
  it('converts to JPG at 90% on white', () => {
    expect(DEFAULT_CONVERT_SETTINGS).toEqual({
      format: 'jpeg',
      quality: 90,
      background: '#ffffff',
    });
  });
});

describe('CONVERT_FORMATS', () => {
  it('offers every format the engine writes, most asked-for first', () => {
    expect(CONVERT_FORMATS).toEqual(['jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'ico']);
  });
});

describe('buildConvertJob', () => {
  it('saves in the chosen format with no other change and no name suffix', () => {
    expect(buildConvertJob(settings({ format: 'webp', quality: 70 }))).toEqual({
      operations: [],
      output: { format: 'webp', quality: 0.7, background: '#ffffff' },
      suffix: '',
    });
  });

  it('never sets a target size or the slow optimisers', () => {
    const { output } = buildConvertJob(settings({ format: 'png' }));
    expect(output.maxBytes).toBeUndefined();
    expect(output.optimize).toBeUndefined();
  });

  it('passes the fill colour for formats without transparency', () => {
    expect(
      buildConvertJob(settings({ format: 'bmp', background: '#000000' })).output,
    ).toMatchObject({ format: 'bmp', background: '#000000' });
  });
});

describe('validateConvert', () => {
  it('accepts the defaults', () => {
    expect(validateConvert(DEFAULT_CONVERT_SETTINGS)).toBeNull();
  });

  it('asks for a quality from 1 to 100 when the format uses one', () => {
    expect(validateConvert(settings({ quality: 0 }))).toBe('Choose a quality from 1 to 100.');
    expect(validateConvert(settings({ format: 'png', quality: 0 }))).toBeNull();
  });
});

describe('labels', () => {
  it('names the count and the format', () => {
    expect(actionLabel(1, settings({ format: 'webp' }))).toBe('Convert 1 image to WebP');
    expect(actionLabel(12, settings())).toBe('Convert 12 images to JPG');
    expect(busyLabel(1_234, settings({ format: 'ico' }))).toBe('Converting 1,234 images to ICO…');
  });
});

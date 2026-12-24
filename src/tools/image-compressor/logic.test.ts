import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COMPRESS_SETTINGS,
  actionLabel,
  buildCompressJob,
  busyLabel,
  pngMayMissTarget,
  targetBytes,
  validateCompress,
  writesPng,
  type CompressSettings,
} from './logic';

const settings = (over: Partial<CompressSettings> = {}): CompressSettings => ({
  ...DEFAULT_COMPRESS_SETTINGS,
  ...over,
});

describe('buildCompressJob', () => {
  it('compresses at the chosen quality, optimised, keeping the four web formats', () => {
    expect(buildCompressJob(settings({ quality: 60 }))).toEqual({
      operations: [],
      output: {
        format: 'original',
        quality: 0.6,
        background: '#ffffff',
        optimize: true,
        keepFormats: ['jpeg', 'png', 'webp', 'avif'],
      },
      suffix: '-compressed',
    });
  });

  it('sets no target size in quality mode', () => {
    expect(buildCompressJob(settings({ mode: 'quality' })).output.maxBytes).toBeUndefined();
  });

  it('turns a preset target into a maximum in bytes, counting 1 KB as 1,000 bytes', () => {
    const job = buildCompressJob(settings({ mode: 'size', target: 50 }));
    expect(job.output.maxBytes).toBe(50_000);
  });

  it('uses the custom size when Custom is chosen', () => {
    const job = buildCompressJob(settings({ mode: 'size', target: 'custom', customKb: 350 }));
    expect(job.output.maxBytes).toBe(350_000);
  });

  it('passes the chosen format and fill colour', () => {
    const job = buildCompressJob(settings({ format: 'webp', background: '#000000' }));
    expect(job.output).toMatchObject({ format: 'webp', background: '#000000' });
  });
});

describe('targetBytes', () => {
  it('is null in quality mode and for an empty or impossible custom size', () => {
    expect(targetBytes(settings({ mode: 'quality' }))).toBeNull();
    expect(targetBytes(settings({ mode: 'size', target: 'custom', customKb: '' }))).toBeNull();
    expect(targetBytes(settings({ mode: 'size', target: 'custom', customKb: 0 }))).toBeNull();
  });

  it('rounds a fractional custom size down to whole bytes, so it stays a maximum', () => {
    expect(targetBytes(settings({ mode: 'size', target: 'custom', customKb: 12.3456 }))).toBe(
      12_345,
    );
    // 1.005 × 1,000 is 1,004.999… in floating point.
    expect(targetBytes(settings({ mode: 'size', target: 'custom', customKb: 1.005 }))).toBe(1_005);
  });
});

describe('validateCompress', () => {
  it('accepts the defaults and every preset', () => {
    expect(validateCompress(DEFAULT_COMPRESS_SETTINGS)).toBeNull();
    for (const target of [20, 50, 100, 200] as const) {
      expect(validateCompress(settings({ mode: 'size', target }))).toBeNull();
    }
  });

  it('asks for a custom size from 5 to 50,000 KB', () => {
    const message = 'Enter a size from 5 to 50,000 KB.';
    for (const customKb of ['', 4.9, 50_001, Number.NaN] as const) {
      expect(validateCompress(settings({ mode: 'size', target: 'custom', customKb }))).toBe(
        message,
      );
    }
    expect(validateCompress(settings({ mode: 'size', target: 'custom', customKb: 5 }))).toBeNull();
    expect(
      validateCompress(settings({ mode: 'size', target: 'custom', customKb: 50_000 })),
    ).toBeNull();
  });

  it('ignores an unfinished custom size while compressing by quality', () => {
    expect(
      validateCompress(settings({ mode: 'quality', target: 'custom', customKb: '' })),
    ).toBeNull();
  });

  it('asks for a quality from 1 to 100', () => {
    expect(validateCompress(settings({ quality: 0 }))).toBe('Choose a quality from 1 to 100.');
    expect(validateCompress(settings({ quality: 101 }))).toBe('Choose a quality from 1 to 100.');
  });
});

describe('writesPng', () => {
  it('is true when PNG is chosen, or kept or chosen for some of the files', () => {
    expect(writesPng('png', [])).toBe(true);
    expect(writesPng('original', ['jpeg', 'png'])).toBe(true);
    expect(writesPng('original', ['gif'])).toBe(true);
  });

  it('is false for lossy formats, and for files that stay lossy', () => {
    expect(writesPng('webp', ['png'])).toBe(false);
    expect(writesPng('original', [])).toBe(false);
    expect(writesPng('original', ['jpeg', 'webp', 'avif', 'heic', 'bmp'])).toBe(false);
  });
});

describe('pngMayMissTarget', () => {
  it('warns when PNG files are compressed to a size, since PNG stays lossless', () => {
    expect(pngMayMissTarget(settings({ mode: 'size', format: 'png' }), [])).toBe(true);
    expect(pngMayMissTarget(settings({ mode: 'size', format: 'original' }), ['png'])).toBe(true);
  });

  it('stays quiet in quality mode, for lossy formats and when no PNG would be written', () => {
    expect(pngMayMissTarget(settings({ mode: 'quality', format: 'png' }), ['png'])).toBe(false);
    expect(pngMayMissTarget(settings({ mode: 'size', format: 'webp' }), ['png'])).toBe(false);
    expect(pngMayMissTarget(settings({ mode: 'size', format: 'original' }), ['jpeg'])).toBe(false);
  });

  it('counts GIF and SVG files, which are saved as PNG', () => {
    expect(pngMayMissTarget(settings({ mode: 'size', format: 'original' }), ['gif'])).toBe(true);
    expect(pngMayMissTarget(settings({ mode: 'size', format: 'original' }), ['svg'])).toBe(true);
  });
});

describe('labels', () => {
  it('counts the images', () => {
    expect(actionLabel(1)).toBe('Compress 1 image');
    expect(actionLabel(12)).toBe('Compress 12 images');
    expect(busyLabel(1_234)).toBe('Compressing 1,234 images…');
  });
});

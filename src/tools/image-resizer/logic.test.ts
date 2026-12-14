import { describe, expect, it } from 'vitest';
import { clampSize, fitAspect, formatBytes, outputFileName, scaleByPercent } from './logic';

describe('image resizer logic', () => {
  const original = { width: 4000, height: 3000 };

  it('keeps aspect ratio from width or height', () => {
    expect(fitAspect(original, { width: 800 })).toEqual({ width: 800, height: 600 });
    expect(fitAspect(original, { height: 300 })).toEqual({ width: 400, height: 300 });
  });

  it('scales by percent', () => {
    expect(scaleByPercent(original, 25)).toEqual({ width: 1000, height: 750 });
  });

  it('clamps sizes', () => {
    expect(clampSize({ width: 0, height: 50_000 })).toEqual({ width: 1, height: 12_000 });
  });

  it('formats bytes and file names', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(outputFileName('holiday.photo.png', { width: 800, height: 600 }, 'image/jpeg')).toBe(
      'holiday.photo-800x600.jpg',
    );
  });
});

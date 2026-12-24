import { describe, expect, it } from 'vitest';
import { imageCount, kilobytes } from './words';

describe('imageCount', () => {
  it('counts images with the right plural and thousands separators', () => {
    expect(imageCount(1)).toBe('1 image');
    expect(imageCount(0)).toBe('0 images');
    expect(imageCount(12)).toBe('12 images');
    expect(imageCount(1_234)).toBe('1,234 images');
  });
});

describe('kilobytes', () => {
  it('writes a target size the way people type it, 1 KB being 1,000 bytes', () => {
    expect(kilobytes(50_000)).toBe('50 KB');
    expect(kilobytes(4_350)).toBe('4.4 KB');
    expect(kilobytes(50_000_000)).toBe('50,000 KB');
  });
});

import { describe, expect, it } from 'vitest';
import { outputFileName } from './naming';

describe('outputFileName', () => {
  it('adds the suffix and the extension of the real output type', () => {
    expect(outputFileName('holiday.photo.png', '-800x600', 'jpeg')).toBe(
      'holiday.photo-800x600.jpg',
    );
    expect(outputFileName('IMG_0001.HEIC', '-1080x1080', 'webp')).toBe('IMG_0001-1080x1080.webp');
    expect(outputFileName('तस्वीर.png', '-800x600', 'png')).toBe('तस्वीर-800x600.png');
    expect(outputFileName('scan.bmp', '', 'bmp')).toBe('scan.bmp');
  });
});

import { describe, expect, it } from 'vitest';
import { outputFileName, sanitizeBaseName, uniqueNames } from './naming';

describe('sanitizeBaseName', () => {
  it('drops only the last extension', () => {
    expect(sanitizeBaseName('holiday.photo.png')).toBe('holiday.photo');
    expect(sanitizeBaseName('README')).toBe('README');
  });

  it('keeps Hindi and other Unicode names', () => {
    expect(sanitizeBaseName('तस्वीर.png')).toBe('तस्वीर');
    expect(sanitizeBaseName('東京 夜景.jpeg')).toBe('東京 夜景');
    expect(sanitizeBaseName('café 😀.webp')).toBe('café 😀');
  });

  it('removes characters that are unsafe in file names', () => {
    expect(sanitizeBaseName('a/b\\c:d*e?f"g<h>i|j.jpg')).toBe('a-b-c-d-e-f-g-h-i-j');
    expect(sanitizeBaseName('tab\there\u0000.png')).toBe('tab here');
    expect(sanitizeBaseName('photo\u202Egpj.exe.png')).toBe('photogpj.exe');
  });

  it('trims dots, spaces and dashes at the ends', () => {
    expect(sanitizeBaseName('  ..hidden.. .png')).toBe('hidden');
    expect(sanitizeBaseName('--name--.png')).toBe('name');
  });

  it('avoids reserved Windows names and empty names', () => {
    expect(sanitizeBaseName('CON.jpg')).toBe('CON_');
    expect(sanitizeBaseName('lpt1.png')).toBe('lpt1_');
    expect(sanitizeBaseName('.png')).toBe('image');
    expect(sanitizeBaseName('???.jpg')).toBe('image');
  });

  it('normalises to NFC so the same name always matches', () => {
    expect(sanitizeBaseName('Cafe\u0301.jpg')).toBe('Caf\u00e9');
  });

  it('caps long names at 100 characters without splitting a character', () => {
    expect(Array.from(sanitizeBaseName(`${'a'.repeat(150)}.jpg`))).toHaveLength(100);
    const emoji = sanitizeBaseName(`${'😀'.repeat(120)}.png`);
    expect(Array.from(emoji)).toHaveLength(100);
    expect(emoji.endsWith('😀')).toBe(true);
  });
});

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

describe('uniqueNames', () => {
  it('numbers repeats from 2, ignoring case', () => {
    expect(uniqueNames(['a.jpg', 'A.jpg', 'a.jpg', 'b.jpg'])).toEqual([
      'a.jpg',
      'A-2.jpg',
      'a-3.jpg',
      'b.jpg',
    ]);
  });

  it('never reuses a name that is already taken further down', () => {
    expect(uniqueNames(['a.jpg', 'a.jpg', 'a-2.jpg'])).toEqual(['a.jpg', 'a-2.jpg', 'a-2-2.jpg']);
  });

  it('handles names without an extension', () => {
    expect(uniqueNames(['photo', 'photo'])).toEqual(['photo', 'photo-2']);
  });
});

import { describe, expect, it } from 'vitest';
import {
  FORMATS,
  canHoldTransparency,
  keepOriginal,
  parseHexColor,
  resolveOutputFormat,
} from './formats';

describe('FORMATS', () => {
  it('maps each output format to its MIME type and extension', () => {
    expect(FORMATS.jpeg).toMatchObject({
      mime: 'image/jpeg',
      ext: 'jpg',
      alpha: false,
      lossy: true,
    });
    expect(FORMATS.png).toMatchObject({ mime: 'image/png', ext: 'png', alpha: true, lossy: false });
    expect(FORMATS.webp).toMatchObject({
      mime: 'image/webp',
      ext: 'webp',
      alpha: true,
      lossy: true,
    });
    expect(FORMATS.bmp).toMatchObject({ mime: 'image/bmp', ext: 'bmp', alpha: false });
  });
});

describe('resolveOutputFormat', () => {
  it('uses an explicit choice as it is', () => {
    expect(resolveOutputFormat('webp', 'jpeg', false)).toEqual({ format: 'webp', fallback: false });
    expect(resolveOutputFormat('jpeg', 'png', true)).toEqual({ format: 'jpeg', fallback: false });
  });

  it('keeps the original format when it can be written', () => {
    expect(resolveOutputFormat('original', 'jpeg', false)).toEqual({
      format: 'jpeg',
      fallback: false,
    });
    expect(resolveOutputFormat('original', 'png', true)).toEqual({
      format: 'png',
      fallback: false,
    });
    expect(resolveOutputFormat('original', 'webp', true)).toEqual({
      format: 'webp',
      fallback: false,
    });
    expect(resolveOutputFormat('original', 'bmp', false)).toEqual({
      format: 'bmp',
      fallback: false,
    });
  });

  it('falls back to PNG for GIF and SVG, and to JPG or PNG for photos it cannot write', () => {
    expect(resolveOutputFormat('original', 'gif', false)).toEqual({
      format: 'png',
      fallback: true,
    });
    expect(resolveOutputFormat('original', 'svg', false)).toEqual({
      format: 'png',
      fallback: true,
    });
    expect(resolveOutputFormat('original', 'heic', false)).toEqual({
      format: 'jpeg',
      fallback: true,
    });
    expect(resolveOutputFormat('original', 'avif', false)).toEqual({
      format: 'jpeg',
      fallback: true,
    });
    expect(resolveOutputFormat('original', 'avif', true)).toEqual({
      format: 'png',
      fallback: true,
    });
  });
});

describe('canHoldTransparency', () => {
  it('is true only when every output can keep transparency', () => {
    expect(canHoldTransparency('png', ['jpeg'])).toBe(true);
    expect(canHoldTransparency('jpeg', ['png'])).toBe(false);
    expect(canHoldTransparency('original', ['png', 'webp', 'svg'])).toBe(true);
    expect(canHoldTransparency('original', ['png', 'jpeg'])).toBe(false);
    expect(canHoldTransparency('original', [])).toBe(false);
  });
});

describe('parseHexColor', () => {
  it('reads #rgb and #rrggbb, and falls back to white', () => {
    expect(parseHexColor('#ffffff')).toEqual([255, 255, 255]);
    expect(parseHexColor('#0a141E')).toEqual([10, 20, 30]);
    expect(parseHexColor('#f00')).toEqual([255, 0, 0]);
    expect(parseHexColor('red')).toEqual([255, 255, 255]);
  });
});

describe('keepOriginal', () => {
  const same = {
    pixelsChanged: false,
    flattened: false,
    animated: false,
    input: 'jpeg',
    output: 'jpeg',
    resultBytes: 1200,
    originalBytes: 1000,
  } as const;

  it('keeps the original when the same picture in the same format came out bigger', () => {
    expect(keepOriginal(same)).toBe(true);
    expect(keepOriginal({ ...same, resultBytes: 1000 })).toBe(true);
  });

  it('keeps the result when it is smaller, or the picture or format changed', () => {
    expect(keepOriginal({ ...same, resultBytes: 999 })).toBe(false);
    expect(keepOriginal({ ...same, pixelsChanged: true })).toBe(false);
    expect(keepOriginal({ ...same, output: 'webp' })).toBe(false);
    expect(keepOriginal({ ...same, input: 'heic' })).toBe(false);
    expect(keepOriginal({ ...same, flattened: true })).toBe(false);
  });

  it('never keeps an animated original, since only its first frame was used', () => {
    expect(keepOriginal({ ...same, animated: true, input: 'webp', output: 'webp' })).toBe(false);
  });
});

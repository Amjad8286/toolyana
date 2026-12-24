import { describe, expect, it } from 'vitest';
import { encodeWith, type Encoders } from './encode';
import type { OutputFormat } from './types';

/** Encoders that record what was asked of them; `native` answers with the type it is given. */
function encoders(nativeType: (format: OutputFormat) => string) {
  const used: string[] = [];
  const blob = (type: string) => new Blob([new Uint8Array(4)], { type });
  const enc: Encoders = {
    native: async (format, quality) => {
      used.push(`native:${format}@${quality}`);
      return blob(nativeType(format));
    },
    wasm: async (format, quality) => {
      used.push(`wasm:${format}@${quality}`);
      return blob(`image/${format}`);
    },
    pngOptimized: async () => {
      used.push('oxipng');
      return blob('image/png');
    },
    bmp: async () => {
      used.push('bmp');
      return blob('image/bmp');
    },
    gif: async () => {
      used.push('gif');
      return blob('image/gif');
    },
    ico: async () => {
      used.push('ico');
      return blob('image/x-icon');
    },
  };
  return { enc, used };
}

describe('encodeWith', () => {
  it('uses the WASM encoder when the browser silently returns PNG for WebP (Safari)', async () => {
    const { enc, used } = encoders(() => 'image/png');
    const blob = await encodeWith(enc, 'webp', 0.8);
    expect(blob.type).toBe('image/webp');
    expect(used).toEqual(['native:webp@0.8', 'wasm:webp@0.8']);
  });

  it('never loads WASM when the native encoder gives the right type', async () => {
    const { enc, used } = encoders((f) => `image/${f}`);
    expect((await encodeWith(enc, 'webp', 0.8)).type).toBe('image/webp');
    expect((await encodeWith(enc, 'jpeg', 0.8)).type).toBe('image/jpeg');
    expect((await encodeWith(enc, 'png', 1)).type).toBe('image/png');
    expect(used).toEqual(['native:webp@0.8', 'native:jpeg@0.8', 'native:png@1']);
  });

  it('falls back to MozJPEG and oxipng when the browser gives the wrong type', async () => {
    const { enc, used } = encoders(() => 'image/bmp');
    expect((await encodeWith(enc, 'jpeg', 0.7)).type).toBe('image/jpeg');
    expect((await encodeWith(enc, 'png', 1)).type).toBe('image/png');
    expect(used).toEqual(['native:jpeg@0.7', 'wasm:jpeg@0.7', 'native:png@1', 'oxipng']);
  });

  it('uses MozJPEG and oxipng straight away when optimising for size', async () => {
    const { enc, used } = encoders((f) => `image/${f}`);
    await encodeWith(enc, 'jpeg', 0.75, true);
    await encodeWith(enc, 'png', 1, true);
    await encodeWith(enc, 'webp', 0.75, true);
    expect(used).toEqual(['wasm:jpeg@0.75', 'oxipng', 'native:webp@0.75']);
  });

  it('writes AVIF with WASM, since no browser canvas can', async () => {
    const { enc, used } = encoders((f) => `image/${f}`);
    expect((await encodeWith(enc, 'avif', 0.6)).type).toBe('image/avif');
    expect(used).toEqual(['wasm:avif@0.6']);
  });

  it('writes GIF, BMP and ICO with their own encoders', async () => {
    const { enc, used } = encoders(() => 'image/png');
    expect((await encodeWith(enc, 'gif', 1)).type).toBe('image/gif');
    expect((await encodeWith(enc, 'bmp', 1)).type).toBe('image/bmp');
    expect((await encodeWith(enc, 'ico', 1)).type).toBe('image/x-icon');
    expect(used).toEqual(['gif', 'bmp', 'ico']);
  });
});

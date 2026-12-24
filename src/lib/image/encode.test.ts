import { describe, expect, it } from 'vitest';
import { encodeWith, type Encoders } from './encode';
import { ImageError } from './errors';
import type { OutputFormat } from './types';

/** Encoders that record what was asked of them; `native` answers with the type it is given. */
function encoders(nativeType: (format: OutputFormat) => string) {
  const used: string[] = [];
  const enc: Encoders = {
    native: async (format) => {
      used.push(`native:${format}`);
      return new Blob([new Uint8Array(4)], { type: nativeType(format) });
    },
    wasm: async (format) => {
      used.push(`wasm:${format}`);
      return new Blob([new Uint8Array(4)], { type: `image/${format}` });
    },
    bmp: async () => {
      used.push('bmp');
      return new Blob([new Uint8Array(4)], { type: 'image/bmp' });
    },
  };
  return { enc, used };
}

describe('encodeWith', () => {
  it('uses the WASM encoder when the browser silently returns PNG for WebP (Safari)', async () => {
    const { enc, used } = encoders(() => 'image/png');
    const blob = await encodeWith(enc, 'webp', 0.8);
    expect(blob.type).toBe('image/webp');
    expect(used).toEqual(['native:webp', 'wasm:webp']);
  });

  it('never loads WASM when the native encoder gives the right type', async () => {
    const { enc, used } = encoders((f) => `image/${f}`);
    expect((await encodeWith(enc, 'webp', 0.8)).type).toBe('image/webp');
    expect((await encodeWith(enc, 'jpeg', 0.8)).type).toBe('image/jpeg');
    expect(used).toEqual(['native:webp', 'native:jpeg']);
  });

  it('writes BMP with its own encoder', async () => {
    const { enc, used } = encoders(() => 'image/png');
    expect((await encodeWith(enc, 'bmp', 1)).type).toBe('image/bmp');
    expect(used).toEqual(['bmp']);
  });

  it('fails with encode-failed when a format has no fallback', async () => {
    const { enc } = encoders(() => 'image/png');
    await expect(encodeWith(enc, 'jpeg', 0.8)).rejects.toEqual(new ImageError('encode-failed'));
  });

  it('fails with encode-failed for a format this build cannot write', async () => {
    const { enc } = encoders((f) => `image/${f}`);
    await expect(encodeWith(enc, 'ico', 1)).rejects.toEqual(new ImageError('encode-failed'));
  });
});

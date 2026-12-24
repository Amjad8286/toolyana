import { describe, expect, it } from 'vitest';
import { decodeImage } from './decode';
import type { ImageInfo } from './types';

const info: ImageInfo = {
  format: 'heic',
  orientation: 1,
  animated: false,
  hasExif: false,
  hasGps: false,
};

describe('decodeImage', () => {
  it('refuses a file cut off before its own data, which Safari would decode as black', async () => {
    await expect(decodeImage(new Blob([]), { ...info, truncated: true })).rejects.toMatchObject({
      code: 'decode-failed',
    });
  });
});

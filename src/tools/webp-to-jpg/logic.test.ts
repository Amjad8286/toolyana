import { describe, expect, it } from 'vitest';
import { actionLabel, buildConvertJob } from '@/tools/image-converter/logic';
import { WEBP_TO_JPG_DEFAULTS } from './logic';

describe('WEBP_TO_JPG_DEFAULTS', () => {
  it('starts on JPG at 90% with see-through areas filled white', () => {
    expect(WEBP_TO_JPG_DEFAULTS).toEqual({ format: 'jpeg', quality: 90, background: '#ffffff' });
    expect(buildConvertJob(WEBP_TO_JPG_DEFAULTS).output).toMatchObject({
      format: 'jpeg',
      quality: 0.9,
      background: '#ffffff',
    });
    expect(actionLabel(1, WEBP_TO_JPG_DEFAULTS)).toBe('Convert 1 image to JPG');
  });
});

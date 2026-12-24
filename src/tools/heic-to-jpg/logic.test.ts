import { describe, expect, it } from 'vitest';
import { actionLabel, buildConvertJob } from '@/tools/image-converter/logic';
import { HEIC_TO_JPG_DEFAULTS } from './logic';

describe('HEIC_TO_JPG_DEFAULTS', () => {
  it('starts on JPG at 90%, whatever the converter defaults to', () => {
    expect(HEIC_TO_JPG_DEFAULTS).toEqual({ format: 'jpeg', quality: 90, background: '#ffffff' });
    expect(buildConvertJob(HEIC_TO_JPG_DEFAULTS).output).toMatchObject({
      format: 'jpeg',
      quality: 0.9,
    });
    expect(actionLabel(3, HEIC_TO_JPG_DEFAULTS)).toBe('Convert 3 images to JPG');
  });
});

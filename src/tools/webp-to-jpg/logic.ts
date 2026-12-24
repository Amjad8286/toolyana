import type { ConvertSettings } from '@/tools/image-converter/logic';

/** The converter, set to JPG. JPG has no transparency, so see-through areas start out white. */
export const WEBP_TO_JPG_DEFAULTS: ConvertSettings = {
  format: 'jpeg',
  quality: 90,
  background: '#ffffff',
};

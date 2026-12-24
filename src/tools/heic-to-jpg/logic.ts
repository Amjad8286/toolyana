import type { ConvertSettings } from '@/tools/image-converter/logic';

/** The converter, set to JPG: it opens anywhere, and 90% keeps phone photos looking as they did. */
export const HEIC_TO_JPG_DEFAULTS: ConvertSettings = {
  format: 'jpeg',
  quality: 90,
  background: '#ffffff',
};

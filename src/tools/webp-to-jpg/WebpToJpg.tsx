'use client';

import { ImageWorkspace } from '@/components/image-workspace/ImageWorkspace';
import { converterTool } from '@/tools/image-converter/definition';
import { WEBP_TO_JPG_DEFAULTS } from './logic';

const webpToJpg = converterTool('webp-to-jpg', WEBP_TO_JPG_DEFAULTS);

export default function WebpToJpg() {
  return <ImageWorkspace tool={webpToJpg} />;
}

'use client';

import { ImageWorkspace } from '@/components/image-workspace/ImageWorkspace';
import { converterTool } from '@/tools/image-converter/definition';
import { HEIC_TO_JPG_DEFAULTS } from './logic';

const heicToJpg = converterTool('heic-to-jpg', HEIC_TO_JPG_DEFAULTS);

export default function HeicToJpg() {
  return <ImageWorkspace tool={heicToJpg} />;
}

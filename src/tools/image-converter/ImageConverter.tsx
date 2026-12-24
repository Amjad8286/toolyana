'use client';

import { ImageWorkspace } from '@/components/image-workspace/ImageWorkspace';
import { converterTool } from './definition';
import { DEFAULT_CONVERT_SETTINGS } from './logic';

const converter = converterTool('image-converter', DEFAULT_CONVERT_SETTINGS);

export default function ImageConverter() {
  return <ImageWorkspace tool={converter} />;
}

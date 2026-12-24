'use client';

import { ImageWorkspace } from '@/components/image-workspace/ImageWorkspace';
import type { ToolDefinition } from '@/components/image-workspace/tool';
import { CompressOptions } from './CompressOptions';
import {
  DEFAULT_COMPRESS_SETTINGS,
  actionLabel,
  buildCompressJob,
  busyLabel,
  validateCompress,
  type CompressSettings,
} from './logic';

const compressor: ToolDefinition<CompressSettings> = {
  id: 'image-compressor',
  defaults: DEFAULT_COMPRESS_SETTINGS,
  actionLabel,
  busyLabel,
  doneVerb: 'compressed',
  zipName: 'compressed-images',
  validate: validateCompress,
  buildJob: (_item, settings) => buildCompressJob(settings),
  Options: CompressOptions,
};

export default function ImageCompressor() {
  return <ImageWorkspace tool={compressor} />;
}

'use client';

import { ImageWorkspace } from '@/components/image-workspace/ImageWorkspace';
import type { ToolDefinition } from '@/components/image-workspace/tool';
import { WatermarkOptions } from './WatermarkOptions';
import {
  DEFAULT_WATERMARK_SETTINGS,
  actionLabel,
  buildWatermarkJob,
  busyLabel,
  missingWatermark,
  type WatermarkSettings,
} from './logic';

const watermarker: ToolDefinition<WatermarkSettings> = {
  id: 'image-watermark',
  defaults: DEFAULT_WATERMARK_SETTINGS,
  actionLabel,
  busyLabel,
  doneVerb: 'watermarked',
  zipName: 'watermarked-images',
  // Every value comes from a control that keeps it in range.
  validate: () => null,
  missing: missingWatermark,
  buildJob: (_item, settings) => buildWatermarkJob(settings),
  Options: WatermarkOptions,
};

export default function ImageWatermark() {
  return <ImageWorkspace tool={watermarker} />;
}

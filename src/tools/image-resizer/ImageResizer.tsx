'use client';

import { ImageWorkspace } from '@/components/image-workspace/ImageWorkspace';
import type { ToolDefinition } from '@/components/image-workspace/tool';
import { ResizeOptions } from './ResizeOptions';
import {
  DEFAULT_RESIZE_SETTINGS,
  actionLabel,
  buildResizeJob,
  busyLabel,
  validateResize,
  type ResizeSettings,
} from './logic';

const resizer: ToolDefinition<ResizeSettings> = {
  id: 'image-resizer',
  defaults: DEFAULT_RESIZE_SETTINGS,
  actionLabel,
  busyLabel,
  doneVerb: 'resized',
  zipName: 'resized-images',
  validate: validateResize,
  buildJob: (item, settings) =>
    buildResizeJob({ width: item.width, height: item.height }, settings),
  Options: ResizeOptions,
};

export default function ImageResizer() {
  return <ImageWorkspace tool={resizer} />;
}

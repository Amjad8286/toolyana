'use client';

import { ImageWorkspace } from '@/components/image-workspace/ImageWorkspace';
import type { ToolDefinition } from '@/components/image-workspace/tool';
import { RotateOptions } from './RotateOptions';
import {
  DEFAULT_ROTATE_SETTINGS,
  actionLabel,
  buildRotateJob,
  busyLabel,
  validateRotate,
  type RotateSettings,
} from './logic';

const rotator: ToolDefinition<RotateSettings> = {
  id: 'image-rotator',
  defaults: DEFAULT_ROTATE_SETTINGS,
  actionLabel,
  busyLabel,
  doneVerb: 'rotated',
  zipName: 'rotated-images',
  validate: validateRotate,
  buildJob: (_item, settings) => buildRotateJob(settings),
  Options: RotateOptions,
};

export default function ImageRotator() {
  return <ImageWorkspace tool={rotator} />;
}

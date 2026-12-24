'use client';

import dynamic from 'next/dynamic';
import { ImageWorkspace } from '@/components/image-workspace/ImageWorkspace';
import type { ToolDefinition } from '@/components/image-workspace/tool';
import { Spinner } from '@/components/ui/States';
import { CropOptions } from './CropOptions';
import {
  DEFAULT_CROP_SETTINGS,
  actionLabel,
  buildCropJob,
  busyLabel,
  type CropSettings,
} from './logic';

// The crop area loads once there is an image to crop, never with the page.
const CropEditor = dynamic(() => import('./CropEditor'), {
  ssr: false,
  loading: () => (
    <div className="grid aspect-[4/3] w-full place-items-center rounded-control border border-line bg-surface-2">
      <Spinner label="Loading the crop area" />
    </div>
  ),
});

const cropper: ToolDefinition<CropSettings> = {
  id: 'image-cropper',
  defaults: DEFAULT_CROP_SETTINGS,
  actionLabel,
  busyLabel,
  doneVerb: 'cropped',
  zipName: 'cropped-images',
  // Every box can be cut out: it is kept inside the image whatever is typed or shared.
  validate: () => null,
  buildJob: (item, settings) => buildCropJob({ width: item.width, height: item.height }, settings),
  Options: CropOptions,
  Editor: CropEditor,
};

export default function ImageCropper() {
  return <ImageWorkspace tool={cropper} />;
}

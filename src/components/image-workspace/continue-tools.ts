import type { IconName } from '@/components/icons/registry';

/** The image tools "Continue with" can send results to. Each id is the tool's slug and session. */
export const CONTINUE_TOOLS: readonly { id: string; label: string; icon: IconName }[] = [
  { id: 'image-resizer', label: 'Resize', icon: 'scaling' },
  { id: 'image-compressor', label: 'Compress', icon: 'shrink' },
  { id: 'image-converter', label: 'Convert', icon: 'arrow-right-left' },
  { id: 'image-cropper', label: 'Crop', icon: 'crop' },
  { id: 'image-rotator', label: 'Rotate', icon: 'rotate-cw' },
  { id: 'image-watermark', label: 'Watermark', icon: 'stamp' },
  { id: 'photo-editor', label: 'Edit', icon: 'sliders-horizontal' },
];

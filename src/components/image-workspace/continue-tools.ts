import type { IconName } from '@/components/icons/registry';

export interface ContinueTool {
  /** The tool's slug, and its session if it is an image tool. */
  id: string;
  label: string;
  icon: IconName;
  /** Goes between the label and "these 2 images" when it is read out. */
  joiner?: string;
  /** It has a workspace of its own: the files wait until its page opens and takes them. */
  outside?: boolean;
}

/** The tools "Continue with" can send results to. */
export const CONTINUE_TOOLS: readonly ContinueTool[] = [
  { id: 'image-resizer', label: 'Resize', icon: 'scaling' },
  { id: 'image-compressor', label: 'Compress', icon: 'shrink' },
  { id: 'image-converter', label: 'Convert', icon: 'arrow-right-left' },
  { id: 'image-cropper', label: 'Crop', icon: 'crop' },
  { id: 'image-rotator', label: 'Rotate', icon: 'rotate-cw' },
  { id: 'image-watermark', label: 'Watermark', icon: 'stamp' },
  { id: 'photo-editor', label: 'Edit', icon: 'sliders-horizontal' },
  { id: 'jpg-to-pdf', label: 'Make a PDF', icon: 'images', joiner: 'from', outside: true },
];

import { ImageUp } from 'lucide-react';
import type { DropWords } from '@/components/files/DropZone';
import { imageCount } from '@/lib/image/words';

/** The image workspace's words for the shared drop zone and picker. */
export const IMAGE_WORDS: DropWords = {
  icon: ImageUp,
  drop: 'Drop images here',
  dropping: 'Drop to add your images',
  add: 'Add your images',
  choose: 'Choose images',
  hint: 'or paste them, or choose them from your device',
  formats: 'JPG, PNG, WebP, AVIF, GIF, BMP, SVG and HEIC. Up to 50 MB each, as many as you like.',
  privacy: 'Your images stay on your device',
  // Every image type, plus extensions some systems don't map to image types.
  accept: 'image/*,.heic,.heif,.avif,.webp,.svg,.bmp',
  multiple: true,
};

/** "12 images removed." */
export const removedMessage = (count: number) => `${imageCount(count)} removed.`;

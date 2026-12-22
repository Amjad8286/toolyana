import type { Tool } from '@/data/types';

const meta = {
  slug: 'image-resizer',
  title: 'Image Resizer – Resize JPG, PNG & WebP Online Free',
  h1: 'Free Online Image Resizer',
  description:
    'Resize images to exact pixels or a percentage, keep the aspect ratio, and convert to JPG, PNG or WebP. Runs in your browser, so your photos are never uploaded.',
  summary: 'Resize and convert JPG, PNG and WebP images in your browser.',
  category: 'image',
  icon: 'scaling',
  region: 'Global',
  updated: '2026-12-14',
  added: '2026-12-14',
  popularity: 10,
  keywords: [
    'resize',
    'photo',
    'picture',
    'jpg',
    'jpeg',
    'png',
    'webp',
    'compress',
    'convert',
    'scale',
    'pixels',
    'kb',
  ],
  intro:
    'Resize any photo to an exact width and height, or scale it by percentage, and download it as JPG, PNG or WebP. Everything happens on your device, so your images stay private and the tool works even on slow connections.',
  howTo: [
    'Drop an image onto the box or click to choose one (JPG, PNG, WebP, GIF or BMP).',
    'Choose to resize by pixels or by percentage.',
    'Keep "Lock aspect ratio" on to avoid stretching the image.',
    'Pick the output format and quality.',
    'Click Resize, then Download.',
  ],
  faqs: [
    {
      q: 'Are my images uploaded to a server?',
      a: 'No. The image is resized with your browser’s built-in canvas, so the file never leaves your device.',
    },
    {
      q: 'Which format should I choose?',
      a: 'Use JPG for photos, PNG for screenshots, logos or images that need transparency, and WebP for the smallest files on websites.',
    },
    {
      q: 'Will resizing reduce quality?',
      a: 'Making an image smaller keeps it sharp. Making it much larger than the original can look blurry, because new pixels have to be invented.',
    },
    {
      q: 'How do I reduce the file size in KB?',
      a: 'Lower the dimensions, choose JPG or WebP, and reduce the quality slider to around 70–80%. The new file size is shown before you download.',
    },
  ],
} satisfies Tool;

export default meta;

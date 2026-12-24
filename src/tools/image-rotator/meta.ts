import type { Tool } from '@/data/types';

const meta = {
  slug: 'image-rotator',
  title: 'Rotate Image Online – Turn, Straighten and Flip Photos',
  h1: 'Free Online Image Rotator',
  description:
    'Rotate many images at once by 90° or any angle, straighten tilted photos and flip them. Works with JPG, PNG, WebP and HEIC, and your images stay on your device.',
  summary: 'Turn images 90° or by any angle, straighten tilted photos and flip them.',
  category: 'image',
  icon: 'rotate-cw',
  region: 'Global',
  updated: '2026-12-24',
  added: '2026-12-24',
  popularity: 4,
  keywords: [
    'rotate',
    'rotator',
    'turn',
    'flip',
    'mirror',
    'straighten',
    'tilted',
    'sideways',
    'upside down',
    '90 degrees',
    '180 degrees',
    'angle',
    'horizontal',
    'vertical',
    'bulk',
    'batch',
    'photo',
    'picture',
    'jpg',
    'jpeg',
    'png',
    'webp',
    'heic',
  ],
  intro:
    'Fix sideways and upside-down photos, straighten a tilted horizon, or mirror an image. Turn every image 90° left or right, or 180°, add an angle to straighten them, and flip them horizontally or vertically. Any image can have its own rotation. Everything happens on your device, so your images are never uploaded.',
  howTo: [
    'Drop your images onto the box, paste them, or click Choose images. You can drop a whole folder too.',
    'Click Rotate left or Rotate right, or use Angle to straighten a tilted photo. Flip them for a mirror image.',
    'To turn one image differently, select it and click Customise this image.',
    'Click Rotate.',
    'Download each image, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'Are my images uploaded to a server?',
      a: 'No. Your images are rotated in your browser, on your device. They, their names and their details are never sent anywhere.',
    },
    {
      q: 'How do I rotate just one image in a batch?',
      a: 'Select it, click Customise this image, then turn it. It gets a Custom badge, and the other images keep the shared settings. Reset puts it back on them.',
    },
    {
      q: 'What happens to the corners when I straighten a photo?',
      a: 'An image turned by an angle that isn’t a quarter turn leaves empty corners. By default they are cut off, so the result is the largest straight rectangle inside the turned image. You can fill them with a colour instead, or leave them transparent in PNG, WebP and AVIF.',
    },
    {
      q: 'Does rotating lower the quality?',
      a: 'Quarter turns and flips move whole pixels, so nothing is blurred. JPG and WebP files are saved again at 90% quality by default, which looks the same for most photos. Choose PNG to keep every detail.',
    },
    {
      q: 'Why do my phone photos already look the right way up?',
      a: 'Phones often store photos sideways, with a note saying how to turn them. This tool follows the note, so you see each photo the way it really looks, and the result is saved the right way up.',
    },
    {
      q: 'Does rotating remove the location from my photos?',
      a: 'Yes. Rotated images are saved fresh, without the hidden camera details (EXIF) and GPS location that many phone photos carry.',
    },
    {
      q: 'How many images can I rotate at once?',
      a: 'As many as you like, up to 50 MB each. They are rotated a few at a time (one at a time on phones), so the page stays responsive. Above about 100 images or 500 MB, smaller batches are quicker, especially on phones.',
    },
  ],
} satisfies Tool;

export default meta;

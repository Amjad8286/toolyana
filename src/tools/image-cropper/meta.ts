import type { Tool } from '@/data/types';

const meta = {
  slug: 'image-cropper',
  title: 'Crop Image Online – Free, by Ratio or Exact Pixels',
  h1: 'Free Online Image Cropper',
  description:
    'Crop many images at once: freely, to a ratio like 1:1 or 16:9, or to exact pixels, with a crop for each image. Your images stay on your device, never uploaded.',
  summary: 'Crop images freely, to a ratio like 1:1 or 16:9, or to exact pixels.',
  category: 'image',
  icon: 'crop',
  region: 'Global',
  updated: '2026-12-24',
  added: '2026-12-24',
  popularity: 5,
  keywords: [
    'crop',
    'cropper',
    'cut',
    'trim',
    'aspect ratio',
    'square',
    '1:1',
    '16:9',
    '9:16',
    '4:3',
    '3:2',
    'pixels',
    'instagram',
    'profile picture',
    'thumbnail',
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
    'Cut images down to the part you want. Drag the box freely, keep a ratio such as 1:1 for profile pictures or 16:9 for video thumbnails, or type the exact pixels. Every image can have its own crop, or share one. Everything happens on your device, so your images are never uploaded.',
  howTo: [
    'Drop your images onto the box, paste them, or click Choose images. You can drop a whole folder too.',
    'Choose a ratio, or keep Free to crop any shape.',
    'Drag the box and its handles, or type the size and position in pixels. Select another image to crop it differently.',
    'Click Crop.',
    'Download each image, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'Are my images uploaded to a server?',
      a: 'No. Your images are cropped in your browser, on your device. They, their names and their details are never sent anywhere.',
    },
    {
      q: 'Can I crop each image differently?',
      a: 'Yes. Select an image and move its box: that crop is only for that image, which gets a Custom badge. Reset puts it back on the shared settings, and Use this crop for all images gives every image the same box.',
    },
    {
      q: 'What happens with a ratio like 1:1?',
      a: 'Each image starts with the largest area of that ratio in its centre, so as little as possible is cut off. Move the box to keep another part; its corners keep the ratio as you drag them.',
    },
    {
      q: 'How do I crop to an exact size in pixels?',
      a: 'Type the width, height and position under Crop in pixels. With a ratio chosen, the other side follows. To make the result a set size, such as 1080 × 1080, crop it here, then use Continue with and Resize.',
    },
    {
      q: 'Can I crop without a mouse?',
      a: 'Yes. Tab to the crop box, then use the arrow keys to move it (hold Shift for bigger steps) and + and − to make it bigger or smaller. The pixel fields work with the keyboard too.',
    },
    {
      q: 'Does cropping lower the quality?',
      a: 'The pixels you keep are not changed. JPG and WebP files are saved again at 90% quality by default, which looks the same for most photos. Choose PNG under Output to keep every detail.',
    },
    {
      q: 'Does cropping remove the location from my photos?',
      a: 'Yes. Cropped images are saved fresh, without the hidden camera details (EXIF) and GPS location that many phone photos carry.',
    },
  ],
} satisfies Tool;

export default meta;

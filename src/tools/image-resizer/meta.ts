import type { Tool } from '@/data/types';

const meta = {
  slug: 'image-resizer',
  title: 'Bulk Image Resizer – Resize JPG, PNG & WebP Online Free',
  h1: 'Free Online Image Resizer',
  description:
    'Resize many photos at once by pixels, percentage, aspect ratio or social media size, and download them in one ZIP. Your images never leave your device.',
  summary: 'Resize many JPG, PNG, WebP and HEIC images at once, in your browser.',
  category: 'image',
  icon: 'scaling',
  region: 'Global',
  updated: '2026-12-24',
  added: '2026-12-14',
  popularity: 10,
  keywords: [
    'resize',
    'bulk',
    'batch',
    'multiple',
    'photo',
    'picture',
    'jpg',
    'jpeg',
    'png',
    'webp',
    'heic',
    'instagram',
    'social media',
    'aspect ratio',
    'zip',
    'scale',
    'pixels',
    'cm',
  ],
  intro:
    'Resize one photo or hundreds at once: to an exact width and height, a percentage, an aspect ratio, a screen width, or the right size for Instagram, Facebook, X, Pinterest and LinkedIn. Download them one by one or all together as a ZIP. Everything happens on your device, so your images are never uploaded.',
  howTo: [
    'Drop your images onto the box, paste them, or click Choose images. You can drop a whole folder too.',
    'Choose how to resize them: by size, percentage, aspect ratio, device or social media post.',
    'If the new shape is different from the photo, choose a fit: crop, bars (colour, blurred or transparent) or stretch.',
    'Check the preview, then click Resize.',
    'Download each image, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'Are my images uploaded to a server?',
      a: 'No. Resizing happens in your browser, on your device. Your images, their names and their details are never sent anywhere, and the tool keeps working if you go offline once the page has loaded.',
    },
    {
      q: 'How many images can I resize at once?',
      a: 'As many as you like, up to 50 MB each. They are resized a few at a time (one at a time on phones), so the page stays responsive. Above about 100 images or 500 MB, smaller batches are quicker, especially on phones.',
    },
    {
      q: 'How do I download all the resized images?',
      a: 'Click Download all (ZIP) to get every image in one ZIP file. You can also download them one by one, or tick a few and download just those.',
    },
    {
      q: 'What happens when the new size has a different shape?',
      a: 'You choose how the image fits. Crop to fill trims the edges. Fit inside adds bars: a colour you pick, a blurred copy of the image, or see-through bars for PNG and WebP. Stretch fills the size by distorting the image.',
    },
    {
      q: 'Which format should I choose?',
      a: 'Same as original keeps each image in its own format, so a JPG stays a JPG. Use JPG for photos, PNG for screenshots, logos and transparency, and WebP for the smallest files on websites. SVG and HEIC files are saved as PNG or JPG.',
    },
    {
      q: 'Does it remove the location from my photos?',
      a: 'Yes. Resized images are saved fresh, without the hidden camera details (EXIF) and GPS location that many phone photos carry. If an image would come out bigger at the same size, your original is kept instead, and that one still has its details.',
    },
    {
      q: 'What does DPI do?',
      a: 'DPI is only used to turn centimetres, millimetres or inches into pixels: 3.5 cm at 300 DPI is 413 pixels. It isn’t written into the file, so the pixel size is what counts.',
    },
  ],
} satisfies Tool;

export default meta;

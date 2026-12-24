import type { Tool } from '@/data/types';

const meta = {
  slug: 'image-compressor',
  title: 'Image Compressor – Reduce Image Size to 20KB, 50KB, 100KB',
  h1: 'Free Online Image Compressor',
  description:
    'Compress many images at once by quality or to a size like 20 KB, 50 KB or 100 KB. Works with JPG, PNG, WebP, AVIF and HEIC, and your images stay on your device.',
  summary: 'Make JPG, PNG, WebP and HEIC images smaller, by quality or to a size like 50 KB.',
  category: 'image',
  icon: 'shrink',
  region: 'Global',
  updated: '2026-12-24',
  added: '2026-12-24',
  popularity: 15,
  keywords: [
    'compress',
    'compressor',
    'reduce',
    'shrink',
    'smaller',
    'optimise',
    'optimize',
    'file size',
    'kb',
    '20kb',
    '50kb',
    '100kb',
    '200kb',
    'mb',
    'bulk',
    'batch',
    'photo',
    'picture',
    'jpg',
    'jpeg',
    'png',
    'webp',
    'avif',
    'heic',
    'zip',
  ],
  intro:
    'Make images smaller for forms, email and websites. Choose a quality, or a file size such as 20 KB, 50 KB, 100 KB or 200 KB, and every image is compressed to fit. Photos keep as much quality as the size allows, and PNG files are made smaller without losing any detail. Everything happens on your device, so your images are never uploaded.',
  howTo: [
    'Drop your images onto the box, paste them, or click Choose images. You can drop a whole folder too.',
    'Choose Quality to say how much to compress, or File size to set the largest size each image may be, such as 50 KB.',
    'Keep each image’s format, or choose JPG, WebP, AVIF or PNG.',
    'Click Compress.',
    'Download each image, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'Are my images uploaded to a server?',
      a: 'No. Your images are compressed in your browser, on your device. They, their names and their details are never sent anywhere.',
    },
    {
      q: 'How do I compress an image to 20 KB, 50 KB or 100 KB?',
      a: 'Choose File size, then pick 20 KB, 50 KB, 100 KB or 200 KB, or Custom to type any size. Each image gets the highest quality that fits. If even the lowest good quality is too big, the image is also made smaller in pixels, and you’re told its new size.',
    },
    {
      q: 'Will the file be exactly the size I chose?',
      a: 'It will be at most that size, usually a little under. 1 KB is counted as 1,000 bytes, so the file also fits forms that count 1 KB as 1,024 bytes. If an image can’t get that small, you get the smallest version it could make and a note saying so.',
    },
    {
      q: 'Why didn’t my PNG get much smaller?',
      a: 'PNG keeps every detail, so it can only shrink so far: the tool optimises it without changing a single pixel. For photos, WebP or JPG make far smaller files. If saving an image again would make it bigger, your original is kept and marked Already optimised.',
    },
    {
      q: 'Which format makes the smallest files?',
      a: 'AVIF is usually the smallest, then WebP, then JPG. AVIF takes longer to make, and some older apps can’t open it. JPG opens everywhere. PNG is best for screenshots and logos, but makes large files from photos.',
    },
    {
      q: 'Does compressing remove the location from my photos?',
      a: 'Yes. Compressed images are saved fresh, without the hidden camera details (EXIF) and GPS location that many phone photos carry. If an image is kept as it was because it couldn’t get smaller, it still has its details.',
    },
    {
      q: 'How many images can I compress at once?',
      a: 'As many as you like, up to 50 MB each. They are compressed a few at a time (one at a time on phones), so the page stays responsive. Above about 100 images or 500 MB, smaller batches are quicker, especially on phones.',
    },
    {
      q: 'Can I compress HEIC photos from an iPhone?',
      a: 'Yes. HEIC photos are opened in your browser and saved as JPG, or as the format you choose, at the quality or size you set.',
    },
  ],
} satisfies Tool;

export default meta;

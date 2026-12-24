import type { Tool } from '@/data/types';

const meta = {
  slug: 'image-watermark',
  title: 'Add a Watermark to Photos Online – Text or Logo, Free',
  h1: 'Free Online Watermark Tool',
  description:
    'Add a text or logo watermark to many photos at once, in a corner or tiled across them. Set the size, opacity and tilt. Your photos and logo stay on your device.',
  summary: 'Put your name or logo on many photos at once, in one place or tiled across them.',
  category: 'image',
  icon: 'stamp',
  region: 'Global',
  updated: '2026-12-24',
  added: '2026-12-24',
  popularity: 3,
  keywords: [
    'watermark',
    'watermarker',
    'add watermark',
    'logo',
    'text',
    'copyright',
    'signature',
    'name',
    'brand',
    'stamp',
    'protect',
    'tiled',
    'repeat',
    'transparent',
    'opacity',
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
    'Sign your photos before you share them. Type your name or a copyright line, or use your logo, and put it in a corner, in the middle, or tiled across the whole picture so it’s hard to crop out. Set its size, opacity and tilt, and give any photo a position of its own. Your photos and your logo stay on your device and are never uploaded.',
  howTo: [
    'Drop your photos onto the box, paste them, or click Choose images. You can drop a whole folder too.',
    'Type your watermark text, or choose Logo and pick your logo image.',
    'Choose where it goes, or Tiled to repeat it across each photo. Set its size and opacity, and check the preview.',
    'Click Watermark.',
    'Download each photo, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'Are my photos or my logo uploaded to a server?',
      a: 'No. The watermark is added in your browser, on your device. Your photos, your logo, their names and their details are never sent anywhere.',
    },
    {
      q: 'Will the watermark look the same on photos of different sizes?',
      a: 'Yes. Its size and margin are measured against each photo’s shorter side, so it takes up the same share of a small photo as of a large one, and the same on portrait and landscape photos.',
    },
    {
      q: 'How do I move the watermark on just one photo?',
      a: 'Select the photo, click Customise this image, then choose another position. It gets a Custom badge, and the other photos keep the shared settings. Reset puts it back on them.',
    },
    {
      q: 'What kind of logo works best?',
      a: 'A PNG with a transparent background, so only the logo itself shows. JPG, WebP, GIF and SVG logos work too. An SVG stays sharp at any size.',
    },
    {
      q: 'Why tile the watermark?',
      a: 'One small watermark in a corner can be cropped off. Tiled copies cover the whole photo, which makes it much harder to use without your permission. A lower opacity keeps the photo easy to see.',
    },
    {
      q: 'Does adding a watermark remove the location from my photos?',
      a: 'Yes. Watermarked photos are saved fresh, without the hidden camera details (EXIF) and GPS location that many phone photos carry.',
    },
    {
      q: 'How many photos can I watermark at once?',
      a: 'As many as you like, up to 50 MB each. They are done a few at a time (one at a time on phones), so the page stays responsive. Above about 100 photos or 500 MB, smaller batches are quicker, especially on phones.',
    },
  ],
} satisfies Tool;

export default meta;

import type { Tool } from '@/data/types';

const meta = {
  slug: 'photo-editor',
  title: 'Photo Editor Online – Adjust Brightness, Colour and Blur',
  h1: 'Free Online Photo Editor',
  description:
    'Brighten, warm up, sharpen or blur many photos at once, or turn them greyscale or sepia. Works with JPG, PNG, WebP and HEIC. Your photos stay on your device.',
  summary: 'Adjust brightness, contrast, colour and sharpness, blur, or go greyscale or sepia.',
  category: 'image',
  icon: 'sliders-horizontal',
  region: 'Global',
  updated: '2026-12-24',
  added: '2026-12-24',
  popularity: 3,
  keywords: [
    'photo editor',
    'image editor',
    'edit',
    'adjust',
    'enhance',
    'brightness',
    'brighten',
    'darken',
    'contrast',
    'saturation',
    'vivid',
    'warmth',
    'warm',
    'cool',
    'colour',
    'color',
    'sharpen',
    'blur',
    'soften',
    'greyscale',
    'grayscale',
    'black and white',
    'sepia',
    'vintage',
    'filter',
    'bulk',
    'batch',
    'jpg',
    'jpeg',
    'png',
    'webp',
    'heic',
  ],
  intro:
    'Fix dark or dull photos and give a batch the same look. Brighten them, add contrast, make the colours richer, warm them up or cool them down, sharpen or blur them, or turn them greyscale or sepia. You see the result as you move each slider, and any photo can have its own settings. Everything happens on your device, so your photos are never uploaded.',
  howTo: [
    'Drop your photos onto the box, paste them, or click Choose images. You can drop a whole folder too.',
    'Move the sliders, or choose Greyscale or Sepia. The preview shows the selected photo as you go.',
    'To edit one photo differently, select it and click Customise this image.',
    'Click Apply edits.',
    'Download each photo, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'Are my photos uploaded to a server?',
      a: 'No. Your photos are edited in your browser, on your device. They, their names and their details are never sent anywhere.',
    },
    {
      q: 'Are my original photos changed?',
      a: 'No. Each edited photo is a new file, made from your original, so the original stays as it was. Every edit starts again from the original, never from an earlier result.',
    },
    {
      q: 'How do I edit just one photo in a batch?',
      a: 'Select it, click Customise this image, then move the sliders. It gets a Custom badge, and the other photos keep the shared settings. Reset puts it back on them.',
    },
    {
      q: 'What does Warmth do?',
      a: 'It shifts the colours towards orange for a warm, golden look, or towards blue for a cool one. Use it to fix photos taken under yellow indoor light or on a grey day.',
    },
    {
      q: 'Does editing lower the quality?',
      a: 'JPG and WebP photos are saved again at 90% quality by default, which looks the same for most photos. Choose PNG under Output to keep every detail.',
    },
    {
      q: 'Does editing remove the location from my photos?',
      a: 'Yes. Edited photos are saved fresh, without the hidden camera details (EXIF) and GPS location that many phone photos carry.',
    },
    {
      q: 'How many photos can I edit at once?',
      a: 'As many as you like, up to 50 MB each. They are edited a few at a time (one at a time on phones), so the page stays responsive. Above about 100 photos or 500 MB, smaller batches are quicker, especially on phones.',
    },
  ],
} satisfies Tool;

export default meta;

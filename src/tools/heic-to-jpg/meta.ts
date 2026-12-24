import type { Tool } from '@/data/types';

const meta = {
  slug: 'heic-to-jpg',
  title: 'HEIC to JPG Converter – Convert iPhone Photos Free',
  h1: 'HEIC to JPG Converter',
  description:
    'Convert iPhone HEIC photos to JPG in your browser, many at once, and download them in one ZIP. Your photos are never uploaded, and their location is removed.',
  summary: 'Turn iPhone HEIC photos into JPGs that open anywhere, in your browser.',
  category: 'image',
  icon: 'smartphone',
  region: 'Global',
  updated: '2026-12-24',
  added: '2026-12-24',
  popularity: 8,
  keywords: [
    'heic',
    'heif',
    'jpg',
    'jpeg',
    'iphone',
    'ipad',
    'ios',
    'apple',
    'photo',
    'convert',
    'converter',
    'windows',
    'bulk',
    'batch',
    'zip',
  ],
  intro:
    'iPhones and iPads save photos as HEIC, which many Windows PCs, websites and apps can’t open. Convert them to JPG here, one photo or hundreds at once, and they’ll open anywhere. The conversion happens on your device, so your photos are never uploaded.',
  howTo: [
    'Drop your HEIC photos onto the box, or click Choose images. On an iPhone, choose them from your photo library or the Files app.',
    'JPG is already chosen. Change the quality if you like: 90% keeps photos looking as they did.',
    'Click Convert.',
    'Download each JPG, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'What is a HEIC file?',
      a: 'HEIC (also called HEIF) is the format iPhones and iPads save photos in by default. It keeps photos smaller than JPG, but many Windows PCs, websites, upload forms and older apps can’t open it. A JPG opens everywhere.',
    },
    {
      q: 'Are my photos uploaded to a server?',
      a: 'No. Your photos are converted in your browser, on your device. They, their names and their details are never sent anywhere.',
    },
    {
      q: 'Will my photos be the right way up?',
      a: 'Yes. The rotation saved with each photo is applied, so the JPG looks the way the photo does on your phone.',
    },
    {
      q: 'Does the JPG keep the date, camera and location?',
      a: 'No. The JPG is saved fresh, without the hidden details (EXIF) and GPS location the original carries. That makes it safer to share or post.',
    },
    {
      q: 'How do I stop my iPhone saving photos as HEIC?',
      a: 'Open Settings, then Camera, then Formats, and choose Most Compatible. New photos are then saved as JPG. Photos you’ve already taken stay HEIC, so convert those here.',
    },
    {
      q: 'Which quality should I choose?',
      a: 'The default, 90%, looks the same as the original in most photos. Lower it for smaller files, for example to email many photos. Raise it only if you plan to edit the photos further.',
    },
    {
      q: 'Can I convert HEIC to PNG or WebP instead?',
      a: 'Yes. Choose PNG or WebP under Convert to. PNG keeps every detail but makes large files from photos. WebP makes smaller files than JPG and opens in all current browsers.',
    },
    {
      q: 'How many photos can I convert at once?',
      a: 'As many as you like, up to 50 MB each. They are converted a few at a time (one at a time on phones), so the page stays responsive. Above about 100 photos or 500 MB, smaller batches are quicker, especially on phones.',
    },
  ],
} satisfies Tool;

export default meta;

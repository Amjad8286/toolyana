import type { Tool } from '@/data/types';

const meta = {
  slug: 'webp-to-jpg',
  title: 'WebP to JPG Converter – Convert WebP Images Free',
  h1: 'WebP to JPG Converter',
  description:
    'Convert WebP images to JPG in your browser, many at once, and download them in one ZIP. See-through areas are filled with white or a colour you pick.',
  summary: 'Turn WebP images into JPGs that open in any app, in your browser.',
  category: 'image',
  icon: 'file-image',
  region: 'Global',
  updated: '2026-12-24',
  added: '2026-12-24',
  popularity: 7,
  keywords: [
    'webp',
    'jpg',
    'jpeg',
    'convert',
    'converter',
    'google',
    'website',
    'web image',
    'save image',
    'photo',
    'picture',
    'bulk',
    'batch',
    'zip',
  ],
  intro:
    'Images saved from websites often turn out to be WebP files, which some apps, editors and upload forms won’t accept. Convert them to JPG here, one image or hundreds at once. The conversion happens on your device, so your images are never uploaded.',
  howTo: [
    'Drop your WebP images onto the box, paste them, or click Choose images.',
    'JPG is already chosen. Change the quality if you like, and the colour that fills see-through areas.',
    'Click Convert.',
    'Download each JPG, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'What is a WebP file?',
      a: 'WebP is an image format made by Google for the web. It makes smaller files than JPG and PNG, so many websites use it, but some older apps, photo editors and upload forms don’t accept it. A JPG works almost everywhere.',
    },
    {
      q: 'Why do images I save from websites turn out to be WebP?',
      a: 'Many websites send WebP to browsers that can show it, because it loads faster. When you save the image, you get that WebP file, even if the page showed a photo you expected to be a JPG.',
    },
    {
      q: 'Are my images uploaded to a server?',
      a: 'No. Your images are converted in your browser, on your device. They, their names and their details are never sent anywhere.',
    },
    {
      q: 'What happens to transparent areas?',
      a: 'JPG has no transparency, so see-through areas are filled with white, or black, or any colour you choose. To keep the transparency, convert to PNG instead.',
    },
    {
      q: 'Can I convert animated WebP files?',
      a: 'Only the first frame is converted, because a JPG holds one picture. Each animated file shows a note saying so.',
    },
    {
      q: 'Why is my JPG bigger than the WebP?',
      a: 'WebP compresses better than JPG, so the same picture often takes more space as a JPG. Lower the quality for a smaller file, or use the image compressor afterwards.',
    },
    {
      q: 'Which quality should I choose?',
      a: 'The default, 90%, looks the same as the original in most images. Lower it for smaller files.',
    },
  ],
} satisfies Tool;

export default meta;

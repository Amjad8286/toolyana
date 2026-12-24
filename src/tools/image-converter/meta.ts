import type { Tool } from '@/data/types';

const meta = {
  slug: 'image-converter',
  title: 'Image Converter – Convert to JPG, PNG, WebP, AVIF or ICO',
  h1: 'Free Online Image Converter',
  description:
    'Convert many images at once to JPG, PNG, WebP, AVIF, GIF, BMP or ICO, from any common format including HEIC and SVG. Your images never leave your device.',
  summary: 'Convert images to JPG, PNG, WebP, AVIF, GIF, BMP or ICO, in your browser.',
  category: 'image',
  icon: 'arrow-right-left',
  region: 'Global',
  updated: '2026-12-24',
  added: '2026-12-24',
  popularity: 6,
  keywords: [
    'convert',
    'converter',
    'change format',
    'format',
    'bulk',
    'batch',
    'photo',
    'picture',
    'jpg',
    'jpeg',
    'png',
    'webp',
    'avif',
    'gif',
    'bmp',
    'ico',
    'icon',
    'favicon',
    'svg',
    'heic',
    'zip',
  ],
  intro:
    'Change the format of one image or hundreds at once. Convert to JPG, PNG, WebP, AVIF, GIF, BMP or ICO, from JPG, PNG, WebP, AVIF, GIF, BMP, SVG or HEIC, and download the results one by one or in a ZIP. Everything happens on your device, so your images are never uploaded.',
  howTo: [
    'Drop your images onto the box, paste them, or click Choose images. You can drop a whole folder too.',
    'Choose the format to convert to.',
    'For JPG, WebP and AVIF, set the quality. For JPG and BMP, choose the colour that fills transparent areas.',
    'Click Convert.',
    'Download each image, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'Are my images uploaded to a server?',
      a: 'No. Your images are converted in your browser, on your device. They, their names and their details are never sent anywhere.',
    },
    {
      q: 'Which formats can I convert?',
      a: 'You can convert JPG, PNG, WebP, AVIF, GIF, BMP, SVG and HEIC images, to JPG, PNG, WebP, AVIF, GIF, BMP or ICO. The format is read from the file itself, so a file with the wrong extension still works.',
    },
    {
      q: 'Which format should I choose?',
      a: 'JPG for photos that must open anywhere. PNG for screenshots, logos and anything with transparency. WebP or AVIF for the smallest files on websites. ICO for website and Windows icons. GIF and BMP are mainly for older programs that need them.',
    },
    {
      q: 'What happens to transparent areas?',
      a: 'PNG, WebP, AVIF and ICO keep them. GIF keeps them too, but each pixel is either fully clear or fully solid, so soft edges become hard. JPG and BMP have no transparency, so those areas are filled with white or a colour you choose.',
    },
    {
      q: 'How do I make an ICO file or favicon?',
      a: 'Choose ICO. Each icon file holds several sizes, up to 256 × 256 px, so it stays sharp in browser tabs, on desktops and in apps. Bigger images are shrunk to 256 px, keeping their shape. Square images work best.',
    },
    {
      q: 'Can I convert animated GIF or WebP files?',
      a: 'Only the first frame is converted, and each animated file shows a note saying so. This tool makes still images, not animations.',
    },
    {
      q: 'Why does converting to AVIF take longer?',
      a: 'AVIF makes very small files, but they take much more work to make than JPG or WebP: a few seconds for a 12-megapixel photo on a computer, and longer on a phone. The first time, the page also downloads the AVIF encoder, so it starts a moment later. The page stays usable while it works.',
    },
    {
      q: 'Does converting remove the location from my photos?',
      a: 'Yes. Converted images are saved fresh, without the hidden camera details (EXIF) and GPS location that many phone photos carry. If an image is already in the chosen format and saving it again would make it bigger, your original is kept, and it still has its details.',
    },
  ],
} satisfies Tool;

export default meta;

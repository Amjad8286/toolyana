import type { Tool } from '@/data/types';

const meta = {
  slug: 'jpg-to-pdf',
  title: 'JPG to PDF – Convert Images to PDF Free, No Upload',
  h1: 'JPG to PDF',
  description:
    'Turn JPG, PNG, HEIC and other images into one PDF. Put them in order, turn them, and choose the page size and margins. Free, and nothing is uploaded.',
  summary: 'Turn photos, scans and screenshots into one PDF, in the order you like.',
  category: 'pdf',
  icon: 'images',
  region: 'Global',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'image to pdf',
    'images to pdf',
    'photo to pdf',
    'picture to pdf',
    'png to pdf',
    'heic to pdf',
    'webp to pdf',
    'jpeg to pdf',
    'scan to pdf',
    'screenshot to pdf',
    'combine images into pdf',
    'convert photos to one pdf',
  ],
  intro:
    'Turn photos, scans and screenshots into one PDF, with a page for each image. See every page as it will look, put them in order, and turn any that lie on their side. Everything happens on your device, so your images are never uploaded.',
  howTo: [
    'Drop your images onto the box, paste them, or click Choose images.',
    'Put them in order: drag them, use the arrows, or click Sort by name.',
    'If an image lies on its side, click its turn button.',
    'Choose the page size, the page direction and the margin. The pictures show what you will get.',
    'Click Make a PDF, then Download.',
  ],
  faqs: [
    {
      q: 'Are my images uploaded to a server?',
      a: 'No. The PDF is made in your browser, on your device. Your images and their names are never sent anywhere.',
    },
    {
      q: 'Which images can I use?',
      a: 'JPG, PNG, HEIC (iPhone photos), WebP, AVIF, GIF, BMP and SVG, up to 50 MB each. You can mix them in one PDF. Of an animated image, the PDF shows the first frame.',
    },
    {
      q: 'Does the PDF lower the quality of my images?',
      a: 'No. JPG and PNG images go in as they are, at full size. HEIC, WebP and AVIF images are first saved as high-quality JPG, and GIF, BMP and SVG as PNG.',
    },
    {
      q: 'How do I make the PDF smaller?',
      a: 'The PDF is about as big as its images together. Put the finished PDF through our Compress PDF tool, which makes the pictures as small as the page needs. If you need the images themselves to be smaller too, run them through our Image Compressor first, then click Make a PDF under Continue with.',
    },
    {
      q: 'What does the Same as image page size do?',
      a: 'Each page takes the shape of its image, with nothing around it. It suits screenshots and photos that will be read on a screen. For printing, choose A4 or US Letter.',
    },
    {
      q: 'Does the PDF show where my photos were taken?',
      a: 'No. The location, the date, the camera’s details and other hidden notes in JPG photos are left out. Anything you can see in the picture itself is of course still there.',
    },
  ],
} satisfies Tool;

export default meta;

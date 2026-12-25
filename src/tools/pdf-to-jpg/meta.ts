import type { Tool } from '@/data/types';

const meta = {
  slug: 'pdf-to-jpg',
  title: 'PDF to JPG – Save PDF Pages as Images Free, No Upload',
  h1: 'PDF to JPG',
  description:
    'Save the pages of a PDF as JPG or PNG images, at 72, 150 or 300 DPI. Take all pages or only some, and get them in one ZIP. Free, and nothing is uploaded.',
  summary: 'Save the pages of a PDF as JPG or PNG images, sharp enough for screens or print.',
  category: 'pdf',
  icon: 'file-image',
  region: 'Global',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'pdf to jpeg',
    'pdf to png',
    'pdf to image',
    'pdf to picture',
    'pdf to photo',
    'convert pdf to jpg',
    'save pdf as image',
    'pdf page as image',
    'pdf to jpg 300 dpi',
    'high resolution',
    'export pdf pages',
    'pdf screenshot',
  ],
  intro:
    'Save the pages of a PDF as images, for a chat, a slide, a website or a form that only takes pictures. Choose the pages, the format and how sharp they should be. Everything happens on your device, so your PDF is never uploaded.',
  howTo: [
    'Drop your PDFs onto the box, or click Choose PDFs. If one is locked, type its password on its row.',
    'To save only some pages, click Pages on the row of that PDF, then type them or click their pictures.',
    'Choose JPG or PNG, then the resolution: 150 DPI for screens, 300 DPI for printing.',
    'Click Save, then download the images one at a time, or all of them in one ZIP.',
  ],
  faqs: [
    {
      q: 'Are my PDFs uploaded to a server?',
      a: 'No. Your browser draws the pages and saves them on your device. Your files, their names and any password you type are never sent anywhere.',
    },
    {
      q: 'Which resolution should I choose?',
      a: '150 DPI is clear on screens and right for messages, slides and websites. Choose 300 DPI for printing, or when the page has small text. 72 DPI gives the smallest files. An A4 page becomes 595 × 842 pixels at 72 DPI, 1,240 × 1,754 at 150 and 2,480 × 3,508 at 300.',
    },
    {
      q: 'Should I save as JPG or PNG?',
      a: 'JPG suits most pages: the files are smaller, and every app and form takes them. PNG keeps the edges of text and lines perfectly crisp, which is better for drawings, charts and tables, but pages with photos become much larger.',
    },
    {
      q: 'Can I save only one page?',
      a: 'Yes. Click Pages on the PDF’s row and type its number, such as 3, or a list such as 1-3, 5. You can also click the pages. Each page becomes an image of its own, with its number in the file name.',
    },
    {
      q: 'Can I get only the photos that are in a PDF?',
      a: 'No. This tool saves whole pages as they look, with their text. To keep just one part of a page, save the page here, then cut the part out with our Image Cropper.',
    },
    {
      q: 'What about very large pages, such as posters and plans?',
      a: 'A browser can only draw so many pixels at once, and a phone fewer than a computer. If a page is too large for the resolution you chose, it is saved at the highest one that works, and its row says which.',
    },
  ],
} satisfies Tool;

export default meta;

import type { Tool } from '@/data/types';

const meta = {
  slug: 'compress-pdf',
  title: 'Compress PDF – Reduce PDF File Size Free, No Upload',
  h1: 'Compress PDF',
  description:
    'Make PDFs smaller for email and upload forms. Pictures and scans shrink, while text stays sharp and searchable. Free, private, and nothing is uploaded.',
  summary: 'Make PDFs smaller for email and upload forms, with text as sharp as before.',
  category: 'pdf',
  icon: 'fold-vertical',
  region: 'Global',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'pdf compressor',
    'reduce pdf size',
    'shrink pdf',
    'make pdf smaller',
    'pdf size reducer',
    'compress pdf for email',
    'compress scanned pdf',
    'pdf file size',
    'optimise pdf',
    'optimize pdf',
    'large pdf',
    'pdf too big',
  ],
  intro:
    'Make a PDF smaller, so that it fits an email or an upload form. Scans, photos and other large pictures are saved again at the size the page needs, while text stays real text, as sharp as before. Everything happens on your device, so your PDF is never uploaded.',
  howTo: [
    'Drop your PDFs onto the box, or click Choose PDFs. If one is locked, type its password on its row.',
    'Choose how far to go: Light, Medium or Strong. Medium suits most files.',
    'Click Compress PDF. A long scan can take a minute.',
    'See how much smaller each file is, then download them one at a time, or all in one ZIP.',
    'Not small enough? Click Change something and choose Strong.',
  ],
  faqs: [
    {
      q: 'Is my PDF uploaded to a server?',
      a: 'No. The work happens in your browser, on your device. Your files, their names and any password you type are never sent anywhere.',
    },
    {
      q: 'How much smaller will my PDF be?',
      a: 'It depends on what is in it. Scans and photos at a high resolution shrink the most, often to less than half. A PDF that is only text may get a few percent smaller, or not at all. Each result shows the size before and after, and a file that can’t get smaller comes back as it was.',
    },
    {
      q: 'What do Light, Medium and Strong mean?',
      a: 'They set how much detail pictures keep. Light keeps up to 220 dots per inch, sharp enough for good printing. Medium keeps up to 150, clear on screens and fine for everyday printing. Strong keeps up to 100 and saves them at a lower quality, so photos look softer, and small print in a scan gets harder to read.',
    },
    {
      q: 'Does the text lose quality?',
      a: 'No. Text, lines and drawings aren’t turned into pictures, so they stay as sharp as before, and text can still be selected, searched and copied. In a scan, though, the words you see are part of a picture. Look at a few pages before you send it.',
    },
    {
      q: 'How do I get a PDF under 1 MB, or under 200 KB?',
      a: 'Try Medium first, then Strong. If the file is still too big, use Split PDF to keep only the pages you need, then compress those. For a form that takes images too, PDF to JPG can save a page as a picture, and our Image Compressor can bring that under an exact size, such as 200 KB.',
    },
    {
      q: 'What is kept, and what is taken out?',
      a: 'Links, bookmarks, form fields, comments, layers, attached files and the tags that screen readers use are kept. What goes is what you can’t see: old versions of pages, repeated copies of fonts and pictures, small preview images, and private data that editing programs leave behind. The new file isn’t a safe way to hide information, though: text under a black box is still there.',
    },
    {
      q: 'What happens to passwords and signatures?',
      a: 'A locked PDF opens without a password once it is compressed, so take care where you keep it. A digital signature is only valid for the file it was made on. Its stamp still shows, but it no longer counts, so send the original where the signature matters.',
    },
  ],
} satisfies Tool;

export default meta;

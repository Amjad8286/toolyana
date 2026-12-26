import type { Tool } from '@/data/types';

const meta = {
  slug: 'compress-pdf',
  title: 'Compress PDF Free – Under 200 KB, 1 MB or Your Own Limit',
  h1: 'Compress PDF',
  description:
    'Make PDFs smaller for email, or fit them under a limit such as 200 KB for an upload form. Text stays sharp. Free, private, and nothing is uploaded.',
  summary:
    'Make PDFs smaller, or fit them under a size such as 200 KB, with text as sharp as before.',
  category: 'pdf',
  icon: 'fold-vertical',
  region: 'Global',
  updated: '2026-12-26',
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
    'compress pdf to 200kb',
    'compress pdf to 100kb',
    'compress pdf to 500kb',
    'compress pdf to 1mb',
    'pdf under 200 kb',
  ],
  intro:
    'Make a PDF smaller, so that it fits an email or an upload form. Choose how far to go, or give the largest size the form takes. Scans, photos and other large pictures are saved again at the size the page needs, while text stays real text, as sharp as before. Everything happens on your device, so your PDF is never uploaded.',
  howTo: [
    'Drop your PDFs onto the box, or click Choose PDFs. If one is locked, type its password on its row.',
    'Choose how far to go: Light, Medium or Strong. Medium suits most files. If a form sets a limit, choose File size instead, and pick the size.',
    'Click Compress PDF. A long scan can take a minute.',
    'See how much smaller each file is, then download them one at a time, or all in one ZIP.',
    'Not small enough? Click Change something, then choose Strong or a smaller file size.',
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
      a: 'Under Compress by, choose File size, then pick 100 KB, 200 KB, 500 KB, 1 MB or 2 MB, or type a size of your own. The tool tries up to three times and gives you the sharpest pictures that fit. Text can’t be made smaller this way, so a file with many pages or fonts may stay over the limit, and the result says so. Then use Split PDF to keep only the pages you need, and compress those.',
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

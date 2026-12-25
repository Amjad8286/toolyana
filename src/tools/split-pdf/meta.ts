import type { Tool } from '@/data/types';

const meta = {
  slug: 'split-pdf',
  title: 'Split PDF – Extract or Separate Pages Free, No Upload',
  h1: 'Split PDF',
  description:
    'Take pages out of a PDF, or cut it into several by page range or every few pages. See each page as you choose. Free, private, and nothing is uploaded.',
  summary: 'Take pages out of a PDF, or cut it into several by range or every few pages.',
  category: 'pdf',
  icon: 'scissors',
  region: 'Global',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'extract pdf pages',
    'separate pdf',
    'pdf splitter',
    'cut pdf',
    'divide pdf',
    'pdf page extractor',
    'remove pages from pdf',
    'delete pdf pages',
    'save one page of pdf',
    'break up pdf',
    'one page per pdf',
    'reorder pdf pages',
  ],
  intro:
    'Save some pages of a PDF as a new file, or cut a long PDF into several. Pick pages by clicking their pictures or by typing their numbers. Everything happens on your device, so your PDF is never uploaded.',
  howTo: [
    'Drop your PDF onto the box, or click Choose a PDF. If it is locked, type its password.',
    'Choose how to split it: take pages out, by range, or every few pages.',
    'Click the pages you want, or type them, such as 1-3, 5. For ranges, click each page where a new PDF starts.',
    'Click the button to split it. It says how many pages or PDFs you will get.',
    'Download the new PDF. If there are several, get them one at a time or all in one ZIP.',
  ],
  faqs: [
    {
      q: 'Is my PDF uploaded to a server?',
      a: 'No. The splitting happens in your browser, on your device. Your file, its name and any password you type are never sent anywhere.',
    },
    {
      q: 'How do I save just one page of a PDF?',
      a: 'Choose Take pages out, click the page, then click Take out 1 page. The new PDF has only that page.',
    },
    {
      q: 'How do I delete pages from a PDF?',
      a: 'Choose Take pages out and click All, then click the pages you don’t want, so that their ticks go away. The new PDF has all the other pages.',
    },
    {
      q: 'How do I save every page as its own PDF?',
      a: 'Choose Every few pages and leave 1 in the box. A 30-page PDF gives 30 files, numbered so that they sort in page order.',
    },
    {
      q: 'Can hidden parts of the other pages end up in the new PDF?',
      a: 'This tool is made to prevent that. Each new PDF is built from the pages you chose and what they need to show, and text, pictures and links that belong to other pages are left out. If a page you keep has text under a black box, though, that text is still in the file, as it is in the original.',
    },
    {
      q: 'Can I split a password-protected PDF?',
      a: 'Yes, if you know the password. It is used only on your device. The new PDFs open without a password, so take care where you keep them.',
    },
    {
      q: 'What isn’t kept?',
      a: 'Bookmarks, attached files and the tags that screen readers use aren’t kept, and a digital signature is no longer valid, though its stamp still shows. Text stays selectable, filled form fields keep their values, and pictures keep their quality.',
    },
  ],
} satisfies Tool;

export default meta;

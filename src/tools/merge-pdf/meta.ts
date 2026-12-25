import type { Tool } from '@/data/types';

const meta = {
  slug: 'merge-pdf',
  title: 'Merge PDF – Combine PDF Files Online Free, No Upload',
  h1: 'Merge PDF',
  description:
    'Combine PDFs into one file, in any order, with only the pages you want. It opens locked files if you know the password. Free, and nothing is uploaded.',
  summary: 'Join PDFs into one file, in any order, with only the pages you want.',
  category: 'pdf',
  icon: 'combine',
  region: 'Global',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'combine pdf',
    'join pdf',
    'pdf merger',
    'pdf joiner',
    'pdf combiner',
    'merge pdf files',
    'put pdfs together',
    'append pdf',
    'one pdf',
    'bank statements',
    'scans',
    'documents',
  ],
  intro:
    'Join two or more PDFs into one, in the order you like. Use whole files or only some pages of each, and see the pages before you start. Everything happens on your device, so your PDFs are never uploaded.',
  howTo: [
    'Drop your PDFs onto the box, or click Choose PDFs. You can add more at any time.',
    'Put them in order: drag them, use the arrows, or click Sort by name.',
    'To use only some pages of a PDF, click Pages, then type them (such as 1-3, 5) or click their pictures.',
    'If a PDF is locked, type its password on its row.',
    'Click Merge, then Download.',
  ],
  faqs: [
    {
      q: 'Are my PDFs uploaded to a server?',
      a: 'No. The merging happens in your browser, on your device. Your files, their names and any password you type are never sent anywhere.',
    },
    {
      q: 'Can I merge only some pages of a PDF?',
      a: 'Yes. Click Pages on its row, then type page numbers and ranges such as 1-3, 5, or click the pages. They go in the order you type them, and 5-1 puts them in backwards. To put one PDF in the middle of another, add the outer one twice and choose different pages each time.',
    },
    {
      q: 'Can I merge password-protected PDFs?',
      a: 'Yes, if you know the password. Type it on the file’s row. It is used only on your device, and it is tried on your other locked files too, which saves time with bank statements that share one. The new PDF opens without a password, so take care where you keep it.',
    },
    {
      q: 'Does merging lower the quality?',
      a: 'No. Pages are copied as they are, with the same text, fonts and pictures. Text stays selectable and searchable.',
    },
    {
      q: 'What happens to signatures, forms and bookmarks?',
      a: 'A digital signature is only valid for the file it was made on, so the new PDF shows its stamp but the signature no longer counts. Filled form fields keep their values and can still be edited. Links keep working if the page they go to is in the new PDF. Bookmarks, attached files and the tags that screen readers use aren’t kept.',
    },
    {
      q: 'How many PDFs can I merge, and how big can they be?',
      a: 'There is no set number, and each file can be up to 500 MB. Everything has to fit in your browser’s memory, so do very large jobs on a computer rather than a phone. If the new PDF is too big to send, put it through our Compress PDF tool.',
    },
  ],
} satisfies Tool;

export default meta;

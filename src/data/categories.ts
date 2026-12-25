import type { Category } from './types';

export type { Category, CategorySlug } from './types';

/** Every category, in display order. A category with no tools stays out of menus and the sitemap. */
export const categories: Category[] = [
  {
    slug: 'finance',
    name: 'Tax & Salary Calculators',
    shortName: 'Tax & salary',
    description:
      'Free calculators for taxes, deductions, salaries, pay commissions and savings in the US and India.',
    icon: 'calculator',
    applicationCategory: 'FinanceApplication',
  },
  {
    slug: 'image',
    name: 'Image Tools',
    shortName: 'Image',
    description:
      'Resize, compress, convert, crop, rotate, watermark and edit images in your browser. Nothing is uploaded.',
    icon: 'image',
    applicationCategory: 'MultimediaApplication',
  },
  {
    slug: 'pdf',
    name: 'PDF Tools',
    shortName: 'PDF',
    description: 'Merge, split, compress and convert PDF files privately in your browser.',
    icon: 'file-text',
    applicationCategory: 'UtilitiesApplication',
  },
  {
    slug: 'qr-barcode',
    name: 'QR & Barcodes',
    shortName: 'QR & barcodes',
    description:
      'Make QR codes and barcodes that scan, at the right size for print. Nothing you type is sent anywhere.',
    icon: 'qr-code',
    applicationCategory: 'UtilitiesApplication',
  },
  {
    slug: 'construction',
    name: 'Building Calculators',
    shortName: 'Building',
    description:
      'Roof pitch, angles, rafter lengths and areas for builders, roofers and home projects.',
    icon: 'hard-hat',
    applicationCategory: 'UtilitiesApplication',
  },
  {
    slug: 'developer',
    name: 'Developer Tools',
    shortName: 'Developer',
    description:
      'Token counts and API costs for AI models, worked out in your browser. Nothing you paste is sent anywhere.',
    icon: 'braces',
    applicationCategory: 'DeveloperApplication',
  },
];

export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);

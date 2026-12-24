import type { Category } from './types';

export type { Category, CategorySlug } from './types';

/** Every category, in display order. A category with no tools stays out of menus and the sitemap. */
export const categories: Category[] = [
  {
    slug: 'finance',
    name: 'Tax & Salary Calculators',
    shortName: 'Tax & salary',
    description:
      'Free calculators for taxes, deductions, salaries and pay commissions in the US and India.',
    icon: 'calculator',
  },
  {
    slug: 'image',
    name: 'Image Tools',
    shortName: 'Image',
    description:
      'Resize, compress, convert, crop, rotate, watermark and edit images in your browser. Nothing is uploaded.',
    icon: 'image',
  },
  {
    slug: 'pdf',
    name: 'PDF Tools',
    shortName: 'PDF',
    description: 'Merge, split and convert PDF files privately in your browser.',
    icon: 'file-text',
  },
];

export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);

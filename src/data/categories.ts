export type CategorySlug = 'finance' | 'image' | 'pdf';

export interface Category {
  slug: CategorySlug;
  name: string;
  description: string;
  icon: string;
}

export const categories: Category[] = [
  {
    slug: 'finance',
    name: 'Tax & Salary Calculators',
    description:
      'Free calculators for taxes, deductions, salaries and pay commissions in the US and India.',
    icon: '🧮',
  },
  {
    slug: 'image',
    name: 'Image Tools',
    description: 'Resize, convert and compress images right in your browser. Nothing is uploaded.',
    icon: '🖼️',
  },
  {
    slug: 'pdf',
    name: 'PDF Tools',
    description: 'Merge, split and convert PDF files privately in your browser.',
    icon: '📄',
  },
];

export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);

import { SOURCES as US_TAX } from '@/lib/us-tax/rates';

/**
 * What the tips and overtime calculator cites besides the figures it shares with the other US tax
 * calculators (src/lib/us-tax/rates.ts: brackets, standard deduction and the Schedule 1-A limits,
 * and when they were checked).
 */
export const SOURCES = {
  ...US_TAX,
  notice: {
    label: 'IRS Notice 2025-69 (tips and overtime)',
    href: 'https://www.irs.gov/pub/irs-drop/n-25-69.pdf',
  },
  occupations: {
    label: 'IRS list of tipped occupations',
    href: 'https://www.irs.gov/TippedOccupations',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

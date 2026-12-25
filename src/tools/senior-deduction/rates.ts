import { SOURCES as US_TAX } from '@/lib/us-tax/rates';

/**
 * What the senior deduction calculator cites besides the figures it shares with the other US tax
 * calculators (src/lib/us-tax/rates.ts). The rule is one paragraph of the tax code: $6,000 a
 * person, the 6% cut, the joint return and the Social Security number.
 */
export const SOURCES = {
  ...US_TAX,
  law: {
    label: '26 U.S.C. § 151(d)(5)(C) (deduction for seniors)',
    href: 'https://uscode.house.gov/us/usc/t26/s151/',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

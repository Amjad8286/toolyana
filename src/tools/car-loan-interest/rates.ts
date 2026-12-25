import { SOURCES as US_TAX } from '@/lib/us-tax/rates';

/**
 * What the car loan interest calculator cites besides the figures it shares with the other US tax
 * calculators (src/lib/us-tax/rates.ts). The rules on what counts are in the final regulations,
 * Treasury Decision 10054 of September 2026: 26 CFR 1.163-16.
 */
export const SOURCES = {
  ...US_TAX,
  regulations: {
    label: 'T.D. 10054 (final rules on car loan interest)',
    href: 'https://www.irs.gov/irb/2026-39_irb',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

/** Where the regulations send people to check the plant a vehicle was built in. */
export const VIN_DECODER = 'https://www.nhtsa.gov/vin-decoder';

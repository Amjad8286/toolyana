import { boolCodec, enumCodec, numberCodec, type Schema } from '@/lib/calculator/hash-state';
import { MAX_AMOUNT, MAX_YEARS, type GratuityInput } from './logic';

/** The calculator's id in "Copy link" links: `#c=gratuity&v=1&…`. */
export const GRATUITY_ID = 'gratuity';

/** The example the calculator opens with: ₹50,000 a month, leaving after 7 years and 8 months. */
export const EXAMPLE: GratuityInput = {
  basic: 50_000,
  total: '',
  years: 7,
  months: 8,
  job: 'permanent',
  ending: 'leaving',
  covered: true,
  offered: '',
  earlier: '',
};

const amount = numberCodec({ max: MAX_AMOUNT });

// What a "Copy link" carries: numbers and choices only.
export const SCHEMA: Schema<GratuityInput> = {
  basic: amount,
  total: amount,
  years: numberCodec({ max: MAX_YEARS, decimals: 0 }),
  months: numberCodec({ max: 11, decimals: 0 }),
  job: enumCodec(['permanent', 'fixed'] as const),
  ending: enumCodec(['leaving', 'disablement', 'death'] as const),
  covered: boolCodec,
  offered: amount,
  earlier: amount,
};

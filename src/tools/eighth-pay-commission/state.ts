import { boolCodec, enumCodec, numberCodec, type Schema } from '@/lib/calculator/hash-state';
import {
  MAX_DA,
  MAX_DEDUCTIONS,
  MAX_FACTOR,
  MAX_NEW_DA,
  MIN_FACTOR,
  MONTHS,
  type PayInput,
} from './logic';
import { officialFactor } from './official';
import { DEFAULT_DA_ASSUMPTION, LEVELS, MAX_BASIC, MAX_PENSION, OFFICIAL } from './rates';

/** The calculator's id in "Copy link" links: `#c=pay8&v=1&…`. */
export const PAY_ID = 'pay8';

const FROM = OFFICIAL?.startsOn?.slice(0, 7) ?? '2026-01';

/**
 * The example the calculator opens with: the first worked example (basic ₹35,400, Level 6, at the
 * 7th CPC's factor of 2.57, arrears for January to December 2026 on basic and DA). Once there are
 * official figures, it opens with those.
 */
export const EXAMPLE: PayInput = {
  mode: 'employee',
  level: '6',
  cell: 1,
  basic: '',
  city: 'X',
  ta: 'higher',
  scheme: 'nps',
  otherDeductions: '',
  pension: '',
  factor: officialFactor({ mode: 'employee', level: '6' }) ?? 2.57,
  from: FROM,
  to: `${FROM.slice(0, 4)}-12`,
  includeHra: false,
  daAssumption: DEFAULT_DA_ASSUMPTION,
  newDa: 0,
  hraAfter: 'reset',
};

// What a "Copy link" carries: numbers and choices only.
export const SCHEMA: Schema<PayInput> = {
  mode: enumCodec(['employee', 'pensioner'] as const),
  level: enumCodec(LEVELS.map((l) => l.key)),
  cell: numberCodec({ max: 40, decimals: 0, allowEmpty: false }),
  basic: numberCodec({ max: MAX_BASIC, decimals: 0 }),
  city: enumCodec(['X', 'Y', 'Z'] as const),
  ta: enumCodec(['higher', 'other', 'none'] as const),
  scheme: enumCodec(['nps', 'ups', 'gpf'] as const),
  otherDeductions: numberCodec({ max: MAX_DEDUCTIONS }),
  pension: numberCodec({ max: MAX_PENSION, decimals: 0 }),
  factor: numberCodec({ min: MIN_FACTOR, max: MAX_FACTOR, decimals: 3 }),
  from: enumCodec(MONTHS),
  to: enumCodec(MONTHS),
  includeHra: boolCodec,
  daAssumption: numberCodec({ max: MAX_DA }),
  newDa: numberCodec({ max: MAX_NEW_DA }),
  hraAfter: enumCodec(['reset', 'keep'] as const),
};

import { boolCodec, enumCodec, numberCodec, type Schema } from '@/lib/calculator/hash-state';
import { MAX_AMOUNT } from '@/lib/us-tax/logic';
import { DEFAULT_YEAR, STATUSES, TAX_YEAR_LIST } from '@/lib/us-tax/rates';
import { MAX_HOURS, MAX_RATE, type TipsInput } from './logic';

/** The calculator's id in "Copy link" links: `#c=tips&v=1&…`. */
export const TIPS_ID = 'tips';

/**
 * The example the calculator opens with: the first worked example (single, 2026, MAGI $65,000,
 * $8,000 of tips and 200 overtime hours at $22), with every eligibility check met.
 */
export const EXAMPLE: TipsInput = {
  year: DEFAULT_YEAR,
  status: 'single',
  magi: 65_000,
  tips: 8_000,
  otMethod: 'hours',
  otHours: 200,
  otRate: 22,
  otPremium: '',
  otHalf: '',
  otDouble: '',
  otW2: '',
  tippedJob: true,
  voluntaryTips: true,
  flsaOvertime: true,
  validSsn: true,
  carInterest: '',
  senior: false,
  spouseSenior: false,
  itemized: '',
  otherDeductions: '',
};

const amount = numberCodec({ max: MAX_AMOUNT });

// What a "Copy link" carries: numbers and choices only.
export const SCHEMA: Schema<TipsInput> = {
  year: enumCodec(TAX_YEAR_LIST),
  status: enumCodec(STATUSES),
  magi: amount,
  tips: amount,
  otMethod: enumCodec(['hours', 'premium', 'half', 'double', 'w2'] as const),
  otHours: numberCodec({ max: MAX_HOURS }),
  otRate: numberCodec({ max: MAX_RATE }),
  otPremium: amount,
  otHalf: amount,
  otDouble: amount,
  otW2: amount,
  tippedJob: boolCodec,
  voluntaryTips: boolCodec,
  flsaOvertime: boolCodec,
  validSsn: boolCodec,
  carInterest: amount,
  senior: boolCodec,
  spouseSenior: boolCodec,
  itemized: amount,
  otherDeductions: amount,
};

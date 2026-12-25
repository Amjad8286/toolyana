import { boolCodec, enumCodec, numberCodec, type Schema } from '@/lib/calculator/hash-state';
import { MAX_AMOUNT } from '@/lib/us-tax/logic';
import { DEFAULT_YEAR, STATUSES, TAX_YEAR_LIST } from '@/lib/us-tax/rates';
import { MAX_BORN, MIN_BORN, type SeniorInput } from './logic';

/** The calculator's id in "Copy link" links: `#c=senior&v=1&…`. */
export const SENIOR_ID = 'senior';

/** The example the calculator opens with: a couple, both 65 or over, with $90,000 MAGI. */
export const EXAMPLE: SeniorInput = {
  year: DEFAULT_YEAR,
  status: 'mfj',
  magi: 90_000,
  born: 1958,
  jan1: false,
  ssn: true,
  spouseBorn: 1960,
  spouseJan1: false,
  spouseSsn: true,
  itemized: '',
  otherDeductions: '',
};

const amount = numberCodec({ max: MAX_AMOUNT });
const birthYear = numberCodec({ min: MIN_BORN, max: MAX_BORN, decimals: 0 });

// What a "Copy link" carries: numbers and choices only.
export const SCHEMA: Schema<SeniorInput> = {
  year: enumCodec(TAX_YEAR_LIST),
  status: enumCodec(STATUSES),
  magi: amount,
  born: birthYear,
  jan1: boolCodec,
  ssn: boolCodec,
  spouseBorn: birthYear,
  spouseJan1: boolCodec,
  spouseSsn: boolCodec,
  itemized: amount,
  otherDeductions: amount,
};

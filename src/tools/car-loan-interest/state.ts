import { boolCodec, enumCodec, numberCodec, type Schema } from '@/lib/calculator/hash-state';
import { MAX_AMOUNT } from '@/lib/us-tax/logic';
import { DEFAULT_YEAR, STATUSES, TAX_YEAR_LIST } from '@/lib/us-tax/rates';
import { MAX_APR, MAX_MONTHS, MONTHS, type CarLoanInput } from './logic';

/** The calculator's id in "Copy link" links: `#c=car&v=1&…`. */
export const CAR_ID = 'car';

/** The example the calculator opens with: $40,000 at 7% over 72 months, first paid in February. */
export const EXAMPLE: CarLoanInput = {
  year: DEFAULT_YEAR,
  status: 'single',
  magi: 90_000,
  method: 'loan',
  amount: 40_000,
  rate: 7,
  term: 72,
  firstMonth: '2',
  firstYear: '2026',
  interest: '',
  excluded: '',
  after2024: true,
  newVehicle: true,
  usAssembly: true,
  personalUse: true,
  itemized: '',
  otherDeductions: '',
};

const amount = numberCodec({ max: MAX_AMOUNT });

// What a "Copy link" carries: numbers and choices only.
export const SCHEMA: Schema<CarLoanInput> = {
  year: enumCodec(TAX_YEAR_LIST),
  status: enumCodec(STATUSES),
  magi: amount,
  method: enumCodec(['loan', 'statement'] as const),
  amount,
  rate: numberCodec({ max: MAX_APR, decimals: 3 }),
  term: numberCodec({ max: MAX_MONTHS, decimals: 0 }),
  firstMonth: enumCodec(MONTHS),
  firstYear: enumCodec(TAX_YEAR_LIST),
  interest: amount,
  excluded: amount,
  after2024: boolCodec,
  newVehicle: boolCodec,
  usAssembly: boolCodec,
  personalUse: boolCodec,
  itemized: amount,
  otherDeductions: amount,
};

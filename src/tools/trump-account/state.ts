import { boolCodec, enumCodec, numberCodec, type Schema } from '@/lib/calculator/hash-state';
import {
  BIRTH_YEARS,
  firstYears,
  MAX_GIFT,
  MAX_INFLATION,
  MAX_RATE,
  type TrumpInput,
} from './logic';
import { RULES } from './rates';

/** The calculator's id in "Copy link" links: `#c=trump&v=1&…`. */
export const TRUMP_ID = 'trump';

/** The example the calculator opens with: a child born in 2026, $100 a month from 2027. */
export const EXAMPLE: TrumpInput = {
  born: '2026',
  pilot: true,
  firstYear: '2027',
  family: 1_200,
  employer: '',
  gift: '',
  rate: 7,
  inflation: 2.5,
};

/** Every first year any child can have. */
const FIRST_YEARS = [...new Set(BIRTH_YEARS.flatMap((born) => firstYears(born)))].sort();

// What a "Copy link" carries: numbers and choices only.
export const SCHEMA: Schema<TrumpInput> = {
  born: enumCodec(BIRTH_YEARS),
  pilot: boolCodec,
  firstYear: enumCodec(FIRST_YEARS),
  family: numberCodec({ max: RULES.value.yearlyLimit }),
  employer: numberCodec({ max: RULES.value.employerLimit }),
  gift: numberCodec({ max: MAX_GIFT }),
  rate: numberCodec({ max: MAX_RATE, decimals: 3 }),
  inflation: numberCodec({ max: MAX_INFLATION, decimals: 3 }),
};

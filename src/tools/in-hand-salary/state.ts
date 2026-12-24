import { boolCodec, enumCodec, numberCodec, type Schema } from '@/lib/calculator/hash-state';
import { MAX_AMOUNT, MAX_CTC, type SalaryInput } from './logic';
import { STATES } from './rates';

/** The calculator's id in "Copy link" links: `#c=salary&v=1&…`. */
export const SALARY_ID = 'salary';

/**
 * The example the calculator opens with: the first worked example (CTC ₹12,00,000, new regime,
 * Maharashtra). The pay-slip figures are the same salary, a month.
 */
export const EXAMPLE: SalaryInput = {
  mode: 'ctc',
  ctc: 1_200_000,
  slipBasic: 50_000,
  slipHra: 25_000,
  slipOther: 19_596,
  regime: 'new',
  state: 'maharashtra',
  women: false,
  ptCustom: 2_500,
  basicPercent: 50,
  hraPercent: 50,
  variable: '',
  countVariable: true,
  employerPfInCtc: true,
  gratuityInCtc: true,
  pfBasis: 'ceiling',
  vpf: '',
  npsPercent: '',
  govEmployer: false,
  otherDeductions: '',
  age: 'under60',
  wageRule: true,
  rent: '',
  bigCity: true,
  investments: '',
  healthSelf: '',
  healthParents: '',
  parentsSenior: false,
  ownNps: '',
  homeLoan: '',
};

const amount = numberCodec({ max: MAX_AMOUNT });
const percent = numberCodec({ max: 100, decimals: 2 });

// What a "Copy link" carries: numbers and choices only.
export const SCHEMA: Schema<SalaryInput> = {
  mode: enumCodec(['ctc', 'slip'] as const),
  ctc: numberCodec({ max: MAX_CTC }),
  slipBasic: amount,
  slipHra: amount,
  slipOther: amount,
  regime: enumCodec(['new', 'old'] as const),
  state: enumCodec(STATES.map((s) => s.key)),
  women: boolCodec,
  ptCustom: amount,
  basicPercent: percent,
  hraPercent: percent,
  variable: amount,
  countVariable: boolCodec,
  employerPfInCtc: boolCodec,
  gratuityInCtc: boolCodec,
  pfBasis: enumCodec(['ceiling', 'full'] as const),
  vpf: amount,
  npsPercent: percent,
  govEmployer: boolCodec,
  otherDeductions: amount,
  age: enumCodec(['under60', '60to79', '80plus'] as const),
  wageRule: boolCodec,
  rent: amount,
  bigCity: boolCodec,
  investments: amount,
  healthSelf: amount,
  healthParents: amount,
  parentsSenior: boolCodec,
  ownNps: amount,
  homeLoan: amount,
};

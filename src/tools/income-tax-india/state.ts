import { boolCodec, enumCodec, numberCodec, type Schema } from '@/lib/calculator/hash-state';
import { taxRulesOn } from '@/lib/india-tax/logic';
import { CHECKED, TAX_YEARS } from '@/lib/india-tax/rates';
import { MAX_AMOUNT, type TaxInput } from './logic';

/** The calculator's id in "Copy link" links: `#c=tax&v=1&…`. */
export const TAX_ID = 'tax';

/** Nothing entered. */
export const BLANK: TaxInput = {
  year: taxRulesOn(CHECKED).rules.label,
  age: 'under60',
  salary: '',
  other: '',
  paid: '',
  show: 'lower',
  rent: '',
  propertyTax: '',
  rentLoan: '',
  work: 'none',
  receiptsBank: '',
  receiptsCash: '',
  profit: '',
  listedShort: '',
  listedLong: '',
  otherLong: '',
  employerNps: '',
  exemptPay: '',
  professionalTax: '',
  investments: '',
  healthSelf: '',
  healthParents: '',
  parentsSenior: false,
  ownNps: '',
  homeLoan: '',
  interest: '',
  otherOff: '',
};

/**
 * The example the calculator opens with: a salary, some interest and TDS that falls a little
 * short. The folded sections stay blank, so nothing hidden adds to a visitor's own figures.
 */
export const EXAMPLE: TaxInput = {
  ...BLANK,
  salary: 1_500_000,
  other: 50_000,
  paid: 102_500,
};

// Whole rupees, as on a return.
const amount = numberCodec({ max: MAX_AMOUNT, decimals: 0 });

// What a "Copy link" carries: numbers and choices only.
export const SCHEMA: Schema<TaxInput> = {
  year: enumCodec(TAX_YEARS.map((y) => y.value.label)),
  age: enumCodec(['under60', '60to79', '80plus'] as const),
  salary: amount,
  other: amount,
  paid: amount,
  show: enumCodec(['lower', 'new', 'old'] as const),
  rent: amount,
  propertyTax: amount,
  rentLoan: amount,
  work: enumCodec(['none', 'profession', 'business', 'actual'] as const),
  receiptsBank: amount,
  receiptsCash: amount,
  profit: amount,
  listedShort: amount,
  listedLong: amount,
  otherLong: amount,
  employerNps: amount,
  exemptPay: amount,
  professionalTax: amount,
  investments: amount,
  healthSelf: amount,
  healthParents: amount,
  parentsSenior: boolCodec,
  ownNps: amount,
  homeLoan: amount,
  interest: amount,
  otherOff: amount,
};

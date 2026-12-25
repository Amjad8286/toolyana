import { formatMoney } from '@/lib/calculator/format';
import { toMinor } from '@/lib/calculator/money';
import {
  baseDeduction,
  isJoint,
  MAX_AMOUNT,
  seniorDeduction,
  taxSaved,
  type BaseDeduction,
  type Reduced,
  type TaxChange,
} from '@/lib/us-tax/logic';
import {
  DEDUCTIONS,
  TAX_YEAR_LIST,
  yearRules,
  type FilingStatus,
  type TaxYear,
} from '@/lib/us-tax/rates';

/**
 * The deduction for people 65 or over (Schedule 1-A, part V): who counts for a tax year, what the
 * income cut leaves of each $6,000, and the federal tax it saves on top of the standard deduction
 * and the usual extra at 65. Everything is worked in whole cents.
 */

export interface SeniorInput {
  year: TaxYear;
  status: FilingStatus;
  /** Modified adjusted gross income, dollars. */
  magi: number | '';
  /** Year of birth only, never the date. */
  born: number | '';
  /** Born on January 1, which counts as 65 a year earlier. Asked only where it matters. */
  jan1: boolean;
  /** Has a Social Security number that goes on the return. */
  ssn: boolean;
  /** The same for the spouse, on a joint return. */
  spouseBorn: number | '';
  spouseJan1: boolean;
  spouseSsn: boolean;
  itemized: number | '';
  otherDeductions: number | '';
}

export type SeniorErrors = Partial<Record<keyof SeniorInput, string>>;

/** Why nothing can be claimed by anyone: a separate return, or no Social Security number. */
export type SeniorBlocked = 'separate' | 'ssn';

export interface Person {
  who: 'you' | 'spouse';
  born: number;
  /** 65 or over for the tax year. */
  senior: boolean;
  ssn: boolean;
  /** Gets this deduction. */
  claims: boolean;
  /** The first tax year this person counts as 65 or over for. */
  firstYear: number;
}

export interface IncomeRow {
  /** Cents. */
  magi: number;
  deduction: number;
  saved: number;
  /** The visitor's own income. */
  own: boolean;
}

export interface SeniorResult {
  year: TaxYear;
  status: FilingStatus;
  joint: boolean;
  magi: number;
  people: Person[];
  /** People who get the deduction, and what each one gets after the income cut. */
  counted: number;
  each: number;
  line: Reduced;
  base: BaseDeduction;
  change: TaxChange;
  /** The deduction from the income where it starts to shrink to where it is gone. */
  byIncome: IncomeRow[];
  blocked: SeniorBlocked | null;
  /** The year's brackets aren't published yet: these are the year before's. */
  estimate: boolean;
}

export type SeniorOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: SeniorErrors }
  | { status: 'ok'; result: SeniorResult };

/** The last tax year the law covers. */
export const LAST_YEAR = Number(TAX_YEAR_LIST.at(-1));

/** The years of birth accepted. Anything under 1000 is still being typed. */
export const MIN_BORN = 1900;
export const MAX_BORN = LAST_YEAR;

const num = (v: number | '') => (v === '' ? 0 : v);
const typed = (born: number | ''): born is number => born !== '' && born >= 1000;
const cutOffYear = (bornBefore: string) => Number(bornBefore.slice(0, 4));

/** 65 or over for the year: born before January 2 of the cut-off year (Schedule 1-A, line 42). */
export function counts65(born: number, jan1: boolean, bornBefore: string): boolean {
  const cutOff = cutOffYear(bornBefore);
  return born < cutOff || (born === cutOff && jan1);
}

/** The first tax year a person counts for: the year they turn 65, or the one before. */
export const firstYear = (born: number, jan1: boolean) => born + (jan1 ? 64 : 65);

/** Whether being born on January 1 could change this year's answer, or the first year to claim. */
export function asksJan1(born: number | '', year: TaxYear): boolean {
  return (
    typed(born) && born >= cutOffYear(yearRules(year).seniorBornBefore) && born <= LAST_YEAR - 64
  );
}

function validate(input: SeniorInput): SeniorErrors {
  const errors: SeniorErrors = {};
  const dollars = formatMoney(MAX_AMOUNT, 'USD', { decimals: 0 });
  for (const key of ['magi', 'itemized', 'otherDeductions'] as const) {
    const value = input[key];
    if (value !== '' && !(value >= 0 && value <= MAX_AMOUNT)) {
      errors[key] = `Enter an amount from $0 to ${dollars}.`;
    }
  }
  const asked = isJoint(input.status) ? (['born', 'spouseBorn'] as const) : (['born'] as const);
  for (const key of asked) {
    const born = input[key];
    if (typed(born) && !(Number.isInteger(born) && born >= MIN_BORN && born <= MAX_BORN)) {
      errors[key] = `Enter a year from ${MIN_BORN} to ${MAX_BORN}.`;
    }
  }
  return errors;
}

/** The deduction, what it is made of and the tax it saves, for one tax year. */
export function calculateSenior(input: SeniorInput): SeniorOutcome {
  const { year, status } = input;
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };

  const rules = yearRules(year);
  const joint = isJoint(status);
  const person = (
    who: Person['who'],
    born: number | '',
    ticked: boolean,
    ssn: boolean,
  ): Person[] => {
    if (!typed(born)) return [];
    // A tick left over from another year of birth counts for nothing.
    const jan1 = ticked && asksJan1(born, year);
    const senior = counts65(born, jan1, rules.seniorBornBefore);
    const claims = senior && ssn && status !== 'mfs';
    return [{ who, born, senior, ssn, claims, firstYear: firstYear(born, jan1) }];
  };
  const people = [
    ...person('you', input.born, input.jan1, input.ssn),
    ...(joint ? person('spouse', input.spouseBorn, input.spouseJan1, input.spouseSsn) : []),
  ];
  if (input.magi === '' || people.length === 0) return { status: 'empty' };

  const magi = toMinor(input.magi);
  const seniors = people.filter((p) => p.senior).length;
  const counted = people.filter((p) => p.claims).length;
  const line = seniorDeduction(counted, magi, joint);
  const base = baseDeduction({
    status,
    rules,
    persons65: seniors,
    itemized: toMinor(num(input.itemized)),
    otherDeductions: toMinor(num(input.otherDeductions)),
  });
  const tops = rules.tops[status];
  const savedAt = (income: number, deduction: number) =>
    taxSaved({ magi: income, base, tops, deduction });

  return {
    status: 'ok',
    result: {
      year,
      status,
      joint,
      magi,
      people,
      counted,
      each: counted > 0 ? line.deduction / counted : 0,
      line,
      base,
      change: savedAt(magi, line.deduction),
      byIncome: counted > 0 ? incomeRows(magi, counted, joint, savedAt) : [],
      blocked: status === 'mfs' ? 'separate' : seniors > 0 && counted === 0 ? 'ssn' : null,
      estimate: rules.estimate,
    },
  };
}

/** Five incomes from the threshold to where nothing is left, and the visitor's own among them. */
function incomeRows(
  own: number,
  counted: number,
  joint: boolean,
  savedAt: (magi: number, deduction: number) => TaxChange,
): IncomeRow[] {
  const { perPerson, threshold, percent } = DEDUCTIONS.value.senior;
  const start = toMinor(joint ? threshold.joint : threshold.single);
  const span = toMinor((perPerson * 100) / percent);
  const steps = [0, 1, 2, 3, 4].map((i) => start + (span * i) / 4);
  return [...new Set([...steps, own])]
    .sort((a, b) => a - b)
    .map((magi) => {
      const { deduction } = seniorDeduction(counted, magi, joint);
      return { magi, deduction, saved: savedAt(magi, deduction).saved, own: magi === own };
    });
}

import { formatMoney, formatNumber } from '@/lib/calculator/format';
import { HUNDRED_PERCENT, mulDivRound, rateToMilli, toMinor } from '@/lib/calculator/money';
import {
  baseDeduction,
  isJoint,
  limitedDeduction,
  MAX_AMOUNT,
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
 * The deduction for interest on a new-car loan (Schedule 1-A, part IV), from the loan itself: the
 * interest paid in each calendar year, the share of it that counts, the $10,000 limit, the income
 * phase-out and the federal tax saved. Everything is worked in whole cents.
 */

/** From the loan's terms, or from the interest on the lender's statement (Form 1098-VLI). */
export type CarMethod = 'loan' | 'statement';

export const MONTHS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] as const;
export type Month = (typeof MONTHS)[number];

export interface CarLoanInput {
  year: TaxYear;
  status: FilingStatus;
  /** Modified adjusted gross income, dollars. The same in every year. */
  magi: number | '';
  method: CarMethod;
  /** The amount financed, dollars. */
  amount: number | '';
  /** The yearly rate (APR), percent. */
  rate: number | '';
  /** Monthly payments in all. */
  term: number | '';
  /** The month and year of the first payment. */
  firstMonth: Month;
  firstYear: TaxYear;
  /** Interest paid in `year`, from the lender's statement. */
  interest: number | '';
  /** The part of the amount financed that wasn't for this vehicle, such as an old loan. */
  excluded: number | '';
  /** The loan was taken out after 31 December 2024. */
  after2024: boolean;
  /** Its first owner is the taxpayer. */
  newVehicle: boolean;
  usAssembly: boolean;
  /** Expected to be used more than half the time by the taxpayer or family, not for business. */
  personalUse: boolean;
  itemized: number | '';
  otherDeductions: number | '';
}

export type CarLoanErrors = Partial<Record<keyof CarLoanInput, string>>;

/** Why nothing can be claimed. */
export type CarBlocked = 'date' | 'used' | 'assembly' | 'business';

/** One monthly payment, split, and what is still owed after it. In cents. */
export interface Payment {
  interest: number;
  principal: number;
  balance: number;
}

export interface CarYear {
  year: TaxYear;
  /** All the interest paid in the year. */
  interest: number;
  /** The loan's payments in the year; null when the interest comes from a statement. */
  payments: number | null;
  /** The part that counts (`amount`), after the limit and the phase-out. */
  line: Reduced;
  base: BaseDeduction;
  change: TaxChange;
  /** The year's brackets aren't published yet: these are the year before's. */
  estimate: boolean;
}

export interface CarLoanResult {
  status: FilingStatus;
  joint: boolean;
  magi: number;
  method: CarMethod;
  /** The year asked about. */
  chosen: CarYear;
  /** Every year from 2025 to 2028 with a payment, or just the chosen one from a statement. */
  years: CarYear[];
  total: { interest: number; deduction: number; saved: number };
  /** Why the chosen year has no interest: before the loan, after it, or a 0% loan. */
  quiet: 'before' | 'after' | 'free' | null;
  /** The amount financed and the part of it that doesn't count, when there is one. */
  split: { amount: number; excluded: number } | null;
  loan: {
    payment: number;
    months: number;
    totalInterest: number;
    /** Paid after 2028, when the deduction has ended. */
    after2028: number;
    first: { month: number; year: number };
    last: { month: number; year: number };
  } | null;
  blocked: CarBlocked | null;
}

export type CarLoanOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: CarLoanErrors }
  | { status: 'ok'; result: CarLoanResult };

/** The highest APR accepted, percent, and the longest loan, months. */
export const MAX_APR = 40;
export const MAX_MONTHS = 120;

const LAST_YEAR = Number(TAX_YEAR_LIST.at(-1));

const num = (v: number | '') => (v === '' ? 0 : v);

/**
 * A loan paid back in equal monthly payments, interest at a twelfth of the APR on what is still
 * owed, rounded to the cent each month. The last payment clears what the rounding left.
 */
export function loanSchedule(
  amount: number,
  rateMilli: number,
  months: number,
): { payment: number; rows: Payment[] } {
  const monthly = rateMilli / HUNDRED_PERCENT / 12;
  const payment = Math.max(
    1,
    Math.round(
      monthly === 0 ? amount / months : (amount * monthly) / (1 - (1 + monthly) ** -months),
    ),
  );
  const rows: Payment[] = [];
  let balance = amount;
  for (let i = 1; i <= months && balance > 0; i++) {
    const interest = mulDivRound(balance, rateMilli, 12 * HUNDRED_PERCENT);
    const principal = i === months ? balance : Math.min(balance, payment - interest);
    balance -= principal;
    rows.push({ interest, principal, balance });
  }
  return { payment, rows };
}

/** The month and year of the payment `index` months after the first. */
function paidIn(index: number, firstMonth: number, firstYear: number) {
  const months = firstMonth - 1 + index;
  return { month: (months % 12) + 1, year: firstYear + Math.floor(months / 12) };
}

/** How many of a loan's payments fall in a year. */
function paymentsIn(year: number, count: number, firstMonth: number, firstYear: number): number {
  const before = (year - firstYear) * 12 - (firstMonth - 1);
  return Math.max(0, Math.min(count, before + 12) - Math.max(0, before));
}

/** The interest paid in each calendar year, in cents. */
export function interestByYear(
  rows: readonly Payment[],
  firstMonth: number,
  firstYear: number,
): Map<number, number> {
  const years = new Map<number, number>();
  rows.forEach((row, i) => {
    const { year } = paidIn(i, firstMonth, firstYear);
    years.set(year, (years.get(year) ?? 0) + row.interest);
  });
  return years;
}

function validate(input: CarLoanInput): CarLoanErrors {
  const errors: CarLoanErrors = {};
  const dollars = formatMoney(MAX_AMOUNT, 'USD', { decimals: 0 });
  const used: (keyof CarLoanInput)[] = ['magi', 'excluded', 'itemized', 'otherDeductions'];
  used.push(input.method === 'loan' ? 'amount' : 'interest');
  if (num(input.excluded) > 0) used.push('amount');
  for (const key of used) {
    const value = input[key] as number | '';
    if (value !== '' && !(value >= 0 && value <= MAX_AMOUNT)) {
      errors[key] = `Enter an amount from $0 to ${dollars}.`;
    }
  }
  if (input.method === 'loan') {
    if (input.amount === 0) errors.amount = 'Enter the amount you borrowed.';
    if (input.rate !== '' && !(input.rate >= 0 && input.rate <= MAX_APR)) {
      errors.rate = `Enter a rate from 0% to ${MAX_APR}%.`;
    }
    if (
      input.term !== '' &&
      !(Number.isInteger(input.term) && input.term >= 1 && input.term <= MAX_MONTHS)
    ) {
      errors.term = `Enter 1 to ${formatNumber(MAX_MONTHS)} whole months.`;
    }
  } else if (num(input.excluded) > 0 && num(input.amount) === 0) {
    errors.amount = 'Enter the amount financed, so we can split the interest.';
  }
  if (!errors.amount && !errors.excluded && num(input.excluded) > num(input.amount)) {
    errors.excluded = 'This can’t be more than the amount financed.';
  }
  return errors;
}

/** The first check that fails, if any. */
function blockedBy(input: CarLoanInput): CarBlocked | null {
  if (!input.after2024) return 'date';
  if (!input.newVehicle) return 'used';
  if (!input.usAssembly) return 'assembly';
  return input.personalUse ? null : 'business';
}

/** The interest, the deduction and the tax saved, for the chosen year and the loan's others. */
export function calculateCarLoan(input: CarLoanInput): CarLoanOutcome {
  const { method, status } = input;
  const missing =
    method === 'loan'
      ? input.amount === '' || input.rate === '' || input.term === ''
      : input.interest === '';
  // Something wrong is said even while another field is still blank.
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };
  if (input.magi === '' || missing) return { status: 'empty' };

  const joint = isJoint(status);
  const magi = toMinor(input.magi);
  const amount = toMinor(num(input.amount));
  const excluded = toMinor(num(input.excluded));
  const blocked = blockedBy(input);

  const yearLine = (year: TaxYear, interest: number, payments: number | null): CarYear => {
    const rules = yearRules(year);
    // The same share of every payment counts (§ 1.163-16(d)(2)(iii)): split first, then limit.
    const counted = excluded > 0 ? mulDivRound(interest, amount - excluded, amount) : interest;
    const reduced = limitedDeduction(counted, DEDUCTIONS.value.car, magi, joint);
    const line = blocked ? { ...reduced, phaseOut: 0, deduction: 0 } : reduced;
    const base = baseDeduction({
      status,
      rules,
      persons65: 0,
      itemized: toMinor(num(input.itemized)),
      otherDeductions: toMinor(num(input.otherDeductions)),
    });
    const tops = rules.tops[status];
    const change = taxSaved({ magi, base, tops, deduction: line.deduction });
    return { year, interest, payments, line, base, change, estimate: rules.estimate };
  };

  let chosen: CarYear;
  let years: CarYear[];
  let loan: CarLoanResult['loan'] = null;
  let quiet: CarLoanResult['quiet'] = null;
  if (method === 'loan') {
    const first = { month: Number(input.firstMonth), year: Number(input.firstYear) };
    const { payment, rows } = loanSchedule(
      amount,
      rateToMilli(num(input.rate)),
      num(input.term) || 1,
    );
    const paid = interestByYear(rows, first.month, first.year);
    const last = paidIn(rows.length - 1, first.month, first.year);
    const sum = (list: Iterable<number>) => [...list].reduce((a, b) => a + b, 0);
    years = TAX_YEAR_LIST.filter((y) => paid.has(Number(y))).map((y) =>
      yearLine(
        y,
        paid.get(Number(y))!,
        paymentsIn(Number(y), rows.length, first.month, first.year),
      ),
    );
    chosen = years.find((y) => y.year === input.year) ?? yearLine(input.year, 0, 0);
    loan = {
      payment,
      months: rows.length,
      totalInterest: sum(paid.values()),
      after2028: sum([...paid].flatMap(([y, interest]) => (y > LAST_YEAR ? [interest] : []))),
      first,
      last,
    };
    if (loan.totalInterest === 0) quiet = 'free';
    else if (Number(input.year) < first.year) quiet = 'before';
    else if (Number(input.year) > last.year) quiet = 'after';
  } else {
    chosen = yearLine(input.year, toMinor(num(input.interest)), null);
    years = [chosen];
  }

  return {
    status: 'ok',
    result: {
      status,
      joint,
      magi,
      method,
      chosen,
      years,
      total: {
        interest: years.reduce((sum, y) => sum + y.interest, 0),
        deduction: years.reduce((sum, y) => sum + y.line.deduction, 0),
        saved: years.reduce((sum, y) => sum + y.change.saved, 0),
      },
      quiet,
      split: excluded > 0 ? { amount, excluded } : null,
      loan,
      blocked,
    },
  };
}

import { inForce } from '@/lib/calculator/effective';
import { mulDivRound, toMinor } from '@/lib/calculator/money';
import { CHECKED, GRATUITY, type GratuityRules } from './rates';

/**
 * Gratuity under section 53 of the Code on Social Security, 2020: 15 ÷ 26 of the last monthly wage
 * for each year, up to the ceiling, and what income tax leaves of it (section 19(1) of the
 * Income-tax Act, 2025). Worked in whole paise.
 *
 * "Pro rata" for a fixed term and after a death has no official example. This counts a fixed term
 * by rule 33 and a death by the month, and gives the other reading when it comes to more.
 */

type Amount = number | '';

export type Job = 'permanent' | 'fixed';
export type Ending = 'leaving' | 'disablement' | 'death';

export interface GratuityInput {
  /** Last monthly basic pay and dearness allowance, rupees. */
  basic: Amount;
  /** All pay for that month, rupees: the Code counts at least half of it as wages. */
  total: Amount;
  /** Full years of service, and months beyond them. */
  years: Amount;
  months: Amount;
  job: Job;
  ending: Ending;
  /** The Code covers the employer. */
  covered: boolean;
  /** What the employer pays, when it isn't the law's amount. */
  offered: Amount;
  /** Gratuity that was tax-free in earlier years. */
  earlier: Amount;
}

export type GratuityErrors = Partial<Record<keyof GratuityInput, string>>;

/** Why the law requires nothing. */
export type Reason = 'notCovered' | 'under5' | 'fixedUnder1' | 'sixMonths';

export interface YearRow {
  years: number;
  /** Paise, after the ceiling. */
  amount: number;
  capped: boolean;
  /** The visitor's own service. */
  own: boolean;
}

/** Amounts in paise. */
export interface GratuityResult {
  rules: GratuityRules;
  job: Job;
  ending: Ending;
  wage: { basic: number; total: number; used: number; raised: boolean };
  service: { years: number; months: number };
  /** Months that count: whole years, or every month after a death. */
  countedMonths: number;
  /** For one year. */
  perYear: number;
  /** Before the ceiling. */
  formula: number;
  /** What the law requires, and what the ceiling takes off. */
  due: number;
  cut: number;
  reason: Reason | null;
  /** The other reading of "pro rata", when it comes to more than `due`. */
  alternative: { kind: 'prorata' | 'rounded'; amount: number } | null;
  /** Nearly five years: 240 days worked in the last twelve months can count as a year. */
  nearFive: boolean;
  /** Under five years, but enough for a working journalist. */
  journalist: boolean;
  /** Under five years: what the service would come to if that were enough. Nil otherwise. */
  ifEligible: number;
  /** What is paid: as entered, or what the law requires. */
  paid: number;
  entered: boolean;
  /** How much less than the law requires that is. */
  shortfall: number;
  tax: {
    /** Under the Code, or the rule for any other gratuity (section 19(1), Sl. No. 5 and 6). */
    rule: 'law' | 'other';
    free: number;
    taxable: number;
    /** Half a month's pay for each full year, and the limit left: the other rule's two caps. */
    halfMonths: number;
    limitLeft: number;
    /** Under the Code: more would be taxable if earlier gratuity counted against ₹20 lakh. */
    ifCounted: number;
  };
  /** The same wage after other years of service. */
  rows: YearRow[];
}

export type GratuityOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: GratuityErrors }
  | { status: 'ok'; result: GratuityResult };

/** Highest amount: ₹1,000 crore. */
export const MAX_AMOUNT = 1e10;
export const MAX_YEARS = 60;

const RUPEE = 100;
const MONTHS = 12;
/** Months from which someone can have worked 240 days in the year. */
const ABOUT_240_DAYS = 8;

const TABLE_YEARS: Record<Job, number[]> = {
  permanent: [5, 10, 15, 20, 25, 30, 35],
  fixed: [1, 2, 3, 4, 5],
};

const num = (v: Amount) => (v === '' ? 0 : v);
/** All pay matters only under the Code, and is asked only there. */
const allPay = ({ covered, total }: GratuityInput) => (covered ? total : '');

function validate(input: GratuityInput): GratuityErrors {
  const errors: GratuityErrors = {};
  const { basic, years, months } = input;
  const total = allPay(input);
  if (!(num(basic) > 0)) errors.basic = 'Enter the monthly basic pay and DA.';
  const amounts = { basic, total, offered: input.offered, earlier: input.earlier };
  for (const key of ['basic', 'total', 'offered', 'earlier'] as const) {
    const v = num(amounts[key]);
    if (!errors[key] && !(v >= 0 && v <= MAX_AMOUNT)) {
      errors[key] = 'Enter an amount up to ₹1,000 crore.';
    }
  }
  if (!errors.total && !errors.basic && total !== '' && total < num(basic)) {
    errors.total = 'All pay has to be at least the basic pay and DA.';
  }
  const y = num(years);
  const m = num(months);
  if (!Number.isInteger(y) || y < 0) {
    errors.years = 'Enter whole years, and put the rest in months.';
  } else if (y > MAX_YEARS) {
    errors.years = `Enter up to ${MAX_YEARS} years.`;
  }
  if (!Number.isInteger(m) || m < 0 || m >= MONTHS) errors.months = 'Enter 0 to 11 months.';
  if (!errors.years && !errors.months && y === 0 && m === 0) {
    errors.years = 'Enter how long the job lasted.';
  }
  return errors;
}

/** Why the law requires nothing, if it doesn't. */
function reasonFor(input: GratuityInput, countedMonths: number, rules: GratuityRules) {
  const years = num(input.years);
  if (!input.covered) return 'notCovered';
  if (input.ending === 'leaving') {
    if (input.job === 'permanent' && years < rules.minYears) return 'under5';
    if (input.job === 'fixed' && years < rules.minYearsFixed) return 'fixedUnder1';
  }
  return countedMonths === 0 ? 'sixMonths' : null;
}

export function calculateGratuity(input: GratuityInput, date: string = CHECKED): GratuityOutcome {
  if (input.basic === '' || (input.years === '' && input.months === '')) {
    return { status: 'empty' };
  }
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };

  const rules = (inForce(GRATUITY, date) ?? GRATUITY[GRATUITY.length - 1]!).value;
  const { job, ending, covered } = input;
  const years = num(input.years);
  const months = num(input.months);
  const ceiling = toMinor(rules.ceiling);

  // Section 2(88): other pay above half of the total counts as wages.
  const basic = toMinor(num(input.basic));
  const total = toMinor(num(allPay(input)));
  const floor = mulDivRound(total, rules.wageFloorPercent, 100);
  const used = Math.max(basic, floor);

  /** Before the ceiling, for a number of months. */
  const forMonths = (n: number) =>
    mulDivRound(used, rules.daysPerYear * n, rules.daysPerMonth * MONTHS);
  const byMonth = years * MONTHS + months;
  const rounded = (years + (months > rules.partYearOverMonths ? 1 : 0)) * MONTHS;

  const countedMonths = ending === 'death' ? byMonth : rounded;
  const reason = reasonFor(input, countedMonths, rules);
  const formula = reason ? 0 : forMonths(countedMonths);
  const due = Math.min(formula, ceiling);

  let alternative: GratuityResult['alternative'] = null;
  if (covered && (ending === 'death' || (job === 'fixed' && reason !== 'fixedUnder1'))) {
    const kind = ending === 'death' ? 'rounded' : 'prorata';
    const amount = Math.min(forMonths(kind === 'rounded' ? rounded : byMonth), ceiling);
    if (amount > due) alternative = { kind, amount };
  }

  const entered = input.offered !== '';
  const paid = entered ? toMinor(num(input.offered)) : due;
  const less = due - paid;

  // Tax: under the Code, what the Code requires is tax-free. Any other gratuity is tax-free up to
  // half a month's average pay for each full year, and ₹20 lakh less what was tax-free before.
  const earlier = toMinor(num(input.earlier));
  const limitLeft = Math.max(0, toMinor(rules.otherTaxFree) - earlier);
  const halfMonths = mulDivRound(basic, years, 2);
  const rule = due > 0 ? 'law' : 'other';
  const free = rule === 'law' ? Math.min(paid, due) : Math.min(paid, limitLeft, halfMonths);

  const own = reason === null && ending !== 'death' ? countedMonths / MONTHS : null;
  const table =
    covered && ending !== 'death'
      ? [...new Set([...TABLE_YEARS[job], ...(own ? [own] : [])])].sort((a, b) => a - b)
      : [];

  return {
    status: 'ok',
    result: {
      rules,
      job,
      ending,
      wage: { basic, total, used, raised: used > basic },
      service: { years, months },
      countedMonths,
      perYear: forMonths(MONTHS),
      formula,
      due,
      cut: formula - due,
      reason,
      alternative,
      nearFive: reason === 'under5' && years === rules.minYears - 1 && months >= ABOUT_240_DAYS,
      journalist: reason === 'under5' && years >= rules.minYearsJournalist,
      ifEligible: reason === 'under5' ? Math.min(forMonths(rounded), ceiling) : 0,
      paid,
      entered,
      shortfall: entered && less >= RUPEE ? less : 0,
      tax: {
        rule,
        free,
        taxable: paid - free,
        halfMonths,
        limitLeft,
        ifCounted: rule === 'law' ? Math.max(0, free - limitLeft) : 0,
      },
      rows: table.map((n) => {
        const amount = forMonths(n * MONTHS);
        return {
          years: n,
          amount: Math.min(amount, ceiling),
          capped: amount > ceiling,
          own: n === own,
        };
      }),
    },
  };
}

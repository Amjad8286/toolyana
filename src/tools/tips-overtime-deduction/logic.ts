import { formatMoney, formatNumber } from '@/lib/calculator/format';
import { mulDivRound, toMinor } from '@/lib/calculator/money';
import {
  DEDUCTIONS,
  RATES,
  yearRules,
  type BracketTops,
  type FilingStatus,
  type PhaseOutRule,
  type TaxYear,
  type YearRules,
} from './rates';

/**
 * The Schedule 1-A deductions for tips, overtime, car loan interest and people 65 or over, and the
 * federal income tax with and without them. Everything is worked in whole cents and each step is
 * kept, so the page shows the same numbers it calculated with.
 */

export type { FilingStatus, TaxYear };

/** How the pay slip shows overtime. */
export type OvertimeMethod = 'hours' | 'premium' | 'half' | 'double' | 'w2';

export interface TipsInput {
  year: TaxYear;
  status: FilingStatus;
  /** Modified adjusted gross income, dollars. */
  magi: number | '';
  /** Qualified tips for the year. */
  tips: number | '';
  otMethod: OvertimeMethod;
  /** Overtime hours and the regular hourly rate. */
  otHours: number | '';
  otRate: number | '';
  /** The premium alone: the extra half. */
  otPremium: number | '';
  /** Total pay for time-and-a-half hours. */
  otHalf: number | '';
  /** Total pay for double-time hours. */
  otDouble: number | '';
  /** Form W-2, box 12, code TT. */
  otW2: number | '';
  /** The job is on the IRS list of tipped occupations. */
  tippedJob: boolean;
  /** Tips the customer chose to give, not a set service charge. */
  voluntaryTips: boolean;
  /** Overtime the Fair Labor Standards Act requires (over 40 hours a week). */
  flsaOvertime: boolean;
  /** A valid Social Security number (and the spouse's, on a joint return). */
  validSsn: boolean;
  /** Interest paid on a qualifying new-car loan. */
  carInterest: number | '';
  /** 65 or over at the end of the year. */
  senior: boolean;
  /** The spouse is 65 or over (joint returns). */
  spouseSenior: boolean;
  /** Itemised deductions, used when bigger than the standard deduction. */
  itemized: number | '';
  /** Other deductions from taxable income, such as the qualified business income deduction. */
  otherDeductions: number | '';
}

export type TipsErrors = Partial<Record<keyof TipsInput, string>>;

export type DeductionKey = 'tips' | 'overtime' | 'car' | 'senior';

/** Why a deduction can't be claimed. */
export type Blocked = 'separate' | 'ssn' | 'occupation' | 'voluntary' | 'flsa';

export interface DeductionLine {
  key: DeductionKey;
  /** What counts towards it, in cents: tips, the overtime premium, interest, $6,000 a person. */
  amount: number;
  /** The most this return can deduct, in cents. */
  limit: number;
  /** The smaller of the amount and the limit. */
  capped: number;
  /** MAGI over the threshold, in cents, and the $1,000 steps it makes. */
  over: number;
  steps: number;
  /** Lost to the income phase-out, in cents: never more than `capped`. */
  phaseOut: number;
  /** What is deducted, in cents. */
  deduction: number;
  blocked: Blocked | null;
  /** The senior deduction: how many people it counts. */
  persons?: number;
}

/** Income from `from` to `to` cents taxed at `rate`%, the tax in cents. */
export interface BracketLine {
  from: number;
  to: number;
  rate: number;
  tax: number;
}

export interface TaxLine {
  /** Taxable income, cents. */
  taxable: number;
  /** Federal income tax, cents. */
  tax: number;
  lines: BracketLine[];
  /** The rate on the last dollar: 0 with no taxable income. */
  rate: number;
}

export interface TipsResult {
  year: TaxYear;
  /** The year's figures are not published yet: these are the year before's. */
  estimate: boolean;
  rules: YearRules;
  status: FilingStatus;
  joint: boolean;
  magi: number;
  overtimeMethod: OvertimeMethod;
  /** The qualified overtime premium worked out from the pay slip, cents. */
  overtimePremium: number;
  deductions: DeductionLine[];
  /** Schedule 1-A total (Form 1040, line 13a), cents. */
  total: number;
  /** Lost to the income phase-outs, cents. */
  phaseOutTotal: number;
  /** The standard deduction, with the extra for age. */
  standardDeduction: number;
  baseStandard: number;
  extra65: number;
  /** People counted for the extra standard deduction. */
  extra65Persons: number;
  itemized: number;
  /** The bigger of the standard and itemised deductions. */
  deductionUsed: number;
  itemizing: boolean;
  otherDeductions: number;
  before: TaxLine;
  after: TaxLine;
  saved: number;
}

export type TipsOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: TipsErrors }
  | { status: 'ok'; result: TipsResult };

/** The highest amount accepted: a billion dollars. */
export const MAX_AMOUNT = 1e9;
/** Hours in a year. */
export const MAX_HOURS = 8_760;
export const MAX_RATE = 10_000;

const THOUSAND = 100_000;
const num = (v: number | '') => (v === '' ? 0 : v);
const dollars = (amount: number) => formatMoney(amount, 'USD', { decimals: 0 });

export const isJoint = (status: FilingStatus) => status === 'mfj';

/**
 * Federal income tax on `taxable` cents: each band at its rate, added up exactly and rounded to
 * the cent once (the Tax Rate Schedules; see the note on the Tax Table below $100,000).
 */
export function bracketTax(
  taxable: number,
  tops: BracketTops,
): { tax: number; lines: BracketLine[] } {
  const lines: BracketLine[] = [];
  let ratePerCent = 0;
  let from = 0;
  for (let i = 0; i < RATES.length && taxable > from; i++) {
    const rate = RATES[i]!;
    const top = i < tops.length ? toMinor(tops[i]!) : Infinity;
    const to = Math.min(taxable, top);
    lines.push({ from, to, rate, tax: mulDivRound(to - from, rate, 100) });
    ratePerCent += (to - from) * rate;
    from = to;
  }
  return { tax: mulDivRound(ratePerCent, 1, 100), lines };
}

function taxLine(taxable: number, tops: BracketTops): TaxLine {
  const { tax, lines } = bracketTax(taxable, tops);
  return { taxable, tax, lines, rate: lines.at(-1)?.rate ?? 0 };
}

/** How far MAGI (cents) is over a threshold, in $1,000 steps, and the cut those make, in cents. */
export function phaseOut(
  magi: number,
  rule: PhaseOutRule,
  joint: boolean,
): { over: number; steps: number; cut: number } {
  const over = Math.max(0, magi - toMinor(joint ? rule.threshold.joint : rule.threshold.single));
  const whole = Math.floor(over / THOUSAND);
  const steps = rule.rounding === 'up' && over % THOUSAND > 0 ? whole + 1 : whole;
  return { over, steps, cut: steps * toMinor(rule.perThousand) };
}

/** The qualified overtime premium, in cents, from the way the pay slip shows overtime. */
export function overtimePremium(input: TipsInput): number {
  switch (input.otMethod) {
    case 'hours':
      // Hours × regular rate × ½: only the half-time premium the FLSA requires.
      return mulDivRound(Math.round(num(input.otHours) * 100), toMinor(num(input.otRate)), 200);
    case 'premium':
      return toMinor(num(input.otPremium));
    case 'half':
      // Time and a half is 1.5 × the rate; the premium is a third of it.
      return mulDivRound(toMinor(num(input.otHalf)), 1, 3);
    case 'double':
      // Double time is 2 × the rate; the FLSA premium (½) is a quarter of it.
      return mulDivRound(toMinor(num(input.otDouble)), 1, 4);
    case 'w2':
      return toMinor(num(input.otW2));
  }
}

/** The field that holds the overtime figure for a method, for error messages. */
export const OVERTIME_FIELD: Record<OvertimeMethod, keyof TipsInput> = {
  hours: 'otHours',
  premium: 'otPremium',
  half: 'otHalf',
  double: 'otDouble',
  w2: 'otW2',
};

function limitLine(
  key: DeductionKey,
  amount: number,
  rule: PhaseOutRule,
  magi: number,
  joint: boolean,
  blocked: Blocked | null,
): DeductionLine {
  const limit = toMinor(joint ? rule.limit.joint : rule.limit.single);
  const capped = Math.min(amount, limit);
  const { over, steps, cut } = phaseOut(magi, rule, joint);
  const phaseOutCut = Math.min(cut, capped);
  return {
    key,
    amount,
    limit,
    capped,
    over,
    steps,
    phaseOut: blocked ? 0 : phaseOutCut,
    deduction: blocked ? 0 : capped - phaseOutCut,
    blocked,
  };
}

function seniorLine(
  persons: number,
  magi: number,
  joint: boolean,
  blocked: Blocked | null,
): DeductionLine {
  const rule = DEDUCTIONS.value.senior;
  const perPerson = toMinor(rule.perPerson);
  const over = Math.max(0, magi - toMinor(joint ? rule.threshold.joint : rule.threshold.single));
  const cut = Math.min(perPerson, mulDivRound(over, rule.percent, 100));
  const amount = perPerson * persons;
  return {
    key: 'senior',
    amount,
    limit: amount,
    capped: amount,
    over,
    steps: 0,
    phaseOut: blocked ? 0 : cut * persons,
    deduction: blocked ? 0 : (perPerson - cut) * persons,
    blocked,
    persons,
  };
}

function validate(input: TipsInput): TipsErrors {
  const errors: TipsErrors = {};
  const amounts = [
    'magi',
    'tips',
    'otPremium',
    'otHalf',
    'otDouble',
    'otW2',
    'carInterest',
    'itemized',
    'otherDeductions',
  ] as const;
  for (const key of amounts) {
    const value = input[key];
    if (value !== '' && !(value >= 0 && value <= MAX_AMOUNT)) {
      errors[key] = `Enter an amount from $0 to ${dollars(MAX_AMOUNT)}.`;
    }
  }
  if (input.otHours !== '' && !(input.otHours >= 0 && input.otHours <= MAX_HOURS)) {
    errors.otHours = `Enter up to ${formatNumber(MAX_HOURS)} hours, the hours in a year.`;
  }
  if (input.otRate !== '' && !(input.otRate >= 0 && input.otRate <= MAX_RATE)) {
    errors.otRate = `Enter your regular hourly rate, up to ${dollars(MAX_RATE)}.`;
  }
  if (Object.keys(errors).length > 0) return errors;

  // Tips and overtime pay are part of MAGI, so they can't be more than it.
  const magi = toMinor(num(input.magi));
  const tips = toMinor(num(input.tips));
  if (tips > magi) {
    errors.tips = 'Tips are part of your income, so they can’t be more than your MAGI.';
  } else if (tips + overtimePremium(input) > magi) {
    errors[OVERTIME_FIELD[input.otMethod]] =
      'Tips and overtime are part of your income, so together they can’t be more than your MAGI.';
  }
  return errors;
}

/** The deductions and the federal income tax with and without them. */
export function calculateTips(input: TipsInput): TipsOutcome {
  if (input.magi === '') return { status: 'empty' };
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };

  const rules = yearRules(input.year);
  const { status } = input;
  const joint = isJoint(status);
  const separate = status === 'mfs';
  const magi = toMinor(input.magi);
  const law = DEDUCTIONS.value;

  const tipsAmount = toMinor(num(input.tips));
  const premium = overtimePremium(input);
  const carAmount = toMinor(num(input.carInterest));
  const seniors = (input.senior ? 1 : 0) + (joint && input.spouseSenior ? 1 : 0);

  // Married filing separately and a missing SSN stop all three; each has its own test too.
  const common: Blocked | null = separate ? 'separate' : input.validSsn ? null : 'ssn';
  const tipsBlocked =
    tipsAmount === 0
      ? null
      : (common ?? (!input.tippedJob ? 'occupation' : !input.voluntaryTips ? 'voluntary' : null));
  const overtimeBlocked = premium === 0 ? null : (common ?? (input.flsaOvertime ? null : 'flsa'));

  const deductions = [
    limitLine('tips', tipsAmount, law.tips, magi, joint, tipsBlocked),
    limitLine('overtime', premium, law.overtime, magi, joint, overtimeBlocked),
    limitLine('car', carAmount, law.car, magi, joint, null),
    seniorLine(seniors, magi, joint, seniors === 0 ? null : common),
  ];
  const total = deductions.reduce((sum, d) => sum + d.deduction, 0);
  const phaseOutTotal = deductions.reduce((sum, d) => sum + d.phaseOut, 0);

  // The standard deduction, plus the extra for each person 65 or over (not a Schedule 1-A item).
  const baseStandard = toMinor(rules.standardDeduction[status]);
  const extra65Persons = (input.senior ? 1 : 0) + (joint && input.spouseSenior ? 1 : 0);
  const extraEach =
    status === 'single' || status === 'hoh' ? rules.extra65.unmarried : rules.extra65.married;
  const extra65 = toMinor(extraEach) * extra65Persons;
  const standardDeduction = baseStandard + extra65;
  const itemized = toMinor(num(input.itemized));
  const itemizing = itemized > standardDeduction;
  const deductionUsed = itemizing ? itemized : standardDeduction;
  const otherDeductions = toMinor(num(input.otherDeductions));

  const taxableBefore = Math.max(0, magi - deductionUsed - otherDeductions);
  const taxableAfter = Math.max(0, taxableBefore - total);
  const before = taxLine(taxableBefore, rules.tops[status]);
  const after = taxLine(taxableAfter, rules.tops[status]);

  return {
    status: 'ok',
    result: {
      year: input.year,
      estimate: rules.estimate,
      rules,
      status,
      joint,
      magi,
      overtimeMethod: input.otMethod,
      overtimePremium: premium,
      deductions,
      total,
      phaseOutTotal,
      standardDeduction,
      baseStandard,
      extra65,
      extra65Persons,
      itemized,
      deductionUsed,
      itemizing,
      otherDeductions,
      before,
      after,
      saved: before.tax - after.tax,
    },
  };
}

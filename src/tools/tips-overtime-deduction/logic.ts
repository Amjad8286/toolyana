import { formatMoney, formatNumber } from '@/lib/calculator/format';
import { mulDivRound, toMinor } from '@/lib/calculator/money';
import {
  baseDeduction,
  isJoint,
  limitedDeduction,
  MAX_AMOUNT,
  seniorDeduction,
  taxSaved,
  type BaseDeduction,
  type Reduced,
  type TaxChange,
} from '@/lib/us-tax/logic';
import {
  DEDUCTIONS,
  yearRules,
  type FilingStatus,
  type TaxYear,
  type YearRules,
} from '@/lib/us-tax/rates';

/**
 * The Schedule 1-A deductions for tips, overtime, car loan interest and people 65 or over, and the
 * federal income tax with and without them. Everything is worked in whole cents and each step is
 * kept, so the page shows the same numbers it calculated with.
 */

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

/** `amount` is what counts towards it: tips, the overtime premium, interest, $6,000 a person. */
export interface DeductionLine extends Reduced {
  key: DeductionKey;
  blocked: Blocked | null;
  /** The senior deduction: how many people it counts. */
  persons?: number;
}

export interface TipsResult extends BaseDeduction, TaxChange {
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
}

export type TipsOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: TipsErrors }
  | { status: 'ok'; result: TipsResult };

/** Hours in a year. */
export const MAX_HOURS = 8_760;
export const MAX_RATE = 10_000;

const num = (v: number | '') => (v === '' ? 0 : v);
const dollars = (amount: number) => formatMoney(amount, 'USD', { decimals: 0 });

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

/** A deduction as claimed: nothing, and nothing lost, when something blocks it. */
const claim = (key: DeductionKey, reduced: Reduced, blocked: Blocked | null): DeductionLine =>
  blocked ? { key, ...reduced, phaseOut: 0, deduction: 0, blocked } : { key, ...reduced, blocked };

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
    claim('tips', limitedDeduction(tipsAmount, law.tips, magi, joint), tipsBlocked),
    claim('overtime', limitedDeduction(premium, law.overtime, magi, joint), overtimeBlocked),
    claim('car', limitedDeduction(carAmount, law.car, magi, joint), null),
    {
      ...claim('senior', seniorDeduction(seniors, magi, joint), seniors === 0 ? null : common),
      persons: seniors,
    },
  ];
  const total = deductions.reduce((sum, d) => sum + d.deduction, 0);
  const phaseOutTotal = deductions.reduce((sum, d) => sum + d.phaseOut, 0);

  const base = baseDeduction({
    status,
    rules,
    // The extra for age is part of the standard deduction, not a Schedule 1-A item.
    persons65: seniors,
    itemized: toMinor(num(input.itemized)),
    otherDeductions: toMinor(num(input.otherDeductions)),
  });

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
      ...base,
      ...taxSaved({ magi, base, tops: rules.tops[status], deduction: total }),
    },
  };
}

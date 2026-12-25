import { mulDivRound, toMinor } from '@/lib/calculator/money';
import {
  DEDUCTIONS,
  RATES,
  type BracketTops,
  type FilingStatus,
  type PhaseOutRule,
  type YearRules,
} from './rates';

/**
 * Federal income tax and the Schedule 1-A deductions, shared by the US tax calculators. Everything
 * is worked in whole cents and each step is kept, so a page shows the same numbers it calculated
 * with.
 */

/** The highest amount a field accepts, in dollars: a billion. */
export const MAX_AMOUNT = 1e9;

const THOUSAND = 100_000;

export const isJoint = (status: FilingStatus) => status === 'mfj';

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

/**
 * Federal income tax on `taxable` cents: each band at its rate, added up exactly and rounded to
 * the cent once (the Tax Rate Schedules; the IRS Tax Table can differ a little below $100,000).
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

function taxOn(taxable: number, tops: BracketTops): TaxLine {
  const { tax, lines } = bracketTax(taxable, tops);
  return { taxable, tax, lines, rate: lines.at(-1)?.rate ?? 0 };
}

const over = (magi: number, threshold: { single: number; joint: number }, joint: boolean) =>
  Math.max(0, magi - toMinor(joint ? threshold.joint : threshold.single));

/** How far MAGI (cents) is over a threshold, in $1,000 steps, and the cut those make, in cents. */
export function phaseOut(
  magi: number,
  rule: PhaseOutRule,
  joint: boolean,
): { over: number; steps: number; cut: number } {
  const above = over(magi, rule.threshold, joint);
  const whole = Math.floor(above / THOUSAND);
  const steps = rule.rounding === 'up' && above % THOUSAND > 0 ? whole + 1 : whole;
  return { over: above, steps, cut: steps * toMinor(rule.perThousand) };
}

/** A deduction after its limit and then its income phase-out, in cents. */
export interface Reduced {
  /** What counts towards it, before the limit. */
  amount: number;
  /** The most this return can deduct. */
  limit: number;
  /** The smaller of the amount and the limit. */
  capped: number;
  /** MAGI over the threshold, and the $1,000 steps it makes (0 when the rule has none). */
  over: number;
  steps: number;
  /** Lost to the income phase-out: never more than `capped`. */
  phaseOut: number;
  /** What is deducted. */
  deduction: number;
}

/** Tips, overtime or car loan interest: capped first, then cut for each $1,000 of MAGI above. */
export function limitedDeduction(
  amount: number,
  rule: PhaseOutRule,
  magi: number,
  joint: boolean,
): Reduced {
  const limit = toMinor(joint ? rule.limit.joint : rule.limit.single);
  const capped = Math.min(amount, limit);
  const { over: above, steps, cut } = phaseOut(magi, rule, joint);
  const lost = Math.min(cut, capped);
  return { amount, limit, capped, over: above, steps, phaseOut: lost, deduction: capped - lost };
}

/** The age 65 deduction for `persons` people: the income cut comes off each one's amount. */
export function seniorDeduction(persons: number, magi: number, joint: boolean): Reduced {
  const rule = DEDUCTIONS.value.senior;
  const each = toMinor(rule.perPerson);
  const above = over(magi, rule.threshold, joint);
  const cut = Math.min(each, mulDivRound(above, rule.percent, 100));
  const amount = each * persons;
  return {
    amount,
    limit: amount,
    capped: amount,
    over: above,
    steps: 0,
    phaseOut: cut * persons,
    deduction: (each - cut) * persons,
  };
}

/** What comes off income before the Schedule 1-A deductions, in cents. */
export interface BaseDeduction {
  /** The standard deduction, with the extra for age. */
  standardDeduction: number;
  baseStandard: number;
  extra65: number;
  /** People counted for the extra standard deduction. */
  extra65Persons: number;
  itemized: number;
  itemizing: boolean;
  /** The bigger of the standard and itemized deductions. */
  deductionUsed: number;
  /** Other deductions from taxable income, such as the qualified business income deduction. */
  otherDeductions: number;
}

export function baseDeduction({
  status,
  rules,
  persons65,
  itemized,
  otherDeductions,
}: {
  status: FilingStatus;
  rules: YearRules;
  persons65: number;
  itemized: number;
  otherDeductions: number;
}): BaseDeduction {
  const baseStandard = toMinor(rules.standardDeduction[status]);
  const extraEach =
    status === 'single' || status === 'hoh' ? rules.extra65.unmarried : rules.extra65.married;
  const extra65 = toMinor(extraEach) * persons65;
  const standardDeduction = baseStandard + extra65;
  const itemizing = itemized > standardDeduction;
  return {
    standardDeduction,
    baseStandard,
    extra65,
    extra65Persons: persons65,
    itemized,
    itemizing,
    deductionUsed: itemizing ? itemized : standardDeduction,
    otherDeductions,
  };
}

/** The tax without and with a Schedule 1-A deduction. */
export interface TaxChange {
  before: TaxLine;
  after: TaxLine;
  saved: number;
}

export function taxSaved({
  magi,
  base,
  tops,
  deduction,
}: {
  magi: number;
  base: BaseDeduction;
  tops: BracketTops;
  deduction: number;
}): TaxChange {
  const taxable = Math.max(0, magi - base.deductionUsed - base.otherDeductions);
  const before = taxOn(taxable, tops);
  const after = taxOn(Math.max(0, taxable - deduction), tops);
  return { before, after, saved: before.tax - after.tax };
}

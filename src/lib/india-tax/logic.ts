import { inForce } from '@/lib/calculator/effective';
import { HUNDRED_PERCENT, mulDivRound, rateToMilli, toMinor } from '@/lib/calculator/money';
import { CHECKED, TAX_YEARS, type AgeGroup, type Slab, type TaxRules } from './rates';

/**
 * Income tax for a resident individual, in both regimes, shared by the India calculators: the
 * slabs, gains at their own rates, the rebate, surcharge with marginal relief and cess. Tax is
 * worked in whole paise and rounded only where section 516 says so. Every step is kept, so a page
 * shows the numbers it calculated with.
 */

export type Regime = 'new' | 'old';

const RUPEE = 100;

/** Gains taxed at their own rates, in whole rupees, after this year's losses. */
export interface Gains {
  /** Section 196: listed shares and equity funds held up to a year. */
  listedShort: number;
  /** Section 197: other assets held long. */
  long: number;
  /** Section 198: listed shares and equity funds held longer than a year. */
  listedLong: number;
}

export type GainKey = keyof Gains;

export const NO_GAINS: Gains = { listedShort: 0, long: 0, listedLong: 0 };

/** One band of the slab tax: income from `from` to `to` rupees at `rate`%, tax in paise. */
export interface SlabLine {
  from: number;
  to: number;
  rate: number;
  tax: number;
}

/** Tax on one kind of gain: rupees, except `tax` in paise. */
export interface GainLine {
  key: GainKey;
  amount: number;
  /** Covered by the basic exemption that other income left unused. */
  exemption: number;
  /** Section 198's first ₹1,25,000. */
  free: number;
  taxed: number;
  rate: number;
  tax: number;
}

/** Tax on a total income, in paise except `total`. */
export interface IncomeTax {
  lines: SlabLine[];
  slabTax: number;
  gains: GainLine[];
  gainsTax: number;
  rebate: number;
  /** The regime's highest income with a full rebate, rupees: ₹12 lakh in the new one. */
  rebateLine: number;
  /** Just above that line in the new regime, the tax was limited to the income over it. */
  rebateRelief: boolean;
  /** Slab tax and tax on gains, less the rebate. */
  afterRebate: number;
  surchargeRate: number;
  /** On the tax on gains: never above 15%. */
  gainsSurchargeRate: number;
  /** After marginal relief. */
  surcharge: number;
  surchargeRelief: number;
  cessPercent: number;
  cess: number;
  /** Tax, surcharge and cess before rounding. */
  exact: number;
  /** Rounded to ₹10, rupees. */
  total: number;
}

/** `percent`% of an amount in paise, to the paisa. */
export const percentOf = (paise: number, percent: number) =>
  mulDivRound(paise, rateToMilli(percent), HUNDRED_PERCENT);

/**
 * Section 516: total income and tax are rounded to the nearest ₹10. The paise are dropped first;
 * then a last digit of 5 or more rounds up, less rounds down. Paise in, rupees out.
 */
export function roundToTen(paise: number): number {
  if (!(paise > 0)) return 0;
  const rupees = Math.floor(paise / RUPEE);
  const last = rupees % 10;
  return last >= 5 ? rupees - last + 10 : rupees - last;
}

function slabLines(income: number, slabs: Slab[]): SlabLine[] {
  const lines: SlabLine[] = [];
  let from = 0;
  for (const slab of slabs) {
    if (income <= from) break;
    const to = slab.upTo === null ? income : Math.min(income, slab.upTo);
    lines.push({ from, to, rate: slab.rate, tax: percentOf(toMinor(to - from), slab.rate) });
    if (slab.upTo === null) break;
    from = slab.upTo;
  }
  return lines;
}

/** Tax on an income (rupees) by the slabs, before rebate, surcharge and cess, in paise. */
export function slabTax(income: number, slabs: Slab[]): number {
  return slabLines(income, slabs).reduce((sum, line) => sum + line.tax, 0);
}

/** The tax year in force on a date; past the last one known, that one, marked as out of date. */
export function taxRulesOn(date: string) {
  const entry = inForce(TAX_YEARS, date);
  const first = TAX_YEARS[0]!;
  const last = TAX_YEARS[TAX_YEARS.length - 1]!;
  if (entry) return { rules: entry.value, entry, outdated: false };
  return date < first.effectiveFrom
    ? { rules: first.value, entry: first, outdated: false }
    : { rules: last.value, entry: last, outdated: true };
}

const DEFAULT_RULES = taxRulesOn(CHECKED).rules;

export const slabsFor = (regime: Regime, age: AgeGroup, rules: TaxRules) =>
  regime === 'new' ? rules.newRegime.slabs : rules.oldRegime.slabs[age];

/** The most income that isn't taxed: the end of the first slab, when its rate is nil. */
export function basicExemption(regime: Regime, age: AgeGroup, rules: TaxRules): number {
  const first = slabsFor(regime, age, rules)[0]!;
  return first.rate === 0 ? (first.upTo ?? 0) : 0;
}

export const sumGains = (gains: Gains) => gains.listedShort + gains.long + gains.listedLong;

/**
 * Tax on gains. What other income leaves of a resident's basic exemption comes off them first
 * (sections 196(2), 197(2) and 198(3)). The Act doesn't say which gains go first, so this takes
 * the order that costs least: the 20% ones, then those with no free amount of their own.
 */
function gainLines(gains: Gains, unusedExemption: number, rules: TaxRules): GainLine[] {
  const { listedShort, long, listedLong } = rules.gains;
  const kinds: { key: GainKey; rate: number; freeUpTo: number }[] = [
    { key: 'listedShort', rate: listedShort, freeUpTo: 0 },
    { key: 'long', rate: long, freeUpTo: 0 },
    { key: 'listedLong', rate: listedLong.rate, freeUpTo: listedLong.freeUpTo },
  ];
  let unused = unusedExemption;
  return kinds
    .filter(({ key }) => gains[key] > 0)
    .map(({ key, rate, freeUpTo }) => {
      const amount = gains[key];
      const exemption = Math.min(unused, amount);
      unused -= exemption;
      const free = Math.min(freeUpTo, amount - exemption);
      const taxed = amount - exemption - free;
      return { key, amount, exemption, free, taxed, rate, tax: percentOf(toMinor(taxed), rate) };
    });
}

function beforeSurcharge(
  income: number,
  regime: Regime,
  age: AgeGroup,
  rules: TaxRules,
  gains: Gains,
) {
  const ordinary = Math.max(0, income - sumGains(gains));
  const lines = slabLines(ordinary, slabsFor(regime, age, rules));
  const slab = lines.reduce((sum, line) => sum + line.tax, 0);
  const unused = Math.max(0, basicExemption(regime, age, rules) - ordinary);
  const onGains = gainLines(gains, unused, rules);
  const gainsTax = onGains.reduce((sum, line) => sum + line.tax, 0);

  let rebate = 0;
  let rebateRelief = false;
  const { incomeUpTo, max } = regime === 'new' ? rules.newRegime.rebate : rules.oldRegime.rebate;
  // What the rebate can take off: the slab tax alone in the new regime (section 156(3)); in the
  // old one also tax on gains, except listed long-term ones (section 198(7)).
  const listedLongTax = onGains.find((line) => line.key === 'listedLong')?.tax ?? 0;
  const within = regime === 'new' ? slab : slab + gainsTax - listedLongTax;
  if (income <= incomeUpTo) {
    rebate = Math.min(within, toMinor(max));
  } else if (regime === 'new') {
    // Section 156(2)(b): the tax is limited to the income over the line.
    const excess = toMinor(income - incomeUpTo);
    if (slab + gainsTax > excess) {
      rebate = Math.min(within, slab + gainsTax - excess);
      rebateRelief = rebate > 0;
    }
  }
  return {
    lines,
    slab,
    gains: onGains,
    gainsTax,
    rebate,
    rebateLine: incomeUpTo,
    rebateRelief,
    afterRebate: slab + gainsTax - rebate,
  };
}

/**
 * The gains within a total income of `limit`: all of them, and other income makes up the rest.
 * The Act doesn't say how an income at a surcharge threshold is made up. Only when gains alone
 * pass it are they cut, the least taxed first.
 */
function gainsWithin(limit: number, gains: Gains): Gains {
  let over = sumGains(gains) - limit;
  const kept = { ...gains };
  for (const key of ['listedLong', 'long', 'listedShort'] as const) {
    if (over <= 0) break;
    const cut = Math.min(over, kept[key]);
    kept[key] -= cut;
    over -= cut;
  }
  return kept;
}

/** Tax and surcharge (after marginal relief) on an income, in paise. */
function withSurcharge(
  income: number,
  regime: Regime,
  age: AgeGroup,
  rules: TaxRules,
  gains: Gains,
) {
  const base = beforeSurcharge(income, regime, age, rules, gains);
  const steps = regime === 'new' ? rules.newRegime.surcharge : rules.oldRegime.surcharge;
  const ordinary = income - sumGains(gains);
  const step = steps.filter((s) => (s.withoutGains ? ordinary : income) > s.over).at(-1);
  if (!step) {
    return {
      ...base,
      surchargeRate: 0,
      gainsSurchargeRate: 0,
      surcharge: 0,
      surchargeRelief: 0,
    };
  }
  const gainsRate = Math.min(step.rate, rules.gains.maxSurcharge);
  const full =
    percentOf(base.afterRebate - base.gainsTax, step.rate) + percentOf(base.gainsTax, gainsRate);
  // Marginal relief: tax and surcharge go up by no more than the income over the threshold.
  const line = steps.filter((s) => income > s.over).at(-1)!;
  const atThreshold = withSurcharge(line.over, regime, age, rules, gainsWithin(line.over, gains));
  const cap = atThreshold.afterRebate + atThreshold.surcharge + toMinor(income - line.over);
  const surchargeRelief = Math.min(full, Math.max(0, base.afterRebate + full - cap));
  return {
    ...base,
    surchargeRate: step.rate,
    gainsSurchargeRate: gainsRate,
    surcharge: full - surchargeRelief,
    surchargeRelief,
  };
}

/**
 * Income tax on a total income (rupees, already rounded to ₹10) for a tax year. `gains` are the
 * part of it taxed at their own rates.
 */
export function incomeTax(
  totalIncome: number,
  regime: Regime,
  age: AgeGroup,
  rules: TaxRules = DEFAULT_RULES,
  gains: Gains = NO_GAINS,
): IncomeTax {
  const t = withSurcharge(Math.max(0, totalIncome), regime, age, rules, gains);
  const cess = percentOf(t.afterRebate + t.surcharge, rules.cessPercent);
  const exact = t.afterRebate + t.surcharge + cess;
  return {
    lines: t.lines,
    slabTax: t.slab,
    gains: t.gains,
    gainsTax: t.gainsTax,
    rebate: t.rebate,
    rebateLine: t.rebateLine,
    rebateRelief: t.rebateRelief,
    afterRebate: t.afterRebate,
    surchargeRate: t.surchargeRate,
    gainsSurchargeRate: t.gainsSurchargeRate,
    surcharge: t.surcharge,
    surchargeRelief: t.surchargeRelief,
    cessPercent: rules.cessPercent,
    cess,
    exact,
    total: roundToTen(exact),
  };
}

/** What someone paid towards the old regime's deductions in a year, in paise. */
export interface OldClaims {
  /** Section 123 (80C), your own PF included. */
  investments: number;
  /** Section 124(3) (80CCD(1B)). */
  ownNps: number;
  /** Section 126 (80D), for you and family and for parents. */
  healthSelf: number;
  healthParents: number;
  parentsSenior: boolean;
}

/** The part of them the old regime allows, each up to its limit, in paise. */
export function allowedOld(claims: OldClaims, age: AgeGroup, rules: TaxRules) {
  const { investments, ownNps, health } = rules.oldRegime;
  const healthLimit = (senior: boolean) => toMinor(senior ? health.senior : health.below60);
  return {
    investments: Math.min(claims.investments, toMinor(investments)),
    ownNps: Math.min(claims.ownNps, toMinor(ownNps)),
    health:
      Math.min(claims.healthSelf, healthLimit(age !== 'under60')) +
      Math.min(claims.healthParents, healthLimit(claims.parentsSenior)),
  };
}

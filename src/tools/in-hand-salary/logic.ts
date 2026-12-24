import { inForce } from '@/lib/calculator/effective';
import { formatMoney } from '@/lib/calculator/format';
import { HUNDRED_PERCENT, mulDivRound, rateToMilli, toMinor } from '@/lib/calculator/money';
import {
  CHECKED,
  ESI,
  GRATUITY,
  PF_CEILING_CHANGED,
  PF_CEILINGS,
  PF_PERCENT,
  PT_MAX,
  STATES,
  TAX_YEARS,
  WAGE_RULE_PERCENT,
  type AgeGroup,
  type PtSlab,
  type Slab,
  type StateKey,
  type TaxRules,
} from './rates';

/**
 * In-hand salary for tax year 2026-27, from a yearly CTC or from a pay slip's monthly figures.
 * Amounts are worked out in whole paise and rounded only where a rule says so: PF and ESI to the
 * rupee, total income and tax to ₹10 (section 516). Every line of the working is in the result,
 * so the page shows it without working anything out again.
 *
 * From a CTC: basic is a share of the fixed CTC (CTC less variable pay). PF and gratuity use the
 * basic, raised to half of all pay when the labour codes' 50% wage rule is on. Gross pay is the
 * fixed CTC less the employer's PF, gratuity, NPS and ESI (those inside CTC). Then the employee's
 * PF, ESI, professional tax, other deductions and income tax come off to leave in-hand pay.
 */

export type { AgeGroup, StateKey };
export type Regime = 'new' | 'old';
export type InputMode = 'ctc' | 'slip';
export type PfBasis = 'ceiling' | 'full';

export interface SalaryInput {
  /** Start from the yearly CTC, or from a pay slip's monthly figures. */
  mode: InputMode;
  /** Yearly cost to company, rupees. */
  ctc: number | '';
  /** From a pay slip, a month: basic and DA, HRA, all other allowances. */
  slipBasic: number | '';
  slipHra: number | '';
  slipOther: number | '';
  regime: Regime;
  state: StateKey;
  /** Maharashtra's bands for women. */
  women: boolean;
  /** "Another state": the yearly amount from the pay slip. */
  ptCustom: number | '';
  /** Basic as a percentage of the fixed CTC. */
  basicPercent: number | '';
  /** HRA as a percentage of basic. */
  hraPercent: number | '';
  /** Yearly variable pay inside the CTC. */
  variable: number | '';
  /** Whether to count the variable pay as paid. */
  countVariable: boolean;
  employerPfInCtc: boolean;
  gratuityInCtc: boolean;
  pfBasis: PfBasis;
  /** Voluntary PF, a month. */
  vpf: number | '';
  /** Employer NPS, percent of basic. */
  npsPercent: number | '';
  /** A Central or State Government employer: 14% NPS limit in the old regime. */
  govEmployer: boolean;
  /** Other deductions from pay, a month (insurance, meal card, loans). */
  otherDeductions: number | '';
  age: AgeGroup;
  /** The labour codes' 50% wage rule for PF and gratuity. */
  wageRule: boolean;
  // Old regime only.
  /** Rent, a month. */
  rent: number | '';
  /** Rented home in one of the eight cities with the 50% HRA limit. */
  bigCity: boolean;
  /** Section 123 (80C) investments a year, beyond your PF. */
  investments: number | '';
  /** Section 126 (80D): health insurance a year, for you and family, and for parents. */
  healthSelf: number | '';
  healthParents: number | '';
  parentsSenior: boolean;
  /** Section 124(3) (80CCD(1B)): your own NPS a year. */
  ownNps: number | '';
  /** Section 22(2): home-loan interest a year, on the home you live in. */
  homeLoan: number | '';
}

export type SalaryErrors = Partial<Record<keyof SalaryInput, string>>;

/** One band of the slab tax: income from `from` to `to` rupees at `rate`%, tax in paise. */
export interface SlabLine {
  from: number;
  to: number;
  rate: number;
  tax: number;
}

/** Tax on a total income, in paise except `total`. */
export interface IncomeTax {
  lines: SlabLine[];
  slabTax: number;
  rebate: number;
  /** Above ₹12 lakh in the new regime, the tax was limited to the income over it. */
  rebateRelief: boolean;
  afterRebate: number;
  surchargeRate: number;
  /** After marginal relief. */
  surcharge: number;
  surchargeRelief: number;
  cess: number;
  /** Tax, surcharge and cess before rounding. */
  exact: number;
  /** Rounded to ₹10, rupees. */
  total: number;
}

/** A pay slip's lines: a year exactly, or a month rounded to the rupee (paise). */
export interface PayLines {
  basic: number;
  hra: number;
  special: number;
  gross: number;
  /** Paid once a year: none in a month. */
  variable: number;
  employeePf: number;
  vpf: number;
  esi: number;
  pt: number;
  other: number;
  tax: number;
  inHand: number;
}

export interface RegimeResult {
  regime: Regime;
  /** Salary for tax a year: pay (with variable pay, if counted), employer NPS, any perquisite. */
  salary: number;
  /** Employer PF and NPS above ₹7.5 lakh a year (section 17(1)(h)). */
  perquisite: number;
  hraExemption: number;
  standardDeduction: number;
  /** Deducted in the old regime only. */
  professionalTax: number;
  /** Home-loan interest set off (old regime). */
  homeLoan: number;
  deductions: { investments: number; employerNps: number; ownNps: number; health: number };
  totalDeductions: number;
  /** Before rounding, paise. */
  totalIncomeExact: number;
  /** Rounded to ₹10, rupees. */
  totalIncome: number;
  tax: IncomeTax;
  /** In-hand a year, paise. */
  inHandYear: number;
  /** In-hand a month from fixed pay, rupees: variable pay comes as a lump sum. */
  inHandMonth: number;
  /** Variable pay after the tax it adds, paise. */
  variableAfterTax: number;
  year: PayLines;
  month: PayLines;
}

export interface PtResult {
  yearly: number;
  /** A usual month and February (paise). */
  monthly: number;
  february: number;
  kind: 'none' | 'schedule' | 'custom';
}

export interface SalaryResult {
  mode: InputMode;
  /** CTC a year, paise: as entered, or what a pay slip adds up to. */
  ctc: number;
  fixedCtc: number;
  variable: { amount: number; counted: boolean };
  /** Fixed pay a year (paise); gross is what's paid before deductions. */
  pay: { basic: number; hra: number; special: number; gross: number; grossMonthly: number };
  /** The wage for PF and gratuity, a year (paise). */
  wage: { basic: number; floor: number | null; used: number; raised: boolean };
  pf: {
    /** Rupees a month. */
    ceiling: number;
    wageMonthly: number;
    baseMonthly: number;
    employeeMonthly: number;
    employee: number;
    employer: number;
    employerInCtc: boolean;
    vpf: number;
  };
  gratuity: { amount: number; inCtc: boolean };
  nps: { employer: number };
  esi: {
    covered: boolean;
    employeeMonthly: number;
    employerMonthly: number;
    employee: number;
    employer: number;
  };
  pt: PtResult;
  otherDeductions: number;
  regimes: Record<Regime, RegimeResult>;
  chosen: RegimeResult;
  /** The regime with less tax; null when they're equal. */
  better: Regime | null;
  /** The yearly difference in tax, rupees. */
  saving: number;
  notes: {
    /** New regime: income just over ₹12 lakh, where marginal relief limits the tax. */
    rebateLine: { over: number } | null;
    /** Employer PF and NPS over ₹7.5 lakh, paise. */
    retirementOver: number;
    /** The PF ceiling changed during this tax year, and this wage is above the old one. */
    pfMixedYear: boolean;
    /** The visitor's date is past this tax year: the next year's rules aren't in yet. */
    outdated: boolean;
  };
  /** The tax year the figures are for. */
  taxYear: string;
}

export type SalaryOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: SalaryErrors }
  | { status: 'ok'; result: SalaryResult };

/** Highest CTC: ₹1,000 crore. */
export const MAX_CTC = 1e10;
/** Highest other amount. */
export const MAX_AMOUNT = 1e10;

const num = (v: number | '') => (v === '' ? 0 : v);
const RUPEE = 100;
const MONTHS = 12;

/** Rupees, for messages. */
const money = (rupees: number) => formatMoney(rupees, 'INR', { decimals: 0 });

/** `percent`% of an amount in paise, to the paisa. */
const percentOf = (paise: number, percent: number) =>
  mulDivRound(paise, rateToMilli(percent), HUNDRED_PERCENT);

/** `percent`% of an amount in paise, rounded to the nearest rupee (as PF is), in paise. */
const percentToRupee = (paise: number, percent: number) =>
  mulDivRound(paise, rateToMilli(percent), HUNDRED_PERCENT * RUPEE) * RUPEE;

/** `percent`% of an amount in paise, rounded up to the next rupee (as ESI is), in paise. */
function percentUpToRupee(paise: number, percent: number): number {
  const scaled = BigInt(paise) * BigInt(rateToMilli(percent));
  const divisor = BigInt(HUNDRED_PERCENT * RUPEE);
  const rupees = scaled / divisor + (scaled % divisor > 0n ? 1n : 0n);
  return Number(rupees) * RUPEE;
}

/** A twelfth, to the paisa. */
const twelfth = (paise: number) => mulDivRound(paise, 1, MONTHS);
/** A twelfth, to the rupee, in paise. */
const twelfthToRupee = (paise: number) => mulDivRound(paise, 1, MONTHS * RUPEE) * RUPEE;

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

const taxRulesOn = (date: string) => {
  const entry = inForce(TAX_YEARS, date);
  const first = TAX_YEARS[0]!;
  const last = TAX_YEARS[TAX_YEARS.length - 1]!;
  if (entry) return { rules: entry.value, entry, outdated: false };
  return date < first.effectiveFrom
    ? { rules: first.value, entry: first, outdated: false }
    : { rules: last.value, entry: last, outdated: true };
};

const DEFAULT_RULES = taxRulesOn(CHECKED).rules;

function beforeSurcharge(income: number, regime: Regime, age: AgeGroup, rules: TaxRules) {
  const slabs = regime === 'new' ? rules.newRegime.slabs : rules.oldRegime.slabs[age];
  const lines = slabLines(income, slabs);
  const slab = lines.reduce((sum, line) => sum + line.tax, 0);
  let rebate = 0;
  let rebateRelief = false;
  const { incomeUpTo, max } = regime === 'new' ? rules.newRegime.rebate : rules.oldRegime.rebate;
  if (income <= incomeUpTo) {
    rebate = Math.min(slab, toMinor(max));
  } else if (regime === 'new') {
    // Section 156(2)(b): the tax is limited to the income over the line.
    const excess = toMinor(income - incomeUpTo);
    if (slab > excess) {
      rebate = slab - excess;
      rebateRelief = true;
    }
  }
  return { lines, slab, rebate, rebateRelief, afterRebate: slab - rebate };
}

/** Tax and surcharge (after marginal relief) on an income, in paise. */
function withSurcharge(income: number, regime: Regime, age: AgeGroup, rules: TaxRules) {
  const base = beforeSurcharge(income, regime, age, rules);
  const steps = regime === 'new' ? rules.newRegime.surcharge : rules.oldRegime.surcharge;
  const step = steps.filter((s) => income > s.over).at(-1);
  if (!step) return { ...base, surchargeRate: 0, surcharge: 0, surchargeRelief: 0 };
  const full = percentOf(base.afterRebate, step.rate);
  // Marginal relief: tax and surcharge go up by no more than the income over the threshold.
  const atThreshold = withSurcharge(step.over, regime, age, rules);
  const cap = atThreshold.afterRebate + atThreshold.surcharge + toMinor(income - step.over);
  const surchargeRelief = Math.min(full, Math.max(0, base.afterRebate + full - cap));
  return {
    ...base,
    surchargeRate: step.rate,
    surcharge: full - surchargeRelief,
    surchargeRelief,
  };
}

/** Income tax on a total income (rupees, already rounded to ₹10) for a tax year. */
export function incomeTax(
  totalIncome: number,
  regime: Regime,
  age: AgeGroup,
  rules: TaxRules = DEFAULT_RULES,
): IncomeTax {
  const t = withSurcharge(Math.max(0, totalIncome), regime, age, rules);
  const cess = percentOf(t.afterRebate + t.surcharge, rules.cessPercent);
  const exact = t.afterRebate + t.surcharge + cess;
  return {
    lines: t.lines,
    slabTax: t.slab,
    rebate: t.rebate,
    rebateRelief: t.rebateRelief,
    afterRebate: t.afterRebate,
    surchargeRate: t.surchargeRate,
    surcharge: t.surcharge,
    surchargeRelief: t.surchargeRelief,
    cess,
    exact,
    total: roundToTen(exact),
  };
}

function slabFor(slabs: PtSlab[], monthly: number): PtSlab | undefined {
  return slabs
    .filter((s) => (s.inclusive ? monthly >= s.over * RUPEE : monthly > s.over * RUPEE))
    .at(-1);
}

const NO_PT: PtResult = { yearly: 0, monthly: 0, february: 0, kind: 'none' };

/** Professional tax a year on a monthly salary (paise), by the state's schedule in force. */
export function professionalTax(
  monthlySalary: number,
  state: StateKey,
  { women, custom, date }: { women: boolean; custom: number | ''; date: string },
): PtResult {
  const choice = STATES.find((s) => s.key === state);
  if (!choice || choice.none) return NO_PT;
  if (!choice.rules) {
    const yearly = toMinor(num(custom));
    const monthly = twelfth(yearly);
    return { yearly, monthly, february: monthly, kind: 'custom' };
  }
  const rule = (inForce(choice.rules, date) ?? choice.rules.at(-1))?.value;
  if (!rule) return NO_PT;
  const slab = slabFor(women && rule.women ? rule.women : rule.slabs, monthlySalary);
  if (!slab) return { ...NO_PT, kind: 'schedule' };
  const monthly = slab.amount * RUPEE;
  const february = (slab.february ?? slab.amount) * RUPEE;
  return { yearly: monthly * 11 + february, monthly, february, kind: 'schedule' };
}

interface Pay {
  ctc: number;
  fixedCtc: number;
  variable: number;
  basic: number;
  hra: number;
  gross: number;
  grossMonthly: number;
  wage: SalaryResult['wage'];
  pf: SalaryResult['pf'];
  gratuity: number;
  nps: number;
  esi: SalaryResult['esi'];
}

function pfFor(wage: number, input: SalaryInput, ceiling: number) {
  const wageMonthly = twelfth(wage);
  const baseMonthly =
    input.pfBasis === 'ceiling' ? Math.min(wageMonthly, ceiling * RUPEE) : wageMonthly;
  const employeeMonthly = percentToRupee(baseMonthly, PF_PERCENT);
  return {
    ceiling,
    wageMonthly,
    baseMonthly,
    employeeMonthly,
    employee: employeeMonthly * MONTHS,
    employer: employeeMonthly * MONTHS,
    employerInCtc: input.employerPfInCtc,
    vpf: toMinor(num(input.vpf)) * MONTHS,
  };
}

const gratuityOn = (wage: number) => mulDivRound(wage, GRATUITY.days, GRATUITY.perYear);

function payFromCtc(
  input: SalaryInput,
  ceiling: number,
  esiRule: (typeof ESI)[number]['value'],
): Pay {
  const ctc = toMinor(num(input.ctc));
  const variable = toMinor(num(input.variable));
  const fixedCtc = ctc - variable;
  const basic = percentOf(fixedCtc, num(input.basicPercent));
  // The 50% rule: the wage W is at least half of all pay, which is the fixed CTC less gratuity
  // (outside the test): W ≥ ½ × (CTC − W × 15 ÷ 312), so W = CTC × 312 ÷ (624 + 15).
  const floor = input.wageRule
    ? input.gratuityInCtc
      ? mulDivRound(
          fixedCtc,
          WAGE_RULE_PERCENT * GRATUITY.perYear,
          100 * GRATUITY.perYear + WAGE_RULE_PERCENT * GRATUITY.days,
        )
      : mulDivRound(fixedCtc, WAGE_RULE_PERCENT, 100)
    : null;
  const used = floor !== null && floor > basic ? floor : basic;
  const pf = pfFor(used, input, ceiling);
  const gratuity = gratuityOn(used);
  const nps = percentOf(basic, num(input.npsPercent));
  const beforeEsi =
    fixedCtc -
    (input.employerPfInCtc ? pf.employer : 0) -
    (input.gratuityInCtc ? gratuity : 0) -
    nps;

  // ESI: covered when the month's pay is at most ₹21,000. The employer's 3.25% comes out of the
  // CTC too, so the pay is what's left once it's paid: pay + 3.25% of pay = the rest.
  const beforeEsiMonthly = twelfth(beforeEsi);
  let employerMonthly = 0;
  if (beforeEsiMonthly > 0 && beforeEsiMonthly <= esiRule.ceiling * RUPEE) {
    const share = esiRule.employerPercent;
    employerMonthly = percentUpToRupee(
      mulDivRound(beforeEsiMonthly, rateToMilli(100), rateToMilli(100 + share)),
      share,
    );
    const check = percentUpToRupee(beforeEsiMonthly - employerMonthly, share);
    if (check !== employerMonthly) employerMonthly = check;
  }
  const covered = employerMonthly > 0;
  const gross = beforeEsi - employerMonthly * MONTHS;
  const grossMonthly = twelfth(gross);
  const employeeMonthly = covered ? percentUpToRupee(grossMonthly, esiRule.employeePercent) : 0;

  return {
    ctc,
    fixedCtc,
    variable,
    basic,
    hra: percentOf(basic, num(input.hraPercent)),
    gross,
    grossMonthly,
    wage: { basic, floor, used, raised: used !== basic },
    pf,
    gratuity,
    nps,
    esi: {
      covered,
      employeeMonthly,
      employerMonthly,
      employee: employeeMonthly * MONTHS,
      employer: employerMonthly * MONTHS,
    },
  };
}

function payFromSlip(
  input: SalaryInput,
  ceiling: number,
  esiRule: (typeof ESI)[number]['value'],
): Pay {
  const basicMonthly = toMinor(num(input.slipBasic));
  const grossMonthly = basicMonthly + toMinor(num(input.slipHra)) + toMinor(num(input.slipOther));
  const basic = basicMonthly * MONTHS;
  const gross = grossMonthly * MONTHS;
  const pf = pfFor(basic, input, ceiling);
  const gratuity = gratuityOn(basic);
  const nps = percentOf(basic, num(input.npsPercent));
  const covered = grossMonthly > 0 && grossMonthly <= esiRule.ceiling * RUPEE;
  const employerMonthly = covered ? percentUpToRupee(grossMonthly, esiRule.employerPercent) : 0;
  const employeeMonthly = covered ? percentUpToRupee(grossMonthly, esiRule.employeePercent) : 0;
  const variable = toMinor(num(input.variable));
  const fixedCtc =
    gross +
    (input.employerPfInCtc ? pf.employer : 0) +
    (input.gratuityInCtc ? gratuity : 0) +
    nps +
    employerMonthly * MONTHS;
  return {
    ctc: fixedCtc + variable,
    fixedCtc,
    variable,
    basic,
    hra: toMinor(num(input.slipHra)) * MONTHS,
    gross,
    grossMonthly,
    wage: { basic, floor: null, used: basic, raised: false },
    pf,
    gratuity,
    nps,
    esi: {
      covered,
      employeeMonthly,
      employerMonthly,
      employee: employeeMonthly * MONTHS,
      employer: employerMonthly * MONTHS,
    },
  };
}

function regimeTax(
  regime: Regime,
  pay: Pay,
  pt: PtResult,
  input: SalaryInput,
  rules: TaxRules,
  withVariable: boolean,
) {
  const variablePaid = withVariable ? pay.variable : 0;
  const perquisite = Math.max(0, pay.pf.employer + pay.nps - toMinor(rules.retirementCap));
  const salary = pay.gross + variablePaid + pay.nps + perquisite;
  const npsLimit =
    regime === 'new'
      ? rules.newRegime.employerNpsPercent
      : input.govEmployer
        ? rules.oldRegime.employerNpsPercent.government
        : rules.oldRegime.employerNpsPercent.other;
  const employerNps = Math.min(pay.nps, percentOf(pay.basic, npsLimit));

  let hraExemption = 0;
  let standardDeduction: number;
  let professionalTaxOff = 0;
  let homeLoan = 0;
  const deductions = { investments: 0, employerNps, ownNps: 0, health: 0 };
  let totalIncomeExact: number;

  if (regime === 'new') {
    standardDeduction = Math.min(toMinor(rules.newRegime.standardDeduction), salary);
    totalIncomeExact = Math.max(0, salary - standardDeduction - employerNps);
  } else {
    const old = rules.oldRegime;
    const rent = toMinor(num(input.rent)) * MONTHS;
    if (rent > 0 && pay.hra > 0) {
      const limit = input.bigCity ? old.hra.bigCityPercent : old.hra.otherPercent;
      hraExemption = Math.max(
        0,
        Math.min(
          pay.hra,
          rent - percentOf(pay.basic, old.hra.rentOverPercent),
          percentOf(pay.basic, limit),
        ),
      );
    }
    standardDeduction = Math.min(toMinor(old.standardDeduction), salary - hraExemption);
    professionalTaxOff = Math.min(pt.yearly, salary - hraExemption - standardDeduction);
    const fromSalary = salary - hraExemption - standardDeduction - professionalTaxOff;
    homeLoan = Math.min(toMinor(num(input.homeLoan)), toMinor(old.homeLoanInterest));
    const senior = input.age !== 'under60';
    deductions.investments = Math.min(
      toMinor(old.investments),
      pay.pf.employee + pay.pf.vpf + toMinor(num(input.investments)),
    );
    deductions.ownNps = Math.min(toMinor(num(input.ownNps)), toMinor(old.ownNps));
    deductions.health =
      Math.min(
        toMinor(num(input.healthSelf)),
        toMinor(senior ? old.health.senior : old.health.below60),
      ) +
      Math.min(
        toMinor(num(input.healthParents)),
        toMinor(input.parentsSenior ? old.health.senior : old.health.below60),
      );
    const grossTotal = Math.max(0, fromSalary - homeLoan);
    const chapter =
      deductions.investments + deductions.employerNps + deductions.ownNps + deductions.health;
    totalIncomeExact = Math.max(0, grossTotal - chapter);
  }

  const totalIncome = roundToTen(totalIncomeExact);
  const tax = incomeTax(totalIncome, regime, input.age, rules);
  const taken =
    pay.pf.employee +
    pay.pf.vpf +
    pay.esi.employee +
    pt.yearly +
    toMinor(num(input.otherDeductions)) * MONTHS;
  const inHandYear = pay.gross + variablePaid - taken - tax.total * RUPEE;
  return {
    regime,
    salary,
    perquisite,
    hraExemption,
    standardDeduction,
    professionalTax: professionalTaxOff,
    homeLoan,
    deductions,
    totalDeductions:
      deductions.investments + deductions.employerNps + deductions.ownNps + deductions.health,
    totalIncomeExact,
    totalIncome,
    tax,
    inHandYear,
    taken,
  };
}

function regimeResult(
  regime: Regime,
  pay: Pay,
  pt: PtResult,
  input: SalaryInput,
  rules: TaxRules,
): RegimeResult {
  const counted = input.countVariable && pay.variable > 0;
  const full = regimeTax(regime, pay, pt, input, rules, counted);
  const fixed = counted ? regimeTax(regime, pay, pt, input, rules, false) : full;
  const { taken, ...rest } = full;
  const other = toMinor(num(input.otherDeductions)) * MONTHS;
  const special = pay.gross - pay.basic - pay.hra;
  const year: PayLines = {
    basic: pay.basic,
    hra: pay.hra,
    special,
    gross: pay.gross,
    variable: counted ? pay.variable : 0,
    employeePf: pay.pf.employee,
    vpf: pay.pf.vpf,
    esi: pay.esi.employee,
    pt: pt.yearly,
    other,
    tax: full.tax.total * RUPEE,
    inHand: full.inHandYear,
  };
  const inHandMonth = mulDivRound(fixed.inHandYear, 1, MONTHS * RUPEE);
  const month: PayLines = {
    basic: twelfthToRupee(pay.basic),
    hra: twelfthToRupee(pay.hra),
    special: twelfthToRupee(special),
    gross: twelfthToRupee(pay.gross),
    variable: 0,
    employeePf: pay.pf.employeeMonthly,
    vpf: twelfthToRupee(pay.pf.vpf),
    esi: pay.esi.employeeMonthly,
    pt: twelfthToRupee(pt.yearly),
    other: twelfthToRupee(other),
    tax: twelfthToRupee(fixed.tax.total * RUPEE),
    inHand: inHandMonth * RUPEE,
  };
  void taken;
  return {
    ...rest,
    inHandMonth,
    variableAfterTax: counted ? full.inHandYear - fixed.inHandYear : 0,
    year,
    month,
  };
}

function validate(input: SalaryInput): SalaryErrors {
  const errors: SalaryErrors = {};
  const amounts: (keyof SalaryInput)[] = [
    'variable',
    'vpf',
    'otherDeductions',
    'rent',
    'investments',
    'healthSelf',
    'healthParents',
    'ownNps',
    'homeLoan',
    'ptCustom',
  ];
  if (input.mode === 'ctc') {
    const ctc = input.ctc as number;
    if (!(ctc > 0)) errors.ctc = 'Enter your yearly CTC, such as 12,00,000.';
    else if (ctc > MAX_CTC) errors.ctc = 'Enter a CTC up to ₹1,000 crore.';
    const basic = input.basicPercent;
    if (basic === '' || !(basic > 0 && basic <= 100)) {
      errors.basicPercent = 'Enter basic pay as a share of CTC, from 1 to 100%.';
    }
    if (!errors.ctc && input.variable !== '' && input.variable >= ctc) {
      errors.variable = 'Variable pay has to be less than the CTC.';
    }
  } else {
    const basic = input.slipBasic as number;
    if (!(basic > 0)) errors.slipBasic = 'Enter the monthly basic pay from your pay slip.';
    else if (basic > MAX_AMOUNT) errors.slipBasic = 'Enter an amount up to ₹1,000 crore.';
    for (const key of ['slipHra', 'slipOther'] as const) {
      const v = input[key];
      if (v !== '' && !(v >= 0 && v <= MAX_AMOUNT)) {
        errors[key] = 'Enter an amount from ₹0 to ₹1,000 crore.';
      }
    }
  }
  const hra = input.hraPercent;
  if (hra !== '' && !(hra >= 0 && hra <= 100)) {
    errors.hraPercent = 'Enter HRA as a share of basic, from 0 to 100%.';
  }
  const nps = input.npsPercent;
  if (nps !== '' && !(nps >= 0 && nps <= 100)) {
    errors.npsPercent = 'Enter employer NPS as a share of basic, from 0 to 100%.';
  }
  for (const key of amounts) {
    const v = input[key] as number | '';
    if (v !== '' && !(v >= 0 && v <= MAX_AMOUNT) && !errors[key]) {
      errors[key] = 'Enter an amount from ₹0 to ₹1,000 crore.';
    }
  }
  if (!errors.ptCustom && input.state === 'other' && num(input.ptCustom) > PT_MAX) {
    errors.ptCustom = `Professional tax is at most ${money(PT_MAX)} a year.`;
  }
  return errors;
}

/** The salary worked out for a tax year's rules, on the visitor's date (for the PF ceiling). */
export function calculateSalary(input: SalaryInput, date: string = CHECKED): SalaryOutcome {
  if (input.mode === 'ctc' ? input.ctc === '' : input.slipBasic === '') return { status: 'empty' };
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };

  const { rules, entry, outdated } = taxRulesOn(date);
  const ceilingEntry = inForce(PF_CEILINGS, date) ?? PF_CEILINGS.at(-1)!;
  const esiRule = (inForce(ESI, date) ?? ESI.at(-1)!).value;
  const pay =
    input.mode === 'ctc'
      ? payFromCtc(input, ceilingEntry.value, esiRule)
      : payFromSlip(input, ceilingEntry.value, esiRule);

  // What a pay slip can't hold.
  if (pay.gross - pay.basic - pay.hra < 0) {
    if (pay.nps > 0) {
      errors.npsPercent = 'Employer NPS leaves too little pay for this basic and HRA. Lower one.';
    } else if (pay.hra > 0) {
      errors.hraPercent = 'Basic and HRA come to more than your pay. Lower the HRA or the basic.';
    } else {
      errors.basicPercent = 'Basic comes to more than your pay after PF and gratuity. Lower it.';
    }
  }
  const basicMonthly = Math.round(pay.basic / MONTHS / RUPEE);
  if (num(input.vpf) > basicMonthly) {
    errors.vpf = `Voluntary PF can be up to your basic pay, ${money(basicMonthly)} a month.`;
  }
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };

  const pt = professionalTax(pay.grossMonthly, input.state, {
    women: input.women,
    custom: input.ptCustom,
    date,
  });
  const regimes = {
    new: regimeResult('new', pay, pt, input, rules),
    old: regimeResult('old', pay, pt, input, rules),
  };
  if (regimes.new.inHandYear < 0 || regimes.old.inHandYear < 0) {
    return {
      status: 'invalid',
      errors: { otherDeductions: 'Your deductions come to more than your pay. Lower them.' },
    };
  }

  const taxNew = regimes.new.tax.total;
  const taxOld = regimes.old.tax.total;
  const before = PF_CEILINGS.filter((c) => c.effectiveFrom < ceilingEntry.effectiveFrom).at(-1);
  const changedThisYear =
    entry.effectiveFrom <= PF_CEILING_CHANGED &&
    (!entry.effectiveTo || PF_CEILING_CHANGED <= entry.effectiveTo);
  const relief = regimes.new.tax.rebateRelief;

  return {
    status: 'ok',
    result: {
      mode: input.mode,
      ctc: pay.ctc,
      fixedCtc: pay.fixedCtc,
      variable: { amount: pay.variable, counted: input.countVariable },
      pay: {
        basic: pay.basic,
        hra: pay.hra,
        special: pay.gross - pay.basic - pay.hra,
        gross: pay.gross,
        grossMonthly: pay.grossMonthly,
      },
      wage: pay.wage,
      pf: pay.pf,
      gratuity: { amount: pay.gratuity, inCtc: input.gratuityInCtc },
      nps: { employer: pay.nps },
      esi: pay.esi,
      pt,
      otherDeductions: toMinor(num(input.otherDeductions)) * MONTHS,
      regimes,
      chosen: regimes[input.regime],
      better: taxNew < taxOld ? 'new' : taxOld < taxNew ? 'old' : null,
      saving: Math.abs(taxNew - taxOld),
      notes: {
        rebateLine: relief
          ? { over: regimes.new.totalIncome - rules.newRegime.rebate.incomeUpTo }
          : null,
        retirementOver: regimes.new.perquisite,
        pfMixedYear:
          input.pfBasis === 'ceiling' &&
          changedThisYear &&
          before !== undefined &&
          ceilingEntry.value > before.value &&
          pay.pf.wageMonthly > before.value * RUPEE,
        outdated,
      },
      taxYear: rules.label,
    },
  };
}

import { formatMoney } from '@/lib/calculator/format';
import { toMinor } from '@/lib/calculator/money';
import {
  allowedOld,
  incomeTax,
  percentOf,
  roundToTen,
  sumGains,
  type Gains,
  type IncomeTax,
  type Regime,
} from '@/lib/india-tax/logic';
import {
  CHECKED,
  PROFESSIONAL_TAX_MAX,
  TAX_YEARS,
  type AgeGroup,
  type BudgetProposal,
  type Presumptive,
  type TaxRules,
} from '@/lib/india-tax/rates';

/**
 * Income tax for a resident individual on a year's income of every common kind, in both regimes:
 * salary, rent, freelance or business income, gains and the rest, with the deductions each regime
 * allows, and what is left to pay after the tax already paid. Amounts go in as whole rupees, as on
 * a return, and are worked in paise. The rates and the tax itself are in src/lib/india-tax/.
 */

type Amount = number | '';

/** How freelance or business income is worked out. */
export type Work = 'none' | 'profession' | 'business' | 'actual';

export interface TaxInput {
  /** "2026-27". */
  year: string;
  age: AgeGroup;
  /** Salary or pension, before any deduction. */
  salary: Amount;
  /** Interest, dividends and any other income taxed at the slabs. */
  other: Amount;
  /** TDS, TCS and advance tax. */
  paid: Amount;
  show: 'lower' | Regime;
  rent: Amount;
  propertyTax: Amount;
  /** Interest on a loan for the home let out. */
  rentLoan: Amount;
  work: Work;
  /** Receipts by bank, UPI or card, and in cash. */
  receiptsBank: Amount;
  receiptsCash: Amount;
  profit: Amount;
  /** Gains after this year's losses. */
  listedShort: Amount;
  listedLong: Amount;
  otherLong: Amount;
  /** In both regimes. Part of the salary. */
  employerNps: Amount;
  // Old regime only.
  /** HRA, LTA and other pay that is exempt. Part of the salary. */
  exemptPay: Amount;
  professionalTax: Amount;
  investments: Amount;
  healthSelf: Amount;
  healthParents: Amount;
  parentsSenior: boolean;
  ownNps: Amount;
  homeLoan: Amount;
  /** Interest on savings accounts, or from 60 on any deposit. Part of the other income. */
  interest: Amount;
  /** Such as education-loan interest (section 129) and donations (section 133). */
  otherOff: Amount;
}

export type TaxErrors = Partial<Record<keyof TaxInput, string>>;

/** One regime's working, in paise unless it says rupees. */
export interface RegimeTax {
  regime: Regime;
  salary: { gross: number; exempt: number; standard: number; professionalTax: number; net: number };
  /** Interest on a loan for the home you live in, as far as it counts. */
  ownHome: number;
  /** Rent after its deductions; negative is a loss set against other income. */
  house: number;
  /** A loss from property this regime doesn't count this year. */
  lossUnused: number;
  deductions: {
    investments: number;
    ownNps: number;
    health: number;
    employerNps: number;
    interest: number;
    other: number;
  };
  /** Of those, what there was income to take them from. */
  deducted: number;
  /** Rupees, after any loss set against them. */
  gains: Gains;
  totalIncomeExact: number;
  /** Rounded to ₹10, rupees. */
  totalIncome: number;
  tax: IncomeTax;
  /** Rupees, to the nearest ₹10: to pay, or below nil a refund. */
  balance: number;
}

export interface TaxResult {
  year: string;
  age: AgeGroup;
  rules: TaxRules;
  /** Rent less property tax, the 30%, the loan interest, and what they leave (paise). */
  house: {
    rent: number;
    propertyTax: number;
    net: number;
    thirty: number;
    loan: number;
    let: number;
  };
  business: { work: Work; bank: number; cash: number; income: number };
  other: number;
  /** Rupees. */
  paid: number;
  regimes: Record<Regime, RegimeTax>;
  /** The regime with less tax; null when they're equal. */
  better: Regime | null;
  /** The difference in tax, rupees. */
  saving: number;
  shown: RegimeTax;
  /** When a return without an audit is due, ISO. */
  returnDue: string;
  notes: {
    /** New regime: income just over ₹12 lakh, where relief limits the tax (rupees over it). */
    rebateLine: { over: number } | null;
    /** New regime: only the gains take income over ₹12 lakh. `without` is income without them. */
    gainsCrossLine: { without: number } | null;
    /** New regime: the income is within the rebate, yet tax on gains is still due. */
    gainsNotRebated: boolean;
    /** Nothing entered that only the old regime counts. */
    oldCountsNothing: boolean;
    /** Advance tax: in four instalments, or all by 15 March on a presumptive scheme. */
    advanceTax: 'instalments' | 'march' | null;
    /** The next tax year has begun, and its rates aren't in yet. */
    outdated: boolean;
  };
}

export type TaxOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: TaxErrors }
  | { status: 'ok'; result: TaxResult };

/** Highest amount: ₹1,000 crore. */
export const MAX_AMOUNT = 1e10;

const RUPEE = 100;
const LAKH = 100_000;
const CRORE = 10_000_000;

const num = (v: Amount) => (v === '' ? 0 : v);
const paise = (v: Amount) => toMinor(num(v));

/** Income that makes the calculation worth doing, by what is asked for. */
function incomeFields(work: Work): (keyof TaxInput)[] {
  return [
    'salary',
    'other',
    'rent',
    'listedShort',
    'listedLong',
    'otherLong',
    ...(work === 'profession' || work === 'business'
      ? (['receiptsBank', 'receiptsCash'] as const)
      : []),
    ...(work === 'actual' ? (['profit'] as const) : []),
  ];
}

const DEDUCTION_FIELDS = [
  'exemptPay',
  'professionalTax',
  'investments',
  'healthSelf',
  'healthParents',
  'ownNps',
  'homeLoan',
  'interest',
  'otherOff',
] as const satisfies readonly (keyof TaxInput)[];

/** "₹50 lakh", "₹3 crore": limits as people say them. */
function short(rupees: number): string {
  const [value, unit] = rupees >= CRORE ? [rupees / CRORE, 'crore'] : [rupees / LAKH, 'lakh'];
  return `₹${value} ${unit}`;
}

/** The most receipts a presumptive scheme takes, given how much of them is cash. */
function overLimit(bank: number, cash: number, scheme: Presumptive, lowCash: number) {
  const total = bank + cash;
  if (total <= scheme.limit) return null;
  if (total > scheme.limitLowCash) {
    return `This scheme stops at ${short(scheme.limitLowCash)} of receipts.`;
  }
  return cash * 100 > total * lowCash
    ? `Over ${short(scheme.limit)}, this scheme needs ${lowCash}% or less in cash.`
    : null;
}

function validate(input: TaxInput, rules: TaxRules): TaxErrors {
  const errors: TaxErrors = {};
  const amounts: (keyof TaxInput)[] = [
    ...incomeFields(input.work),
    ...DEDUCTION_FIELDS,
    'employerNps',
    'paid',
    'propertyTax',
    'rentLoan',
  ];
  for (const key of amounts) {
    const v = input[key] as Amount;
    if (v !== '' && !(v >= 0 && v <= MAX_AMOUNT)) {
      errors[key] = 'Enter an amount from ₹0 to ₹1,000 crore.';
    }
  }
  const { profession, business, lowCashPercent } = rules.presumptive;
  if (input.work === 'profession' || input.work === 'business') {
    const over = overLimit(
      num(input.receiptsBank),
      num(input.receiptsCash),
      input.work === 'profession' ? profession : business,
      lowCashPercent,
    );
    if (over && !errors.receiptsBank) {
      errors.receiptsBank = `${over} Choose “Actual profit” and enter your profit.`;
    }
  }
  for (const key of ['exemptPay', 'employerNps'] as const) {
    if (!errors[key] && num(input[key]) > num(input.salary)) {
      errors[key] = 'This is part of your salary, so it can’t be more than that.';
    }
  }
  if (!errors.interest && num(input.interest) > num(input.other)) {
    errors.interest = 'This is part of your other income, so it can’t be more than that.';
  }
  if (!errors.professionalTax && num(input.professionalTax) > PROFESSIONAL_TAX_MAX) {
    errors.professionalTax = `Professional tax is at most ${formatMoney(PROFESSIONAL_TAX_MAX, 'INR', { decimals: 0 })} a year.`;
  }
  return errors;
}

function salaryFor(regime: Regime, input: TaxInput, rules: TaxRules): RegimeTax['salary'] {
  const gross = paise(input.salary);
  if (regime === 'new') {
    const standard = Math.min(toMinor(rules.newRegime.standardDeduction), gross);
    return { gross, exempt: 0, standard, professionalTax: 0, net: gross - standard };
  }
  const exempt = Math.min(paise(input.exemptPay), gross);
  const standard = Math.min(toMinor(rules.oldRegime.standardDeduction), gross - exempt);
  const professionalTax = Math.min(paise(input.professionalTax), gross - exempt - standard);
  const net = gross - exempt - standard - professionalTax;
  return { gross, exempt, standard, professionalTax, net };
}

function businessIncome(input: TaxInput, rules: TaxRules): TaxResult['business'] {
  const { work } = input;
  const receipts = work === 'profession' || work === 'business';
  const bank = receipts ? paise(input.receiptsBank) : 0;
  const cash = receipts ? paise(input.receiptsCash) : 0;
  const { profession, business } = rules.presumptive;
  const income =
    work === 'profession'
      ? percentOf(bank + cash, profession.percent)
      : work === 'business'
        ? percentOf(bank, business.bankPercent) + percentOf(cash, business.cashPercent)
        : work === 'actual'
          ? paise(input.profit)
          : 0;
  return { work, bank, cash, income };
}

/**
 * A loss from property comes off income taxed at the slabs first, then off gains, the 20% ones
 * first. In paise in, rupees out.
 */
function gainsAfter(loss: number, input: TaxInput): Gains {
  const kept: Gains = {
    listedShort: paise(input.listedShort),
    long: paise(input.otherLong),
    listedLong: paise(input.listedLong),
  };
  let left = loss;
  for (const key of ['listedShort', 'long', 'listedLong'] as const) {
    const cut = Math.min(left, kept[key]);
    left -= cut;
    kept[key] = (kept[key] - cut) / RUPEE;
  }
  return kept;
}

function regimeTax(
  regime: Regime,
  input: TaxInput,
  rules: TaxRules,
  house: TaxResult['house'],
  business: number,
): RegimeTax {
  const old = rules.oldRegime;
  const salary = salaryFor(regime, input, rules);
  const other = paise(input.other);

  // Section 109(1)(b): a loss from property, with the interest on the home you live in, counts up
  // to ₹2 lakh. Section 202(2): in the new regime neither counts.
  const ownHome =
    regime === 'old' ? Math.min(paise(input.homeLoan), toMinor(old.homeLoanInterest)) : 0;
  const property = house.let - ownHome;
  const loss = Math.max(0, -property);
  const before = salary.net + Math.max(0, property) + business + other;
  const gainsBefore = paise(input.listedShort) + paise(input.otherLong) + paise(input.listedLong);
  const used = regime === 'old' ? Math.min(loss, toMinor(old.houseLoss), before + gainsBefore) : 0;
  const offOrdinary = Math.min(used, before);
  const gains = gainsAfter(used - offOrdinary, input);

  const employerNps = paise(input.employerNps);
  const deductions: RegimeTax['deductions'] =
    regime === 'new'
      ? { investments: 0, ownNps: 0, health: 0, employerNps, interest: 0, other: 0 }
      : {
          ...allowedOld(
            {
              investments: paise(input.investments),
              ownNps: paise(input.ownNps),
              healthSelf: paise(input.healthSelf),
              healthParents: paise(input.healthParents),
              parentsSenior: input.parentsSenior,
            },
            input.age,
            rules,
          ),
          employerNps,
          interest: Math.min(
            paise(input.interest),
            toMinor(input.age === 'under60' ? old.interest.savings : old.interest.seniorDeposits),
          ),
          other: paise(input.otherOff),
        };
  // They come off income taxed at the slabs, never off gains.
  const ordinary = before - offOrdinary;
  const deducted = Math.min(
    Object.values(deductions).reduce((sum, d) => sum + d, 0),
    ordinary,
  );

  const totalIncomeExact = ordinary - deducted + toMinor(sumGains(gains));
  const totalIncome = roundToTen(totalIncomeExact);
  const tax = incomeTax(totalIncome, regime, input.age, rules, gains);
  const difference = tax.total - num(input.paid);
  const rounded = roundToTen(toMinor(Math.abs(difference)));
  return {
    regime,
    salary,
    ownHome,
    house: property >= 0 ? property : used === 0 ? 0 : -used,
    lossUnused: loss - used,
    deductions,
    deducted,
    gains,
    totalIncomeExact,
    totalIncome,
    tax,
    balance: difference < 0 && rounded > 0 ? -rounded : rounded,
  };
}

/** The tax year asked for; one that isn't known (a damaged link never gets here) is the last. */
const yearEntry = (label: string) =>
  TAX_YEARS.find((y) => y.value.label === label) ?? TAX_YEARS[TAX_YEARS.length - 1]!;

/**
 * The tax for a year. `rules` replaces that year's rates, for a Budget's proposals; `date` is the
 * visitor's, to say when the rates are out of date.
 */
export function calculateTax(
  input: TaxInput,
  options: { date?: string; rules?: TaxRules } = {},
): TaxOutcome {
  if (incomeFields(input.work).every((key) => input[key] === '')) return { status: 'empty' };
  const entry = yearEntry(input.year);
  const rules = options.rules ?? entry.value;
  const errors = validate(input, rules);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };

  // Sections 20 to 22: rent less property tax, less 30% of that, less the interest on a loan.
  const rent = paise(input.rent);
  const propertyTax = paise(input.propertyTax);
  const net = rent - propertyTax;
  const thirty = net > 0 ? percentOf(net, rules.rentDeductionPercent) : 0;
  const loan = paise(input.rentLoan);
  const house = { rent, propertyTax, net, thirty, loan, let: net - thirty - loan };
  const business = businessIncome(input, rules);

  const regimes = {
    new: regimeTax('new', input, rules, house, business.income),
    old: regimeTax('old', input, rules, house, business.income),
  };
  const [taxNew, taxOld] = [regimes.new.tax.total, regimes.old.tax.total];
  const better = taxNew < taxOld ? 'new' : taxOld < taxNew ? 'old' : null;
  const shown = regimes[input.show === 'lower' ? (better ?? 'new') : input.show];

  const line = rules.newRegime.rebate.incomeUpTo;
  const inNew = regimes.new;
  const withoutGains = inNew.totalIncome - roundToTen(toMinor(sumGains(inNew.gains)));
  const presumptive = business.work === 'profession' || business.work === 'business';
  const hasBusiness = business.income > 0;
  const lastYear = TAX_YEARS[TAX_YEARS.length - 1]!;
  const year = Number(rules.label.slice(0, 4)) + 1;

  return {
    status: 'ok',
    result: {
      year: rules.label,
      age: input.age,
      rules,
      house,
      business,
      other: paise(input.other),
      paid: num(input.paid),
      regimes,
      better,
      saving: Math.abs(taxNew - taxOld),
      shown,
      // Section 263(1): 31 July, or 31 August with business income and no audit.
      returnDue: `${year}-${hasBusiness ? '08' : '07'}-31`,
      notes: {
        rebateLine: inNew.tax.rebateRelief ? { over: inNew.totalIncome - line } : null,
        gainsCrossLine:
          sumGains(inNew.gains) > 0 && inNew.totalIncome > line && withoutGains <= line
            ? { without: withoutGains }
            : null,
        gainsNotRebated: inNew.totalIncome <= line && inNew.tax.gainsTax > 0,
        oldCountsNothing: DEDUCTION_FIELDS.every((key) => num(input[key]) === 0),
        // Section 404, and 403(2): not for someone 60 or over with no business income.
        advanceTax:
          shown.balance >= rules.advanceTaxFrom && (input.age === 'under60' || hasBusiness)
            ? presumptive && hasBusiness
              ? 'march'
              : 'instalments'
            : null,
        outdated:
          entry === lastYear &&
          entry.effectiveTo !== undefined &&
          (options.date ?? CHECKED) > entry.effectiveTo,
      },
    },
  };
}

/** Tax in both regimes on the same income: by the law in force, and as a Budget proposes. */
export function compareWithBudget(input: TaxInput, proposal: BudgetProposal | null) {
  if (!proposal) return null;
  const [now, next] = [calculateTax(input), calculateTax(input, { rules: proposal.rules })];
  if (now.status !== 'ok' || next.status !== 'ok') return null;
  const taxes = ({ regimes }: TaxResult): Record<Regime, number> => ({
    new: regimes.new.tax.total,
    old: regimes.old.tax.total,
  });
  return { now: taxes(now.result), proposed: taxes(next.result) };
}

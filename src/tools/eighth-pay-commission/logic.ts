import { inForce } from '@/lib/calculator/effective';
import { formatMoney } from '@/lib/calculator/format';
import { HUNDRED_PERCENT, mulDivCeil, mulDivRound, rateToMilli } from '@/lib/calculator/money';
import { cellFor, officialFactor, presetsFor } from './official';
import {
  DA,
  DEFAULT_DA_ASSUMPTION,
  DR,
  FIRST_MONTH,
  HRA,
  LAST_MONTH,
  LEVELS,
  MAX_BASIC,
  MAX_PENSION,
  OFFICIAL,
  PENSION,
  TA,
  type CityClass,
  type HraRule,
  type LevelKey,
  type PensionScheme,
  type TaChoice,
} from './rates';

/**
 * Pay under the 8th Pay Commission from today's 7th CPC pay: the new basic pay or pension for a
 * fitment factor (by the official figures, once there are any), pay now and projected, and arrears
 * month by month with the DA in force in each month. Amounts are whole rupees, and every percentage
 * is worked exactly in integers and rounded the way its order says.
 */

export type { CityClass, LevelKey, PensionScheme, TaChoice };

export type PayMode = 'employee' | 'pensioner';
/** HRA after the revision: back to 24, 16 and 8% as DA restarts (as in 2016), or kept. */
export type HraAfter = 'reset' | 'keep';

export interface PayInput {
  mode: PayMode;
  level: LevelKey;
  /** The cell in the level, from 1; 0 for a basic pay typed in. */
  cell: number;
  /** Basic pay typed in, a month. */
  basic: number | '';
  city: CityClass;
  ta: TaChoice;
  scheme: PensionScheme;
  /** Other deductions from pay or pension, a month. */
  otherDeductions: number | '';
  /** Basic pension, a month. */
  pension: number | '';
  factor: number | '';
  /** First month of arrears and the last one paid, YYYY-MM. */
  from: string;
  to: string;
  /** Count HRA in the arrears as well as basic and DA. */
  includeHra: boolean;
  /** DA, and dearness relief, after the last order, percent. */
  daAssumption: number | '';
  /** DA, and dearness relief, on the new pay, percent. */
  newDa: number | '';
  hraAfter: HraAfter;
}

export type PayErrors = Partial<Record<keyof PayInput, string>>;

export interface MonthRow {
  month: string;
  /** DA or dearness relief that month, percent. */
  percent: number;
  /** Not ordered yet: the visitor's assumption. */
  assumed: boolean;
  oldPay: number;
  newPay: number;
  arrears: number;
}

export interface EmployeePay {
  basic: number;
  daPercent: number;
  da: number;
  hraPercent: number;
  hra: number;
  /** HRA was raised to the floor for the city class. */
  hraFloor: boolean;
  ta: number;
  taDa: number;
  gross: number;
  /** Your NPS, UPS or GPF. */
  contribution: number;
  other: number;
  /** Before income tax. */
  inHand: number;
}

export interface PensionerPay {
  pension: number;
  drPercent: number;
  dr: number;
  total: number;
  other: number;
  inHand: number;
}

export interface FactorView {
  factor: number;
  newBasic: number;
  gross: number;
  gain: number;
  arrears: number;
}

interface Common {
  factor: number;
  /** The factor is the official one for this person. */
  isOfficial: boolean;
  from: string;
  to: string;
  months: MonthRow[];
  arrears: number;
  /** Months whose DA is the visitor's assumption. */
  assumedMonths: number;
  /** DA or relief today: `latest` when today is past the last order. */
  daNow: { percent: number; latest: boolean };
  daAssumption: number;
  newDa: number;
  views: FactorView[];
  /** The factor doesn't cover today's basic and DA: the smallest that would. */
  lowFactor: { needed: number; todayPay: number } | null;
}

export interface EmployeeResult extends Common {
  mode: 'employee';
  level: LevelKey;
  cell: number;
  basic: number;
  /** Basic pay × the factor. */
  multiplied: number;
  /** The same, or its cell in the new pay matrix. */
  newBasic: number;
  inMatrix: boolean;
  city: CityClass;
  taChoice: TaChoice;
  scheme: PensionScheme;
  hraAfter: HraAfter;
  includeHra: boolean;
  now: EmployeePay;
  projected: EmployeePay;
  /** Gross pay a month, projected less now. */
  gain: number;
  gainInHand: number;
}

export interface PensionerResult extends Common {
  mode: 'pensioner';
  pension: number;
  newPension: number;
  now: PensionerPay;
  projected: PensionerPay;
  gain: number;
}

export type PayResult = EmployeeResult | PensionerResult;

export type PayOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: PayErrors }
  | { status: 'ok'; result: PayResult };

export const MIN_FACTOR = 1;
export const MAX_FACTOR = 5;
export const MAX_DA = 200;
export const MAX_NEW_DA = 100;
export const MAX_DEDUCTIONS = 10_000_000;

const inr = (rupees: number) => formatMoney(rupees, 'INR', { decimals: 0 });
const pad = (n: number) => String(n).padStart(2, '0');

/** Basic pay or pension × the factor (thousandths), to the nearest rupee. */
const times = (amount: number, factor: number) =>
  mulDivRound(amount, Math.round(factor * 1000), 1000);
const percentOf = (amount: number, percent: number) =>
  mulDivRound(amount, rateToMilli(percent), HUNDRED_PERCENT);

/** The 7th CPC matrix: each cell 3% above the one before, to the nearest ₹100. */
export function payMatrix(): Record<LevelKey, number[]> {
  const matrix = {} as Record<LevelKey, number[]>;
  for (const level of LEVELS) {
    const cells = [level.entry];
    while (cells.length < level.cells) cells.push(mulDivRound(cells.at(-1)!, 103, 10_000) * 100);
    matrix[level.key] = cells;
  }
  return matrix;
}

export const MATRIX = payMatrix();

/** DA (`da`) or dearness relief (`dr`) on a date: the order in force, or the assumption. */
export function dearnessOn(
  iso: string,
  kind: 'da' | 'dr',
  assumption: number,
): { percent: number; assumed: boolean } {
  const entry = inForce(kind === 'da' ? DA : DR, iso);
  return entry ? { percent: entry.value, assumed: false } : { percent: assumption, assumed: true };
}

/** DA in rupees: 50 paise or more is paid as the next rupee, less is ignored. */
export const daAmount = (basic: number, percent: number) => percentOf(basic, percent);

/** Dearness relief in rupees: any fraction of a rupee is paid as the next rupee. */
export const drAmount = (pension: number, percent: number) =>
  mulDivCeil(pension, rateToMilli(percent), HUNDRED_PERCENT);

function hraRate(city: CityClass, daPercent: number, rule: HraRule = HRA): number {
  let rate = rule.steps[0]!.rates[city];
  for (const step of rule.steps) if (daPercent >= step.daFrom) rate = step.rates[city];
  return rate;
}

/** HRA for a basic pay and the DA in force, never below the city's floor. */
export function hraFor(basic: number, city: CityClass, daPercent: number): number {
  return Math.max(HRA.floor[city], percentOf(basic, hraRate(city, daPercent)));
}

const levelNumber = (level: LevelKey) => (level === '13A' ? 13 : Number(level));

/** Transport Allowance a month, before its DA. */
export function taFor(level: LevelKey, basic: number, choice: TaChoice): number {
  if (choice === 'none') return 0;
  const rates = TA[choice];
  const n = levelNumber(level);
  if (n >= 9) return rates.from9;
  if (n >= 3 || basic >= TA.upTo2Raised) return rates.from3;
  return rates.upTo2;
}

/** Your own NPS, UPS or GPF a month. */
export function ownContribution(scheme: PensionScheme, basic: number, da: number): number {
  const rule = PENSION[scheme];
  const base = rule.withDa ? basic + da : basic;
  const milli = rateToMilli(rule.percent);
  return rule.rounding === 'up'
    ? mulDivCeil(base, milli, HUNDRED_PERCENT)
    : mulDivRound(base, milli, HUNDRED_PERCENT);
}

/** Every month from `from` to `to`, both included, as YYYY-MM. */
export function monthList(from: string, to: string): string[] {
  const months: string[] = [];
  let [year, month] = from.split('-').map(Number) as [number, number];
  const [toYear, toMonth] = to.split('-').map(Number) as [number, number];
  while (year < toYear || (year === toYear && month <= toMonth)) {
    months.push(`${year}-${pad(month)}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

/** The months a visitor can choose: January 2026 to December 2028. */
export const MONTHS = monthList(FIRST_MONTH, LAST_MONTH);

/**
 * Three factors to set side by side: the chosen one and the presets around it. `always` is one of
 * them in any case.
 */
export function factorViews(
  factor: number,
  presets: readonly number[],
  always: number | null = null,
): number[] {
  const views = around(
    factor,
    [...presets].sort((a, b) => a - b),
  );
  if (always === null || views.includes(always)) return views;
  return always < factor ? [always, ...views.slice(1)] : [...views.slice(0, -1), always];
}

function around(factor: number, sorted: readonly number[]): number[] {
  const at = sorted.indexOf(factor);
  if (at >= 0) {
    const start = Math.max(0, Math.min(at - 1, sorted.length - 3));
    return sorted.slice(start, start + 3);
  }
  const below = sorted.filter((p) => p < factor);
  const above = sorted.filter((p) => p > factor);
  if (below.length === 0) return [factor, ...above.slice(0, 2)];
  if (above.length === 0) return [...below.slice(-2), factor];
  return [below.at(-1)!, factor, above[0]!];
}

/** The DA or relief in force today, or the last one ordered once today is past it. */
function dearnessToday(kind: 'da' | 'dr', today: string): { percent: number; latest: boolean } {
  const list = kind === 'da' ? DA : DR;
  const entry = inForce(list, today);
  if (entry) return { percent: entry.value, latest: false };
  const last = list[list.length - 1]!;
  return today > last.effectiveFrom
    ? { percent: last.value, latest: true }
    : { percent: list[0]!.value, latest: false };
}

/** The smallest factor (to 0.01, rounded up) that keeps today's basic and DA. */
function neededFactor(todayPay: number, base: number, newDa: number): number {
  const top = BigInt(todayPay) * BigInt(HUNDRED_PERCENT) * 100n;
  const bottom = BigInt(base) * BigInt(HUNDRED_PERCENT + rateToMilli(newDa));
  const hundredths = top / bottom + (top % bottom > 0n ? 1n : 0n);
  return Number(hundredths) / 100;
}

const num = (v: number | '', fallback = 0) => (v === '' ? fallback : v);

function validate(input: PayInput): PayErrors {
  const errors: PayErrors = {};
  if (input.mode === 'employee') {
    if (input.cell === 0) {
      if (input.basic !== '' && !(input.basic >= 1 && input.basic <= MAX_BASIC)) {
        errors.basic = `Enter a basic pay up to ${inr(MAX_BASIC)}, the top of the pay matrix.`;
      }
    } else {
      const cells = MATRIX[input.level]?.length ?? 0;
      if (!(Number.isInteger(input.cell) && input.cell >= 1 && input.cell <= cells)) {
        errors.cell = 'Choose a cell in this level.';
      }
    }
  } else if (input.pension !== '' && !(input.pension >= 1 && input.pension <= MAX_PENSION)) {
    errors.pension = `Enter a basic pension up to ${inr(MAX_PENSION)}, half the top pay.`;
  }
  if (input.factor !== '' && !(input.factor >= MIN_FACTOR && input.factor <= MAX_FACTOR)) {
    errors.factor = `Enter a fitment factor from ${MIN_FACTOR} to ${MAX_FACTOR}.`;
  }
  if (
    input.otherDeductions !== '' &&
    !(input.otherDeductions >= 0 && input.otherDeductions <= MAX_DEDUCTIONS)
  ) {
    errors.otherDeductions = `Enter an amount up to ${inr(MAX_DEDUCTIONS)}.`;
  }
  if (input.daAssumption !== '' && !(input.daAssumption >= 0 && input.daAssumption <= MAX_DA)) {
    errors.daAssumption = `Enter a DA from 0 to ${MAX_DA}%.`;
  }
  if (input.newDa !== '' && !(input.newDa >= 0 && input.newDa <= MAX_NEW_DA)) {
    errors.newDa = `Enter a DA from 0 to ${MAX_NEW_DA}%.`;
  }
  if (!MONTHS.includes(input.from)) errors.from = 'Choose a month from the list.';
  if (!MONTHS.includes(input.to)) errors.to = 'Choose a month from the list.';
  else if (input.to < input.from) errors.to = 'The payment month can’t be before the start month.';
  return errors;
}

interface Settings {
  factor: number;
  months: string[];
  daAssumption: number;
  newDa: number;
}

function employeeAt(input: PayInput, basic: number, s: Settings, today: string) {
  const multiplied = times(basic, s.factor);
  // The new matrix is made for the official factor. With another one it would mean nothing.
  const cells = s.factor === officialFactor(input) ? OFFICIAL?.matrix?.[input.level] : undefined;
  const newBasic = cells ? cellFor(cells, multiplied) : multiplied;
  const daNow = dearnessToday('da', today);
  const taBase = taFor(input.level, basic, input.ta);
  const other = num(input.otherDeductions);

  const line = (pay: number, daPercent: number, hraPercent: number, hra: number): EmployeePay => {
    const da = daAmount(pay, daPercent);
    // The TA rate stays with the level; DA is paid on it at the same rate.
    const taDa = daAmount(taBase, daPercent);
    const gross = pay + da + hra + taBase + taDa;
    const contribution = ownContribution(input.scheme, pay, da);
    return {
      basic: pay,
      daPercent,
      da,
      hraPercent,
      hra,
      hraFloor: hra > percentOf(pay, hraPercent),
      ta: taBase,
      taDa,
      gross,
      contribution,
      other,
      inHand: gross - contribution - other,
    };
  };

  const nowRate = hraRate(input.city, daNow.percent);
  const now = line(basic, daNow.percent, nowRate, hraFor(basic, input.city, daNow.percent));
  const newRule = OFFICIAL?.hra ?? null;
  const newRate =
    !newRule && input.hraAfter === 'keep'
      ? hraRate(input.city, MAX_DA)
      : hraRate(input.city, s.newDa, newRule ?? HRA);
  const newHra = Math.max((newRule ?? HRA).floor[input.city], percentOf(newBasic, newRate));
  const projected = line(newBasic, s.newDa, newRate, newHra);

  const months = s.months.map((month): MonthRow => {
    const { percent, assumed } = dearnessOn(`${month}-01`, 'da', s.daAssumption);
    const hra = input.includeHra ? hraFor(basic, input.city, percent) : 0;
    const oldPay = basic + daAmount(basic, percent) + hra;
    // Until the new HRA starts, the old one goes on.
    const hraThen = newRule && month < newRule.from.slice(0, 7) ? hra : newHra;
    const newPay = newBasic + projected.da + (input.includeHra ? hraThen : 0);
    return { month, percent, assumed, oldPay, newPay, arrears: Math.max(0, newPay - oldPay) };
  });
  const todayPay = basic + now.da;
  return {
    multiplied,
    newBasic,
    inMatrix: cells !== undefined,
    daNow,
    now,
    projected,
    months,
    arrears: months.reduce((sum, m) => sum + m.arrears, 0),
    lowFactor:
      newBasic + projected.da < todayPay
        ? { needed: neededFactor(todayPay, basic, s.newDa), todayPay }
        : null,
  };
}

function pensionerAt(input: PayInput, pension: number, s: Settings, today: string) {
  const newPension = times(pension, s.factor);
  const drNow = dearnessToday('dr', today);
  const other = num(input.otherDeductions);
  const line = (amount: number, drPercent: number): PensionerPay => {
    const dr = drAmount(amount, drPercent);
    return {
      pension: amount,
      drPercent,
      dr,
      total: amount + dr,
      other,
      inHand: amount + dr - other,
    };
  };
  const now = line(pension, drNow.percent);
  const projected = line(newPension, s.newDa);
  const months = s.months.map((month): MonthRow => {
    const { percent, assumed } = dearnessOn(`${month}-01`, 'dr', s.daAssumption);
    const oldPay = pension + drAmount(pension, percent);
    const newPay = projected.total;
    return { month, percent, assumed, oldPay, newPay, arrears: Math.max(0, newPay - oldPay) };
  });
  const todayPay = now.total;
  return {
    newPension,
    daNow: drNow,
    now,
    projected,
    months,
    arrears: months.reduce((sum, m) => sum + m.arrears, 0),
    lowFactor:
      projected.total < todayPay
        ? { needed: neededFactor(todayPay, pension, s.newDa), todayPay }
        : null,
  };
}

/** The projection, with "now" on the visitor's own date (`today`, YYYY-MM-DD). */
export function calculatePay(input: PayInput, today: string): PayOutcome {
  const employee = input.mode === 'employee';
  if (
    input.factor === '' ||
    (employee ? input.cell === 0 && input.basic === '' : input.pension === '')
  ) {
    return { status: 'empty' };
  }
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };

  const s: Settings = {
    factor: input.factor,
    months: monthList(input.from, input.to),
    daAssumption: num(input.daAssumption, DEFAULT_DA_ASSUMPTION),
    newDa: num(input.newDa),
  };
  const official = officialFactor(input);
  const factors = factorViews(
    s.factor,
    presetsFor(input).map((p) => p.value),
    official,
  );
  const common = {
    factor: s.factor,
    isOfficial: s.factor === official,
    from: input.from,
    to: input.to,
    daAssumption: s.daAssumption,
    newDa: s.newDa,
  };
  const assumedMonths = (months: MonthRow[]) => months.filter((m) => m.assumed).length;

  if (employee) {
    const basic = input.cell === 0 ? Number(input.basic) : MATRIX[input.level][input.cell - 1]!;
    const main = employeeAt(input, basic, s, today);
    const views = factors.map((factor): FactorView => {
      const at = factor === s.factor ? main : employeeAt(input, basic, { ...s, factor }, today);
      return {
        factor,
        newBasic: at.newBasic,
        gross: at.projected.gross,
        gain: at.projected.gross - at.now.gross,
        arrears: at.arrears,
      };
    });
    return {
      status: 'ok',
      result: {
        mode: 'employee',
        ...common,
        level: input.level,
        cell: input.cell,
        basic,
        multiplied: main.multiplied,
        newBasic: main.newBasic,
        inMatrix: main.inMatrix,
        city: input.city,
        taChoice: input.ta,
        scheme: input.scheme,
        hraAfter: input.hraAfter,
        includeHra: input.includeHra,
        now: main.now,
        projected: main.projected,
        gain: main.projected.gross - main.now.gross,
        gainInHand: main.projected.inHand - main.now.inHand,
        months: main.months,
        arrears: main.arrears,
        assumedMonths: assumedMonths(main.months),
        daNow: main.daNow,
        lowFactor: main.lowFactor,
        views,
      },
    };
  }

  const pension = Number(input.pension);
  const main = pensionerAt(input, pension, s, today);
  const views = factors.map((factor): FactorView => {
    const at = factor === s.factor ? main : pensionerAt(input, pension, { ...s, factor }, today);
    return {
      factor,
      newBasic: at.newPension,
      gross: at.projected.total,
      gain: at.projected.total - at.now.total,
      arrears: at.arrears,
    };
  });
  return {
    status: 'ok',
    result: {
      mode: 'pensioner',
      ...common,
      pension,
      newPension: main.newPension,
      now: main.now,
      projected: main.projected,
      gain: main.projected.total - main.now.total,
      months: main.months,
      arrears: main.arrears,
      assumedMonths: assumedMonths(main.months),
      daNow: main.daNow,
      lowFactor: main.lowFactor,
      views,
    },
  };
}

import { formatMoney } from '@/lib/calculator/format';
import { HUNDRED_PERCENT, mulDivRound, rateToMilli, toMinor } from '@/lib/calculator/money';
import { RULES } from './rates';

/**
 * A projection of a Trump Account: money paid in each year until the child turns 17, growing at a
 * return the visitor chooses, then left alone. Each year the balance grows first and that year's
 * money goes in at the end of it, so nothing is counted as growing before it was paid in. Whole
 * cents, rounded once a year.
 */

/** Years of birth that can have an account: under 18 at the end of 2026, up to the last $1,000. */
export const BIRTH_YEARS = [
  '2028',
  '2027',
  '2026',
  '2025',
  '2024',
  '2023',
  '2022',
  '2021',
  '2020',
  '2019',
  '2018',
  '2017',
  '2016',
  '2015',
  '2014',
  '2013',
  '2012',
  '2011',
  '2010',
  '2009',
] as const;
export type BirthYear = (typeof BIRTH_YEARS)[number];

export interface TrumpInput {
  /** The child's year of birth only, never the date. */
  born: BirthYear;
  /** The government's $1,000 is claimed. Counts only for the births that get it. */
  pilot: boolean;
  /** The first year money goes in. */
  firstYear: string;
  /** What family and friends pay in each year, dollars. */
  family: number | '';
  /** What employers pay in each year, dollars. */
  employer: number | '';
  /** A one-time gift from a charity or a state, dollars. */
  gift: number | '';
  /** The yearly return, percent. */
  rate: number | '';
  /** Yearly inflation, percent, for today's money. */
  inflation: number | '';
}

export type TrumpErrors = Partial<Record<keyof TrumpInput, string>>;

/** A balance in cents, and the same in the money of the start of the first year. */
export interface Amount {
  balance: number;
  real: number;
}

export interface LaterBalance {
  age: number;
  /** The amounts are on December 31 of this year. */
  year: number;
  /** One for each scenario. */
  amounts: Amount[];
}

export interface TrumpResult {
  born: number;
  /** The first year money goes in, the year the growth period ends, and the years in between. */
  first: number;
  end: number;
  years: number;
  /** Paid in each year, cents. */
  yearly: number;
  paidIn: { family: number; employer: number; pilot: number; gift: number };
  growth: number;
  /** On December 31 of `end`, cents, and the same in the money of the start of `first`. */
  balance: number;
  real: number;
  /** Family money, which isn't taxed again, and the rest, which is when it comes out. */
  untaxed: number;
  taxed: number;
  /** The chosen return and three points either side, lowest first, and which one is chosen. */
  scenarios: ({ rate: number } & Amount)[];
  chosen: number;
  /** At later ages, with nothing more paid in. */
  later: LaterBalance[];
}

export type TrumpOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: TrumpErrors }
  | { status: 'ok'; result: TrumpResult };

export const MAX_RATE = 20;
export const MAX_INFLATION = 10;
/** The largest one-time gift accepted, dollars. */
export const MAX_GIFT = 1e6;
/** How far the low and high cases are from the chosen return, in percentage points. */
export const SPREAD = 3;
export const LATER_AGES = [25, 30, 40, 60] as const;

const num = (v: number | '') => (v === '' ? 0 : v);

/** The year whose December 31 ends the growth period: the one the child turns 17 in. */
export const growthEnds = (born: BirthYear | string) => Number(born) + 17;

/** The years money can start going in for a child born in `born`. */
export function firstYears(born: BirthYear): string[] {
  const from = Math.max(RULES.value.firstYear, Number(born));
  return Array.from({ length: growthEnds(born) - from + 1 }, (_, i) => String(from + i));
}

/** The chosen first year, moved into the child's range if it falls outside. */
export function startYear(born: BirthYear, firstYear: string): number {
  const years = firstYears(born).map(Number);
  return Math.min(Math.max(Number(firstYear), years[0]!), years.at(-1)!);
}

/** Whether a child born in `born` can get the government's $1,000. */
export function getsPilot(born: BirthYear): boolean {
  const { from, to } = RULES.value.pilotBirths;
  return Number(born) >= from && Number(born) <= to;
}

function validate(input: TrumpInput): TrumpErrors {
  const errors: TrumpErrors = {};
  const { yearlyLimit, employerLimit } = RULES.value;
  const usd = (dollars: number) => formatMoney(dollars, 'USD', { decimals: 0 });
  const family = num(input.family);
  const employer = num(input.employer);
  if (!(employer >= 0 && employer <= employerLimit)) {
    errors.employer = `An employer can put in up to ${usd(employerLimit)} a year for each employee.`;
  }
  if (
    !(family >= 0 && family <= yearlyLimit) ||
    (!errors.employer && family + employer > yearlyLimit)
  ) {
    errors.family = `Family and employer money can’t be more than ${usd(yearlyLimit)} a year together.`;
  }
  if (!(num(input.gift) >= 0 && num(input.gift) <= MAX_GIFT)) {
    errors.gift = `Enter an amount from $0 to ${usd(MAX_GIFT)}.`;
  }
  if (input.rate !== '' && !(input.rate >= 0 && input.rate <= MAX_RATE)) {
    errors.rate = `Enter a return from 0% to ${MAX_RATE}% a year.`;
  }
  if (!(num(input.inflation) >= 0 && num(input.inflation) <= MAX_INFLATION)) {
    errors.inflation = `Enter a rate from 0% to ${MAX_INFLATION}% a year.`;
  }
  return errors;
}

/** A balance after `years` more years at a return, rounded to the cent each year. */
function grow(balance: number, rateMilli: number, years: number): number {
  let total = balance;
  for (let i = 0; i < years; i++) total += mulDivRound(total, rateMilli, HUNDRED_PERCENT);
  return total;
}

export function calculateTrump(input: TrumpInput): TrumpOutcome {
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };

  const pilot = input.pilot && getsPilot(input.born) ? toMinor(RULES.value.pilot) : 0;
  const gift = toMinor(num(input.gift));
  const family = toMinor(num(input.family));
  const employer = toMinor(num(input.employer));
  const yearly = family + employer;
  if (input.rate === '' || yearly + pilot + gift === 0) return { status: 'empty' };

  const born = Number(input.born);
  const first = startYear(input.born, input.firstYear);
  const end = growthEnds(input.born);
  const years = end - first + 1;

  /** On December 31 of the year the growth period ends. */
  const project = (rateMilli: number) => {
    let balance = pilot + gift + yearly;
    for (let i = 1; i < years; i++) balance = grow(balance, rateMilli, 1) + yearly;
    return balance;
  };
  /** The money of the start of the first year, `count` years earlier. */
  const inToday = (amount: number, count: number) =>
    Math.round(amount / (1 + num(input.inflation) / 100) ** count);

  const chosenRate = input.rate;
  // Whole thousandths of a percent, so 7.1 + 3 is 10.1. Never below 0%, and never twice.
  const milli = [
    ...new Set(
      [-SPREAD, 0, SPREAD].map((points) => Math.max(0, rateToMilli(chosenRate) + points * 1000)),
    ),
  ];
  const chosen = milli.indexOf(rateToMilli(chosenRate));
  const amount = (balance: number, count: number): Amount => ({
    balance,
    real: inToday(balance, count),
  });
  const scenarios = milli.map((m) => ({ rate: m / 1000, ...amount(project(m), years) }));
  const { balance, real } = scenarios[chosen]!;
  const paidIn = { family: family * years, employer: employer * years, pilot, gift };

  return {
    status: 'ok',
    result: {
      born,
      first,
      end,
      years,
      yearly,
      paidIn,
      growth: balance - paidIn.family - paidIn.employer - pilot - gift,
      balance,
      real,
      untaxed: paidIn.family,
      taxed: balance - paidIn.family,
      scenarios,
      chosen,
      later: LATER_AGES.map((age) => {
        const more = age - 17;
        const amounts = scenarios.map((s, i) =>
          amount(grow(s.balance, milli[i]!, more), years + more),
        );
        return { age, year: born + age, amounts };
      }),
    },
  };
}

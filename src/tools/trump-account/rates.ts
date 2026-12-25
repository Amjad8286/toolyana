import type { Dated } from '@/lib/calculator/effective';

/**
 * Trump Account limits and dates, checked on 25 December 2026 against the law (26 U.S.C. § 530A,
 * § 128), Notice 2025-68, T.D. 10056 (temporary regulations of 30 September 2026) and irs.gov.
 *
 * To update: from 2028 the two yearly limits rise with inflation (§ 530A(c)(2)(C)). When the IRS
 * publishes 2028's, change `yearlyLimit` and `employerLimit` here and the figures in meta.ts.
 */

export const CHECKED = '2026-12-25';

export const SOURCES = {
  irs: { label: 'IRS: Trump Accounts', href: 'https://www.irs.gov/trumpaccounts' },
  notice: {
    label: 'Notice 2025-68 (contributions, growth period, tax)',
    href: 'https://www.irs.gov/pub/irs-drop/n-25-68.pdf',
  },
  regulations: {
    label: 'T.D. 10056 (accounts opened automatically; past returns, table 3)',
    href: 'https://www.irs.gov/irb/2026-44_irb',
  },
  law: {
    label: '26 U.S.C. § 530A (the law)',
    href: 'https://uscode.house.gov/us/usc/t26/s530A/',
  },
} as const;

export interface TrumpRules {
  /** The most family, friends and employers can put in together each year, dollars. */
  yearlyLimit: number;
  /** The part of it an employer can put in for each employee. */
  employerLimit: number;
  /** The government's one-time contribution, outside the limit, and the births that get it. */
  pilot: number;
  pilotBirths: { from: number; to: number };
  /** Contributions could start on 4 July of this year. */
  firstYear: number;
  /** The limits rise with inflation from this year. */
  indexedFrom: number;
}

export const RULES: Dated<TrumpRules> = {
  value: {
    yearlyLimit: 5_000,
    employerLimit: 2_500,
    pilot: 1_000,
    pilotBirths: { from: 2025, to: 2028 },
    firstYear: 2026,
    indexedFrom: 2028,
  },
  effectiveFrom: '2026-07-04',
  effectiveTo: '2027-12-31',
  source: SOURCES.notice.href,
  checked: CHECKED,
};

/**
 * What $1,000 put into a broad index of US shares at birth was worth at 18, for children born from
 * 1926 to 2006 (T.D. 10056, table 3): one in ten got the low figure or less, half got the middle
 * one or more, one in ten the high one or more. `rate` is the same as a yearly return.
 */
export const HISTORY = {
  low: { value: 2_980, rate: 6.3 },
  middle: { value: 6_180, rate: 10.6 },
  high: { value: 13_800, rate: 15.7 },
} as const;

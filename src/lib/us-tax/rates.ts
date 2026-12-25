import type { Dated } from '@/lib/calculator/effective';

/**
 * US federal income tax figures, with where they come from, for every US tax calculator: tips and
 * overtime, car loan interest and the senior deduction. Checked against the IRS texts on 25
 * December 2026: the Revenue Procedures that set each year's brackets and standard deduction, and
 * the 2026 Schedule 1-A (Form 1040).
 *
 * To update for a new year: read the year's Revenue Procedure (the tax rate tables in section
 * 2.01, then the standard deduction), add a `TAX_YEARS` entry, and 2028 stops being an estimate
 * on its own. The Schedule 1-A limits are fixed in the law for 2025 to 2028.
 */

export const CHECKED = '2026-12-25';

export const SOURCES = {
  schedule1a: {
    label: 'IRS Schedule 1-A (Form 1040), 2026',
    href: 'https://www.irs.gov/pub/irs-pdf/f1040s1a.pdf',
  },
  rp2025: {
    label: 'Rev. Proc. 2024-40 (2025 brackets)',
    href: 'https://www.irs.gov/pub/irs-drop/rp-24-40.pdf',
  },
  rp2026: {
    label: 'Rev. Proc. 2025-32 (2026 brackets, 2025 standard deduction)',
    href: 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf',
  },
  rp2027: {
    label: 'Rev. Proc. 2026-35 (2027 brackets)',
    href: 'https://www.irs.gov/pub/irs-drop/rp-26-35.pdf',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

export type FilingStatus = 'single' | 'mfj' | 'mfs' | 'hoh';
export const STATUSES: readonly FilingStatus[] = ['single', 'mfj', 'hoh', 'mfs'];

export type TaxYear = '2025' | '2026' | '2027' | '2028';
export const TAX_YEAR_LIST: readonly TaxYear[] = ['2025', '2026', '2027', '2028'];
export const DEFAULT_YEAR: TaxYear = '2026';

/** The seven federal rates, lowest first. The last one has no top. */
export const RATES = [10, 12, 22, 24, 32, 35, 37] as const;

/** Where each of the first six rates stops, in dollars of taxable income. */
export type BracketTops = readonly [number, number, number, number, number, number];

export interface YearRules {
  year: TaxYear;
  tops: Record<FilingStatus, BracketTops>;
  standardDeduction: Record<FilingStatus, number>;
  /** The extra standard deduction for each person 65 or over: unmarried, or married. */
  extra65: { unmarried: number; married: number };
  /** Schedule 1-A, line 42: born before this date counts as 65 or over for the year. */
  seniorBornBefore: string;
  /** Not published yet: the figures are the year before's. */
  estimate: boolean;
}

/**
 * Each year's rate tables and standard deduction. 2025's standard deduction is the one the
 * One Big Beautiful Bill Act raised: Rev. Proc. 2025-32, section 3.01, replaced the lower amount
 * first published in Rev. Proc. 2024-40.
 */
export const TAX_YEARS: Dated<YearRules>[] = [
  {
    value: {
      year: '2025',
      tops: {
        single: [11_925, 48_475, 103_350, 197_300, 250_525, 626_350],
        mfj: [23_850, 96_950, 206_700, 394_600, 501_050, 751_600],
        hoh: [17_000, 64_850, 103_350, 197_300, 250_500, 626_350],
        mfs: [11_925, 48_475, 103_350, 197_300, 250_525, 375_800],
      },
      standardDeduction: { single: 15_750, mfj: 31_500, hoh: 23_625, mfs: 15_750 },
      extra65: { unmarried: 2_000, married: 1_600 },
      seniorBornBefore: '1961-01-02',
      estimate: false,
    },
    effectiveFrom: '2025-01-01',
    effectiveTo: '2025-12-31',
    source: SOURCES.rp2025.href,
    checked: CHECKED,
  },
  {
    value: {
      year: '2026',
      tops: {
        single: [12_400, 50_400, 105_700, 201_775, 256_225, 640_600],
        mfj: [24_800, 100_800, 211_400, 403_550, 512_450, 768_700],
        hoh: [17_700, 67_450, 105_700, 201_750, 256_200, 640_600],
        mfs: [12_400, 50_400, 105_700, 201_775, 256_225, 384_350],
      },
      standardDeduction: { single: 16_100, mfj: 32_200, hoh: 24_150, mfs: 16_100 },
      extra65: { unmarried: 2_050, married: 1_650 },
      seniorBornBefore: '1962-01-02',
      estimate: false,
    },
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    source: SOURCES.rp2026.href,
    checked: CHECKED,
  },
  {
    value: {
      year: '2027',
      tops: {
        single: [12_800, 52_025, 109_125, 208_325, 264_550, 661_375],
        mfj: [25_600, 104_050, 218_250, 416_650, 529_100, 793_650],
        hoh: [18_250, 69_650, 109_100, 208_300, 264_550, 661_350],
        mfs: [12_800, 52_025, 109_125, 208_325, 264_550, 396_825],
      },
      standardDeduction: { single: 16_600, mfj: 33_200, hoh: 24_925, mfs: 16_600 },
      extra65: { unmarried: 2_100, married: 1_700 },
      seniorBornBefore: '1963-01-02',
      estimate: false,
    },
    effectiveFrom: '2027-01-01',
    effectiveTo: '2027-12-31',
    source: SOURCES.rp2027.href,
    checked: CHECKED,
  },
];

/** The year's own figures, or for 2028 (not published yet) 2027's, marked as an estimate. */
export function yearRules(year: TaxYear): YearRules {
  const own = TAX_YEARS.find((entry) => entry.value.year === year);
  if (own) return own.value;
  const latest = TAX_YEARS[TAX_YEARS.length - 1]!.value;
  const born = Number(latest.seniorBornBefore.slice(0, 4)) + (Number(year) - Number(latest.year));
  return { ...latest, year, seniorBornBefore: `${born}-01-02`, estimate: true };
}

/** One Schedule 1-A limit, with the income phase-out that shrinks it. */
export interface PhaseOutRule {
  /** The most a return can deduct: single or head of household, and joint. */
  limit: { single: number; joint: number };
  /** MAGI above which the deduction shrinks. */
  threshold: { single: number; joint: number };
  /** Dollars taken off for each $1,000 of MAGI over the threshold. */
  perThousand: number;
  /** How a part of $1,000 counts: tips and overtime ignore it, car loan interest counts it whole. */
  rounding: 'down' | 'up';
}

/** An amount per person 65 or over, less a percentage of MAGI over the threshold. */
export interface SeniorRule {
  perPerson: number;
  threshold: { single: number; joint: number };
  percent: number;
}

export interface DeductionRules {
  /** Part II. The $25,000 is per return, even for a couple. */
  tips: PhaseOutRule;
  /** Part III. */
  overtime: PhaseOutRule;
  /** Part IV. */
  car: PhaseOutRule;
  /** Part V. */
  senior: SeniorRule;
}

/**
 * Schedule 1-A for 2025 to 2028 (the law sets these for those four years only, and does not
 * adjust them for inflation). Married filing separately can't claim tips, overtime or the senior
 * deduction; car loan interest has no such rule.
 */
export const DEDUCTIONS: Dated<DeductionRules> = {
  value: {
    tips: {
      limit: { single: 25_000, joint: 25_000 },
      threshold: { single: 150_000, joint: 300_000 },
      perThousand: 100,
      rounding: 'down',
    },
    overtime: {
      limit: { single: 12_500, joint: 25_000 },
      threshold: { single: 150_000, joint: 300_000 },
      perThousand: 100,
      rounding: 'down',
    },
    car: {
      limit: { single: 10_000, joint: 10_000 },
      threshold: { single: 100_000, joint: 200_000 },
      perThousand: 200,
      rounding: 'up',
    },
    senior: { perPerson: 6_000, threshold: { single: 75_000, joint: 150_000 }, percent: 6 },
  },
  effectiveFrom: '2025-01-01',
  effectiveTo: '2028-12-31',
  source: SOURCES.schedule1a.href,
  checked: CHECKED,
};

/** The Revenue Procedure behind a year's brackets. */
const YEAR_SOURCE: Record<TaxYear, SourceKey> = {
  '2025': 'rp2025',
  '2026': 'rp2026',
  '2027': 'rp2027',
  '2028': 'rp2027',
};

/**
 * Where a year's brackets and standard deduction come from. 2025's standard deduction is the one
 * Rev. Proc. 2025-32 restated after the One Big Beautiful Bill Act raised it.
 */
export function yearSources(year: TaxYear): SourceKey[] {
  return year === '2025' ? ['rp2025', 'rp2026'] : [YEAR_SOURCE[year]];
}

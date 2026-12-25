import type { Dated } from '@/lib/calculator/effective';

/**
 * Income tax figures for India, shared by the calculators that work out tax, with the dates they
 * apply and where they come from. Checked against the official texts on 25 December 2026: the
 * Income-tax Act, 2025 and the Finance Act, 2026 as printed in the Gazette of India.
 *
 * On Budget day (usually 1 February): read the Finance Bill's First Schedule and its changes to
 * sections 19, 22, 58, 123 to 126, 153, 156, 196 to 198 and 202, and put the whole new set in
 * `PROPOSED`. The income tax calculator then shows it beside the current one, marked "Proposed in
 * the Budget, not law yet". When the Finance Act passes: check it against the Bill, move the set
 * to a new `TAX_YEARS` entry with its `effectiveFrom`, close the last one with `effectiveTo`, and
 * put `PROPOSED` back to null. The year and the figures quoted in the two calculators' `meta.ts`
 * change with it: README, "India's Budget", has the steps.
 */

export const CHECKED = '2026-12-25';

export const INCOME_TAX_SOURCES = {
  act: {
    label: 'Income-tax Act, 2025',
    href: 'https://egazette.gov.in/WriteReadData/2025/265620.pdf',
  },
  financeAct: {
    label: 'Finance Act, 2026',
    href: 'https://egazette.gov.in/WriteReadData/2026/271439.pdf',
  },
} as const;

/** Article 276(2) of the Constitution: professional tax is at most this much a year. */
export const PROFESSIONAL_TAX_MAX = 2_500;

/** One band of income: `upTo` rupees (the last band has none) taxed at `rate` percent. */
export interface Slab {
  upTo: number | null;
  rate: number;
}

/** A surcharge rate on income over `over` rupees, with marginal relief at each threshold. */
export interface SurchargeStep {
  over: number;
  rate: number;
  /** Reached by income other than the gains of sections 196 to 198 (and dividends). */
  withoutGains?: true;
}

export type AgeGroup = 'under60' | '60to79' | '80plus';

/** A presumptive scheme: up to `limit` of receipts, or `limitLowCash` with little cash. */
export interface Presumptive {
  limit: number;
  limitLowCash: number;
}

export interface TaxRules {
  /** "2026-27": 1 April 2026 to 31 March 2027. */
  label: string;
  /** Section 202 (earlier 115BAC), the default since 2023-24. */
  newRegime: {
    slabs: Slab[];
    standardDeduction: number;
    /** Section 156(2): the tax, up to this much, when income is at most `incomeUpTo`… */
    rebate: { incomeUpTo: number; max: number };
    surcharge: SurchargeStep[];
    /** Employer NPS deductible, percent of basic and DA (section 124(2)). */
    employerNpsPercent: number;
  };
  oldRegime: {
    slabs: Record<AgeGroup, Slab[]>;
    standardDeduction: number;
    /** Section 156(1): the tax, up to this much, when income is at most `incomeUpTo`. */
    rebate: { incomeUpTo: number; max: number };
    surcharge: SurchargeStep[];
    /** Section 124(1): percent of basic and DA, by employer. */
    employerNpsPercent: { government: number; other: number };
    /** Section 123 (earlier 80C), including your own PF. */
    investments: number;
    /** Section 124(3) (earlier 80CCD(1B)): your own NPS, beyond the investments limit. */
    ownNps: number;
    /** Section 126 (earlier 80D): health insurance, for you and family and for parents. */
    health: { below60: number; senior: number };
    /** Section 22(2): interest on a loan for the home you live in. */
    homeLoanInterest: number;
    /** Section 109(1)(b): the most of a house property loss set against other income. */
    houseLoss: number;
    /**
     * Section 153 (earlier 80TTA and 80TTB): interest on savings accounts, or from age 60 on any
     * deposit.
     */
    interest: { savings: number; seniorDeposits: number };
    /** Rule 279: HRA exemption, percent of basic and DA. */
    hra: { bigCityPercent: number; otherPercent: number; rentOverPercent: number };
  };
  /** Gains taxed at their own rates, percent, alike in both regimes. */
  gains: {
    /** Section 196 (earlier 111A): listed shares and equity funds held up to a year. */
    listedShort: number;
    /** Section 197 (earlier 112): property, gold, unlisted shares and the rest, held long. */
    long: number;
    /** Section 198 (earlier 112A): listed shares and equity funds held longer than a year. */
    listedLong: { rate: number; freeUpTo: number };
    /** The highest surcharge on the tax on these gains, percent. */
    maxSurcharge: number;
  };
  /** Section 22(1)(a): taken off rent, after property tax, percent. */
  rentDeductionPercent: number;
  /** Section 58: income taken as a share of receipts, percent. */
  presumptive: {
    /** Cash receipts up to this share of the total count as little cash, percent. */
    lowCashPercent: number;
    /** The professions listed in section 62(4). */
    profession: Presumptive & { percent: number };
    /** Other businesses: received by bank or online, and in cash. */
    business: Presumptive & { bankPercent: number; cashPercent: number };
  };
  /** Section 404: advance tax is due when at least this much is payable after TDS. */
  advanceTaxFrom: number;
  /** Health and Education Cess, percent of tax and surcharge. */
  cessPercent: number;
  /** Section 516: income and tax are rounded to the nearest multiple of this. */
  roundTo: number;
  /**
   * Section 17(1)(h) (earlier 17(2)(vii)): employer PF, NPS and superannuation above this, a
   * year, is taxed as a perquisite.
   */
  retirementCap: number;
}

/**
 * The rates for each tax year. 2026-27 is the first under the Income-tax Act, 2025. The Finance
 * Act, 2026 left the section 202 slabs, the ₹60,000 rebate and the ₹75,000 standard deduction as
 * they were (it only changed a cross-reference in section 202(2)); the old-regime slabs and both
 * surcharge tables are in its First Schedule.
 */
export const TAX_YEARS: Dated<TaxRules>[] = [
  {
    value: {
      label: '2026-27',
      newRegime: {
        // Section 202(1).
        slabs: [
          { upTo: 400_000, rate: 0 },
          { upTo: 800_000, rate: 5 },
          { upTo: 1_200_000, rate: 10 },
          { upTo: 1_600_000, rate: 15 },
          { upTo: 2_000_000, rate: 20 },
          { upTo: 2_400_000, rate: 25 },
          { upTo: null, rate: 30 },
        ],
        // Section 19(1), Table Sl. No. 2.
        standardDeduction: 75_000,
        // Section 156(2)(a); just above, (2)(b) limits the tax to the income over ₹12 lakh.
        rebate: { incomeUpTo: 1_200_000, max: 60_000 },
        // Finance Act, 2026, section 3: no 37% rate for section 202.
        surcharge: [
          { over: 5_000_000, rate: 10 },
          { over: 10_000_000, rate: 15 },
          { over: 20_000_000, rate: 25, withoutGains: true },
        ],
        employerNpsPercent: 14,
      },
      oldRegime: {
        // Finance Act, 2026, First Schedule, Part I, Paragraph A.
        slabs: {
          under60: [
            { upTo: 250_000, rate: 0 },
            { upTo: 500_000, rate: 5 },
            { upTo: 1_000_000, rate: 20 },
            { upTo: null, rate: 30 },
          ],
          '60to79': [
            { upTo: 300_000, rate: 0 },
            { upTo: 500_000, rate: 5 },
            { upTo: 1_000_000, rate: 20 },
            { upTo: null, rate: 30 },
          ],
          '80plus': [
            { upTo: 500_000, rate: 0 },
            { upTo: 1_000_000, rate: 20 },
            { upTo: null, rate: 30 },
          ],
        },
        standardDeduction: 50_000,
        rebate: { incomeUpTo: 500_000, max: 12_500 },
        // First Schedule, Part I, Paragraph F.
        surcharge: [
          { over: 5_000_000, rate: 10 },
          { over: 10_000_000, rate: 15 },
          { over: 20_000_000, rate: 25, withoutGains: true },
          { over: 50_000_000, rate: 37, withoutGains: true },
        ],
        employerNpsPercent: { government: 14, other: 10 },
        investments: 150_000,
        ownNps: 50_000,
        health: { below60: 25_000, senior: 50_000 },
        homeLoanInterest: 200_000,
        houseLoss: 200_000,
        interest: { savings: 10_000, seniorDeposits: 50_000 },
        hra: { bigCityPercent: 50, otherPercent: 40, rentOverPercent: 10 },
      },
      gains: {
        listedShort: 20,
        long: 12.5,
        listedLong: { rate: 12.5, freeUpTo: 125_000 },
        maxSurcharge: 15,
      },
      rentDeductionPercent: 30,
      presumptive: {
        lowCashPercent: 5,
        profession: { limit: 5_000_000, limitLowCash: 7_500_000, percent: 50 },
        business: {
          limit: 20_000_000,
          limitLowCash: 30_000_000,
          bankPercent: 6,
          cashPercent: 8,
        },
      },
      advanceTaxFrom: 10_000,
      cessPercent: 4,
      roundTo: 10,
      retirementCap: 750_000,
    },
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    source: INCOME_TAX_SOURCES.financeAct.href,
    checked: CHECKED,
  },
];

/** Rates the Budget has proposed and Parliament hasn't passed yet. */
export interface BudgetProposal {
  /** The whole set for the next tax year, unchanged figures included. */
  rules: TaxRules;
  /** The day the Budget was presented, ISO. */
  announced: string;
  /** The Finance Bill. */
  source: { label: string; href: string };
}

/** None until the Budget, expected on 1 February 2027. */
export const PROPOSED: BudgetProposal | null = null;

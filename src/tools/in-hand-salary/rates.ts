import type { Dated } from '@/lib/calculator/effective';

/**
 * Income tax, PF, ESI and professional tax figures for the in-hand salary calculator, with the
 * dates they apply and where they come from. Checked against the official texts on
 * 25 December 2026: the Income-tax Act, 2025 and the Finance Act, 2026 as printed in the Gazette
 * of India, the labour ministry's gazette notifications, ESIC's own page and each state's
 * professional tax schedule.
 *
 * To update for a new tax year: read the Finance Act's First Schedule and section 202, add a
 * `TAX_YEARS` entry with its `effectiveFrom`, and close this one with `effectiveTo`. For a new PF
 * or ESI ceiling, add an entry and close the old one the day before. Nothing else needs to change.
 */

export const CHECKED = '2026-12-25';

export const SOURCES = {
  act: {
    label: 'Income-tax Act, 2025',
    href: 'https://egazette.gov.in/WriteReadData/2025/265620.pdf',
  },
  financeAct: {
    label: 'Finance Act, 2026',
    href: 'https://egazette.gov.in/WriteReadData/2026/271439.pdf',
  },
  hraRule: {
    label: 'Income-tax Rules, 2026 (rule 279)',
    href: 'https://www.incometaxindia.gov.in/w/notification-no.-22/2026-f.-no.-370142/41/2025-tpl-/-g.s.r.-198-e-',
  },
  pfCeiling: {
    label: 'PF wage ceiling, S.O. 5109(E)',
    href: 'https://egazette.gov.in/WriteReadData/2026/276299.pdf',
  },
  pfCeilingBefore: {
    label: 'PF wage ceiling, S.O. 2702(E)',
    href: 'https://egazette.gov.in/WriteReadData/2026/273002.pdf',
  },
  wages: {
    label: 'Code on Wages, 2019, section 2(y)',
    href: 'https://egazette.gov.in/WriteReadData/2019/210356.pdf',
  },
  esiRates: {
    label: 'ESIC contribution rates',
    href: 'https://www.esic.gov.in/contribution',
  },
  esiCeiling: {
    label: 'ESI wage ceiling, November 2026',
    href: 'https://egazette.gov.in/WriteReadData/2026/278112.pdf',
  },
  ptMaharashtra: {
    label: 'Maharashtra professional tax',
    href: 'https://www.mahagst.gov.in/public/uploads/mvatservices/1761635767Rate%20Schedules%20under%20the%20Professions%20Tax%20Act,%201975%201.pdf',
  },
  ptKarnataka: {
    label: 'Karnataka professional tax',
    href: 'https://prsindia.org/files/bills_acts/acts_states/karnataka/1976/1976KR35.pdf',
  },
  ptTelangana: {
    label: 'Telangana professional tax',
    href: 'https://ptax.tgct.gov.in/tgportal/AllActs/APPT/APPTSchedule.aspx',
  },
  ptGujarat: {
    label: 'Gujarat professional tax',
    href: 'https://commercialtax.gujarat.gov.in/vatwebsite/download/schedule/Rate_of_Profession_Tax.pdf',
  },
  ptOdisha: {
    label: 'Odisha professional tax repeal',
    href: 'https://finance.odisha.gov.in/en/notification/tax-profession',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

/** One band of income: `upTo` rupees (the last band has none) taxed at `rate` percent. */
export interface Slab {
  upTo: number | null;
  rate: number;
}

/** A surcharge rate on income over `over` rupees, with marginal relief at each threshold. */
export interface SurchargeStep {
  over: number;
  rate: number;
}

export type AgeGroup = 'under60' | '60to79' | '80plus';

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
    /** Rule 279: HRA exemption, percent of basic and DA. */
    hra: { bigCityPercent: number; otherPercent: number; rentOverPercent: number };
  };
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
          { over: 20_000_000, rate: 25 },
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
          { over: 20_000_000, rate: 25 },
          { over: 50_000_000, rate: 37 },
        ],
        employerNpsPercent: { government: 14, other: 10 },
        investments: 150_000,
        ownNps: 50_000,
        health: { below60: 25_000, senior: 50_000 },
        homeLoanInterest: 200_000,
        hra: { bigCityPercent: 50, otherPercent: 40, rentOverPercent: 10 },
      },
      cessPercent: 4,
      roundTo: 10,
      retirementCap: 750_000,
    },
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    source: SOURCES.financeAct.href,
    checked: CHECKED,
  },
];

/**
 * Where rent earns the 50% HRA limit (rule 279 of the Income-tax Rules, 2026, from 1 April 2026;
 * before, only the first four). Everywhere else is 40%.
 */
export const BIG_CITIES = [
  'Delhi',
  'Mumbai',
  'Kolkata',
  'Chennai',
  'Bengaluru',
  'Hyderabad',
  'Pune',
  'Ahmedabad',
] as const;

/** Employee and employer PF, percent of the PF wage. */
export const PF_PERCENT = 12;

/**
 * The PF wage ceiling a month, for Chapter III of the Code on Social Security, 2020. ₹15,000 under
 * the EPF Scheme since 1 September 2014, notified again under the Code by S.O. 2702(E) of 29 May
 * 2026; ₹25,000 from 17 September 2026 (S.O. 5109(E), in force from its publication that day).
 */
export const PF_CEILINGS: Dated<number>[] = [
  {
    value: 15_000,
    effectiveFrom: '2014-09-01',
    effectiveTo: '2026-09-16',
    source: SOURCES.pfCeilingBefore.href,
    checked: CHECKED,
  },
  {
    value: 25_000,
    effectiveFrom: '2026-09-17',
    source: SOURCES.pfCeiling.href,
    checked: CHECKED,
  },
];

/** The day the ₹25,000 ceiling began: the year before it mixes the two. */
export const PF_CEILING_CHANGED = '2026-09-17';

/**
 * Gratuity builds up at 15 days' wages for each year, a month taken as 26 working days: a year's
 * share is the yearly wage × 15 ÷ 26 ÷ 12, written here as 15 ÷ 312.
 */
export const GRATUITY = { days: 15, perYear: 312 } as const;

/**
 * The labour codes' wage rule: PF and gratuity are worked out on at least half of all pay
 * (Code on Wages, 2019, section 2(y), proviso).
 */
export const WAGE_RULE_PERCENT = 50;

export interface EsiRule {
  /** Covered when the month's wages are at most this. */
  ceiling: number;
  /** For a person with a disability. */
  ceilingDisability: number;
  employeePercent: number;
  employerPercent: number;
  /** No employee share at an average daily wage up to this. */
  exemptDailyWage: number;
}

/**
 * ESI. Rates from 1 July 2019 (ESIC); the ₹21,000 ceiling was re-notified under Chapter IV of the
 * Code on Social Security from 21 November 2026 (₹25,000 for persons with disabilities).
 */
export const ESI: Dated<EsiRule>[] = [
  {
    value: {
      ceiling: 21_000,
      ceilingDisability: 25_000,
      employeePercent: 0.75,
      employerPercent: 3.25,
      exemptDailyWage: 176,
    },
    effectiveFrom: '2019-07-01',
    source: SOURCES.esiRates.href,
    checked: CHECKED,
  },
];

/**
 * A professional tax band: charged when the month's salary is more than `over` rupees (or at
 * least, when `inclusive`). `february` is the amount that month, where it differs.
 */
export interface PtSlab {
  over: number;
  inclusive?: boolean;
  amount: number;
  february?: number;
}

export interface PtRule {
  slabs: PtSlab[];
  /** Maharashtra has its own bands for women. */
  women?: PtSlab[];
}

export type StateKey =
  | 'maharashtra'
  | 'karnataka'
  | 'telangana'
  | 'gujarat'
  | 'delhi'
  | 'haryana'
  | 'uttar-pradesh'
  | 'rajasthan'
  | 'odisha'
  | 'other';

export interface StateChoice {
  key: StateKey;
  name: string;
  /** The schedule over time; a null value means none from that date (a repeal). */
  rules?: Dated<PtRule | null>[];
  /** The state doesn't charge professional tax on salaries: there is no schedule to cite. */
  none?: true;
}

/**
 * Professional tax on salaries, by state, from each state's own schedule. States are listed only
 * when an official source could be read; others use "Other state" and the amount on the pay slip.
 * Andhra Pradesh's and West Bengal's current schedules couldn't be read from an official source,
 * so they are not listed. The Constitution (Article 276) caps the tax at ₹2,500 a year.
 */
export const STATES: StateChoice[] = [
  {
    key: 'maharashtra',
    name: 'Maharashtra',
    rules: [
      {
        value: {
          slabs: [
            { over: 7_500, amount: 175 },
            { over: 10_000, amount: 200, february: 300 },
          ],
          women: [{ over: 25_000, amount: 200, february: 300 }],
        },
        effectiveFrom: '2023-04-01',
        source: SOURCES.ptMaharashtra.href,
        checked: CHECKED,
      },
    ],
  },
  {
    key: 'karnataka',
    name: 'Karnataka',
    rules: [
      {
        value: { slabs: [{ over: 25_000, inclusive: true, amount: 200, february: 300 }] },
        effectiveFrom: '2025-04-01',
        source: SOURCES.ptKarnataka.href,
        checked: CHECKED,
      },
    ],
  },
  {
    key: 'telangana',
    name: 'Telangana',
    rules: [
      {
        // The schedule is "as amended up to date" and gives no start date; in force on this one.
        value: {
          slabs: [
            { over: 15_000, amount: 150 },
            { over: 20_000, amount: 200 },
          ],
        },
        effectiveFrom: '2026-04-01',
        source: SOURCES.ptTelangana.href,
        checked: CHECKED,
      },
    ],
  },
  {
    key: 'gujarat',
    name: 'Gujarat',
    rules: [
      {
        value: { slabs: [{ over: 12_000, amount: 200 }] },
        effectiveFrom: '2022-04-01',
        source: SOURCES.ptGujarat.href,
        checked: CHECKED,
      },
    ],
  },
  { key: 'delhi', name: 'Delhi (none)', none: true },
  { key: 'haryana', name: 'Haryana (none)', none: true },
  { key: 'uttar-pradesh', name: 'Uttar Pradesh (none)', none: true },
  { key: 'rajasthan', name: 'Rajasthan (none)', none: true },
  {
    key: 'odisha',
    name: 'Odisha (none since April 2026)',
    // Repealed from 1 April 2026 (Odisha ordinance; finance department notification 1496 of
    // 21 April 2026).
    rules: [
      { value: null, effectiveFrom: '2026-04-01', source: SOURCES.ptOdisha.href, checked: CHECKED },
    ],
  },
  { key: 'other', name: 'Another state' },
];

/** Article 276(2) of the Constitution: professional tax is at most this much a year. */
export const PT_MAX = 2_500;

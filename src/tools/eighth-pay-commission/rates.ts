import type { Dated } from '@/lib/calculator/effective';

/**
 * 7th CPC pay, allowances and dearness rates for the 8th Pay Commission calculator, with where
 * they come from. Checked against the Department of Expenditure's and the Department of Pension
 * and Pensioners' Welfare's own orders on 25 December 2026.
 *
 * Every 8th CPC figure (fitment factor, new DA, HRA after the revision) is a visitor's choice,
 * never a fact, for as long as `OFFICIAL` is null. When the Commission reports, fill it in: the
 * README has a checklist for that day. For a new DA or dearness relief order, close the last
 * entry with `effectiveTo` and add one; `DA_KNOWN_UNTIL` moves on by itself.
 */

export const CHECKED = '2026-12-25';

export const SOURCES = {
  resolution: {
    label: '8th CPC Resolution, 3 November 2025',
    href: 'https://doe.gov.in/files/cenetral-pay_document/8thcpcnotification.pdf',
  },
  da60: {
    label: 'DA 60% from January 2026, DoE OM',
    href: 'https://doe.gov.in/files/circulars_document/DAorder7cpc.pdf',
  },
  da63: {
    label: 'DA 63% from July 2026, DoE OM',
    href: 'https://doe.gov.in/files/circulars_document/7thCPCEng.pdf',
  },
  dr60: {
    label: 'Dearness relief 60% from January 2026, DoP&PW OM',
    href: 'https://cdnbbsr.s3waas.gov.in/s35b8e4fd39d9786228649a8a8bec4e008/uploads/2026/04/202604291429217188.pdf',
  },
  dr63: {
    label: 'Dearness relief 63% from July 2026, DoP&PW orders',
    href: 'https://doppw.gov.in/',
  },
  matrix: {
    label: 'Pay matrix, CCS (Revised Pay) Amendment Rules, 2017',
    href: 'https://doe.gov.in/files/cenetral-pay_document/Central_Civil_Services_Revised_Pay_Amendment_Rules_2017_dated_15_06_2017.pdf',
  },
  hra: {
    label: 'HRA, DoE OM of 7 July 2017',
    href: 'https://doe.gov.in/files/cenetral-pay_document/HRA_Eng_1.pdf',
  },
  ta: {
    label: 'Transport Allowance, DoE OM of 7 July 2017',
    href: 'https://doe.gov.in/files/cenetral-pay_document/TPTA_Eng1.pdf',
  },
  ta2: {
    label: 'Transport Allowance, DoE OM of 2 August 2017',
    href: 'https://doe.gov.in/files/cenetral-pay_document/TPTA_Eng.pdf',
  },
  nps: {
    label: 'CCS (Implementation of NPS) Rules, 2021, rule 6',
    href: 'https://cpao.nic.in/pdf/NPS_ENGLISH_BOOK.pdf',
  },
  ups: {
    label: 'Unified Pension Scheme, PFRDA draft regulations',
    href: 'https://www.pfrda.org.in/documents/33652/178014/2_270125.pdf',
  },
  gpf: {
    label: 'GPF (Central Services) Rules, 1960, rule 8',
    href: 'https://www.cag.gov.in/uploads/media/AGAETNCH-GPF-Rules-20200621112040.pdf',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

/** Where things stand, for the dated status box. */
export const STATUS = {
  asOf: CHECKED,
  constituted: '2025-11-03',
  /** "Within 18 months of the date of its constitution." */
  reportMonths: 18,
  reportDue: '2027-05',
  /** Expected, not decided: the 6th and 7th CPCs took effect on 1 January 2006 and 2016. */
  expectedFrom: '2026-01-01',
} as const;

/**
 * Dearness allowance, percent of basic pay. An amount of 50 paise or more is paid as the next
 * rupee; less is ignored (each DoE order, para 3).
 */
export const DA: Dated<number>[] = [
  {
    value: 58,
    effectiveFrom: '2025-07-01',
    effectiveTo: '2025-12-31',
    source: 'https://doe.gov.in/files/circulars_document/DAeng7CPC.pdf',
    checked: CHECKED,
  },
  {
    value: 60,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-06-30',
    source: SOURCES.da60.href,
    checked: CHECKED,
  },
  {
    value: 63,
    effectiveFrom: '2026-07-01',
    effectiveTo: '2026-12-31',
    source: SOURCES.da63.href,
    checked: CHECKED,
  },
];

/**
 * Dearness relief for pensioners, percent of basic pension: the same rates as DA, but any
 * fraction of a rupee is paid as the next rupee. The 63% order (DoP&PW, 4 November 2026) could
 * only be read in copies: doppw.gov.in refuses automated visits.
 */
export const DR: Dated<number>[] = [
  {
    value: 60,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-06-30',
    source: SOURCES.dr60.href,
    checked: CHECKED,
  },
  {
    value: 63,
    effectiveFrom: '2026-07-01',
    effectiveTo: '2026-12-31',
    source: SOURCES.dr63.href,
    checked: CHECKED,
  },
];

/** The last day of the last DA order: later months use the visitor's assumption. */
export const DA_KNOWN_UNTIL = DA[DA.length - 1]!.effectiveTo!;
/** Where the DA assumption starts. */
export const DEFAULT_DA_ASSUMPTION = 63;

export type LevelKey =
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | '11'
  | '12'
  | '13'
  | '13A'
  | '14'
  | '15'
  | '16'
  | '17'
  | '18';

/**
 * The 7th CPC pay matrix: each level's entry pay and number of cells. Each cell is the one before
 * plus 3%, rounded to the nearest ₹100 (₹50 goes up), which gives every one of the 540 printed
 * cells exactly. Level 13 starts at ₹1,23,100, as amended in 2017.
 */
export const LEVELS: readonly { key: LevelKey; entry: number; cells: number }[] = [
  { key: '1', entry: 18_000, cells: 40 },
  { key: '2', entry: 19_900, cells: 40 },
  { key: '3', entry: 21_700, cells: 40 },
  { key: '4', entry: 25_500, cells: 40 },
  { key: '5', entry: 29_200, cells: 40 },
  { key: '6', entry: 35_400, cells: 40 },
  { key: '7', entry: 44_900, cells: 40 },
  { key: '8', entry: 47_600, cells: 40 },
  { key: '9', entry: 53_100, cells: 40 },
  { key: '10', entry: 56_100, cells: 40 },
  { key: '11', entry: 67_700, cells: 39 },
  { key: '12', entry: 78_800, cells: 34 },
  { key: '13', entry: 123_100, cells: 20 },
  { key: '13A', entry: 131_100, cells: 18 },
  { key: '14', entry: 144_200, cells: 15 },
  { key: '15', entry: 182_200, cells: 8 },
  { key: '16', entry: 205_400, cells: 4 },
  { key: '17', entry: 225_000, cells: 1 },
  { key: '18', entry: 250_000, cells: 1 },
];

/** The highest basic pay in the matrix, and so the highest a visitor can type. */
export const MAX_BASIC = 250_000;
/** The highest basic pension: half of the highest pay. */
export const MAX_PENSION = 125_000;

export type CityClass = 'X' | 'Y' | 'Z';

/**
 * HRA, percent of basic pay, by city class: 24, 16 and 8%, raised to 27, 18 and 9% when DA
 * crosses 25%, and to 30, 20 and 10% when it crosses 50%; never less than ₹5,400, ₹3,600 and
 * ₹1,800. In force from 1 July 2017.
 */
export const HRA: HraRule & { from: string } = {
  steps: [
    { daFrom: 0, rates: { X: 24, Y: 16, Z: 8 } },
    { daFrom: 25, rates: { X: 27, Y: 18, Z: 9 } },
    { daFrom: 50, rates: { X: 30, Y: 20, Z: 10 } },
  ],
  floor: { X: 5_400, Y: 3_600, Z: 1_800 },
  from: '2017-07-01',
};

/** The eight X-class cities (the annexure to the HRA order). */
export const X_CITIES = [
  'Ahmedabad',
  'Bengaluru',
  'Chennai',
  'Delhi',
  'Greater Mumbai',
  'Hyderabad',
  'Kolkata',
  'Pune',
] as const;

export type TaChoice = 'higher' | 'other' | 'none';

/**
 * Transport Allowance a month, before the DA paid on it, by pay level, in the 19 cities of the
 * annexure ("higher") and elsewhere. Levels 1 and 2 drawing ₹24,200 or more get the levels 3 to 8
 * rate (OM of 2 August 2017). No TA with government transport.
 */
export const TA = {
  higher: { from9: 7_200, from3: 3_600, upTo2: 1_350 },
  other: { from9: 3_600, from3: 1_800, upTo2: 900 },
  upTo2Raised: 24_200,
} as const;

/** The annexure's 19 cities with the higher Transport Allowance. */
export const TA_CITIES = [
  'Hyderabad',
  'Patna',
  'Delhi',
  'Ahmedabad',
  'Surat',
  'Bengaluru',
  'Kochi',
  'Kozhikode',
  'Indore',
  'Greater Mumbai',
  'Nagpur',
  'Pune',
  'Jaipur',
  'Chennai',
  'Coimbatore',
  'Ghaziabad',
  'Kanpur',
  'Lucknow',
  'Kolkata',
] as const;

/** HRA as a share of basic pay, in steps by the DA, and never below the floor. */
export interface HraRule {
  steps: readonly { daFrom: number; rates: Readonly<Record<CityClass, number>> }[];
  floor: Readonly<Record<CityClass, number>>;
}

/**
 * What the 8th Pay Commission's report says, and then what the government makes of it. The dates
 * decide what the page calls the figures: a report alone is a recommendation, never final. When
 * the government approves other figures than the Commission's, put those in.
 */
export interface Official {
  /** The day of the report, YYYY-MM-DD. */
  reported: string;
  /** The day the Cabinet approved it. */
  approved?: string;
  /** The day the pay rules were notified in the Gazette. */
  notified?: string;
  /** The document the figures are read from: the report, the Cabinet's note, then the rules. */
  source: { label: string; href: string };
  /** The fitment factor: one for everybody, or one for each of today's levels. */
  factor: number | Readonly<Record<LevelKey, number>>;
  /** For pensions, or null when the report doesn't say. */
  pensionFactor: number | null;
  /**
   * The cells of the new pay matrix for each of today's levels, from the lowest, or null when there
   * is none. When levels are merged, each of them gets the same cells.
   */
  matrix: Readonly<Record<LevelKey, readonly number[]>> | null;
  /** The new HRA and the day it starts, or null when it isn't given. */
  hra: (HraRule & { from: string }) | null;
  /** The day the new pay counts from, or null when it isn't given. */
  startsOn: string | null;
}

/** Null until the Commission reports. Never put an estimate or a press report here. */
export const OFFICIAL: Official | null = null;

export type PensionScheme = 'nps' | 'ups' | 'gpf';

/**
 * Your own pension contribution, percent of pay. NPS: 10% of basic and DA, rounded up to the next
 * rupee (rule 6(1)). UPS: the same 10% (PFRDA's draft regulations; the rounding is assumed to
 * follow NPS). The old pension scheme: GPF of at least 6% of basic pay, in whole rupees.
 */
export const PENSION = {
  nps: { percent: 10, withDa: true, rounding: 'up' },
  ups: { percent: 10, withDa: true, rounding: 'up' },
  gpf: { percent: 6, withDa: false, rounding: 'nearest' },
} as const;

export type FactorKind = 'estimate' | 'scenario' | 'history' | 'demand' | 'official';

export interface FactorPreset {
  value: number;
  kind: FactorKind;
  tag: string;
}

/**
 * Fitment factors to compare. None is official: 2.57 is what the 7th CPC used; 1.83 is a reported
 * analysts' estimate and 3.833 a reported staff-side demand; the rest are round scenarios.
 */
export const FACTOR_PRESETS: readonly FactorPreset[] = [
  { value: 1.83, kind: 'estimate', tag: 'Broker estimate' },
  { value: 1.92, kind: 'scenario', tag: 'Scenario' },
  { value: 2.28, kind: 'scenario', tag: 'Scenario' },
  { value: 2.57, kind: 'history', tag: '7th CPC' },
  { value: 2.86, kind: 'scenario', tag: 'Scenario' },
  { value: 3.833, kind: 'demand', tag: 'Staff-side demand' },
];

/** The months the arrears can run over. */
export const FIRST_MONTH = '2026-01';
export const LAST_MONTH = '2028-12';

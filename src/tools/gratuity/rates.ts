import type { Dated } from '@/lib/calculator/effective';
import { INCOME_TAX_SOURCES } from '@/lib/india-tax/rates';

/**
 * Gratuity figures for India, with the dates they apply and where they come from. Checked on
 * 25 December 2026 against the Gazette of India and the labour ministry's own answers.
 *
 * Section 53 of the Code on Social Security, 2020 replaced the Payment of Gratuity Act, 1972 on
 * 21 November 2025, for all of a person's service (FAQ 102 and 106). If the ceiling is notified
 * again, add an entry and close the old one the day before; check section 19(1) of the Income-tax
 * Act at the same time, as its limit for other gratuity is notified on its own.
 */

export const CHECKED = '2026-12-25';

export const SOURCES = {
  code: {
    label: 'Code on Social Security, 2020 (section 53)',
    href: 'https://egazette.gov.in/WriteReadData/2020/222111.pdf',
  },
  rules: {
    label: 'Central Rules, 2026 (rule 33)',
    href: 'https://www.labour.gov.in/static/uploads/2026/05/49aa9b62c2125499c37399b90e969d67.pdf',
  },
  answers: {
    label: 'labour ministry answers, October 2026',
    href: 'https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf',
  },
  act: { ...INCOME_TAX_SOURCES.act, label: 'Income-tax Act, 2025 (section 19)' },
} as const;

export interface GratuityRules {
  /** Section 53(2): this many days' wages for each year… */
  daysPerYear: number;
  /** …of a month taken as this many days (Explanation 3). */
  daysPerMonth: number;
  /** A part year counts as one when it is longer than this. */
  partYearOverMonths: number;
  /** Section 53(3), as notified: the most the law requires (FAQ 71 and 129). */
  ceiling: number;
  /** Section 53(1): years needed when leaving a permanent job. */
  minYears: number;
  /** Section 53(1), first proviso: years for a working journalist. */
  minYearsJournalist: number;
  /** Rule 33(1), second proviso (FAQ 76 and 99): years needed on a fixed term. */
  minYearsFixed: number;
  /** Section 2(88): the wage is at least this share of all pay, percent. */
  wageFloorPercent: number;
  /** Section 56(3): days the employer has to pay. */
  payWithinDays: number;
  /**
   * Section 19(1) of the Income-tax Act, Sl. No. 6: the most that is tax-free of gratuity outside
   * the Code, over a lifetime. ₹20 lakh by S.O. 1213(E) of 8 March 2019, kept in force by section
   * 536(2)(j).
   */
  otherTaxFree: number;
}

export const GRATUITY: Dated<GratuityRules>[] = [
  {
    value: {
      daysPerYear: 15,
      daysPerMonth: 26,
      partYearOverMonths: 6,
      ceiling: 2_000_000,
      minYears: 5,
      minYearsJournalist: 3,
      minYearsFixed: 1,
      wageFloorPercent: 50,
      payWithinDays: 30,
      otherTaxFree: 2_000_000,
    },
    effectiveFrom: '2025-11-21',
    source: SOURCES.code.href,
    checked: CHECKED,
  },
];

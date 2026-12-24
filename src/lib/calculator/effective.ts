/**
 * Rates, slabs, caps and prices change on set dates, so each one is stored with the dates it is in
 * force, where it comes from and when that was last checked. Calculators pick the entry in force
 * on the visitor's own date (in their browser), not the build date.
 */

export interface Dated<T> {
  value: T;
  /** First day in force, ISO (YYYY-MM-DD). */
  effectiveFrom: string;
  /** Last day in force, inclusive; open-ended when missing. */
  effectiveTo?: string;
  /** The official page or document it comes from. */
  source: string;
  /** When it was last checked against that source. */
  checked: string;
}

/** The entry in force on `isoDate`; if two overlap, the one that started later. */
export function inForce<T, D extends Dated<T>>(
  entries: readonly D[],
  isoDate: string,
): D | undefined {
  let found: D | undefined;
  for (const entry of entries) {
    if (entry.effectiveFrom > isoDate) continue;
    if (entry.effectiveTo && entry.effectiveTo < isoDate) continue;
    if (!found || entry.effectiveFrom > found.effectiveFrom) found = entry;
  }
  return found;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The calendar date where the visitor is, as YYYY-MM-DD. */
export function localIsoDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const DAY_MS = 86_400_000;
const utcDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** Whole days from one ISO date to another. */
export const daysBetween = (fromIso: string, toIso: string): number =>
  Math.round((utcDay(toIso) - utcDay(fromIso)) / DAY_MS);

/** True when a check is more than `maxDays` days old. */
export const isStale = (checkedIso: string, todayIso: string, maxDays = 45): boolean =>
  daysBetween(checkedIso, todayIso) > maxDays;

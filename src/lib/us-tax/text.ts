import { formatMoney } from '@/lib/calculator/format';
import type { BracketLine } from './logic';
import type { FilingStatus } from './rates';

/** Cents as whole dollars, or dollars and cents when there are cents: $1,224 or $5,999.94. */
export const usd = (cents: number) => formatMoney(cents / 100, 'USD', { decimals: 'auto' });

const US_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "1962-01-02" → "January 2, 1962". */
export const usDate = (iso: string) => US_DATE.format(new Date(`${iso}T00:00:00Z`));

/** For a sentence: "Married filing jointly" is a label, "married filing jointly" a phrase. */
export const STATUS_NAME: Record<FilingStatus, string> = {
  single: 'single',
  mfj: 'married filing jointly',
  hoh: 'head of household',
  mfs: 'married filing separately',
};

export const STATUS_OPTIONS: { value: FilingStatus; label: string }[] = [
  { value: 'single', label: 'Single' },
  { value: 'mfj', label: 'Married filing jointly' },
  { value: 'hoh', label: 'Head of household' },
  { value: 'mfs', label: 'Married filing separately' },
];

/** The tax written as a sum: "10% of $12,400 + 12% of $36,500". */
export const bracketWorking = (lines: BracketLine[]) =>
  lines.length === 0
    ? 'no taxable income'
    : lines.map((l) => `${l.rate}% of ${usd(l.to - l.from)}`).join(' + ');

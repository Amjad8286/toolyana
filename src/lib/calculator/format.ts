/**
 * Formatting and parsing for the calculators. Every number shown goes through here, so the page
 * never shows NaN, Infinity or -0: a value that isn't a finite number shows as "—".
 */

export type Currency = 'INR' | 'USD';
/** Digit grouping: 12,00,000 in India, 1,200,000 in the US. */
export type Grouping = 'IN' | 'US';

const MINUS = '\u2212';
export const DASH = '—';

export const LOCALE: Record<Currency, string> = { INR: 'en-IN', USD: 'en-US' };
export const GROUPING: Record<Currency, Grouping> = { INR: 'IN', USD: 'US' };

/** A finite number, with -0 as 0; anything else is null. */
export function finite(n: unknown): number | null {
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  return n === 0 ? 0 : n;
}

const cache = new Map<string, Intl.NumberFormat>();
function numberFormat(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = cache.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    cache.set(key, format);
  }
  return format;
}

/** Rounds half away from zero to `decimals` places, without turning 0.5 into 0 on float error. */
function round(n: number, decimals: number): number {
  const factor = 10 ** decimals;
  const scaled = Math.round(Math.abs(n) * factor + 1e-9) / factor;
  const signed = n < 0 ? -scaled : scaled;
  return signed === 0 ? 0 : signed;
}

export interface MoneyOptions {
  /** 0 or 2 places; 'auto' shows paise or cents only when there are some. */
  decimals?: 0 | 2 | 'auto';
  /** Put + in front of a positive amount (a change, such as a gain). */
  signed?: boolean;
}

/** ₹12,00,000 or $65,000.50, with a real minus sign. */
export function formatMoney(
  amount: number | null | undefined,
  currency: Currency,
  { decimals = 'auto', signed = false }: MoneyOptions = {},
): string {
  const n = finite(amount);
  if (n === null) return DASH;
  const places = decimals === 'auto' ? (Number.isInteger(round(n, 2)) ? 0 : 2) : decimals;
  const rounded = round(n, places);
  const text = numberFormat(LOCALE[currency], {
    style: 'currency',
    currency,
    minimumFractionDigits: places,
    maximumFractionDigits: places,
  }).format(Math.abs(rounded));
  if (rounded < 0) return MINUS + text;
  if (signed && rounded > 0) return `+${text}`;
  return text;
}

/** 120,000 or 26.57: grouped, with up to `maxDecimals` places. */
export function formatNumber(
  value: number | null | undefined,
  {
    locale = 'en-US',
    maxDecimals = 2,
    minDecimals = 0,
  }: { locale?: string; maxDecimals?: number; minDecimals?: number } = {},
): string {
  const n = finite(value);
  if (n === null) return DASH;
  const rounded = round(n, maxDecimals);
  const text = numberFormat(locale, {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(Math.abs(rounded));
  return rounded < 0 ? MINUS + text : text;
}

/** 18%, 0.25%, 12.5%. */
export function formatPercent(value: number | null | undefined, maxDecimals = 3): string {
  const n = finite(value);
  return n === null ? DASH : `${formatNumber(n, { maxDecimals })}%`;
}

/** Truncates (never rounds up), so 99,99,999 reads 99.99 lakh, not 100 lakh. */
function truncate(n: number, decimals: number): string {
  const factor = 10 ** decimals;
  return String(Math.floor(n * factor + 1e-9) / factor);
}

/** An amount in Indian words, for under a rupee field: "12 lakh", "1.23 crore", "85 thousand". */
export function inWordsIN(amount: number | null | undefined): string {
  const n = finite(amount);
  if (n === null || n < 1000) return '';
  if (n >= 1e7) return `${truncate(n / 1e7, 2)} crore`;
  if (n >= 1e5) return `${truncate(n / 1e5, 2)} lakh`;
  return `${truncate(n / 1e3, 2)} thousand`;
}

/** Currency words and symbols people paste along with an amount. */
const CURRENCY_WORDS = /us\$|rs\.?|inr|usd|₹|\$/gi;

/**
 * Reads an amount as typed or pasted: "₹12,00,000", "Rs. 12,00,000.50", "$65,000", "65 000".
 * Blank text is '' (nothing entered); anything else that isn't a plain non-negative number is
 * null, so the field can say what to fix.
 */
export function parseNumberInput(text: string): number | '' | null {
  const cleaned = text.replace(CURRENCY_WORDS, '').replace(/[\s,\u00a0']/g, '');
  if (cleaned === '') return '';
  if (!/^\d*\.?\d*$/.test(cleaned) || !/\d/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** "1200000" → "1,200,000" (US) or "12,00,000" (IN). Digits only, no sign or point. */
export function groupDigits(digits: string, grouping: Grouping): string {
  if (grouping === 'US' || digits.length <= 3) {
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/**
 * What a formatted number field shows while someone types: digits grouped, a decimal point kept
 * while it is being typed, extra points and decimals dropped. `value` is '' when nothing is entered.
 */
export function formatEditable(
  raw: string,
  grouping: Grouping,
  maxDecimals = 2,
  maxIntDigits = 13,
): { text: string; value: number | '' } {
  const cleaned = raw.replace(CURRENCY_WORDS, '').replace(/[^\d.]/g, '');
  const point = cleaned.indexOf('.');
  let int = point === -1 ? cleaned : cleaned.slice(0, point);
  let frac: string | null = point === -1 ? null : cleaned.slice(point + 1).replace(/\./g, '');
  int = int.replace(/^0+(?=\d)/, '').slice(0, maxIntDigits);
  if (frac !== null) frac = maxDecimals > 0 ? frac.slice(0, maxDecimals) : null;
  if (int === '' && frac !== null) int = '0';
  if (int === '') return { text: '', value: '' };
  const text = groupDigits(int, grouping) + (frac === null ? '' : `.${frac}`);
  return { text, value: Number(frac ? `${int}.${frac}` : int) };
}

/** How many digits and points come before a caret: what a caret's place means in a number. */
export function countSignificant(textBeforeCaret: string): number {
  return (textBeforeCaret.match(/[\d.]/g) ?? []).length;
}

/** The caret index just after the `count`-th digit or point of `text`. */
export function caretAfter(text: string, count: number): number {
  if (count <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < text.length; i++) {
    if (/[\d.]/.test(text[i]!)) {
      seen++;
      if (seen === count) return i + 1;
    }
  }
  return text.length;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "2026-12-24" → "24 December 2026". Read as a calendar date, so no time zone moves it. */
export function formatDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return DASH;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return DASH;
  return dateFormat.format(date);
}

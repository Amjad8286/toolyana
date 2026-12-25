import { formatNumber } from '@/lib/calculator/format';

/**
 * Lengths as people type them, `7' 6"`, `7 ft 6 in`, `7'-6"`, `7 1/2`, `2 m 50 cm`, and as the page
 * writes them back. Inside, every length is in metres. A bare number takes the field's own unit
 * (inches for a rise, feet for a width), and a bare number after feet is inches, after metres
 * centimetres.
 */

export type Units = 'imperial' | 'metric';
export type LengthUnit = 'ft' | 'in' | 'm' | 'cm' | 'mm';

export const METRES_PER: Record<LengthUnit, number> = {
  ft: 0.3048,
  in: 0.0254,
  m: 1,
  cm: 0.01,
  mm: 0.001,
};

export type ParseError = 'format' | 'negative';
/** The value, an error, or null for an empty field. */
export type Parsed = { value: number } | { error: ParseError } | null;

const FORMAT = { error: 'format' } as const;
const NEGATIVE = { error: 'negative' } as const;

/** Hyphen-minus, the minus sign or an en dash at the start. */
const LEADING_MINUS = /^[-−–]/;

// 7 1/2 or 7-1/2 | 1/2 | 1,200.5, 7.5, 7 or .5
const NUMBER_SOURCE = String.raw`(\d+)(?:\s+|-)(\d+)\/(\d+)|(\d+)\/(\d+)|((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)`;
const NUMBER = new RegExp(NUMBER_SOURCE, 'y');
const WHOLE_NUMBER = new RegExp(`^(?:${NUMBER_SOURCE})$`);
const UNIT = /\s*(feet|foot|ft|inches|inch|in|metres|metre|meters|meter|mm|cm|m|'|")(?![a-z])\.?/y;
// Between parts: spaces, or a dash as in 7'-6".
const SEPARATOR = /\s*(?:-\s*)?/y;

const UNIT_OF: Record<string, LengthUnit> = {
  feet: 'ft',
  foot: 'ft',
  ft: 'ft',
  "'": 'ft',
  inches: 'in',
  inch: 'in',
  in: 'in',
  '"': 'in',
  metres: 'm',
  metre: 'm',
  meters: 'm',
  meter: 'm',
  m: 'm',
  cm: 'cm',
  mm: 'mm',
};

/** Lower case, with the curly and prime marks phones and word processors type made plain. */
function normalise(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[’‘′`´]/g, "'")
    .replace(/[”“″]/g, '"')
    .replace(/''/g, '"');
}

/** The value of a NUMBER match, or null for a fraction over zero. */
function valueOf(m: RegExpExecArray): { value: number; denominator: number | null } | null {
  if (m[1] !== undefined) {
    const denominator = Number(m[3]);
    if (denominator === 0) return null;
    return { value: Number(m[1]) + Number(m[2]) / denominator, denominator };
  }
  if (m[4] !== undefined) {
    const denominator = Number(m[5]);
    if (denominator === 0) return null;
    return { value: Number(m[4]) / denominator, denominator };
  }
  const value = Number(m[6]!.replace(/,/g, ''));
  return Number.isFinite(value) ? { value, denominator: null } : null;
}

export function parseLength(text: string, unit: LengthUnit): Parsed {
  const s = normalise(text);
  if (s === '') return null;
  if (LEADING_MINUS.test(s)) return NEGATIVE;

  let pos = 0;
  let total = 0;
  let previous: LengthUnit | null = null;
  let bare = false;
  while (pos < s.length) {
    if (previous !== null) {
      SEPARATOR.lastIndex = pos;
      SEPARATOR.exec(s);
      pos = SEPARATOR.lastIndex;
    }
    // A bare number has to be the last part.
    if (bare) return FORMAT;
    NUMBER.lastIndex = pos;
    const match = NUMBER.exec(s);
    const number = match && valueOf(match);
    if (!number) return FORMAT;
    pos = NUMBER.lastIndex;

    UNIT.lastIndex = pos;
    const named = UNIT.exec(s);
    let partUnit: LengthUnit;
    if (named) {
      pos = UNIT.lastIndex;
      partUnit = UNIT_OF[named[1]!]!;
    } else {
      bare = true;
      if (previous === null) partUnit = unit;
      else if (previous === 'ft') partUnit = 'in';
      else if (previous === 'm') partUnit = 'cm';
      else return FORMAT;
    }
    total += number.value * METRES_PER[partUnit];
    previous = partUnit;
    // Trailing spaces end the length.
    if (/^\s*$/.test(s.slice(pos))) break;
  }
  return Number.isFinite(total) ? { value: total } : FORMAT;
}

/** A number on its own: 7, 7.5, 1,200, 7 1/2 or 1/2. */
function parseNumber(s: string): { value: number; denominator: number | null } | null {
  const m = WHOLE_NUMBER.exec(s);
  return m && valueOf(m);
}

const isPowerOfTwo = (n: number) => n >= 2 && (n & (n - 1)) === 0;

/**
 * The rise for 12 of run: `6`, `7 1/2`, `6 in 12`, `6:12` or `6/12`. A fraction on its own must be
 * a fraction of an inch (`1/4`, a quarter inch a foot): `6/10` is more likely a rise of 6 over a
 * run of 10, which is what Rise and run is for.
 */
export function parsePitch(text: string): Parsed {
  const s = normalise(text);
  if (s === '') return null;
  if (LEADING_MINUS.test(s)) return NEGATIVE;
  const per12 = /^(.+?)\s*(?:in|:|\/)\s*12$/.exec(s);
  const number = parseNumber(per12 ? per12[1]!.trim() : s);
  if (!number) return FORMAT;
  if (!per12 && number.denominator !== null && !isPowerOfTwo(number.denominator)) return FORMAT;
  return { value: number.value };
}

function parseWithSuffix(text: string, suffix: RegExp): Parsed {
  const s = normalise(text).replace(suffix, '');
  if (s === '') return text.trim() === '' ? null : FORMAT;
  if (LEADING_MINUS.test(s)) return NEGATIVE;
  const number = parseNumber(s);
  return number ? { value: number.value } : FORMAT;
}

/** Degrees: `26.57`, `26.57°`, `30 degrees`, `26 1/2`. */
export const parseAngle = (text: string) => parseWithSuffix(text, /\s*(?:°|degrees?|deg)$/);

/** A percentage: `50` or `50%`. */
export const parseSlope = (text: string) => parseWithSuffix(text, /\s*%$/);

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Feet and inches to the nearest eighth of an inch: "17 ft 10 5/8 in". */
export function formatFeetInches(metres: number): string {
  const eighths = Math.round((metres / METRES_PER.in) * 8);
  const feet = Math.floor(eighths / 96);
  const rest = eighths - feet * 96;
  const inches = Math.floor(rest / 8);
  const fraction = rest % 8;
  const parts: string[] = [];
  if (feet > 0) parts.push(`${formatNumber(feet, { maxDecimals: 0 })} ft`);
  if (inches > 0 || fraction > 0) {
    const d = gcd(fraction, 8);
    const frac = fraction > 0 ? `${fraction / d}/${8 / d}` : '';
    parts.push(`${[inches > 0 ? String(inches) : '', frac].filter(Boolean).join(' ')} in`);
  }
  return parts.length > 0 ? parts.join(' ') : '0 in';
}

/** A result length in the system's usual unit: "17.89 ft", "5.45 m", "30.5 cm". */
export function formatLength(metres: number, units: Units): string {
  if (units === 'imperial') return `${formatNumber(metres / METRES_PER.ft, { maxDecimals: 2 })} ft`;
  return metres >= 1
    ? `${formatNumber(metres, { maxDecimals: 2 })} m`
    : `${formatNumber(metres / METRES_PER.cm, { maxDecimals: 1 })} cm`;
}

/** A length as a plain number in a field's unit, to at most 4 decimals: "15.24". */
export function editableLength(metres: number, unit: LengthUnit): string {
  const value = Number((metres / METRES_PER[unit]).toFixed(4));
  return String(value === 0 ? 0 : value);
}

import { CodeError } from '@/lib/codes/bwipp';
import { checkDigit, isValidGtin } from '@/lib/codes/gtin';
import { encodeBars } from './bars';
import { invalid, misfit, withoutSpaces, type Invalid, type Read } from './read';

/**
 * The text of a GS1-128: codes in brackets that say what follows, such as (01) for a product number.
 * The encoder knows all of GS1's codes and their rules. What people get wrong in the usual ones is
 * put into words here. Rules: https://ref.gs1.org/standards/genspecs/, sections 3 and 5.4.
 */

/** What stands behind the usual codes. */
interface Meaning {
  name: string;
  takes: string;
  /** How many digits, the last one a check digit. */
  digits?: number;
  date?: boolean;
}

const PRODUCT = { name: 'product number', takes: '14 digits', digits: 14 };
const date = (name: string) => ({
  name,
  takes: 'a date as YYMMDD: 271231 for 31 December 2027',
  date: true,
});
const MEANINGS: Record<string, Meaning> = {
  '00': { name: 'pallet number', takes: '18 digits', digits: 18 },
  '01': PRODUCT,
  '02': PRODUCT,
  '10': { name: 'batch', takes: '1 to 20 characters' },
  '11': date('production date'),
  '12': date('due date'),
  '13': date('packing date'),
  '15': date('best before date'),
  '16': date('sell by date'),
  '17': date('expiry date'),
  '21': { name: 'serial number', takes: '1 to 20 characters' },
  '30': { name: 'count', takes: 'up to 8 digits' },
  '37': { name: 'count', takes: 'up to 8 digits' },
};

/** "(3103)" is a weight in kg with 3 digits after the point. */
function meaningOf(code: string): Meaning | undefined {
  const decimals = /^310([0-5])$/.exec(code)?.[1];
  if (!decimals) return MEANINGS[code];
  const example = String(Math.round(1.25 * 10 ** Number(decimals))).padStart(6, '0');
  return {
    name: 'weight in kg',
    takes:
      decimals === '0'
        ? '6 digits: 000012 for 12 kg'
        : `6 digits, the last ${decimals} after the point: ${example} for 1.25 kg`,
  };
}

/**
 * Codes that begin like this have a value of a fixed length, so nothing has to mark its end
 * (table 7-6). All of them hold digits only.
 */
const FIXED = /^(0[0-4]|1[1-9]|20|3[1-6]|41)/;
const isNumber = (code: string) => FIXED.test(code) || /^(30|37|39)/.test(code);

/** Letters without accents, digits and signs that GS1 allows: its character set 82. */
const ALLOWED = /[!"%&'()*+,\-./\d:;<=>?A-Z_a-z]/;

const MOST = 48;

const START =
  'Start each part with its code in brackets, such as (01) for the product number or (10) for the batch.';

interface Part {
  code: string;
  value: string;
}

const join = (parts: readonly Part[]) =>
  parts.map(({ code, value }) => `(${code})${value}`).join('');

export function readGs1(typed: string): Read {
  const text = typed.trim();
  if (!text) return { status: 'empty' };
  const [before, ...rest] = text.split(/\(\s*(\d{2,4})\s*\)/);
  if (before!.trim() || rest.length === 0) return withoutCodes(text);

  const notes: string[] = [];
  const parts: Part[] = [];
  for (let i = 0; i < rest.length; i += 2) {
    const code = rest[i]!;
    const value = isNumber(code) ? withoutSpaces(rest[i + 1]!) : rest[i + 1]!.trim();
    parts.push({ code, value });
  }
  // A product number is the same with zeros in front.
  for (const part of parts) {
    const zeros = 14 - part.value.length;
    if (MEANINGS[part.code] !== PRODUCT || zeros < 1 || !isValidGtin(part.value)) continue;
    if (part.value.length < 8) continue;
    part.value = part.value.padStart(14, '0');
    notes.push(
      `The product number has ${zeros === 1 ? 'a 0' : `${zeros} zeros`} in front, because it needs 14 digits here.`,
    );
  }

  const data = join(parts);
  try {
    encodeBars('gs1-128', data);
  } catch (error) {
    if (!(error instanceof CodeError)) throw error;
    return explain(error, parts);
  }

  const length = parts.reduce(
    (sum, { code, value }, i) =>
      sum + code.length + value.length + (FIXED.test(code) || i === parts.length - 1 ? 0 : 1),
    0,
  );
  if (length > MOST)
    return invalid(
      `GS1-128 holds up to ${MOST} characters, with the codes in brackets. This has ${length}. Split it into two barcodes.`,
    );
  for (const { code, value } of parts)
    if (MEANINGS[code]?.date) notes.push(inWords(MEANINGS[code].name, value));
  const beside = missingBeside(data);
  if (beside) notes.push(beside);
  return { status: 'ok', data, notes, fixes: [] };
}

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

/** "Expiry date: 31 December 2027." A day of 00 stands for the whole month. */
function inWords(name: string, value: string): string {
  const [year, month, day] = value.match(/../g)!.map(Number) as [number, number, number];
  const label = name.charAt(0).toUpperCase() + name.slice(1);
  return `${label}: ${day ? `${day} ` : ''}${MONTHS[month - 1]} ${2000 + year}.`;
}

/** Nothing in brackets at the start. A number on its own may still be clear. */
function withoutCodes(text: string): Invalid {
  const digits = withoutSpaces(text);
  if (isValidGtin(digits)) {
    if ([8, 12, 13, 14].includes(digits.length))
      return invalid(START, {
        label: 'It is a product number: put (01) in front',
        typed: `(01)${digits.padStart(14, '0')}`,
      });
    if (digits.length === 18)
      return invalid(START, {
        label: 'It is a pallet number: put (00) in front',
        typed: `(00)${digits}`,
      });
  }
  return invalid(START);
}

/** The encoder's reason in plain words, with a way out where there is one. */
function explain({ reason, detail }: CodeError, parts: readonly Part[]): Invalid {
  const codes = [...detail.matchAll(/\b\d{2,4}\b/g)].map(([code]) => code);
  const code = /^AI (.*?): /.exec(detail)?.[1] ?? codes[0] ?? '';
  if (reason === 'GS1exclusiveAIs')
    return invalid(`(${codes[0]}) and (${codes[1]}) can’t be in the same barcode.`);
  if (reason === 'GS1repeatedDifferingAIs')
    return invalid(`(${code}) is there twice, with different values.`);

  const part = parts.find((p) => p.code === code);
  if (!part) return invalid(`Brackets are only for GS1’s codes, such as (10). This has (${code}).`);
  if (reason === 'GS1unknownAI') return invalid(`GS1 has no code (${code}).`);

  const { value } = part;
  const change = (label: string, to: string) => ({
    label,
    typed: join(parts.map((p) => (p === part ? { ...p, value: to } : p))),
  });
  const meaning = meaningOf(code);
  const the = meaning && `The ${meaning.name}, (${code}),`;

  if (reason === 'GS1badChecksum') {
    const right = checkDigit(value.slice(0, -1));
    const what = the
      ? `The last digit of the ${meaning.name}, (${code}),`
      : `The last digit after (${code})`;
    return invalid(
      `${what} should be ${right}, not ${value.at(-1)}.`,
      change(`Change it to ${right}`, value.slice(0, -1) + right),
    );
  }
  if (!meaning) return invalid(`GS1 doesn’t allow “${value}” after (${code}).`);
  if (meaning.date) {
    const [, short] = /^20(\d\d(?:0[1-9]|1[0-2])[0-3]\d)$/.exec(value) ?? [];
    return invalid(
      `${the} takes ${meaning.takes}.`,
      ...(short ? [change(`Change it to ${short}`, short)] : []),
    );
  }
  const bad = isNumber(code) ? null : misfit(value, ALLOWED);
  if (bad)
    return invalid(
      `${the} can’t have ${bad}. GS1 allows letters without accents, digits and signs such as - / and a point.`,
    );
  const { digits } = meaning;
  if (digits && /^\d+$/.test(value) && value.length === digits - 1) {
    const last = checkDigit(value);
    return invalid(
      `${the} takes ${meaning.takes}. This has ${value.length}.`,
      change(`Add the last digit, ${last}`, value + last),
    );
  }
  const counts = value && (digits !== undefined || !isNumber(code));
  return invalid(`${the} takes ${meaning.takes}.${counts ? ` This has ${value.length}.` : ''}`);
}

/** "(10) goes with another code": what the standard wants beside a code, here or on the label. */
function missingBeside(data: string): string | null {
  try {
    encodeBars('gs1-128', data, true);
    return null;
  } catch (error) {
    if (!(error instanceof CodeError)) throw error;
    // "… for AI (37) are missing: 00 WITH 02 OR 8026". The first of them is the usual one.
    const [, code, example] =
      /for AI \((\d+)\) are missing: (.*?)(?: OR |$)/.exec(error.detail) ?? [];
    if (!code) return null;
    const others = example!.split(' WITH ').map((other) => `(${other})`);
    return `(${code}) goes with another code, such as ${others.join(' and ')}. Add it here, or as a second barcode on the same label.`;
  }
}

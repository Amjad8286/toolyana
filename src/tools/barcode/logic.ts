import { short, type Drawing } from '@/lib/codes/drawing';
import { checkDigit, isOwnNumber, isValidGtin } from '@/lib/codes/gtin';
import { sanitizeBaseName } from '@/lib/files/names';
import type { BarcodeSize } from './draw';
import { readGs1 } from './gs1';
import { KINDS, usualSize, type Kind } from './kinds';
import { invalid, misfit, withoutSpaces, type Fix, type Read } from './read';

/** The kinds that hold a product's or a carton's number. */
type NumberKind = 'ean13' | 'upca' | 'ean8' | 'itf14';

/** The kind that a whole number of this length is. */
const KIND_OF: Record<number, NumberKind> = { 8: 'ean8', 12: 'upca', 13: 'ean13', 14: 'itf14' };

const switchTo = (kind: Kind): Fix => ({ label: `Switch to ${KINDS[kind].name}`, kind });

/** Whether a text starts like a GS1-128. */
const LIKE_GS1 = /^\s*\((0[0-4]|1[0-7]|2\d|30|37|\d{3,4})\)\d/;

/** Code 128 could hold control characters too, but they can't be typed or shown. */
const PLAIN = /[ -~]/;
/** Ours: the standard has no limit, but at the usual width this is already 23 cm wide. */
const MOST = 80;

function readText(typed: string): Read {
  const text = typed.trim();
  if (!text) return { status: 'empty' };
  const bad = misfit(text, PLAIN);
  if (bad)
    return invalid(
      `Code 128 can’t hold ${bad}. It takes letters without accents, digits and common signs.`,
    );
  if (text.length > MOST)
    return invalid(
      `Code 128 takes up to ${MOST} characters here, as longer ones are too wide to scan. This has ${text.length}. A QR code holds more.`,
    );
  return {
    status: 'ok',
    data: text,
    notes: [],
    fixes: LIKE_GS1.test(text)
      ? [{ label: 'This looks like GS1-128: switch to it', kind: 'gs1-128' }]
      : [],
  };
}

function readNumber(kind: NumberKind, typed: string): Read {
  const digits = withoutSpaces(typed);
  if (!digits) return { status: 'empty' };
  const { name, digits: size } = KINDS[kind] as { name: string; digits: number };

  if (!/^\d+$/.test(digits)) {
    if (/^\d([.,]\d+)?e\+\d+$/i.test(digits))
      return invalid(
        'A spreadsheet has shortened this number. Show it there with all its digits, then copy it again.',
      );
    const fits = (other: Kind) => readCode(other, typed).status === 'ok';
    const other = LIKE_GS1.test(typed) ? 'gs1-128' : fits('code128') ? 'code128' : null;
    return invalid(`${name} holds digits only.`, ...(other ? [switchTo(other)] : []));
  }

  // A number is the same with zeros in front, and many databases store them all with 14 digits.
  const extra = digits.length - size;
  if (extra > 0 && /^0+$/.test(digits.slice(0, extra)) && isValidGtin(digits))
    return finished(digits.slice(extra));

  const whole = KIND_OF[digits.length];
  const isWhole = whole !== undefined && isValidGtin(digits);
  if (digits.length === size) {
    if (isWhole) return finished(digits);
    const right = checkDigit(digits.slice(0, -1));
    return invalid(
      `The last digit should be ${right}, not ${digits.at(-1)}. Check the others too, as the mistake can be in any of them.`,
      { label: `Change it to ${right}`, typed: digits.slice(0, -1) + right },
    );
  }

  const last = checkDigit(digits);
  // One number in ten without its end happens to be a whole one of the next shorter kind.
  if (kind === 'ean13' && isWhole && digits.length === 12)
    return invalid('These 12 digits are a whole UPC-A number.', switchTo('upca'), {
      label: `Add a last digit, ${last}`,
      typed: digits + last,
    });
  if (kind === 'itf14' && isWhole && digits.length >= 12) {
    // A company numbers the carton itself, or puts a digit from 1 to 8 before the product's number.
    const zeros = '0'.repeat(-extra);
    const inner = `1${digits.slice(0, -1).padStart(12, '0')}`;
    const carton = inner + checkDigit(inner);
    return invalid(
      `These ${digits.length} digits are a whole ${KINDS[whole].name} number.`,
      { label: `It is the carton’s: put ${zeros} in front`, typed: zeros + digits },
      { label: `It is the product’s: make ${carton}`, typed: carton },
    );
  }
  if (digits.length === size - 1) return finished(digits + last, last);

  const missed =
    kind === 'upca' && digits.length === 10 ? ' Count the small digits at both ends as well.' : '';
  return invalid(
    `${name} has ${size} digits, or ${size - 1} without the last one. This has ${digits.length}.${missed}`,
    ...(isWhole ? [switchTo(whole)] : []),
  );
}

function finished(data: string, added?: string): Read {
  return {
    status: 'ok',
    data,
    ...(added !== undefined && { added }),
    notes: isOwnNumber(data.padStart(14, '0'))
      ? [
          'Numbers that start like this are only for use inside one company or country. Elsewhere they can stand for something else.',
        ]
      : [],
    fixes: [],
  };
}

/** What someone typed, as a code of this kind; or what to do about it. */
export function readCode(kind: Kind, typed: string): Read {
  if (kind === 'code128') return readText(typed);
  if (kind === 'gs1-128') return readGs1(typed);
  return readNumber(kind, typed);
}

/** How many codes a list can have. */
export const MAX_LIST = 1000;

export interface List {
  /** The finished codes in the order of the list, each of them once. */
  codes: string[];
  problems: { line: number; typed: string; error: string }[];
  repeats: number;
  /** How many got their missing check digit. */
  added: number;
  /** How many got zeros in front, being whole numbers of a shorter kind. */
  padded: number;
  /** How many are left out because the list is too long. */
  over: number;
}

/**
 * The lines of the last list and what they came to. A thousand GS1-128 codes take a phone about two
 * seconds, and an edit changes one of them.
 */
let known = new Map<string, Read>();

/** A list with one code on each line. Lines that can't be used are left out, with the reason. */
export function readList(kind: Kind, text: string): List {
  const lines = text
    .split(/\r\n|\r|\n/)
    .map((typed, i) => ({ line: i + 1, typed }))
    .filter(({ typed }) => typed.trim());
  const size = KINDS[kind].digits;

  // Whole numbers of a shorter kind, or numbers without their last digit? One by one that can't be
  // told, but in a list the check digits of all of them are right only if they are whole.
  const isShorter = (length: number) =>
    lines.every(({ typed }) => {
      const digits = withoutSpaces(typed);
      return digits.length !== length || isValidGtin(digits);
    });
  const shorter = size && size > 12 ? [12, 13].filter((n) => n < size && isShorter(n)) : [];

  const now = new Map<string, Read>();
  const readLine = (typed: string) => {
    const key = `${kind} ${typed}`;
    const read = known.get(key) ?? readCode(kind, typed);
    now.set(key, read);
    return read;
  };

  const list: List = { codes: [], problems: [], repeats: 0, added: 0, padded: 0, over: 0 };
  const seen = new Set<string>();
  for (const { line, typed } of lines) {
    const digits = withoutSpaces(typed);
    const isPadded = shorter.includes(digits.length) && /^\d+$/.test(digits);
    let read = readLine(isPadded ? digits.padStart(size!, '0') : typed);
    // It isn't a whole number of a shorter kind, so what is missing is the last digit.
    if (size && !isPadded && digits.length === size - 1 && /^\d+$/.test(digits))
      read = finished(digits + checkDigit(digits), checkDigit(digits));

    if (/\S\s*\t\s*\S/.test(typed))
      list.problems.push({
        line,
        typed,
        error: 'This line has more than one column. Paste only the one with the codes.',
      });
    else if (read.status === 'invalid') list.problems.push({ line, typed, error: read.error });
    else if (read.status === 'ok') {
      if (seen.has(read.data)) list.repeats++;
      else if (list.codes.length === MAX_LIST) list.over++;
      else {
        seen.add(read.data);
        list.codes.push(read.data);
        if (read.added) list.added++;
        if (isPadded) list.padded++;
      }
    }
  }
  known = now;
  return list;
}

const count = (n: number) => n.toLocaleString('en-US');

/** What became of the lines, other than those with a problem. */
export function listNotes(kind: Kind, { repeats, added, padded, over }: List): string[] {
  const notes: string[] = [];
  if (added)
    notes.push(
      added === 1
        ? '1 number was missing its last digit. The page worked it out.'
        : `${count(added)} numbers were missing their last digit. The page worked them out.`,
    );
  if (padded) {
    const [numbers, they] =
      padded === 1
        ? ['number', 'It is still the same number']
        : ['numbers', 'They are still the same numbers'];
    notes.push(
      `${count(padded)} shorter ${numbers} got zeros in front to make ${KINDS[kind].digits} digits. ${they}.`,
    );
  }
  if (repeats)
    notes.push(`${count(repeats)} ${repeats === 1 ? 'repeat is' : 'repeats are'} left out.`);
  if (over)
    notes.push(
      `A list can have ${count(MAX_LIST)} barcodes. The last ${over === 1 ? 'one is' : `${count(over)} are`} left out.`,
    );
  return notes;
}

/** What someone chose of a size, in millimetres. The rest is as the standard has it. */
export interface SizeChoice {
  bar?: number;
  /** An empty field counts as not chosen. */
  height?: number | '';
  text?: boolean;
}

export const HEIGHTS = { least: 5, most: 150 };

/** The size to draw, and what is wrong with the height someone entered. */
export function sizeFrom(
  kind: Kind,
  { bar, height, text = true }: SizeChoice,
): { size: BarcodeSize; error: string | null } {
  const usual = usualSize(kind, bar);
  const { least, most } = HEIGHTS;
  const wanted = height === undefined || height === '' ? usual.height : height;
  const drawn = Math.min(most, Math.max(least, wanted));
  return {
    size: { bar: usual.bar, height: drawn, text },
    error:
      drawn === wanted
        ? null
        : `The bars can be ${least} to ${most} mm high. This is drawn with ${drawn}.`,
  };
}

/** A code for screen readers, digit by digit. They would read 13 digits as nine trillion. */
export const spoken = (data: string): string => data.replace(/\d(?=\d)/g, '$& ');

/** "37.3 × 25.9 mm (1.47 × 1.02 in)": all of a barcode, with the empty edges it needs. */
export function sizeText({ width, height }: Drawing, bar: number): string {
  const sides = [width * bar, height * bar];
  const mm = sides.map((side) => short(side, 1)).join(' × ');
  const inches = sides.map((side) => (side / 25.4).toFixed(2)).join(' × ');
  return `${mm} mm (${inches} in)`;
}

/** What the standard says about a smaller size than the usual one, or null. In millimetres. */
export function sizeNote(kind: Kind, { bar, height }: { bar: number; height: number }) {
  const least = usualSize(kind, bar).height;
  if (kind === 'itf14' || kind === 'gs1-128')
    return bar < KINDS[kind].bar.usual || height < least
      ? `GS1 asks for bars at least ${KINDS[kind].bar.usual} mm wide and ${least} mm high. Smaller ones, down to ${KINDS[kind].bar.least} and 12.7 mm, are only for packages without room for that.`
      : null;
  // Rounded, so that the standard height as it is shown is never too low.
  if (kind === 'code128' || height >= Math.floor(least * 10) / 10) return null;
  return `At this width the standard height is ${short(least, 1)} mm. Lower bars are harder to scan.`;
}

/** With its empty edges, a GS1-128 may be this wide. In millimetres. */
const WIDEST = 165.1;

export function tooWide(kind: Kind, { width }: Drawing, bar: number): string | null {
  if (kind !== 'gs1-128' || width * bar <= WIDEST) return null;
  return `This is ${short(width * bar, 0)} mm wide, and GS1 allows ${WIDEST} mm at most. Split it into two barcodes.`;
}

/** A name for a code's files, without an ending: the code itself, as far as file names allow. */
export const fileName = (data: string): string => sanitizeBaseName(`${data}.x`, 'barcode');

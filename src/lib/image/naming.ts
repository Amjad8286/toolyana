import { FORMATS } from './formats';
import type { OutputFormat } from './types';

const MAX_LENGTH = 100;
const EXTENSION = /\.[a-z0-9]{1,5}$/i;
const WHITESPACE_CONTROLS = /[\t\n\r\f\v]+/g;
const CONTROLS = /[\u0000-\u001f\u007f-\u009f]/g;
// Bidirectional overrides can disguise an extension ("photo<RLO>gpj.exe"). Joiners stay: Indic
// scripts need them.
const BIDI_CONTROLS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const UNSAFE = /[/\\:*?"<>|]/g;
const EDGES = /^[\s.-]+|[\s.-]+$/g;
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

/** Cuts to `max` characters as people see them, so an emoji or a Hindi syllable is never split. */
function truncate(s: string, max: number): string {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const parts = Array.from(
      new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s),
      (p) => p.segment,
    );
    return parts.length > max ? parts.slice(0, max).join('') : s;
  }
  const chars = Array.from(s);
  return chars.length > max ? chars.slice(0, max).join('') : s;
}

/**
 * A safe file name stem from an uploaded file's name: the last extension removed, characters
 * that break file systems removed, any script kept (Hindi, Chinese, emoji), and never empty.
 */
export function sanitizeBaseName(name: string): string {
  let s = name.normalize('NFC').replace(EXTENSION, '');
  s = s
    .replace(WHITESPACE_CONTROLS, ' ')
    .replace(CONTROLS, '')
    .replace(BIDI_CONTROLS, '')
    .replace(UNSAFE, '-')
    .replace(/\s+/g, ' ');
  s = truncate(s.replace(EDGES, ''), MAX_LENGTH).replace(EDGES, '');
  if (!s) return 'image';
  return RESERVED.test(s) ? `${s}_` : s;
}

/** "holiday.png" + "-800x600" + jpeg → "holiday-800x600.jpg": the real output type's extension. */
export function outputFileName(original: string, suffix: string, format: OutputFormat): string {
  return `${sanitizeBaseName(original)}${suffix}.${FORMATS[format].ext}`;
}

/** Makes repeated names unique with -2, -3…, ignoring case (as Windows and macOS do). */
export function uniqueNames(names: readonly string[]): string[] {
  const taken = new Set<string>();
  const key = (n: string) => n.normalize('NFC').toLowerCase();
  return names.map((name) => {
    if (!taken.has(key(name))) {
      taken.add(key(name));
      return name;
    }
    const dot = name.lastIndexOf('.');
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : '';
    for (let i = 2; ; i++) {
      const candidate = `${stem}-${i}${ext}`;
      if (!taken.has(key(candidate))) {
        taken.add(key(candidate));
        return candidate;
      }
    }
  });
}

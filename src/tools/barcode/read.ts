import type { Kind } from './kinds';

/** A way out that takes one tap: another type, another text. */
export interface Fix {
  label: string;
  kind?: Kind;
  typed?: string;
}

export type Invalid = { status: 'invalid'; error: string; fixes: Fix[] };

/** What someone typed, as a finished code. */
export type Read =
  | { status: 'empty' }
  | Invalid
  | {
      status: 'ok';
      data: string;
      /** The check digit, when it was missing and is ours. */
      added?: string;
      notes: string[];
      fixes: Fix[];
    };

export const invalid = (error: string, ...fixes: Fix[]): Invalid => ({
  status: 'invalid',
  error,
  fixes,
});

/** Spaces, hyphens and dashes of every kind, and the invisible signs that come with a paste. */
export const withoutSpaces = (typed: string): string =>
  typed.replace(/[\s\u00ad\u200b-\u200f\u2010-\u2015\u2060\ufeff-]/g, '');

/** The first character of a text that doesn't fit, as "“é”", "a space" or "a tab". */
export function misfit(text: string, allowed: RegExp): string | null {
  const c = [...text].find((char) => !allowed.test(char));
  if (c === undefined) return null;
  if (c === '\t') return 'a tab';
  return /\s/.test(c) ? 'a space' : `“${c}”`;
}

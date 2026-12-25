import type { GptEncoding } from 'gpt-tokenizer/GptEncoding';
import { textStats } from './logic';

/**
 * The token counter's shared pieces: the tokenizer file, the worker's messages and the count
 * itself. The page imports only the types and the constants from here; the encoding code is in
 * the worker's chunk, and its data in a file fetched when the counter is first used.
 */

const VERSION = '4.1.2';

/** gpt-tokenizer's o200k_base ranks, written to public/ by scripts/tokenizer-data.mjs. */
export const TOKENIZER = {
  /** The gpt-tokenizer version the file comes from. */
  version: VERSION,
  url: `/tokenizers/o200k_base-${VERSION}.json`,
  /** The file's size before compression: the progress bar's whole. */
  bytes: 2_018_922,
} as const;

/** Token boundaries are shown for this many tokens at most. */
export const MAX_PIECES = 2_000;

// Text that looks like a special token (<|endoftext|>) is counted as the text it is, as an API
// counts what a visitor pastes, instead of failing.
const ORDINARY = { disallowedSpecial: new Set<string>() };

export interface TextCount {
  /** o200k_base tokens. */
  tokens: number;
  characters: number;
  words: number;
  /** The text split at token boundaries, for the first MAX_PIECES tokens, when asked for. */
  pieces: string[] | null;
}

export function countText(encoding: GptEncoding, text: string, pieces: boolean): TextCount {
  const { characters, words } = textStats(text);
  if (!pieces) {
    return { tokens: encoding.countTokens(text, ORDINARY), characters, words, pieces: null };
  }
  const tokens = encoding.encode(text, ORDINARY);
  // A token that ends inside a character joins the next one, so every piece is real text.
  const shown = [...encoding.decodeGenerator(tokens.slice(0, MAX_PIECES))];
  return { tokens: tokens.length, characters, words, pieces: shown };
}

/** What the page sends the worker. */
export type CounterRequest =
  | { type: 'load'; url: string; bytes: number }
  | { type: 'count'; id: number; text: string; pieces: boolean };

/** A count as the page gets it: no tokens yet while the tokenizer is still loading. */
export type Counted = Omit<TextCount, 'tokens'> & { tokens: number | null };

/** What the worker sends back. */
export type CounterResponse =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'failed' }
  | ({ type: 'counted'; id: number } & Counted);

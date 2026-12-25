/**
 * A calculator's inputs in the URL hash, for "Copy link". The hash never reaches a server, and it
 * is written only when the visitor presses Copy link. Everything read back is checked field by
 * field: a value that fails is replaced by the calculator's own and reported, never trusted.
 *
 * Format: `c=<calculator>&v=1&<field>=<value>…`. Lists of records use `*` between items and `_`
 * between fields, characters a number never contains. Free text is never put in a hash.
 */

/**
 * Fired on window once a calculator has read a link's hash and taken it out of the address bar.
 * Analytics waits for it (src/components/analytics/TagManager.tsx), so the figures in a link
 * never reach it.
 */
export const LINK_CLEARED_EVENT = 'toolyana:calculator-link-cleared';

export interface Codec<T> {
  encode(value: T): string;
  /** The value, or undefined when the text is not a valid one. */
  decode(text: string): T | undefined;
}

export type Schema<S> = { [K in keyof S]: Codec<S[K]> };

const VERSION = '1';
/** Real links are a few hundred characters; anything far longer is not one of ours. */
const MAX_HASH_LENGTH = 2000;

interface NumberOptions {
  min?: number;
  max?: number;
  /** Most decimal places accepted. */
  decimals?: number;
  /** Whether an empty field ('') is a valid value. */
  allowEmpty?: boolean;
}

/** A number written plainly (no exponent, sign only when negatives are allowed), within range. */
export function numberCodec(options: NumberOptions & { allowEmpty: false }): Codec<number>;
export function numberCodec(options?: NumberOptions): Codec<number | ''>;
export function numberCodec({
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  decimals = 2,
  allowEmpty = true,
}: NumberOptions = {}): Codec<number | ''> {
  const sign = min < 0 ? '-?' : '';
  const fraction = decimals > 0 ? `(\\.\\d{1,${decimals}})?` : '';
  const pattern = new RegExp(`^${sign}\\d{1,16}${fraction}$`);
  return {
    encode: (value) => (value === '' ? '' : String(Number(value.toFixed(decimals)))),
    decode: (text) => {
      if (text === '') return allowEmpty ? '' : undefined;
      if (!pattern.test(text)) return undefined;
      const n = Number(text);
      return Number.isFinite(n) && n >= min && n <= max ? (n === 0 ? 0 : n) : undefined;
    },
  };
}

/** One of a fixed list of words. */
export function enumCodec<T extends string>(values: readonly T[]): Codec<T> {
  return {
    encode: (value) => value,
    decode: (text) => ((values as readonly string[]).includes(text) ? (text as T) : undefined),
  };
}

export const boolCodec: Codec<boolean> = {
  encode: (value) => (value ? '1' : '0'),
  decode: (text) => (text === '1' ? true : text === '0' ? false : undefined),
};

/** Fields of a record, in a fixed order, joined with `_`. */
export function recordCodec<T extends object>(
  fields: { [K in keyof T]: Codec<T[K]> },
  order: readonly (keyof T)[],
): Codec<T> {
  return {
    encode: (value) => order.map((key) => fields[key].encode(value[key])).join('_'),
    decode: (text) => {
      const parts = text.split('_');
      if (parts.length !== order.length) return undefined;
      const out: Partial<T> = {};
      for (const [i, key] of order.entries()) {
        const decoded = fields[key].decode(parts[i]!);
        if (decoded === undefined) return undefined;
        out[key] = decoded;
      }
      return out as T;
    },
  };
}

/** Up to `max` items joined with `*`; one bad item rejects the list. */
export function listCodec<T>(item: Codec<T>, { max }: { max: number }): Codec<T[]> {
  return {
    encode: (value) => value.map((v) => item.encode(v)).join('*'),
    decode: (text) => {
      if (text === '') return [];
      const parts = text.split('*');
      if (parts.length > max) return undefined;
      const out: T[] = [];
      for (const part of parts) {
        const decoded = item.decode(part);
        if (decoded === undefined) return undefined;
        out.push(decoded);
      }
      return out;
    },
  };
}

/** The hash (without `#`) for a calculator's state. */
export function encodeState<S>(id: string, schema: Schema<S>, state: S): string {
  const params = new URLSearchParams({ c: id, v: VERSION });
  for (const key of Object.keys(schema) as (keyof S & string)[]) {
    params.set(key, schema[key].encode(state[key]));
  }
  return params.toString();
}

/**
 * Reads a hash written by `encodeState` for this calculator. Null when the hash is for something
 * else (another calculator, another version, a page anchor) or far too long. Otherwise every field
 * the schema knows is checked: missing ones keep the fallback, invalid ones keep it too and are
 * listed in `rejected`. Keys the schema doesn't know are ignored.
 */
export function decodeState<S>(
  hash: string,
  id: string,
  schema: Schema<S>,
  fallback: S,
): { state: S; rejected: (keyof S & string)[] } | null {
  const text = hash.startsWith('#') ? hash.slice(1) : hash;
  if (text === '' || text.length > MAX_HASH_LENGTH) return null;
  const params = new URLSearchParams(text);
  if (params.get('c') !== id || params.get('v') !== VERSION) return null;
  const state = { ...fallback };
  const rejected: (keyof S & string)[] = [];
  for (const key of Object.keys(schema) as (keyof S & string)[]) {
    const raw = params.get(key);
    if (raw === null) continue;
    const decoded = schema[key].decode(raw);
    if (decoded === undefined) rejected.push(key);
    else state[key] = decoded;
  }
  return { state, rejected };
}

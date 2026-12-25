/** Reads the instructions that draw a page, a form or a pattern, one after the other. */

export interface Operation {
  /** "cm", "Do", "Tj"… */
  operator: string;
  /** The numbers and names before it. Lists are flat, and texts are left out. */
  operands: (number | string)[];
}

const REGULAR = 0;
const SPACE = 1;
const DELIMITER = 2;

const KINDS = new Uint8Array(256);
for (const c of '\0\t\n\f\r ') KINDS[c.charCodeAt(0)] = SPACE;
for (const c of '()<>[]{}/%') KINDS[c.charCodeAt(0)] = DELIMITER;

const code = (character: string) => character.charCodeAt(0);
const HASH = code('#');
const SLASH = code('/');
const PERCENT = code('%');
const LESS = code('<');
const MORE = code('>');
const OPEN = code('(');
const CLOSE = code(')');
const BACKSLASH = code('\\');
const TILDE = code('~');
const E = code('E');
const I = code('I');

/** Longer words mean nothing, and could be too much for one call. */
const LONGEST = 1000;
const textOf = (bytes: Uint8Array) => String.fromCharCode(...bytes.subarray(0, LONGEST));

/** Where the word that starts at `from` ends. */
function endOfWord(bytes: Uint8Array, from: number): number {
  let i = from;
  while (i < bytes.length && KINDS[bytes[i]!] === REGULAR) i++;
  return i;
}

/** The name after a slash, and where it ends. "#20" stands for the character with that number. */
export function nameFrom(bytes: Uint8Array, from: number): [name: string, end: number] {
  const end = endOfWord(bytes, from);
  const text = textOf(bytes.subarray(from, end));
  if (!bytes.subarray(from, end).includes(HASH)) return [text, end];
  const plain = text.replace(/#([\da-f]{2})/gi, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
  return [plain, end];
}

/** The place after the next `byte`, or the end. */
function after(byte: number, bytes: Uint8Array, from: number): number {
  const at = bytes.indexOf(byte, from);
  return at === -1 ? bytes.length : at + 1;
}

/** Where a text in brackets ends. There may be more brackets in it. */
function endOfText(bytes: Uint8Array, from: number): number {
  let i = from;
  for (let depth = 1; i < bytes.length && depth > 0; i++) {
    if (bytes[i] === BACKSLASH) i++;
    else if (bytes[i] === OPEN) depth++;
    else if (bytes[i] === CLOSE) depth--;
  }
  return i;
}

const isReadable = (byte: number) => KINDS[byte] === SPACE || (byte >= 32 && byte < 127);

/**
 * Where a picture's data in the content stops. Nothing says how long it is, and it may hold the
 * letters of the "EI" that ends it, so the real one is the first with readable content after it.
 */
function endOfPicture(bytes: Uint8Array, from: number, filters: Operation['operands']): number {
  const isText = filters.some((filter) => filter === 'A85' || filter === 'ASCII85Decode');
  const start = isText ? after(TILDE, bytes, from) : from;
  for (let i = bytes.indexOf(E, start); i !== -1; i = bytes.indexOf(E, i + 1)) {
    if (bytes[i + 1] !== I) continue;
    const next = bytes.subarray(i + 2, i + 18);
    if ((next.length === 0 || KINDS[next[0]!] === SPACE) && next.every(isReadable)) return i;
  }
  return bytes.length;
}

export function* operations(bytes: Uint8Array): Generator<Operation> {
  let operands: Operation['operands'] = [];
  let i = 0;
  while (i < bytes.length) {
    const byte = bytes[i]!;
    if (KINDS[byte] === SPACE) i++;
    else if (byte === SLASH) {
      const [name, end] = nameFrom(bytes, i + 1);
      operands.push(name);
      i = end;
    } else if (byte === OPEN) i = endOfText(bytes, i + 1);
    else if (byte === LESS && bytes[i + 1] === LESS) i += 2;
    else if (byte === LESS) i = after(MORE, bytes, i);
    else if (byte === PERCENT) {
      while (i < bytes.length && bytes[i] !== 10 && bytes[i] !== 13) i++;
    } else if (KINDS[byte] === DELIMITER)
      i++; // The brackets of lists.
    else {
      const end = endOfWord(bytes, i);
      const word = textOf(bytes.subarray(i, end));
      i = end;
      if (/^[-+.\d]/.test(word)) {
        // Some programs write -6 as "--6".
        operands.push(parseFloat(word.replace(/^[-+](?=[-+])/, '')) || 0);
        continue;
      }
      yield { operator: word, operands };
      if (word === 'ID') i = endOfPicture(bytes, i, operands);
      operands = [];
    }
  }
}

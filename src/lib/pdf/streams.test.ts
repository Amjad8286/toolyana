import { deflateSync } from 'node:zlib';
import { PDFContext, type PDFRawStream } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { decoded } from './streams';

const context = PDFContext.create();
const make = (data: Uint8Array, entries: Record<string, unknown>): PDFRawStream =>
  context.stream(data, entries as Parameters<PDFContext['stream']>[1]);
const flate = (data: Uint8Array, parms?: Record<string, unknown>) =>
  make(deflateSync(data), { Filter: 'FlateDecode', ...(parms && { DecodeParms: parms }) });

/** Five rows of four colours, with values that wrap round when they are added. */
const WIDTH = 4;
const COLOURS = 3;
const ROW = WIDTH * COLOURS;
const plain = Uint8Array.from({ length: ROW * 5 }, (_, i) => (i * 37 + (i % 7) * 90) & 255);

/** Prepares each row in a different way, as a PNG encoder may: none, left, up, average, Paeth. */
function asPng(data: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let row = 0; row < data.length / ROW; row++) {
    out.push(row % 5);
    for (let x = 0; x < ROW; x++) {
      const i = row * ROW + x;
      const left = x >= COLOURS ? data[i - COLOURS]! : 0;
      const up = row > 0 ? data[i - ROW]! : 0;
      const corner = row > 0 && x >= COLOURS ? data[i - ROW - COLOURS]! : 0;
      const guess = left + up - corner;
      const [a, b, c] = [left, up, corner].map((v) => Math.abs(guess - v)) as [
        number,
        number,
        number,
      ];
      const nearest = a <= b && a <= c ? left : b <= c ? up : corner;
      out.push((data[i]! - [0, left, up, (left + up) >> 1, nearest][row % 5]!) & 255);
    }
  }
  return Uint8Array.from(out);
}

describe('decoded', () => {
  it('unpacks streams with one filter, several or none', () => {
    expect(decoded(make(plain, {}))).toEqual(plain);
    expect(decoded(flate(plain))).toEqual(plain);
    const hex = new TextEncoder().encode(`${deflateSync(plain).toString('hex')}>`);
    expect(decoded(make(hex, { Filter: ['ASCIIHexDecode', 'FlateDecode'] }))).toEqual(plain);
  });

  it('undoes the ways PNG prepares rows', () => {
    const parms = { Predictor: 15, Colors: COLOURS, Columns: WIDTH };
    expect(decoded(flate(asPng(plain), parms))).toEqual(plain);
    const list = make(deflateSync(asPng(plain)), {
      Filter: ['FlateDecode'],
      DecodeParms: [{ ...parms, Predictor: 12, BitsPerComponent: 8 }],
    });
    expect(decoded(list)).toEqual(plain);
    // The last row is cut short.
    expect(decoded(flate(asPng(plain).subarray(0, -5), parms))).toEqual(plain.subarray(0, -5));
  });

  it('undoes the way TIFF prepares rows', () => {
    const differences = plain.map((v, i) => (i % ROW < COLOURS ? v : v - plain[i - COLOURS]!));
    const parms = { Predictor: 2, Colors: COLOURS, Columns: WIDTH };
    expect(decoded(flate(differences, parms))).toEqual(plain);
    // Smaller steps than a byte are all but unknown, so they aren't guessed at.
    expect(decoded(flate(differences, { ...parms, BitsPerComponent: 4 }))).toBeNull();
  });

  it('says so when it can’t', () => {
    expect(decoded(make(plain, { Filter: 'DCTDecode' }))).toBeNull();
    expect(decoded(make(plain, { Filter: 'NoSuchDecode' }))).toBeNull();
    expect(decoded(flate(plain, { Predictor: 99 }))).toBeNull();
    expect(decoded(flate(plain, { Predictor: 2, Columns: 0 }))).toBeNull();
    // Rows prepared before the first of two layers of packing. The second takes any data.
    const packed = new Uint8Array(ROW * 6).fill(128);
    packed.set([plain.length - 1, ...plain]);
    const twice = make(deflateSync(asPng(packed)), {
      Filter: ['FlateDecode', 'RunLengthDecode'],
      DecodeParms: [{ Predictor: 15, Colors: COLOURS, Columns: WIDTH }, null],
    });
    expect(decoded(twice)).toBeNull();
    // A row that starts with a number no PNG has.
    expect(decoded(flate(Uint8Array.of(9, 1, 2, 3), { Predictor: 15, Columns: 3 }))).toBeNull();
  });
});

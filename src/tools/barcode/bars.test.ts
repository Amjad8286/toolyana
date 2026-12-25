import { describe, expect, it } from 'vitest';
import { encodeBars } from './bars';

/** The bars as 1s and the spaces as 0s, one for each narrow bar's width. */
const pattern = (widths: number[]) =>
  widths.map((width, i) => (i % 2 === 0 ? '1' : '0').repeat(width)).join('');

describe('encodeBars', () => {
  it('draws the EAN-13 that the standard shows for 5 901234 123457', () => {
    expect(pattern(encodeBars('ean13', '5901234123457'))).toBe(
      '101' +
        '000101101001110110011001001101111010011101' +
        '01010' +
        '110011011011001000010101110010011101000100' +
        '101',
    );
  });

  it('draws UPC-A, EAN-8 and ITF-14 as the standard does', () => {
    expect(pattern(encodeBars('upca', '036000291452'))).toBe(
      '101' +
        '000110101111010101111000110100011010001101' +
        '01010' +
        '110110011101001100110101110010011101101100' +
        '101',
    );
    expect(pattern(encodeBars('ean8', '96385074'))).toBe(
      '101' + '0001011010111101111010110111' + '01010' + '1001110111001010001001011100' + '101',
    );
    // Narrow is 1 and wide 2.5: start, then 15 40 01 41 28 87 63 in pairs, and stop.
    const widths = encodeBars('itf14', '15400141288763');
    expect(widths.slice(0, 4)).toEqual([1, 1, 1, 1]);
    expect(widths.slice(4, 14)).toEqual([2.5, 2.5, 1, 1, 1, 2.5, 1, 1, 2.5, 1]);
    expect(widths.slice(-3)).toEqual([2.5, 1, 1]);
    expect(widths.reduce((a, b) => a + b)).toBe(120.5);
  });

  it('says why it refuses', () => {
    expect(() => encodeBars('gs1-128', '(17)271332')).toThrow('GS1badMonth: AI 17: Invalid month');
    expect(() => encodeBars('gs1-128', 'hello')).toThrow('GS1aiMissingOpenParen');
  });

  it('asks for the codes that go together only when told to', () => {
    expect(encodeBars('gs1-128', '(10)ABC')).not.toHaveLength(0);
    expect(() => encodeBars('gs1-128', '(10)ABC', true)).toThrow('GS1missingAIs');
  });
});

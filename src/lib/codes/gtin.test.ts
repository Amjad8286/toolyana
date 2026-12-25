import { describe, expect, it } from 'vitest';
import { checkDigit, isOwnNumber, isValidGtin } from './gtin';

describe('checkDigit', () => {
  // The worked example of the GS1 General Specifications, section 7.9, and numbers on real products.
  it.each([
    ['629104150021', '3'],
    ['590123412345', '7'],
    ['950600013435', '2'],
    ['03600029145', '2'],
    ['9638507', '4'],
    ['1540014128876', '3'],
    ['10614141234567890', '8'],
    ['978316148410', '0'],
  ])('of %s is %s', (digits, last) => {
    expect(checkDigit(digits)).toBe(last);
  });
});

describe('isValidGtin', () => {
  it('goes by the last digit', () => {
    expect(isValidGtin('5901234123457')).toBe(true);
    expect(isValidGtin('5901234123456')).toBe(false);
    expect(isValidGtin('036000291452')).toBe(true);
    expect(isValidGtin('96385074')).toBe(true);
  });

  it('takes digits only', () => {
    expect(isValidGtin('')).toBe(false);
    // Nothing stands before its last digit.
    expect(isValidGtin('0')).toBe(false);
    expect(isValidGtin('59012341234 7')).toBe(false);
  });
});

describe('isOwnNumber', () => {
  it.each([
    ['00200000000004', 'an EAN-13 from 02'],
    ['00400000000008', 'an EAN-13 from 04, or a UPC-A from 4'],
    ['02000000000008', 'an EAN-13 from 20'],
    ['02912345678909', 'an EAN-13 from 29'],
    ['00000020000004', 'an EAN-8 from 2'],
    ['00000001234565', 'an EAN-8 from 0'],
  ])('is true for %s, %s', (gtin) => expect(isOwnNumber(gtin)).toBe(true));

  it.each([
    ['09506000134352', 'an EAN-13'],
    ['00036000291452', 'a UPC-A'],
    ['00300000000006', 'a UPC-A from 3'],
    ['00000096385074', 'an EAN-8'],
    ['19506000134359', 'a carton'],
  ])('is false for %s, %s', (gtin) => expect(isOwnNumber(gtin)).toBe(false));
});

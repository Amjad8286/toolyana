import { describe, expect, it } from 'vitest';
import { readGs1 } from './gs1';

const data = (typed: string) => {
  const read = readGs1(typed);
  return read.status === 'ok' ? read.data : read;
};
const invalid = (typed: string) => {
  const read = readGs1(typed);
  if (read.status !== 'invalid') throw new Error(`${typed} was taken as ${JSON.stringify(read)}`);
  return read;
};

describe('readGs1', () => {
  it('takes codes in brackets, each with its value', () => {
    expect(readGs1('(01)09506000134352(21)7(10)ABC-12/3')).toEqual({
      status: 'ok',
      data: '(01)09506000134352(21)7(10)ABC-12/3',
      notes: [],
      fixes: [],
    });
    expect(readGs1('  ')).toEqual({ status: 'empty' });
  });

  it('leaves out the spaces people put around the parts, and inside numbers', () => {
    expect(data(' (01) 0 9506000 13435 2 (10) ABC ')).toBe('(01)09506000134352(10)ABC');
    expect(data('( 01 )09506000134352')).toBe('(01)09506000134352');
  });

  it('writes a shorter product number with 14 digits', () => {
    expect(readGs1('(01)9506000134352(10)ABC')).toMatchObject({
      data: '(01)09506000134352(10)ABC',
      notes: ['The product number has a 0 in front, because it needs 14 digits here.'],
    });
    expect(readGs1('(02)036000291452(37)10(00)395060001343520018')).toMatchObject({
      data: '(02)00036000291452(37)10(00)395060001343520018',
    });
  });

  it('offers the right check digit, or the missing one', () => {
    expect(invalid('(01)09506000134351(10)ABC')).toEqual({
      status: 'invalid',
      error: 'The last digit of the product number, (01), should be 2, not 1.',
      fixes: [{ label: 'Change it to 2', typed: '(01)09506000134352(10)ABC' }],
    });
    expect(invalid('(00)395060001343520010').fixes).toEqual([
      { label: 'Change it to 8', typed: '(00)395060001343520018' },
    ]);
    expect(invalid('(01)1950600013435')).toEqual({
      status: 'invalid',
      error: 'The product number, (01), takes 14 digits. This has 13.',
      fixes: [{ label: 'Add the last digit, 9', typed: '(01)19506000134359' }],
    });
    expect(invalid('(00)39506000134352001').fixes).toEqual([
      { label: 'Add the last digit, 8', typed: '(00)395060001343520018' },
    ]);
  });

  it('doesn’t take the start of a product number for a short one', () => {
    // The 7 happens to be the right check digit after a 1.
    expect(invalid('(01)17').error).toBe('The product number, (01), takes 14 digits. This has 2.');
  });

  it('explains dates', () => {
    const error = 'The expiry date, (17), takes a date as YYMMDD: 271231 for 31 December 2027.';
    for (const typed of ['(17)2712', '(17)271301', '(17)270231', '(17)Dec 2027'])
      expect(invalid(typed).error, typed).toBe(error);
    expect(invalid('(17)20271231(10)A')).toEqual({
      status: 'invalid',
      error,
      fixes: [{ label: 'Change it to 271231', typed: '(17)271231(10)A' }],
    });
    expect(invalid('(17)2027-12-31').fixes).toEqual([
      { label: 'Change it to 271231', typed: '(17)271231' },
    ]);
    // Without a day, the standard asks for two zeros.
    expect(data('(17)271200')).toBe('(17)271200');
  });

  it('writes dates out, as one with the day first can be a date too', () => {
    expect(readGs1('(01)09506000134352(17)311227(11)260500')).toMatchObject({
      notes: ['Expiry date: 27 December 2031.', 'Production date: May 2026.'],
    });
  });

  it('explains weights and counts', () => {
    expect(invalid('(01)09506000134352(3103)1.25').error).toBe(
      'The weight in kg, (3103), takes 6 digits, the last 3 after the point: 001250 for 1.25 kg.',
    );
    expect(data('(01)09506000134352(3103)001250')).toBe('(01)09506000134352(3103)001250');
    expect(invalid('(37)ten').error).toBe('The count, (37), takes up to 8 digits.');
  });

  it('names a character that a batch or a serial number can’t have', () => {
    expect(invalid('(10)ABC 12').error).toBe(
      'The batch, (10), can’t have a space. GS1 allows letters without accents, digits and signs such as - / and a point.',
    );
    expect(invalid('(21)Ü7').error).toMatch(/^The serial number, \(21\), can’t have “Ü”/);
    // Nothing there yet, as after a press on the button that adds a code.
    expect(invalid('(10)').error).toBe('The batch, (10), takes 1 to 20 characters.');
    expect(invalid('(01)').error).toBe('The product number, (01), takes 14 digits.');
    expect(invalid(`(10)${'A'.repeat(21)}`).error).toMatch(/This has 21\.$/);
  });

  it('knows which codes there are, and which go together', () => {
    expect(invalid('(1234)5').error).toBe('GS1 has no code (1234).');
    expect(invalid('(10)AB(C)D').error).toBe(
      'Brackets are only for GS1’s codes, such as (10). This has (C).',
    );
    expect(invalid('(01)09506000134352(37)5').error).toBe(
      '(01) and (37) can’t be in the same barcode.',
    );
    expect(invalid('(10)A(10)B').error).toBe('(10) is there twice, with different values.');
    expect(invalid('(421)ABC123').error).toBe('GS1 doesn’t allow “ABC123” after (421).');
    expect(invalid('(410)9506000134351').error).toBe(
      'The last digit after (410) should be 2, not 1.',
    );
  });

  it('starts with a code in brackets', () => {
    const start =
      'Start each part with its code in brackets, such as (01) for the product number or (10) for the batch.';
    expect(invalid('ABC123')).toEqual({ status: 'invalid', error: start, fixes: [] });
    expect(invalid('GTIN (01)09506000134352').error).toBe(start);
    expect(invalid('9506000134352')).toEqual({
      status: 'invalid',
      error: start,
      fixes: [{ label: 'It is a product number: put (01) in front', typed: '(01)09506000134352' }],
    });
    expect(invalid('395060001343520018').fixes).toEqual([
      { label: 'It is a pallet number: put (00) in front', typed: '(00)395060001343520018' },
    ]);
  });

  it('asks for the code that belongs beside another, but doesn’t insist', () => {
    // It may be in a second barcode on the same label.
    expect(readGs1('(10)ABC')).toEqual({
      status: 'ok',
      data: '(10)ABC',
      notes: [
        '(10) goes with another code, such as (01). Add it here, or as a second barcode on the same label.',
      ],
      fixes: [],
    });
    expect(readGs1('(02)09506000134352(37)10')).toMatchObject({
      status: 'ok',
      notes: [expect.stringMatching(/^\(37\) goes with another code, such as \(00\) and \(02\)\./)],
    });
    expect(readGs1('(8020)ABC')).toMatchObject({
      status: 'ok',
      notes: [expect.stringMatching(/^\(8020\) goes with another code, such as \(415\)\./)],
    });
  });

  it('holds 48 characters at most, with the codes and what separates them', () => {
    // (01) + 14, (10) + 20 and (21) + 7 are 16 + 22 + 9 = 47, and a separator after the batch.
    const batch = '(01)09506000134352(10)ABCDEFGHIJKLMNOPQRST';
    expect(data(`${batch}(21)1234567`)).toBe(`${batch}(21)1234567`);
    expect(invalid(`${batch}(21)12345678`).error).toBe(
      'GS1-128 holds up to 48 characters, with the codes in brackets. This has 49. Split it into two barcodes.',
    );
  });
});

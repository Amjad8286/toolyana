import { describe, expect, it } from 'vitest';
import { readContent } from './content';
import { EMPTY, type Fields } from './fields';

const read = (fields: Partial<Fields['product']>) =>
  readContent('product', { ...EMPTY, product: { ...EMPTY.product, ...fields } });
const BASE = { gtin: '9506000134352', site: 'id.example.com' };

describe('a product code (GS1 Digital Link)', () => {
  it('is a web address with the product number, always 14 digits', () => {
    const content = read(BASE);
    expect(content).toEqual({
      status: 'ok',
      text: 'https://id.example.com/01/09506000134352',
      says: 'Opens https://id.example.com/01/09506000134352',
      name: 'qr-09506000134352',
      notes: [],
    });
    expect(read({ ...BASE, gtin: '0 36000 29145 2' })).toMatchObject({
      text: 'https://id.example.com/01/00036000291452',
    });
    expect(read({ ...BASE, gtin: '9638-5074' })).toMatchObject({
      text: 'https://id.example.com/01/00000096385074',
    });
  });

  it('has the batch, the serial number and the date in the order of the standard', () => {
    // The example of GS1's quick start guide, with signs that have to be encoded.
    const content = read({ ...BASE, batch: "A'C", serial: '12/3(4)', expiry: '2027-12-31' });
    expect(content).toMatchObject({
      text: 'https://id.example.com/01/09506000134352/10/A%27C/21/12%2F3%284%29?17=271231',
    });
  });

  it('keeps a path in the web address', () => {
    expect(read({ ...BASE, site: 'http://example.com/p/' })).toMatchObject({
      text: 'http://example.com/p/01/09506000134352',
    });
  });

  it('checks the number', () => {
    expect(read({ ...BASE, gtin: '9506000134350' })).toEqual({
      status: 'invalid',
      errors: { gtin: 'The last digit doesn’t fit the rest: it should be 2. Check the number.' },
    });
    expect(read({ ...BASE, gtin: '95060001343' })).toMatchObject({
      errors: { gtin: 'A product number has 8, 12, 13 or 14 digits. This has 11.' },
    });
    expect(read({ ...BASE, gtin: 'ABC' })).toMatchObject({
      errors: { gtin: 'A product number has digits only.' },
    });
    expect(read({ site: 'example.com' })).toMatchObject({
      errors: { gtin: 'Enter the product number, with its last digit.' },
    });
  });

  it('checks the rest', () => {
    expect(read({ ...BASE, site: '' })).toMatchObject({
      errors: { site: 'Enter your web address, such as id.example.com.' },
    });
    for (const site of ['hello', 'mailto:a@example.com', 'example.com/?a=1', 'example.com/#a'])
      expect(read({ ...BASE, site }), site).toMatchObject({
        errors: { site: 'Enter a web address without ? or #, such as id.example.com.' },
      });
    expect(read({ ...BASE, batch: 'A B', serial: 'é' })).toMatchObject({
      errors: {
        batch: 'Use letters without accents, digits and signs such as - / . and no spaces.',
        serial: 'Use letters without accents, digits and signs such as - / . and no spaces.',
      },
    });
    expect(read({ ...BASE, batch: 'x'.repeat(21) })).toMatchObject({
      errors: { batch: 'At most 20 characters. This has 21.' },
    });
  });

  it('warns about numbers that only work inside one shop', () => {
    const note =
      'Numbers like this are only for use inside one company or country. GS1 doesn’t allow them in QR codes.';
    // 20 to 29 in front, a UPC-A that starts with 2 or 4, and a short number that starts with 0 or 2.
    for (const gtin of ['2012345678903', '212345678909', '412345678903', '20123451', '01234565'])
      expect(read({ ...BASE, gtin }), gtin).toMatchObject({ notes: [note] });
    for (const gtin of ['3012345678902', '96385074', '10012345678902'])
      expect(read({ ...BASE, gtin }), gtin).toMatchObject({ notes: [] });
  });
});

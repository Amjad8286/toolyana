import { describe, expect, it, vi } from 'vitest';
import { barcodeDrawing } from './draw';
import { readGs1 } from './gs1';
import { KIND_ORDER, KINDS, usualSize, type Kind } from './kinds';
import {
  MAX_LIST,
  fileName,
  listNotes,
  readCode,
  readList,
  sizeFrom,
  sizeNote,
  sizeText,
  spoken,
  tooWide,
} from './logic';

vi.mock('./gs1', async (original) => {
  const { readGs1 } = await original<typeof import('./gs1')>();
  return { readGs1: vi.fn(readGs1) };
});

/** The finished code, or null. */
const data = (kind: Kind, typed: string) => {
  const read = readCode(kind, typed);
  return read.status === 'ok' ? read.data : null;
};
const invalid = (kind: Kind, typed: string) => {
  const read = readCode(kind, typed);
  if (read.status !== 'invalid') throw new Error(`${typed} was taken as ${read.status}`);
  return read;
};

describe('the examples', () => {
  it('are whole and valid', () => {
    for (const kind of KIND_ORDER) {
      const { example } = KINDS[kind];
      expect(readCode(kind, example), kind).toMatchObject({ status: 'ok', data: example });
      expect(readCode(kind, example), kind).not.toHaveProperty('added');
    }
  });
});

describe('a number', () => {
  it('is nothing until something is typed', () => {
    expect(readCode('ean13', ' ')).toEqual({ status: 'empty' });
    expect(readCode('ean13', ' - ')).toEqual({ status: 'empty' });
  });

  it('gets its check digit when that is missing', () => {
    expect(readCode('ean13', '950600013435')).toMatchObject({ data: '9506000134352', added: '2' });
    expect(readCode('upca', '03600029145')).toMatchObject({ data: '036000291452', added: '2' });
    expect(readCode('ean8', '9638507')).toMatchObject({ data: '96385074', added: '4' });
    expect(readCode('itf14', '1950600013435')).toMatchObject({
      data: '19506000134359',
      added: '9',
    });
  });

  it('is taken as it is when it is whole', () => {
    expect(readCode('ean13', '9506000134352')).toEqual({
      status: 'ok',
      data: '9506000134352',
      notes: [],
      fixes: [],
    });
  });

  it('may have spaces and hyphens, as in an ISBN', () => {
    expect(data('ean13', '978-0-306-40615-7')).toBe('9780306406157');
    expect(data('ean13', '9 506000 134352')).toBe('9506000134352');
    expect(data('ean13', '9506000\u00a0134352\t')).toBe('9506000134352');
    expect(data('ean13', '978\u20110\u2013306\u201340615\u20137')).toBe('9780306406157');
  });

  it('is the same number with zeros in front, as databases store it', () => {
    expect(data('ean13', '09506000134352')).toBe('9506000134352');
    expect(data('upca', '0036000291452')).toBe('036000291452');
    expect(data('upca', '00036000291452')).toBe('036000291452');
    expect(data('ean8', '00000096385074')).toBe('96385074');
  });

  it('is refused with a wrong check digit, and the right one is a tap away', () => {
    const { error, fixes } = invalid('ean13', '9506000134351');
    expect(error).toMatch(/^The last digit should be 2, not 1\./);
    expect(fixes).toEqual([{ label: 'Change it to 2', typed: '9506000134352' }]);
  });

  it('is refused at another length', () => {
    expect(invalid('ean13', '95060001').error).toBe(
      'EAN-13 has 13 digits, or 12 without the last one. This has 8.',
    );
    expect(invalid('ean8', '123').error).toBe(
      'EAN-8 has 8 digits, or 7 without the last one. This has 3.',
    );
    // The two small digits beside the bars are easily missed.
    expect(invalid('upca', '3600029145').error).toMatch(/This has 10\. .*small digits/);
  });

  it('that is another type gets a button for that type', () => {
    expect(invalid('ean13', '96385074').fixes).toEqual([
      { label: 'Switch to EAN-8', kind: 'ean8' },
    ]);
    expect(invalid('ean13', '19506000134359').fixes).toEqual([
      { label: 'Switch to ITF-14', kind: 'itf14' },
    ]);
    expect(invalid('upca', '9506000134352').fixes).toEqual([
      { label: 'Switch to EAN-13', kind: 'ean13' },
    ]);
    // Not when a digit is wrong as well.
    expect(invalid('upca', '9506000134351').fixes).toEqual([]);
  });

  it('of 12 digits can be a UPC-A or an EAN-13 without its end, so the page asks', () => {
    const { error, fixes } = invalid('ean13', '036000291452');
    expect(error).toBe('These 12 digits are a whole UPC-A number.');
    expect(fixes).toEqual([
      { label: 'Switch to UPC-A', kind: 'upca' },
      { label: 'Add a last digit, 2', typed: '0360002914522' },
    ]);
    expect(data('ean13', '0360002914522')).toBe('0360002914522');
  });

  it('of a product can’t be a carton’s without a choice', () => {
    const { error, fixes } = invalid('itf14', '9506000134352');
    expect(error).toBe('These 13 digits are a whole EAN-13 number.');
    expect(fixes).toEqual([
      { label: 'It is the carton’s: put 0 in front', typed: '09506000134352' },
      { label: 'It is the product’s: make 19506000134359', typed: '19506000134359' },
    ]);
    expect(invalid('itf14', '036000291452').fixes).toEqual([
      { label: 'It is the carton’s: put 00 in front', typed: '00036000291452' },
      { label: 'It is the product’s: make 10036000291459', typed: '10036000291459' },
    ]);
    for (const { typed } of [...fixes, ...invalid('itf14', '036000291452').fixes])
      expect(data('itf14', typed!)).toBe(typed);
  });

  it('with letters is for Code 128', () => {
    expect(invalid('ean13', 'SHIRT-42')).toEqual({
      status: 'invalid',
      error: 'EAN-13 holds digits only.',
      fixes: [{ label: 'Switch to Code 128', kind: 'code128' }],
    });
    expect(invalid('itf14', '(01)09506000134352').fixes).toEqual([
      { label: 'Switch to GS1-128', kind: 'gs1-128' },
    ]);
    // Code 128 can't hold these either.
    expect(invalid('ean13', 'दुकान').fixes).toEqual([]);
  });

  it('that a spreadsheet has shortened can’t be saved', () => {
    for (const typed of ['9.506E+12', '9.50600013435E+12', '9,506E+12', '9E+12'])
      expect(invalid('ean13', typed).error, typed).toMatch(/^A spreadsheet has shortened/);
  });

  it('for use inside one company or country comes with a warning', () => {
    const notes = (kind: Kind, typed: string) => {
      const read = readCode(kind, typed);
      return read.status === 'ok' ? read.notes : [];
    };
    for (const [kind, typed] of [
      ['ean13', '200000000001'],
      ['ean13', '040000000001'],
      ['upca', '20000000001'],
      ['ean8', '0123456'],
    ] as const)
      expect(notes(kind, typed), typed).toEqual([
        'Numbers that start like this are only for use inside one company or country. Elsewhere they can stand for something else.',
      ]);
    expect(notes('ean13', '9506000134352')).toEqual([]);
    expect(notes('upca', '036000291452')).toEqual([]);
  });
});

describe('Code 128', () => {
  it('holds plain letters, digits and signs as they are typed', () => {
    expect(data('code128', ' Box 12/B ~ #7 ')).toBe('Box 12/B ~ #7');
  });

  it('says which character it can’t hold', () => {
    expect(invalid('code128', 'Café').error).toBe(
      'Code 128 can’t hold “é”. It takes letters without accents, digits and common signs.',
    );
    // A phone writes these by itself.
    expect(invalid('code128', '5” x 7”').error).toMatch(/can’t hold “””/);
    expect(invalid('code128', 'A\tB').error).toMatch(/can’t hold a tab/);
    expect(invalid('code128', '🎉').error).toMatch(/“🎉”/);
  });

  it('stops where it would be too wide to scan', () => {
    expect(data('code128', 'x'.repeat(80))).toHaveLength(80);
    expect(invalid('code128', 'x'.repeat(81)).error).toMatch(/up to 80 characters.*This has 81/);
  });

  it('points to GS1-128 when the text looks like one', () => {
    const read = readCode('code128', '(01)09506000134352');
    expect(read).toMatchObject({
      status: 'ok',
      data: '(01)09506000134352',
      fixes: [{ label: 'This looks like GS1-128: switch to it', kind: 'gs1-128' }],
    });
    expect(readCode('code128', '(12) boxes')).toMatchObject({ status: 'ok', fixes: [] });
  });
});

describe('a list', () => {
  it('has one code on each line, from Windows or a spreadsheet too', () => {
    // The second line ends with an empty column.
    const list = readList('ean13', '9506000134352\r\n\r\n 950600013436\t\r\n978-0-306-40615-7\r\n');
    expect(list).toEqual({
      codes: ['9506000134352', '9506000134369', '9780306406157'],
      problems: [],
      repeats: 0,
      added: 1,
      padded: 0,
      over: 0,
    });
  });

  it('leaves out repeats and lines with a problem, and says which', () => {
    const list = readList(
      'ean13',
      'GTIN\n9506000134352\n950600013435\n9506000134351\n9506000134352\tBlue shirt',
    );
    expect(list.codes).toEqual(['9506000134352']);
    expect(list.repeats).toBe(1);
    expect(list.problems).toEqual([
      { line: 1, typed: 'GTIN', error: 'EAN-13 holds digits only.' },
      {
        line: 4,
        typed: '9506000134351',
        error: expect.stringMatching(/^The last digit should be 2, not 1/),
      },
      {
        line: 5,
        typed: '9506000134352\tBlue shirt',
        error: 'This line has more than one column. Paste only the one with the codes.',
      },
    ]);
  });

  it('tells UPC-A numbers from EAN-13 numbers without their last digit', () => {
    // Every number is a whole UPC-A: the same bars, with a 0 in front.
    expect(readList('ean13', '036000291452\n614141007349\n9506000134352')).toMatchObject({
      codes: ['0036000291452', '0614141007349', '9506000134352'],
      added: 0,
      padded: 2,
      problems: [],
    });
    // One in ten is by chance. The others show that the last digit is missing.
    expect(readList('ean13', '036000291452\n950600013435')).toMatchObject({
      codes: ['0360002914522', '9506000134352'],
      added: 2,
      padded: 0,
    });
  });

  it('puts zeros in front of the numbers that cartons have themselves', () => {
    expect(readList('itf14', '9506000134352\n19506000134359\n036000291452')).toMatchObject({
      codes: ['09506000134352', '19506000134359', '00036000291452'],
      padded: 2,
      problems: [],
    });
    expect(readList('itf14', '1950600013435\n9506000134352')).toMatchObject({
      codes: ['19506000134359', '95060001343528'],
      added: 2,
    });
  });

  it('works for texts too, where capitals make a difference', () => {
    expect(readList('code128', 'Box 1\nbox 1\nBox 1\nCafé').codes).toEqual(['Box 1', 'box 1']);
    expect(readList('gs1-128', '(10)ABC\n(10)ABD').codes).toEqual(['(10)ABC', '(10)ABD']);
  });

  it('stops at the limit', () => {
    const lines = Array.from({ length: MAX_LIST + 20 }, (_, i) => `BOX-${i}`);
    const list = readList('code128', lines.join('\n'));
    expect(list.codes).toHaveLength(MAX_LIST);
    expect(list.codes.at(-1)).toBe(`BOX-${MAX_LIST - 1}`);
    expect(list.over).toBe(20);
  });

  it('is read line by line, and after an edit only where it changed', () => {
    const lines = ['(10)A', '(10)B', '(10)C'];
    readList('gs1-128', lines.join('\n'));
    vi.mocked(readGs1).mockClear();
    lines[1] = '(10)B2';
    expect(readList('gs1-128', lines.join('\n')).codes).toEqual(['(10)A', '(10)B2', '(10)C']);
    expect(readGs1).toHaveBeenCalledTimes(1);
    // The same line can mean something else for another kind.
    expect(readList('code128', '(10)A').codes).toEqual(['(10)A']);
    expect(readList('ean13', '(10)A').codes).toEqual([]);
  });

  it('is nothing without a code', () => {
    expect(readList('ean13', ' \n\n')).toMatchObject({ codes: [], problems: [] });
  });
});

describe('listNotes', () => {
  const list = { codes: ['a'], problems: [], repeats: 0, added: 0, padded: 0, over: 0 };

  it('is empty when the list went in as it was', () => {
    expect(listNotes('ean13', list)).toEqual([]);
  });

  it('says what was added and what was left out', () => {
    expect(listNotes('ean13', { ...list, added: 1, padded: 1, repeats: 1, over: 1 })).toEqual([
      '1 number was missing its last digit. The page worked it out.',
      '1 shorter number got zeros in front to make 13 digits. It is still the same number.',
      '1 repeat is left out.',
      'A list can have 1,000 barcodes. The last one is left out.',
    ]);
    expect(
      listNotes('itf14', { ...list, added: 1000, padded: 2, repeats: 1200, over: 1500 }),
    ).toEqual([
      '1,000 numbers were missing their last digit. The page worked them out.',
      '2 shorter numbers got zeros in front to make 14 digits. They are still the same numbers.',
      '1,200 repeats are left out.',
      'A list can have 1,000 barcodes. The last 1,500 are left out.',
    ]);
  });
});

describe('sizeFrom', () => {
  it('is the standard one until something is chosen', () => {
    expect(sizeFrom('ean13', {})).toEqual({
      size: { bar: 0.33, height: 22.85, text: true },
      error: null,
    });
    expect(sizeFrom('code128', {}).size).toEqual({ bar: 0.25, height: 15, text: true });
  });

  it('has a height that follows the width until one is chosen', () => {
    expect(sizeFrom('ean13', { bar: 0.66 }).size.height).toBeCloseTo(45.7, 10);
    expect(sizeFrom('ean13', { bar: 0.66, height: 20 }).size).toMatchObject({
      bar: 0.66,
      height: 20,
    });
    expect(sizeFrom('itf14', { bar: 1.016 }).size.height).toBe(31.75);
    // An empty field, as on the way to another number.
    expect(sizeFrom('ean13', { height: '' })).toMatchObject({
      size: { height: 22.85 },
      error: null,
    });
  });

  it('stays within what makes sense, and says so', () => {
    expect(sizeFrom('ean13', { height: 2 })).toMatchObject({
      size: { height: 5 },
      error: 'The bars can be 5 to 150 mm high. This is drawn with 5.',
    });
    expect(sizeFrom('ean13', { height: 1500 })).toMatchObject({
      size: { height: 150 },
      error: 'The bars can be 5 to 150 mm high. This is drawn with 150.',
    });
    expect(sizeFrom('ean13', { height: 150 }).error).toBeNull();
    expect(sizeFrom('ean13', { height: 5 }).error).toBeNull();
  });

  it('can leave out the number', () => {
    expect(sizeFrom('ean13', { text: false }).size.text).toBe(false);
  });
});

describe('spoken', () => {
  it('has the digits one by one, not as one huge number', () => {
    expect(spoken('96385074')).toBe('9 6 3 8 5 0 7 4');
    expect(spoken('(10)AB-12')).toBe('(1 0)AB-1 2');
  });
});

describe('the size', () => {
  const drawn = (kind: Kind, data: string) => {
    const size = usualSize(kind);
    return [barcodeDrawing(kind, data, { ...size, text: true }), size.bar] as const;
  };

  it('is the whole of it, in millimetres and inches', () => {
    // The size that the standard gives for 100%.
    expect(sizeText(...drawn('ean13', '9506000134352'))).toBe('37.3 × 25.9 mm (1.47 × 1.02 in)');
  });

  it('has a limit for GS1-128', () => {
    expect(tooWide('gs1-128', ...drawn('gs1-128', '(01)09506000134352(10)ABC'))).toBeNull();
    // 33 characters of 11 narrow bars, an end of 13 and margins of 20: 396 of 0.495 mm.
    const long = drawn('gs1-128', '(01)09506000134352(10)ABCDEFGHIJKLMNOPQRST');
    expect(tooWide('gs1-128', ...long)).toBe(
      'This is 196 mm wide, and GS1 allows 165.1 mm at most. Split it into two barcodes.',
    );
    expect(tooWide('code128', ...long)).toBeNull();
  });
});

describe('sizeNote', () => {
  it('has nothing to say about the usual sizes', () => {
    for (const kind of KIND_ORDER) {
      const { least, usual, most } = KINDS[kind].bar;
      const carton = kind === 'itf14' || kind === 'gs1-128';
      for (const bar of [...(carton ? [] : [least]), usual, most])
        expect(sizeNote(kind, usualSize(kind, bar)), `${kind} ${bar}`).toBeNull();
    }
  });

  it('says when the smaller sizes of cartons are allowed', () => {
    const note = expect.stringMatching(
      /^GS1 asks for bars at least 0\.495 mm wide and 31\.75 mm high/,
    );
    expect(sizeNote('gs1-128', { bar: 0.25, height: 31.75 })).toEqual(note);
    expect(sizeNote('itf14', { bar: 0.495, height: 20 })).toEqual(note);
  });

  it('gives the standard height for a product’s barcode', () => {
    expect(sizeNote('ean13', { bar: 0.33, height: 22 })).toBe(
      'At this width the standard height is 22.9 mm. Lower bars are harder to scan.',
    );
    expect(sizeNote('ean8', { bar: 0.264, height: 10 })).toMatch(/standard height is 14\.6 mm/);
    expect(sizeNote('code128', { bar: 0.19, height: 5 })).toBeNull();
    // The standard's 18.28 mm may be entered as 18.2.
    expect(sizeNote('ean13', { bar: 0.264, height: 18.2 })).toBeNull();
    expect(sizeNote('ean13', { bar: 0.264, height: 18.1 })).toMatch(/standard height is 18\.3 mm/);
  });
});

describe('fileName', () => {
  it('is the code itself, as far as that can be a file’s name', () => {
    expect(fileName('9506000134352')).toBe('9506000134352');
    expect(fileName('(01)09506000134352(10)A/B')).toBe('(01)09506000134352(10)A-B');
    expect(fileName('Box 1.5')).toBe('Box 1.5');
    expect(fileName('...')).toBe('barcode');
  });
});

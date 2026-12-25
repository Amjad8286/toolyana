import { describe, expect, it } from 'vitest';
import { operations } from './content';

const read = (text: string) =>
  [...operations(Buffer.from(text, 'latin1'))].map(({ operator, operands }) => [
    operator,
    ...operands,
  ]);

describe('operations', () => {
  it('gives each instruction with its numbers and names', () => {
    expect(read('q 200 0 0 100 50 60 cm /Im1 Do Q')).toEqual([
      ['q'],
      ['cm', 200, 0, 0, 100, 50, 60],
      ['Do', 'Im1'],
      ['Q'],
    ]);
  });

  it('reads numbers in every way they are written', () => {
    expect(read('-.5 +3 4. .25 --6 0.0001 -0 cm')).toEqual([
      ['cm', -0.5, 3, 4, 0.25, -6, 0.0001, 0],
    ]);
    // Without a space where none is needed.
    expect(read('1 0 0 1 0 0 cm/A Do[1 2]0 d')).toEqual([
      ['cm', 1, 0, 0, 1, 0, 0],
      ['Do', 'A'],
      ['d', 1, 2, 0],
    ]);
  });

  it('isn’t taken in by what stands in texts and comments', () => {
    expect(read('(a \\) (b) /Im1 Do) Tj <2F496D> Tj % /Im2 Do\n/Im3 Do')).toEqual([
      ['Tj'],
      ['Tj'],
      ['Do', 'Im3'],
    ]);
    expect(read('% /Im2 Do\r/Im3 Do')).toEqual([['Do', 'Im3']]);
    expect(read('/Span << /ActualText (x >> Do) /MCID 3 >> BDC EMC')).toEqual([
      ['BDC', 'Span', 'ActualText', 'MCID', 3],
      ['EMC'],
    ]);
  });

  it('knows names with characters written as numbers', () => {
    expect(read('/My#20Photo#231 Do')).toEqual([['Do', 'My Photo#1']]);
  });

  it('passes over a picture in the content, whatever its data looks like', () => {
    const data = '\x00\x80EI \xff/Im1 Do EI\x9c E1 and EIffel, as in a text';
    expect(read(`q BI /W 8 /H 2 /F /Fl ID ${data}\nEI Q /Im2 Do`)).toEqual([
      ['q'],
      ['BI'],
      ['ID', 'W', 8, 'H', 2, 'F', 'Fl'],
      ['EI'],
      ['Q'],
      ['Do', 'Im2'],
    ]);
  });

  it('isn’t confused by a picture in the content written as text', () => {
    // Its brackets would open a text that never closes.
    expect(read('BI /F /A85 ID 9jqo^(EI\n(Bl~>\nEI /Im1 Do')).toEqual([
      ['BI'],
      ['ID', 'F', 'A85'],
      ['EI'],
      ['Do', 'Im1'],
    ]);
  });

  it('survives a word as long as a file', () => {
    const junk = 'x'.repeat(500_000);
    expect(read(`${junk} /${junk} Do /A Do`).at(-1)).toEqual(['Do', 'A']);
  });

  it('ends quietly where the content is cut off', () => {
    expect(read('q (never closed')).toEqual([['q']]);
    expect(read('q <48')).toEqual([['q']]);
    expect(read('q BI /W 1 ID \x01\x02')).toEqual([['q'], ['BI'], ['ID', 'W', 1]]);
    expect(read('1 0 0')).toEqual([]);
  });
});

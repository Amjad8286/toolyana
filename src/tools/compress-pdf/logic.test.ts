import { describe, expect, it } from 'vitest';
import type { PagesItem } from '@/components/pdf-workspace/pages';
import type { PdfFacts } from '@/lib/pdf/open';
import type { Smaller } from '@/lib/pdf/protocol';
import {
  DEFAULT_SETTINGS,
  limitOf,
  doneSummary,
  doneTitle,
  madeFrom,
  planCompress,
  type CompressState,
  type CompressOptions,
  type Level,
  type Outcome,
} from './logic';

const MB = 1024 * 1024;
const A4 = { width: 595.276, height: 841.89 };

/** A file that says how large it is without taking up the space. */
const sized = (name: string, size: number): File =>
  ({ name, size, slice: () => ({ size, type: 'application/pdf' }) }) as unknown as File;

function pdf(name: string, size = MB, more: Partial<PagesItem> = {}): PagesItem {
  const facts: PdfFacts = {
    sizes: [A4, A4],
    lock: 'none',
    signed: false,
    bookmarks: false,
    attachments: false,
  };
  return {
    id: name,
    file: sized(name, size),
    quiet: false,
    load: { status: 'ready', facts },
    options: { pages: null },
    ...more,
  };
}
const state = (items: PagesItem[], level: Level = 'medium'): CompressState => ({
  items,
  settings: { ...DEFAULT_SETTINGS, level },
  run: { status: 'idle' },
  undo: null,
  notice: null,
});
const under = (
  items: PagesItem[],
  target: CompressOptions['target'] = 200,
  customKb: number | '' = '',
): CompressState => ({
  ...state(items),
  settings: { mode: 'size', level: 'medium', target, customKb },
});
const smaller = (size: number | null, counts: Partial<Smaller> = {}): Smaller => ({
  file: size === null ? null : ({ size } as Blob),
  pictures: 5,
  shrunk: 5,
  left: 0,
  ...counts,
});

describe('planCompress', () => {
  it('says what the button does', () => {
    expect(planCompress(state([pdf('a.pdf')]))).toEqual({
      label: 'Compress PDF',
      busy: 'Compressing your PDF…',
      problem: null,
      missing: null,
    });
    expect(planCompress(state([pdf('a.pdf'), pdf('b.pdf')]))).toMatchObject({
      label: 'Compress 2 PDFs',
      busy: 'Compressing 2 PDFs…',
    });
  });

  it('waits for a password', () => {
    const locked = pdf('b.pdf', MB, { load: { status: 'locked', wrong: false } });
    expect(planCompress(state([pdf('a.pdf'), locked])).missing).toBe(
      '“b.pdf” is locked. Type its password, or remove it.',
    );
  });

  it('works for the page before it has any files', () => {
    expect(planCompress(state([])).label).toBe('Compress PDF');
  });

  it('starts in the middle', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ mode: 'level', level: 'medium' });
  });
});

describe('madeFrom', () => {
  it('names a smaller file after the old one, and says how much was saved', () => {
    const items = [pdf('Report 2026.pdf', 4.6 * MB), pdf('report 2026.PDF', 200 * 1024)];
    const made = madeFrom(state(items), [smaller(1.2 * MB), smaller(100 * 1024)]);
    expect(made.map(({ name, detail, note }) => [name, detail, note])).toEqual([
      ['Report 2026-compressed.pdf', '2 pages · 4.6 MB → 1.2 MB, 74% smaller', undefined],
      ['report 2026-compressed-2.pdf', '2 pages · 200 KB → 100 KB, 50% smaller', undefined],
    ]);
    expect(made[0]).toMatchObject({ blob: { size: 1.2 * MB }, sizes: [A4, A4] });
    expect(made[0]!.password).toBeUndefined();
  });

  it('gives a file back as it was when there was nothing to gain, still locked', () => {
    const items = [pdf('a.pdf', 3 * MB, { password: 'open' }), pdf('b.pdf')];
    const [made] = madeFrom(state(items), [
      smaller(null, { pictures: 0, shrunk: 0 }),
      smaller(100),
    ]);
    expect(made).toMatchObject({
      name: 'a.pdf',
      blob: { size: 3 * MB, type: 'application/pdf' },
      password: 'open',
      detail: '2 pages · 3 MB, unchanged',
      note: 'Nothing was changed: it has no large pictures, and the rest is packed tightly already.',
    });
  });

  it('doesn’t repeat for one file what the heading says', () => {
    expect(madeFrom(state([pdf('a.pdf')]), [smaller(100)])[0]!.detail).toBeUndefined();
    expect(madeFrom(state([pdf('a.pdf')]), [smaller(null)])[0]!.detail).toBeUndefined();
  });

  const note = (result: Smaller, level?: Level) =>
    madeFrom(state([pdf('a.pdf', 100)], level), [result])[0]!.note;

  it('says why there was nothing to gain, and what may still help', () => {
    const counts = { pictures: 5, shrunk: 0, left: 3 };
    expect(note(smaller(null, counts))).toBe(
      'Nothing was changed: its pictures can’t get much smaller at Medium. Strong may do more.',
    );
    expect(note(smaller(null, counts), 'strong')).toBe(
      'Nothing was changed: its pictures can’t get much smaller.',
    );
    expect(note(smaller(null, { ...counts, left: 0 }))).toBe(
      'Nothing was changed: its pictures are of a kind this tool can’t make smaller, such as black-and-white scans, which are small already.',
    );
    expect(note(smaller(null, { ...counts, shrunk: 5, left: 0 }))).toBe(
      'Nothing was changed: its pictures take up little of it, and the rest is packed tightly already.',
    );
  });

  it('says the same when little was gained', () => {
    expect(note(smaller(91, { shrunk: 1, left: 4 }), 'light')).toBe(
      'There was little to save: its pictures can’t get much smaller at Light. Medium or Strong may do more.',
    );
    expect(note(smaller(90, { shrunk: 1, left: 4 }))).toBeUndefined();
  });
});

describe('the heading over the results', () => {
  const run = (sizes: number[], results: (number | null)[]) => {
    const before = state(sizes.map((size, i) => pdf(`${i}.pdf`, size)));
    const made = madeFrom(
      before,
      results.map((size) => smaller(size)),
    );
    return [doneTitle(made, before), doneSummary(made, before)];
  };

  it('says what was saved in all', () => {
    expect(run([4.6 * MB], [1.2 * MB])).toEqual([
      'Your PDF is ready',
      '4.6 MB → 1.2 MB, 74% smaller',
    ]);
    expect(run([3 * MB, MB], [MB, null])).toEqual([
      'Your 2 PDFs are ready',
      '4 MB → 2 MB, 50% smaller',
    ]);
  });

  it('is honest when nothing was', () => {
    expect(run([3 * MB], [null])).toEqual(['Your PDF is already compressed', 'Still 3 MB']);
    expect(run([3 * MB, MB], [null, null])).toEqual([
      'Your 2 PDFs are already compressed',
      'Still 4 MB in all',
    ]);
  });
});

describe('a size limit', () => {
  it('counts 1,000 bytes a KB, so that it fits a form that counts either way', () => {
    expect(limitOf(under([], 200).settings)).toEqual({ bytes: 200_000, label: '200 KB' });
    expect(limitOf(under([], 2000).settings)).toEqual({ bytes: 2_000_000, label: '2 MB' });
    expect(limitOf(under([], 'custom', 1500).settings)).toEqual({
      bytes: 1_500_000,
      label: '1,500 KB',
    });
    expect(limitOf(state([]).settings)).toBeNull();
  });

  it('has to be a size that makes sense', () => {
    const problem = (customKb: number | '') =>
      planCompress(under([pdf('a.pdf')], 'custom', customKb)).problem;
    for (const wrong of ['', 0, -5, 9, 50_001, NaN] as const)
      expect(problem(wrong)).toBe('Enter a size from 10 to 50,000 KB.');
    expect(problem(10)).toBeNull();
    expect(problem(50_000)).toBeNull();
    // It isn't asked for when another choice is made.
    expect(planCompress(under([pdf('a.pdf')], 200, '')).problem).toBeNull();
    // A file that can't be used comes first.
    const bad = pdf('b.pdf', MB, { load: { status: 'error', why: 'file', message: '' } as never });
    expect(planCompress(under([bad], 'custom', '')).problem).toMatch(/^“b.pdf” can’t be used/);
  });

  const outcome = (size: number | null, more: Partial<Outcome> = {}): Outcome => ({
    ...smaller(size),
    step: 2,
    ...more,
  });
  const one = (result: Outcome, item = pdf('a.pdf')) => madeFrom(under([item]), [result])[0]!;

  it('says nothing more when the file fits and still looks good', () => {
    expect(one(outcome(180_000, { step: 4 })).note).toBeUndefined();
    // Even if little was saved.
    expect(one(outcome(199_000), pdf('a.pdf', 201_000)).note).toBeUndefined();
  });

  it('warns when the pictures had to go past Strong', () => {
    expect(one(outcome(180_000, { step: 5 })).note).toBe(
      'Its pictures had to get much softer to fit. Check that you can still read everything.',
    );
  });

  it('gives a file that is small enough back as it was', () => {
    const made = one(
      { file: null, pictures: 0, shrunk: 0, left: 0 },
      pdf('a.pdf', 200_000, { password: 'open' }),
    );
    expect(made).toMatchObject({ name: 'a.pdf', password: 'open' });
    expect(made.note).toBe('It was under 200 KB already, so nothing was changed.');
  });

  it('says why a file is still over it, and what may help', () => {
    const split = 'With Split PDF you can keep only the pages you need.';
    expect(one(outcome(300_000, { step: 6 })).note).toBe(
      `Still over 200 KB: its pictures can’t get smaller and stay readable. ${split}`,
    );
    const text = { pictures: 0, shrunk: 0, left: 0 };
    expect(one(outcome(300_000, text)).note).toBe(
      `Still over 200 KB: it has no large pictures to make smaller. ${split}`,
    );
    expect(one(outcome(null, { ...text, pictures: 2 })).note).toBe(
      `Still over 200 KB: its pictures are of a kind this tool can’t make smaller, such as black-and-white scans. ${split}`,
    );
    // One page can't be split.
    const single = pdf('a.pdf');
    if (single.load.status === 'ready') single.load.facts.sizes = [A4];
    expect(one(outcome(null, text), single).note).toBe(
      'Still over 200 KB: it has no large pictures to make smaller.',
    );
  });

  it('says in the heading whether the files fit', () => {
    const title = (...sizes: number[]) =>
      doneTitle(
        sizes.map((size) => ({ blob: { size } as Blob })),
        under(sizes.map((_, i) => pdf(`${i}.pdf`))),
      );
    expect(title(200_000)).toBe('Your PDF is under 200 KB');
    expect(title(200_001)).toBe('Your PDF is still over 200 KB');
    expect(title(1, 2, 3)).toBe('Your 3 PDFs are under 200 KB');
    expect(title(1, 2, 300_000)).toBe('2 of your 3 PDFs are under 200 KB');
    expect(title(1, 300_000)).toBe('1 of your 2 PDFs is under 200 KB');
    expect(title(300_000, 300_000)).toBe('Your 2 PDFs are still over 200 KB');
  });
});

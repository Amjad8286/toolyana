import { describe, expect, it } from 'vitest';
import type { PdfFacts } from '@/lib/pdf/open';
import {
  DEFAULT_OPTIONS,
  DEFAULT_SETTINGS,
  everyError,
  groupsOf,
  namesOf,
  partsOf,
  planSplit,
  setStarts,
  startsOf,
  type SplitItem,
  type SplitOptions,
  type SplitSettings,
  type SplitState,
} from './logic';

function state(
  pages: number,
  settings: Partial<SplitSettings> = {},
  options: Partial<SplitOptions> = {},
  name = 'report.pdf',
): SplitState {
  const facts: PdfFacts = {
    sizes: Array.from({ length: pages }, () => ({ width: 595, height: 842 })),
    lock: 'none',
    signed: false,
    bookmarks: false,
    attachments: false,
  };
  const item: SplitItem = {
    id: 'a',
    file: new File(['x'], name),
    quiet: false,
    load: { status: 'ready', facts },
    options: { ...DEFAULT_OPTIONS, ...options },
  };
  return {
    items: [item],
    settings: { ...DEFAULT_SETTINGS, ...settings },
    run: { status: 'idle' },
    undo: null,
    notice: null,
  };
}

const plan = (...args: Parameters<typeof state>) => planSplit(state(...args));
const names = (...args: Parameters<typeof state>) => namesOf(state(...args));

describe('taking pages out', () => {
  const take = (text: string, pages = 12) => state(pages, { way: 'take' }, { take: text });

  it('makes one PDF of the pages, in the order given', () => {
    expect(groupsOf(take('5, 1-3'))).toEqual([[4, 0, 1, 2]]);
    expect(planSplit(take('5, 1-3'))).toMatchObject({
      label: 'Take out 4 pages',
      busy: 'Taking out 4 pages…',
      problem: null,
      missing: null,
    });
  });

  it('asks for pages first, and for a list it can read', () => {
    expect(planSplit(take('')).missing).toBe('Choose the pages to take out.');
    expect(planSplit(take('')).label).toBe('Take out pages');
    expect(planSplit(take('1-3, 40')).problem).toBe('Check the list of pages.');
    expect(planSplit(take('1-12')).missing).toBe('That’s every page. Leave some out.');
    expect(planSplit(take('12-1')).missing).toBeNull();
  });

  it('names it after its pages, or counts them when there are many', () => {
    expect(namesOf(take('1-3'))).toEqual(['report-pages-01-03.pdf']);
    expect(namesOf(take('7'))).toEqual(['report-page-07.pdf']);
    expect(namesOf(take('1-3, 5, 8'))).toEqual(['report-pages-01-03,05,08.pdf']);
    expect(namesOf(take('1,3,5,7,9,11,13,15,17,19,21', 200))).toEqual(['report-11-pages.pdf']);
  });
});

describe('a PDF for each range', () => {
  it('splits where the visitor says, also with pages left out or used twice', () => {
    const ranges = { way: 'ranges' } as const;
    expect(groupsOf(state(10, ranges, { ranges: '1-3, 4-10' }))).toEqual([
      [0, 1, 2],
      [3, 4, 5, 6, 7, 8, 9],
    ]);
    expect(plan(10, ranges, { ranges: '1-3, 4-10' }).label).toBe('Split into 2 PDFs');
    expect(plan(10, ranges, { ranges: '2-4' }).label).toBe('Make 1 PDF');
    expect(names(10, ranges, { ranges: '1-3, 4, 1-3' })).toEqual([
      'report-pages-01-03.pdf',
      'report-page-04.pdf',
      'report-pages-01-03-2.pdf',
    ]);
  });

  it('asks where to split first', () => {
    const { missing, label } = plan(10, { way: 'ranges' });
    expect(missing).toBe('Click the pages where a new PDF starts, or type the ranges.');
    expect(label).toBe('Split into PDFs');
    expect(plan(10, { way: 'ranges' }, { ranges: '1-10' }).missing).toBe(missing);
  });
});

describe('every few pages', () => {
  it('puts the same number of pages in each, and what is left in the last', () => {
    expect(groupsOf(state(5, { way: 'every', every: 2 }))).toEqual([[0, 1], [2, 3], [4]]);
    expect(names(5, { way: 'every', every: 2 })).toEqual([
      'report-pages-1-2.pdf',
      'report-pages-3-4.pdf',
      'report-page-5.pdf',
    ]);
    expect(plan(5, { way: 'every', every: 1 }).label).toBe('Split into 5 PDFs');
    expect(names(100, { way: 'every', every: 1 })[4]).toBe('report-page-005.pdf');
  });

  it('needs a whole number that leaves something to split', () => {
    expect(plan(5, { way: 'every', every: '' }).missing).toBe(
      'Type how many pages each PDF should have.',
    );
    for (const every of [0, -1, 1.5]) {
      expect(plan(5, { way: 'every', every }).problem).toBe('Check the number of pages.');
      expect(everyError(every)).toBe('Use a whole number, 1 or more.');
    }
    expect([everyError(''), everyError(3)]).toEqual([undefined, undefined]);
    expect(plan(5, { way: 'every', every: 5 }).missing).toBe(
      'This PDF has only 5 pages. Type a smaller number.',
    );
  });
});

describe('a PDF that can’t be split', () => {
  it('has nothing to do before there is one', () => {
    for (const way of ['take', 'ranges', 'every'] as const) {
      const empty = { ...state(3, { way }), items: [] };
      expect(planSplit(empty)).toMatchObject({ problem: null, missing: 'Choose a PDF.' });
      expect(namesOf(empty)).toEqual([]);
    }
  });

  it('says so when it has one page', () => {
    for (const way of ['take', 'ranges', 'every'] as const)
      expect(plan(1, { way }).missing).toBe(
        'This PDF has only one page, so there’s nothing to split.',
      );
  });

  it('waits while it is locked', () => {
    const locked = state(3);
    const items = [{ ...locked.items[0]!, load: { status: 'locked', wrong: false } as const }];
    const { missing, label } = planSplit({ ...locked, items });
    expect(missing).toMatch(/is locked/);
    expect(label).toBe('Take out pages');
  });
});

describe('where new PDFs start', () => {
  const click = (text: string, page: number, on: boolean, count = 10) =>
    setStarts(text, count, [page - 1], on);

  it('splits the PDF at a page, and joins it again', () => {
    expect(click('', 4, true)).toBe('1-3, 4-10');
    expect(click('1-3, 4-10', 8, true)).toBe('1-3, 4-7, 8-10');
    expect(click('1-3, 4-7, 8-10', 4, false)).toBe('1-7, 8-10');
    expect(click('1-3, 4-10', 4, false)).toBe('1-10');
  });

  it('leaves the first page alone, as something always starts there', () => {
    expect(click('', 1, false)).toBe('1-10');
    expect(click('1-3, 4-10', 1, false)).toBe('1-3, 4-10');
  });

  it('keeps what was typed around the page', () => {
    expect(click('2-6, 9', 4, true)).toBe('2-3, 4-6, 9');
    expect(click('2-3, 9', 6, true)).toBe('2-3, 6, 9');
    expect(click('2-3, 9', 9, false)).toBe('2-3, 9');
    expect(click('6-2', 4, true)).toBe('6-5, 4-2');
  });

  it('takes several pages at once', () => {
    expect(setStarts('', 4, [0, 1, 2, 3], true)).toBe('1, 2, 3, 4');
    expect(setStarts('1, 2, 3, 4', 4, [1, 2], false)).toBe('1-3, 4');
  });

  it('is shown on each page, with the PDF it goes to', () => {
    const groups = [[0, 1], [4], [1, 2]];
    expect(startsOf(groups)).toEqual(new Set([0, 4, 1]));
    const parts = partsOf(groups);
    expect(parts.get(0)).toBe('PDF 1');
    expect(parts.get(1)).toBe('PDF 1, 3');
    expect(parts.get(3)).toBeUndefined();
    expect(parts.get(4)).toBe('PDF 2');
  });
});

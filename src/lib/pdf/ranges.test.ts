import { describe, expect, it } from 'vitest';
import {
  eachOnce,
  formatPages,
  isWhole,
  pagesOf,
  parseRanges,
  setPages,
  togglePage,
} from './ranges';

const pages = (text: string, count = 12) => {
  const { ranges, error } = parseRanges(text, count);
  return error ?? pagesOf(ranges).map((p) => p + 1);
};

describe('parseRanges', () => {
  it('reads pages and ranges in the order they are typed', () => {
    expect(pages('1-3, 5')).toEqual([1, 2, 3, 5]);
    expect(pages('5, 1-3')).toEqual([5, 1, 2, 3]);
    expect(pages('7')).toEqual([7]);
  });

  it('takes the ways people type a range', () => {
    expect(pages('1 - 3')).toEqual([1, 2, 3]);
    expect(pages('1–3;5')).toEqual([1, 2, 3, 5]);
    expect(pages('1—3\n5')).toEqual([1, 2, 3, 5]);
    expect(pages('1 to 3 and 5')).toEqual([1, 2, 3, 5]);
    expect(pages('1-3 5 7')).toEqual([1, 2, 3, 5, 7]);
    expect(pages(' 2 ,, 4, ')).toEqual([2, 4]);
  });

  it('fills in an open end', () => {
    expect(pages('10-')).toEqual([10, 11, 12]);
    expect(pages('-3')).toEqual([1, 2, 3]);
    expect(pages('10-end')).toEqual([10, 11, 12]);
    expect(pages('last')).toEqual([12]);
  });

  it('keeps each range apart, for a PDF from each', () => {
    const parsed = parseRanges('1-3, 5, 8-', 12);
    expect(parsed.ranges).toEqual([
      { from: 1, to: 3 },
      { from: 5, to: 5 },
      { from: 8, to: 12 },
    ]);
  });

  it('reads a range backwards, and a page as often as it is asked for', () => {
    expect(pages('5-3')).toEqual([5, 4, 3]);
    expect(pages('1, 1')).toEqual([1, 1]);
  });

  it('says which part is wrong, and why', () => {
    expect(pages('1-3, 15')).toBe('There’s no page 15: this PDF has 12 pages.');
    expect(pages('10-15')).toBe('There’s no page 15: this PDF has 12 pages.');
    expect(pages('2', 1)).toBe('There’s no page 2: this PDF has 1 page.');
    expect(pages('0-3')).toBe('Pages start at 1, so there’s no page 0.');
    expect(pages('3-0')).toBe('Pages start at 1, so there’s no page 0.');
    expect(pages('1-3, two')).toBe('“two” isn’t a page. Use numbers and ranges, such as 1-3, 5.');
    expect(pages('1-3-5')).toBe('“1-3-5” isn’t a page. Use numbers and ranges, such as 1-3, 5.');
    expect(pages('1.5')).toBe('“1.5” isn’t a page. Use numbers and ranges, such as 1-3, 5.');
    expect(pages('-')).toBe('“-” isn’t a page. Use numbers and ranges, such as 1-3, 5.');
  });

  it('is empty for no text', () => {
    expect(pages('')).toEqual([]);
    expect(pages('  , ')).toEqual([]);
  });

  it('refuses a list so long that it can only be a mistake', () => {
    expect(pages(Array(400).fill('1-').join(','), 100)).toBe(
      'That’s more than 20,000 pages. Use a shorter list.',
    );
  });
});

describe('formatPages', () => {
  it('writes runs as ranges', () => {
    expect(formatPages([0, 1, 2, 4])).toBe('1-3, 5');
    expect(formatPages([0, 1])).toBe('1-2');
    expect(formatPages([3])).toBe('4');
    expect(formatPages([])).toBe('');
  });

  it('keeps the order, so reading it back gives the same pages', () => {
    for (const list of [
      [4, 0, 1, 2],
      [4, 3, 2],
      [0, 0],
      [5, 4, 9, 10, 11, 2],
    ]) {
      expect(pagesOf(parseRanges(formatPages(list), 12).ranges)).toEqual(list);
    }
  });
});

describe('a list with a mistake in it', () => {
  it('still gives the pages that can be read, and says what the first mistake is', () => {
    const { ranges, error } = parseRanges('1-3, x, 99, 5', 12);
    expect(pagesOf(ranges)).toEqual([0, 1, 2, 4]);
    expect(error).toMatch(/^“x” isn’t a page/);
  });
});

describe('togglePage', () => {
  it('adds a page in its place, and takes it out again', () => {
    expect(togglePage([0, 1, 4], 2)).toEqual([0, 1, 2, 4]);
    expect(togglePage([0, 1, 2, 4], 1)).toEqual([0, 2, 4]);
    expect(togglePage([], 3)).toEqual([3]);
  });

  it('adds to the end of a list in an order of its own, and takes out every copy', () => {
    expect(togglePage([4, 0, 1], 2)).toEqual([4, 0, 1, 2]);
    expect(togglePage([1, 0, 1], 1)).toEqual([0]);
  });
});

describe('setPages', () => {
  it('puts a run in, whatever was there already, or takes it out', () => {
    expect(setPages([0, 6], [2, 3, 6], true)).toEqual([0, 2, 3, 6]);
    expect(setPages([0, 2, 3, 6], [2, 3, 4], false)).toEqual([0, 6]);
    expect(setPages([6, 0], [3, 2], true)).toEqual([6, 0, 3, 2]);
  });
});

describe('isWhole', () => {
  it('is true only for every page, once each, in order', () => {
    expect(isWhole([0, 1, 2], 3)).toBe(true);
    expect(isWhole([0, 1], 3)).toBe(false);
    expect(isWhole([0, 2, 1], 3)).toBe(false);
    expect(isWhole([0, 1, 1], 3)).toBe(false);
  });
});

describe('eachOnce', () => {
  it('takes a page once, in the order of the pages, however they were typed', () => {
    expect(eachOnce([4, 0, 1, 4, 0])).toEqual([0, 1, 4]);
    expect(eachOnce([])).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import type { PdfFacts } from '@/lib/pdf/open';
import { pagesDetail, pagesUsed, type PagesOption } from './pages';
import type { Item } from './workspace';

const pdf = (pages: number, chosen: number[] | null = null): Item<PdfFacts, PagesOption> => ({
  id: 'a',
  file: new File([], 'a.pdf'),
  quiet: false,
  load: {
    status: 'ready',
    facts: {
      sizes: Array.from({ length: pages }, () => ({ width: 595, height: 842 })),
      lock: 'none',
      signed: false,
      bookmarks: false,
      attachments: false,
    },
  },
  options: { pages: chosen },
});

describe('pagesUsed', () => {
  it('is every page, or the chosen ones in their order', () => {
    expect(pagesUsed(pdf(3))).toEqual([0, 1, 2]);
    expect(pagesUsed(pdf(9, [8, 0]))).toEqual([8, 0]);
  });

  it('is nothing while the file can’t be read', () => {
    expect(pagesUsed({ ...pdf(3, [1]), load: { status: 'reading' } })).toEqual([]);
  });
});

describe('pagesDetail', () => {
  it('says which pages, and only when some are left out', () => {
    expect(pagesDetail(pdf(12))).toBeUndefined();
    expect(pagesDetail(pdf(12, [0, 1, 2, 4]))).toBe('Pages 1-3, 5 (4 of 12)');
    expect(pagesDetail(pdf(12, [6]))).toBe('Page 7 (1 of 12)');
  });
});

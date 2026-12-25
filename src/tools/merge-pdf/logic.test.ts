import { describe, expect, it } from 'vitest';
import { filesSummary, type PagesItem } from '@/components/pdf-workspace/pages';
import type { PdfFacts } from '@/lib/pdf/open';
import { mergeJob, newName, planMerge, type MergeState } from './logic';

function pdf(name: string, pages: number, more: Partial<PagesItem> = {}): PagesItem {
  const facts: PdfFacts = {
    sizes: Array.from({ length: pages }, () => ({ width: 595, height: 842 })),
    lock: 'none',
    signed: false,
    bookmarks: false,
    attachments: false,
  };
  return {
    id: name,
    file: new File([new Uint8Array(1024)], name),
    quiet: false,
    load: { status: 'ready', facts },
    options: { pages: null },
    ...more,
  };
}

const state = (items: PagesItem[], name = ''): MergeState => ({
  items,
  settings: { name },
  run: { status: 'idle' },
  undo: null,
  notice: null,
});

describe('planMerge', () => {
  it('says what the button will do, counting only the pages chosen', () => {
    const items = [pdf('a.pdf', 12, { options: { pages: [0, 1, 4] } }), pdf('b.pdf', 1)];
    expect(planMerge(state(items))).toEqual({
      label: 'Merge 2 PDFs, 4 pages',
      busy: 'Merging 2 PDFs…',
      problem: null,
      missing: null,
    });
    expect(filesSummary(items)).toBe('2 PDFs · 4 pages · 2 KB');
  });

  it('needs a second file, unless only some pages of the first are wanted', () => {
    expect(planMerge(state([pdf('a.pdf', 3)])).missing).toBe('Add another PDF to merge.');
    expect(planMerge(state([pdf('a.pdf', 3, { options: { pages: [2, 0] } })])).missing).toBeNull();
  });

  it('waits for locked and broken files', () => {
    const locked = pdf('b.pdf', 1, { load: { status: 'locked', wrong: false } });
    expect(planMerge(state([pdf('a.pdf', 3), locked])).missing).toMatch(/“b.pdf” is locked/);
    expect(planMerge(state([locked])).label).toBe('Merge 1 PDF');
    expect(filesSummary([locked])).toBe('1 PDF · 1 KB');
    const broken = pdf('c.pdf', 1, { load: { status: 'error', message: '', why: 'file' } });
    expect(planMerge(state([pdf('a.pdf', 3), broken])).problem).toMatch(/“c.pdf” can’t be used/);
  });
});

describe('the new file', () => {
  it('is named after the first one, or as typed', () => {
    const items = [pdf('Report 2026.pdf', 3), pdf('annex.pdf', 1)];
    expect(newName(state(items))).toBe('Report 2026-merged.pdf');
    expect(newName(state(items, 'All of it.pdf'))).toBe('All of it.pdf');
  });

  it('is asked for as each file’s pages, with its password', () => {
    const items = [
      pdf('a.pdf', 3),
      pdf('b.pdf', 9, { options: { pages: [8, 0] }, password: 'secret' }),
    ];
    const { sources, parts } = mergeJob(items);
    expect(sources.map((s) => s.password)).toEqual([undefined, 'secret']);
    expect(parts).toEqual([
      { source: 0, pages: [0, 1, 2] },
      { source: 1, pages: [8, 0] },
    ]);
  });
});

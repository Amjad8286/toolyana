import { describe, expect, it } from 'vitest';
import type { PagesItem } from '@/components/pdf-workspace/pages';
import type { PdfFacts } from '@/lib/pdf/open';
import {
  DEFAULT_SETTINGS,
  detailOf,
  doneSummary,
  eachOnce,
  imageJobs,
  noteFor,
  planImages,
  sizeHint,
  zipName,
  type ImagesState,
  type ImageSettings,
} from './logic';

const A4 = { width: 595.276, height: 841.89 };

function pdf(name: string, pages: number, more: Partial<PagesItem> = {}): PagesItem {
  const facts: PdfFacts = {
    sizes: Array.from({ length: pages }, () => A4),
    lock: 'none',
    signed: false,
    bookmarks: false,
    attachments: false,
  };
  return {
    id: name,
    file: new File([], name),
    quiet: false,
    load: { status: 'ready', facts },
    options: { pages: null },
    ...more,
  };
}
const state = (items: PagesItem[], settings: Partial<ImageSettings> = {}): ImagesState => ({
  items,
  settings: { ...DEFAULT_SETTINGS, ...settings },
  run: { status: 'idle' },
  undo: null,
  notice: null,
});

describe('eachOnce', () => {
  it('takes a page once, in the order of the pages, however they were typed', () => {
    expect(eachOnce([4, 0, 1, 4, 0], 9)).toEqual([0, 1, 4]);
  });

  it('knows when that is all of them', () => {
    expect(eachOnce([2, 1, 0, 1], 3)).toBeNull();
    expect(eachOnce(null, 3)).toBeNull();
  });
});

describe('imageJobs', () => {
  it('names a picture after its file and page, so that they sort as the pages do', () => {
    const jobs = imageJobs(state([pdf('Report 2026.pdf', 12, { options: { pages: [0, 11] } })]));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.pages).toEqual([0, 11]);
    expect(jobs[0]!.names).toEqual(['Report 2026-page-01.jpg', 'Report 2026-page-12.jpg']);
  });

  it('leaves the page out of the name when there is only one', () => {
    expect(imageJobs(state([pdf('ticket.pdf', 1)], { format: 'png' }))[0]!.names).toEqual([
      'ticket.png',
    ]);
  });

  it('gives files with the same name different pictures', () => {
    const [first, second] = imageJobs(state([pdf('scan.pdf', 1), pdf('SCAN.pdf', 1)]));
    expect([first!.names, second!.names]).toEqual([['scan.jpg'], ['SCAN-2.jpg']]);
  });

  it('brings the password along', () => {
    const [job] = imageJobs(state([pdf('a.pdf', 1, { password: 'secret' })]));
    expect(job!.source.password).toBe('secret');
  });
});

describe('planImages', () => {
  it('counts the pictures it will make', () => {
    const items = [pdf('a.pdf', 9, { options: { pages: [1, 2] } }), pdf('b.pdf', 1)];
    expect(planImages(state(items))).toEqual({
      label: 'Save 3 pages as JPG',
      busy: 'Saving 3 pages…',
      problem: null,
      missing: null,
    });
    expect(planImages(state([pdf('b.pdf', 1)], { format: 'png' })).label).toBe(
      'Save 1 page as PNG',
    );
  });

  it('waits for files that are locked or can’t be read', () => {
    const locked = pdf('b.pdf', 1, { load: { status: 'locked', wrong: false } });
    expect(planImages(state([locked]))).toMatchObject({
      label: 'Save as JPG',
      missing: '“b.pdf” is locked. Type its password, or remove it.',
    });
  });
});

describe('what the results say', () => {
  it('gives the size in pixels, and speaks up only when the resolution is lower', () => {
    const picture = { width: 1240, height: 1754, dpi: 150, blob: new Blob([new Uint8Array(2048)]) };
    expect(detailOf(picture)).toBe('1,240 × 1,754 px · 2 KB');
    expect(noteFor(picture, 150)).toBeUndefined();
    expect(noteFor({ ...picture, dpi: 147 }, 300)).toBe(
      'This page is too large for 300 DPI in a browser. It was saved at 147 DPI.',
    );
  });

  it('says what was made, and how much of it', () => {
    const files = [1024, 512].map((bytes) => ({ blob: new Blob([new Uint8Array(bytes)]) }));
    expect(doneSummary(files, state([], { dpi: '300' }))).toBe('JPG at 300 DPI · 1.5 KB');
  });

  it('names the ZIP after the one file, if there is one', () => {
    expect(zipName([pdf('Report.pdf', 3)])).toBe('Report-images');
    expect(zipName([pdf('a.pdf', 3), pdf('b.pdf', 3)])).toBe('images');
  });
});

describe('sizeHint', () => {
  it('says how large the first picture gets', () => {
    expect(sizeHint(state([pdf('a.pdf', 3)]))).toBe('The first page becomes 1,240 × 1,754 pixels.');
    expect(sizeHint(state([pdf('a.pdf', 1)], { dpi: '300' }))).toBe(
      'The page becomes 2,480 × 3,508 pixels.',
    );
    expect(sizeHint(state([pdf('a.pdf', 1, { load: { status: 'reading' } })]))).toBeNull();
  });

  it('means the first page that is saved, of the first file', () => {
    const mixed = pdf('a.pdf', 3, { options: { pages: [2] } });
    if (mixed.load.status === 'ready')
      mixed.load.facts.sizes = [A4, A4, { width: 144, height: 72 }];
    expect(sizeHint(state([mixed]))).toBe('The first page becomes 300 × 150 pixels.');
    expect(sizeHint(state([pdf('a.pdf', 1), pdf('b.pdf', 1)]))).toBe(
      'The first page becomes 1,240 × 1,754 pixels.',
    );
  });
});

import { baseName } from '@/components/pdf-workspace/names';
import { PDF_NOUN } from '@/components/pdf-workspace/nouns';
import type { Plan } from '@/components/pdf-workspace/tool';
import { PAGES, count, filesReason } from '@/components/pdf-workspace/words';
import type { Item, State } from '@/components/pdf-workspace/workspace';
import { uniqueNames } from '@/lib/files/names';
import type { PdfFacts } from '@/lib/pdf/open';
import { formatPages, isWhole, pagesOf, parseRanges, type PageRange } from '@/lib/pdf/ranges';

/**
 * "take": one PDF of the chosen pages. "ranges": a PDF for each range. "every": a PDF for every
 * few pages.
 */
export type SplitWay = 'take' | 'ranges' | 'every';

export interface SplitSettings {
  way: SplitWay;
  /** Pages in each PDF. */
  every: number | '';
}

/** What was typed or clicked for this file. Another file starts afresh. */
export interface SplitOptions {
  take: string;
  ranges: string;
}

export const DEFAULT_SETTINGS: SplitSettings = { way: 'take', every: 1 };
export const DEFAULT_OPTIONS: SplitOptions = { take: '', ranges: '' };

export type SplitItem = Item<PdfFacts, SplitOptions>;
export type SplitState = State<PdfFacts, SplitOptions, SplitSettings>;

/** The number of pages of the file, or 0 while it can't be read. */
export const pageCountOf = ({ items: [item] }: SplitState) =>
  item?.load.status === 'ready' ? item.load.facts.sizes.length : 0;

/** The pages (from 0) of each new PDF. */
export function groupsOf(state: SplitState): number[][] {
  const pages = pageCountOf(state);
  const { settings, items } = state;
  const options = items[0]?.options ?? DEFAULT_OPTIONS;
  if (pages === 0) return [];
  switch (settings.way) {
    case 'take': {
      const taken = pagesOf(parseRanges(options.take, pages).ranges);
      return taken.length > 0 ? [taken] : [];
    }
    case 'ranges':
      return parseRanges(options.ranges, pages).ranges.map((range) => pagesOf([range]));
    case 'every': {
      const { every } = settings;
      if (!isCount(every)) return [];
      return Array.from({ length: Math.ceil(pages / every) }, (_, i) =>
        Array.from({ length: Math.min(every, pages - i * every) }, (_, k) => i * every + k),
      );
    }
  }
}

const isCount = (value: number | ''): value is number =>
  value !== '' && Number.isInteger(value) && value > 0;

/** What is wrong with a number of pages, for its field. */
export const everyError = (value: number | ''): string | undefined =>
  value === '' || isCount(value) ? undefined : 'Use a whole number, 1 or more.';

/** What the button would do, and why it can't. A slip in a field is only pointed at: the field says more. */
export function planSplit(state: SplitState): Omit<Plan, 'make'> {
  const { items, settings } = state;
  const reason = filesReason(items, PDF_NOUN);
  const groups = groupsOf(state);
  const total = groups.reduce((sum, group) => sum + group.length, 0);
  const taking = settings.way === 'take';
  const parts = count(groups.length, PDF_NOUN);
  const words = taking
    ? {
        label: `Take out ${total > 0 ? count(total, PAGES) : 'pages'}`,
        busy: `Taking out ${count(total, PAGES)}…`,
      }
    : {
        label:
          groups.length === 0
            ? 'Split into PDFs'
            : groups.length === 1
              ? 'Make 1 PDF'
              : `Split into ${parts}`,
        busy: `Making ${parts}…`,
      };
  if (reason.problem || reason.missing) return { ...words, ...reason };
  return { ...words, ...reasonFor(state, groups) };
}

function reasonFor(state: SplitState, groups: number[][]): Pick<Plan, 'problem' | 'missing'> {
  const pages = pageCountOf(state);
  const { way, every } = state.settings;
  const missing = (text: string) => ({ problem: null, missing: text });
  const item = state.items[0];
  if (!item) return missing('Choose a PDF.');
  if (pages === 1) return missing('This PDF has only one page, so there’s nothing to split.');

  if (way === 'every') {
    if (every === '') return missing('Type how many pages each PDF should have.');
    if (!isCount(every)) return { problem: 'Check the number of pages.', missing: null };
    if (every >= pages)
      return missing(`This PDF has only ${count(pages, PAGES)}. Type a smaller number.`);
    return { problem: null, missing: null };
  }

  const { error } = parseRanges(item.options[way], pages);
  if (error) return { problem: 'Check the list of pages.', missing: null };
  // One new PDF with every page in it would only be a copy.
  const nothing = groups.length === 0;
  const copy = groups.length === 1 && isWhole(groups[0]!, pages);
  if (way === 'take') {
    if (nothing) return missing('Choose the pages to take out.');
    if (copy) return missing('That’s every page. Leave some out.');
  } else if (nothing || copy) {
    return missing('Click the pages where a new PDF starts, or type the ranges.');
  }
  return { problem: null, missing: null };
}

/** Longer lists of pages than this don't belong in a file name. */
const LONGEST_LIST = 32;

/** "report-pages-01-03.pdf", with zeros so that the files sort in the order of their pages. */
export function namesOf(state: SplitState): string[] {
  const base = state.items[0] ? baseName(state.items[0].file) : 'document';
  const digits = String(pageCountOf(state)).length;
  return uniqueNames(
    groupsOf(state).map((pages) => {
      const list = formatPages(pages)
        .replace(/\d+/g, (page) => page.padStart(digits, '0'))
        .replaceAll(', ', ',');
      if (list.length > LONGEST_LIST) return `${base}-${pages.length}-pages.pdf`;
      return `${base}-${pages.length === 1 ? 'page' : 'pages'}-${list}.pdf`;
    }),
  );
}

/** The pages that new PDFs start with. */
export const startsOf = (groups: readonly number[][]): ReadonlySet<number> =>
  new Set(groups.map((pages) => pages[0]!));

/** Which new PDF each page goes to: "PDF 2", or "PDF 1, 3" for one that is used twice. */
export function partsOf(groups: readonly number[][]): ReadonlyMap<number, string> {
  const parts = new Map<number, string>();
  groups.forEach((pages, i) => {
    for (const page of pages) {
      const known = parts.get(page);
      parts.set(page, known ? `${known}, ${i + 1}` : `PDF ${i + 1}`);
    }
  });
  return parts;
}

/** The ranges with some pages (from 0) made to start a PDF of their own, or joined to the one before. */
export function setStarts(
  text: string,
  pageCount: number,
  pages: readonly number[],
  on: boolean,
): string {
  let { ranges } = parseRanges(text, pageCount);
  if (ranges.length === 0) ranges = [{ from: 1, to: pageCount }];
  for (const page of pages) ranges = on ? startAt(ranges, page + 1) : joinAt(ranges, page + 1);
  return ranges.map(({ from, to }) => (from === to ? `${from}` : `${from}-${to}`)).join(', ');
}

function startAt(ranges: PageRange[], page: number): PageRange[] {
  const at = ranges.findIndex(
    ({ from, to }) => page >= Math.min(from, to) && page <= Math.max(from, to),
  );
  if (at === -1) {
    // It was left out: it becomes a PDF of its own, in its place.
    const next = ranges.findIndex(({ from }) => from > page);
    return ranges.toSpliced(next === -1 ? ranges.length : next, 0, { from: page, to: page });
  }
  const { from, to } = ranges[at]!;
  if (from === page) return ranges;
  const before = to < from ? page + 1 : page - 1;
  return ranges.toSpliced(at, 1, { from, to: before }, { from: page, to });
}

function joinAt(ranges: PageRange[], page: number): PageRange[] {
  const at = ranges.findIndex(({ from }) => from === page);
  const before = ranges[at - 1];
  const range = ranges[at];
  if (!before || !range || before.to !== page - 1 || range.to < range.from) return ranges;
  return ranges.toSpliced(at - 1, 2, { from: before.from, to: range.to });
}

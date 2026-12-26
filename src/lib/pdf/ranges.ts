/**
 * Page lists as people type them: "1-3, 5". Pages count from 1 in the text and in a `PageRange`,
 * and from 0 in a list of pages, which is what the engine takes.
 */

export interface PageRange {
  from: number;
  /** Smaller than `from` for a range that runs backwards. */
  to: number;
}

/** What the text says: every part of it that could be read, and what is wrong with the first that couldn't. */
export interface ParsedRanges {
  ranges: PageRange[];
  error: string | null;
}

/** More pages than this in one list is a slip of the keyboard, not a wish. */
const MAX_PAGES = 20_000;

const n = (value: number) => value.toLocaleString('en-US');

export function parseRanges(text: string, pageCount: number): ParsedRanges {
  const parts = text
    .toLowerCase()
    .replace(/[‐-―−]/g, '-')
    .replace(/\s+to\s+/g, '-')
    .replace(/\b(end|last)\b/g, String(pageCount))
    .replace(/\band\b|&/g, ',')
    .replace(/\s*-\s*/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);

  const ranges: PageRange[] = [];
  let error: string | null = null;
  let total = 0;
  for (const part of parts) {
    const match = /^(\d*)(-?)(\d*)$/.exec(part);
    if (!match || (!match[1] && !match[3])) {
      error ??= `“${part}” isn’t a page. Use numbers and ranges, such as 1-3, 5.`;
      continue;
    }
    const from = match[1] ? Number(match[1]) : 1;
    const to = match[3] ? Number(match[3]) : match[2] ? pageCount : from;
    const highest = Math.max(from, to);
    if (from < 1 || to < 1) {
      error ??= 'Pages start at 1, so there’s no page 0.';
    } else if (highest > pageCount) {
      error ??= `There’s no page ${n(highest)}: this PDF has ${n(pageCount)} ${pageCount === 1 ? 'page' : 'pages'}.`;
    } else if (total + highest - Math.min(from, to) + 1 > MAX_PAGES) {
      error ??= `That’s more than ${n(MAX_PAGES)} pages. Use a shorter list.`;
    } else {
      total += highest - Math.min(from, to) + 1;
      ranges.push({ from, to });
    }
  }
  return { ranges, error };
}

/** Every page of the ranges, from 0, in order. */
export function pagesOf(ranges: readonly PageRange[]): number[] {
  return ranges.flatMap(({ from, to }) => {
    const step = to < from ? -1 : 1;
    return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from - 1 + i * step);
  });
}

/** The text for a list of pages (from 0), with runs written as ranges. */
export function formatPages(pages: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < pages.length;) {
    let end = i;
    while (pages[end + 1] === pages[end]! + 1) end++;
    parts.push(end === i ? `${pages[i]! + 1}` : `${pages[i]! + 1}-${pages[end]! + 1}`);
    i = end + 1;
  }
  return parts.join(', ');
}

/**
 * The list with one page put in or taken out. It goes in its place while the list runs upwards,
 * and at the end of a list the visitor put in an order of their own.
 */
export function togglePage(pages: readonly number[], page: number): number[] {
  if (pages.includes(page)) return pages.filter((p) => p !== page);
  const upwards = pages.every((p, i) => i === 0 || p > pages[i - 1]!);
  if (!upwards) return [...pages, page];
  const at = pages.findIndex((p) => p > page);
  return at === -1 ? [...pages, page] : [...pages.slice(0, at), page, ...pages.slice(at)];
}

/** The list with several pages put in or taken out, as when a visitor picks a run of them. */
export function setPages(
  pages: readonly number[],
  changed: readonly number[],
  on: boolean,
): number[] {
  const picked = new Set(changed);
  if (!on) return pages.filter((page) => !picked.has(page));
  for (const page of pages) picked.delete(page);
  return [...picked].reduce<number[]>(togglePage, [...pages]);
}

/** Whether the list is simply every page in order. */
export const isWhole = (pages: readonly number[], pageCount: number) =>
  pages.length === pageCount && pages.every((page, i) => page === i);

/** The list without its repeats, in the order of the pages. */
export const eachOnce = (pages: readonly number[]) => [...new Set(pages)].sort((a, b) => a - b);

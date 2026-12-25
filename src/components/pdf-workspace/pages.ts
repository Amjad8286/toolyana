import { formatBytes } from '@/lib/files/bytes';
import type { PdfFacts } from '@/lib/pdf/open';
import { formatPages } from '@/lib/pdf/ranges';
import { PDF_NOUN } from './nouns';
import { PAGES, count } from './words';
import type { Item } from './workspace';

/** For the tools that let the visitor choose some pages of each file. */
export interface PagesOption {
  /** The pages to use, from 0 and in their order; null for all of them. */
  pages: readonly number[] | null;
}

export type PagesItem = Item<PdfFacts, PagesOption>;

/** The pages of a file that are used. None while it can't be read. */
export function pagesUsed({ load, options }: PagesItem): readonly number[] {
  if (load.status !== 'ready') return [];
  return options.pages ?? load.facts.sizes.map((_, page) => page);
}

export const pagesInAll = (items: readonly PagesItem[]) =>
  items.reduce((sum, item) => sum + pagesUsed(item).length, 0);

/** "Pages 1-3, 5 (4 of 12)", or nothing to say when all of them are used. */
export function pagesDetail({ load, options }: PagesItem): string | undefined {
  if (load.status !== 'ready' || !options.pages) return undefined;
  const total = load.facts.sizes.length.toLocaleString('en-US');
  return `${options.pages.length === 1 ? 'Page' : 'Pages'} ${formatPages(options.pages)} (${options.pages.length.toLocaleString('en-US')} of ${total})`;
}

/** "3 PDFs · 24 pages · 4.2 MB". */
export function filesSummary(items: readonly PagesItem[]): string {
  const pages = pagesInAll(items);
  return [
    count(items.length, PDF_NOUN),
    pages > 0 && count(pages, PAGES),
    formatBytes(items.reduce((sum, { file }) => sum + file.size, 0)),
  ]
    .filter(Boolean)
    .join(' · ');
}

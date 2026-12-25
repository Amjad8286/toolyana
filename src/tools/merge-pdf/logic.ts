import { PDF_NOUN } from '@/components/pdf-workspace/nouns';
import { baseName, pdfName } from '@/components/pdf-workspace/names';
import type { Plan } from '@/components/pdf-workspace/tool';
import { PAGES, count, filesReason } from '@/components/pdf-workspace/words';
import type { Item, State } from '@/components/pdf-workspace/workspace';
import { formatBytes } from '@/lib/files/bytes';
import type { PdfFacts } from '@/lib/pdf/open';
import type { PdfPart, PdfSource } from '@/lib/pdf/protocol';
import { formatPages } from '@/lib/pdf/ranges';

export interface MergeOptions {
  /** The pages to use, from 0 and in their order; null for all of them. */
  pages: readonly number[] | null;
}

export interface MergeSettings {
  /** As typed; empty for the suggested one. */
  name: string;
}

export type MergeItem = Item<PdfFacts, MergeOptions>;
export type MergeState = State<PdfFacts, MergeOptions, MergeSettings>;

/** The pages of a file that go into the new one. None while it can't be read. */
export function pagesUsed({ load, options }: MergeItem): readonly number[] {
  if (load.status !== 'ready') return [];
  return options.pages ?? load.facts.sizes.map((_, page) => page);
}

/** "Pages 1-3, 5 (4 of 12)", or nothing to say when all of them are used. */
export function pagesDetail({ load, options }: MergeItem): string | undefined {
  if (load.status !== 'ready' || !options.pages) return undefined;
  const total = load.facts.sizes.length.toLocaleString('en-US');
  return `${options.pages.length === 1 ? 'Page' : 'Pages'} ${formatPages(options.pages)} (${options.pages.length.toLocaleString('en-US')} of ${total})`;
}

const pagesIn = (items: readonly MergeItem[]) =>
  items.reduce((sum, item) => sum + pagesUsed(item).length, 0);

/** "3 PDFs · 24 pages · 4.2 MB". */
export function summary({ items }: MergeState): string {
  const pages = pagesIn(items);
  return [
    count(items.length, PDF_NOUN),
    pages > 0 && count(pages, PAGES),
    formatBytes(items.reduce((sum, { file }) => sum + file.size, 0)),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Named after the first file, unless the visitor gives it a name. */
export const suggestedName = ([first]: readonly MergeItem[]) =>
  first ? `${baseName(first.file)}-merged` : 'merged';

export const newName = ({ settings, items }: MergeState) =>
  pdfName(settings.name, suggestedName(items));

export function planMerge({ items }: MergeState): Omit<Plan, 'make'> {
  const files = count(items.length, PDF_NOUN);
  const { problem, missing } = filesReason(items, PDF_NOUN);
  const pages = pagesIn(items);
  return {
    label: `Merge ${files}${pages > 0 ? `, ${count(pages, PAGES)}` : ''}`,
    busy: `Merging ${files}…`,
    problem,
    missing: missing ?? alone(items),
  };
}

/** One whole file merged with nothing would only be a copy of it. Some of its pages are not. */
function alone(items: readonly MergeItem[]): string | null {
  return items.length === 1 && !items[0]!.options.pages ? 'Add another PDF to merge.' : null;
}

/** The size of each page of the new PDF. */
export const newSizes = (items: readonly MergeItem[]) =>
  items.flatMap((item) =>
    item.load.status === 'ready'
      ? pagesUsed(item).map((page) => (item.load as { facts: PdfFacts }).facts.sizes[page]!)
      : [],
  );

/** What the engine is asked to do. */
export function mergeJob(items: readonly MergeItem[]): { sources: PdfSource[]; parts: PdfPart[] } {
  return {
    sources: items.map(({ file, password }) => ({ file, password })),
    parts: items.map((item, source) => ({ source, pages: [...pagesUsed(item)] })),
  };
}

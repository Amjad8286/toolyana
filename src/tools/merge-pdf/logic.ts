import { PDF_NOUN } from '@/components/pdf-workspace/nouns';
import { baseName, pdfName } from '@/components/pdf-workspace/names';
import {
  pagesInAll,
  pagesUsed,
  type PagesItem,
  type PagesOption,
} from '@/components/pdf-workspace/pages';
import type { Plan } from '@/components/pdf-workspace/tool';
import { PAGES, count, filesReason } from '@/components/pdf-workspace/words';
import type { State } from '@/components/pdf-workspace/workspace';
import type { PdfFacts } from '@/lib/pdf/open';
import type { PdfPart, PdfSource } from '@/lib/pdf/protocol';

export interface MergeSettings {
  /** As typed; empty for the suggested one. */
  name: string;
}

export type MergeState = State<PdfFacts, PagesOption, MergeSettings>;

/** Named after the first file, unless the visitor gives it a name. */
export const suggestedName = ([first]: readonly PagesItem[]) =>
  first ? `${baseName(first.file)}-merged` : 'merged';

export const newName = ({ settings, items }: MergeState) =>
  pdfName(settings.name, suggestedName(items));

export function planMerge({ items }: MergeState): Omit<Plan, 'make'> {
  const files = count(items.length, PDF_NOUN);
  const { problem, missing } = filesReason(items, PDF_NOUN);
  const pages = pagesInAll(items);
  return {
    label: `Merge ${files}${pages > 0 ? `, ${count(pages, PAGES)}` : ''}`,
    busy: `Merging ${files}…`,
    problem,
    missing: missing ?? alone(items),
  };
}

/** One whole file merged with nothing would only be a copy of it. Some of its pages are not. */
function alone(items: readonly PagesItem[]): string | null {
  return items.length === 1 && !items[0]!.options.pages ? 'Add another PDF to merge.' : null;
}

/** The size of each page of the new PDF. */
export const newSizes = (items: readonly PagesItem[]) =>
  items.flatMap((item) =>
    item.load.status === 'ready'
      ? pagesUsed(item).map((page) => (item.load as { facts: PdfFacts }).facts.sizes[page]!)
      : [],
  );

/** What the engine is asked to do. */
export function mergeJob(items: readonly PagesItem[]): { sources: PdfSource[]; parts: PdfPart[] } {
  return {
    sources: items.map(({ file, password }) => ({ file, password })),
    parts: items.map((item, source) => ({ source, pages: [...pagesUsed(item)] })),
  };
}

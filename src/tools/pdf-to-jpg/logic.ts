import { baseName } from '@/components/pdf-workspace/names';
import { PDF_NOUN } from '@/components/pdf-workspace/nouns';
import {
  pagesInAll,
  pagesUsed,
  type PagesItem,
  type PagesOption,
} from '@/components/pdf-workspace/pages';
import type { Plan } from '@/components/pdf-workspace/tool';
import { PAGES, count, filesReason } from '@/components/pdf-workspace/words';
import type { State } from '@/components/pdf-workspace/workspace';
import { formatBytes } from '@/lib/files/bytes';
import { claimName } from '@/lib/files/names';
import type { Size } from '@/lib/image/types';
import type { PdfFacts } from '@/lib/pdf/open';
import type { PdfSource } from '@/lib/pdf/protocol';

export type Dpi = '72' | '150' | '300';

export interface ImageSettings {
  format: 'jpeg' | 'png';
  dpi: Dpi;
}

export const DEFAULT_SETTINGS: ImageSettings = { format: 'jpeg', dpi: '150' };

export type ImagesState = State<PdfFacts, PagesOption, ImageSettings>;

const NAMES = { jpeg: 'JPG', png: 'PNG' } as const;
const ENDINGS = { jpeg: 'jpg', png: 'png' } as const;

/** A choice of pages without its repeats, in the order of the pages; null if it's all of them. */
export function eachOnce(pages: readonly number[] | null, total: number): number[] | null {
  // Saved a second time, a page would only give the same picture.
  const once = [...new Set(pages)].sort((a, b) => a - b);
  return pages && once.length < total ? once : null;
}

export interface ImageJob {
  source: PdfSource;
  pages: readonly number[];
  /** A file name for each page: "report-page-03.jpg", with zeros so that they sort. */
  names: string[];
}

/** What to save from each file. */
export function imageJobs({ items, settings }: ImagesState): ImageJob[] {
  const taken = new Set<string>();
  const ending = ENDINGS[settings.format];
  return items.map((item) => {
    const { file, password, load } = item;
    const total = load.status === 'ready' ? load.facts.sizes.length : 0;
    const digits = String(total).length;
    const pages = pagesUsed(item);
    const names = pages.map((page) => {
      const number = String(page + 1).padStart(digits, '0');
      const name = total === 1 ? baseName(file) : `${baseName(file)}-page-${number}`;
      return claimName(taken, `${name}.${ending}`);
    });
    return { source: { file, password }, pages, names };
  });
}

export function planImages({ items, settings }: ImagesState): Omit<Plan, 'make'> {
  const pages = pagesInAll(items);
  const format = NAMES[settings.format];
  return {
    label: pages > 0 ? `Save ${count(pages, PAGES)} as ${format}` : `Save as ${format}`,
    busy: `Saving ${count(pages, PAGES)}…`,
    ...filesReason(items, PDF_NOUN),
  };
}

const pixels = ({ width, height }: Size) =>
  `${width.toLocaleString('en-US')} × ${height.toLocaleString('en-US')}`;

/** How large the first picture gets, as upload forms often ask for a size in pixels. */
export function sizeHint({ items, settings }: ImagesState): string | null {
  const item = items.find(({ load }) => load.status === 'ready');
  const first = item && pagesUsed(item)[0];
  if (item?.load.status !== 'ready' || first === undefined) return null;
  const { sizes } = item.load.facts;
  const { width, height } = sizes[first]!;
  const at = (points: number) => Math.max(1, Math.round((points * Number(settings.dpi)) / 72));
  const which = sizes.length === 1 && items.length === 1 ? 'The page' : 'The first page';
  return `${which} becomes ${pixels({ width: at(width), height: at(height) })} pixels.`;
}

type Saved = Size & { blob: Blob; dpi: number };

/** "1,240 × 1,754 px · 420 KB". */
export const detailOf = (picture: Omit<Saved, 'dpi'>) =>
  `${pixels(picture)} px · ${formatBytes(picture.blob.size)}`;

export const noteFor = ({ dpi }: Pick<Saved, 'dpi'>, wanted: number): string | undefined =>
  dpi < wanted
    ? `This page is too large for ${wanted} DPI in a browser. It was saved at ${dpi} DPI.`
    : undefined;

/** Under the results heading: "JPG at 150 DPI · 4.2 MB". */
export const doneSummary = (
  files: readonly { blob: Blob }[],
  { settings }: Pick<ImagesState, 'settings'>,
) =>
  `${NAMES[settings.format]} at ${settings.dpi} DPI · ${formatBytes(files.reduce((sum, { blob }) => sum + blob.size, 0))}`;

/** Without ".zip". */
export const zipName = (items: readonly PagesItem[]) =>
  items.length === 1 ? `${baseName(items[0]!.file)}-images` : 'images';

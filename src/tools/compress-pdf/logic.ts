import { baseName } from '@/components/pdf-workspace/names';
import { PDF_NOUN } from '@/components/pdf-workspace/nouns';
import type { PagesOption } from '@/components/pdf-workspace/pages';
import type { Plan } from '@/components/pdf-workspace/tool';
import { PAGES, count, filesReason } from '@/components/pdf-workspace/words';
import type { Made, State } from '@/components/pdf-workspace/workspace';
import { formatBytes, savedPercent, sizeChange } from '@/lib/files/bytes';
import { claimName } from '@/lib/files/names';
import type { PictureCounts } from '@/lib/pdf/compress';
import type { PdfFacts } from '@/lib/pdf/open';
import type { Smaller } from '@/lib/pdf/protocol';

/** How far the pictures go: at most so many dots an inch, saved as JPG at a quality of 1 to 100. */
export const LEVELS = {
  light: { name: 'Light', dpi: 220, quality: 80 },
  medium: { name: 'Medium', dpi: 150, quality: 70 },
  strong: { name: 'Strong', dpi: 100, quality: 50 },
} as const;

export type Level = keyof typeof LEVELS;

export interface CompressOptions {
  level: Level;
}

export const DEFAULT_SETTINGS: CompressOptions = { level: 'medium' };

export type CompressState = State<PdfFacts, PagesOption, CompressOptions>;

export function planCompress({ items }: CompressState): Omit<Plan, 'make'> {
  const several = items.length > 1;
  const files = count(items.length, PDF_NOUN);
  return {
    label: several ? `Compress ${files}` : 'Compress PDF',
    busy: several ? `Compressing ${files}…` : 'Compressing your PDF…',
    ...filesReason(items, PDF_NOUN),
  };
}

/** Below this, in percent, a visitor may wonder why so little was saved. */
const LITTLE = 10;

const names = Object.values(LEVELS).map(({ name }) => name);

/** Why a file could hardly be made smaller, and what may still help. */
function reasonFor({ pictures, shrunk, left }: PictureCounts, level: Level): string {
  if (left > 0) {
    const { name } = LEVELS[level];
    const stronger = names.slice(names.indexOf(name) + 1).join(' or ');
    return stronger
      ? `its pictures can’t get much smaller at ${name}. ${stronger} may do more.`
      : 'its pictures can’t get much smaller.';
  }
  if (pictures === 0) return 'it has no large pictures, and the rest is packed tightly already.';
  return shrunk > 0
    ? 'its pictures take up little of it, and the rest is packed tightly already.'
    : 'its pictures are of a kind this tool can’t make smaller, such as black-and-white scans, which are small already.';
}

/** The files to save, one for each PDF. One that couldn't get smaller comes back as it was. */
export function madeFrom({ items, settings: { level } }: CompressState, results: Smaller[]) {
  const taken = new Set<string>();
  /** For one file alone, the heading says it. */
  const detail = (pages: number, change: string) =>
    items.length > 1 ? `${count(pages, PAGES)} · ${change}` : undefined;
  return results.map(({ file: blob, ...counts }, i): Made => {
    const { file, password, load } = items[i]!;
    const sizes = load.status === 'ready' ? load.facts.sizes : [];
    if (!blob)
      return {
        name: claimName(taken, `${baseName(file)}.pdf`),
        // Some systems give a file no type, and then a browser wouldn't show it as a PDF.
        blob: file.slice(0, file.size, 'application/pdf'),
        password,
        sizes,
        detail: detail(sizes.length, `${formatBytes(file.size)}, unchanged`),
        note: `Nothing was changed: ${reasonFor(counts, level)}`,
      };
    const little = savedPercent(file.size, blob.size) < LITTLE;
    return {
      name: claimName(taken, `${baseName(file)}-compressed.pdf`),
      blob,
      sizes,
      detail: detail(sizes.length, sizeChange(file.size, blob.size)),
      note: little ? `There was little to save: ${reasonFor(counts, level)}` : undefined,
    };
  });
}

const totals = (files: readonly { blob: Blob }[], { items }: Pick<CompressState, 'items'>) => ({
  before: items.reduce((sum, { file }) => sum + file.size, 0),
  after: files.reduce((sum, { blob }) => sum + blob.size, 0),
});

export function doneTitle(
  files: readonly { blob: Blob }[],
  state: Pick<CompressState, 'items'>,
): string {
  const { before, after } = totals(files, state);
  const outcome = after < before ? 'ready' : 'already compressed';
  return files.length === 1
    ? `Your PDF is ${outcome}`
    : `Your ${count(files.length, PDF_NOUN)} are ${outcome}`;
}

/** Under the results heading: what was saved in all. */
export function doneSummary(
  files: readonly { blob: Blob }[],
  state: Pick<CompressState, 'items'>,
): string {
  const { before, after } = totals(files, state);
  if (after < before) return sizeChange(before, after);
  return `Still ${formatBytes(before)}${files.length > 1 ? ' in all' : ''}`;
}

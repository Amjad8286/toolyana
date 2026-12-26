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
import { SOFT_FROM } from './limit';

/** How far the pictures go: at most so many dots an inch, saved as JPG at a quality of 1 to 100. */
export const LEVELS = {
  light: { name: 'Light', dpi: 220, quality: 80 },
  medium: { name: 'Medium', dpi: 150, quality: 70 },
  strong: { name: 'Strong', dpi: 100, quality: 50 },
} as const;

export type Level = keyof typeof LEVELS;

/** Sizes that upload forms often ask for, in KB. */
export const TARGET_PRESETS = [100, 200, 500, 1000, 2000] as const;
export const MIN_TARGET_KB = 10;
export const MAX_TARGET_KB = 50_000;

export interface CompressOptions {
  /** By how far the pictures go, or by how large a file may be. */
  mode: 'level' | 'size';
  level: Level;
  /** In KB. */
  target: (typeof TARGET_PRESETS)[number] | 'custom';
  customKb: number | '';
}

export const DEFAULT_SETTINGS: CompressOptions = {
  mode: 'level',
  level: 'medium',
  target: 200,
  customKb: 300,
};

export const n = (value: number) => value.toLocaleString('en-US');

/** "200 KB", "2 MB". */
export const kbLabel = (kb: number) =>
  kb >= 1000 && kb % 1000 === 0 ? `${n(kb / 1000)} MB` : `${n(kb)} KB`;

const kbOf = ({ target, customKb }: CompressOptions) => (target === 'custom' ? customKb : target);

/** What is wrong with the size that was typed, or null. */
export function sizeProblem(settings: CompressOptions): string | null {
  const kb = kbOf(settings);
  if (settings.mode === 'level' || (kb !== '' && kb >= MIN_TARGET_KB && kb <= MAX_TARGET_KB))
    return null;
  return `Enter a size from ${n(MIN_TARGET_KB)} to ${n(MAX_TARGET_KB)} KB.`;
}

/** The size that files have to fit, or null when there is none. */
export function limitOf(settings: CompressOptions): { bytes: number; label: string } | null {
  if (settings.mode === 'level') return null;
  const kb = Number(kbOf(settings));
  // The smaller way to count a KB, so that the file fits whichever way a form counts.
  return { bytes: Math.floor(kb * 1000), label: kbLabel(kb) };
}

export type CompressState = State<PdfFacts, PagesOption, CompressOptions>;

export function planCompress({ items, settings }: CompressState): Omit<Plan, 'make'> {
  const several = items.length > 1;
  const files = count(items.length, PDF_NOUN);
  const { problem, missing } = filesReason(items, PDF_NOUN);
  return {
    label: several ? `Compress ${files}` : 'Compress PDF',
    busy: several ? `Compressing ${files}…` : 'Compressing your PDF…',
    missing,
    problem: problem ?? sizeProblem(settings),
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

/** What became of a file. `step`: how far its pictures went to get under a size. */
export type Outcome = Smaller & { step?: number };

/** What to know about a file that had to fit a size, if anything. */
function limitNote(
  { shrunk, left, pictures, step = 0 }: Outcome,
  { size, pages, limit }: { size: number; pages: number; limit: { bytes: number; label: string } },
): string | undefined {
  if (size <= limit.bytes)
    return step >= SOFT_FROM
      ? 'Its pictures had to get much softer to fit. Check that you can still read everything.'
      : undefined;
  let why = 'its pictures can’t get smaller and stay readable';
  if (pictures === 0) why = 'it has no large pictures to make smaller';
  else if (shrunk + left === 0)
    why = 'its pictures are of a kind this tool can’t make smaller, such as black-and-white scans';
  const help = pages > 1 ? ' With Split PDF you can keep only the pages you need.' : '';
  return `Still over ${limit.label}: ${why}.${help}`;
}

/** The files to save, one for each PDF. One that couldn't get smaller comes back as it was. */
export function madeFrom({ items, settings }: CompressState, results: Outcome[]) {
  const { level } = settings;
  const limit = limitOf(settings);
  const taken = new Set<string>();
  /** For one file alone, the heading says it. */
  const detail = (pages: number, change: string) =>
    items.length > 1 ? `${count(pages, PAGES)} · ${change}` : undefined;
  return results.map((result, i): Made => {
    const { file: blob, ...counts } = result;
    const { file, password, load } = items[i]!;
    const sizes = load.status === 'ready' ? load.facts.sizes : [];
    const size = blob?.size ?? file.size;
    const fitNote = limit && limitNote(result, { size, pages: sizes.length, limit });
    if (!blob)
      return {
        name: claimName(taken, `${baseName(file)}.pdf`),
        // Some systems give a file no type, and then a browser wouldn't show it as a PDF.
        blob: file.slice(0, file.size, 'application/pdf'),
        password,
        sizes,
        detail: detail(sizes.length, `${formatBytes(file.size)}, unchanged`),
        note: !limit
          ? `Nothing was changed: ${reasonFor(counts, level)}`
          : (fitNote ?? `It was under ${limit.label} already, so nothing was changed.`),
      };
    const little = savedPercent(file.size, blob.size) < LITTLE;
    return {
      name: claimName(taken, `${baseName(file)}-compressed.pdf`),
      blob,
      sizes,
      detail: detail(sizes.length, sizeChange(file.size, blob.size)),
      note: limit
        ? (fitNote ?? undefined)
        : little
          ? `There was little to save: ${reasonFor(counts, level)}`
          : undefined,
    };
  });
}

const totals = (files: readonly { blob: Blob }[], { items }: Pick<CompressState, 'items'>) => ({
  before: items.reduce((sum, { file }) => sum + file.size, 0),
  after: files.reduce((sum, { blob }) => sum + blob.size, 0),
});

export function doneTitle(
  files: readonly { blob: Blob }[],
  state: Pick<CompressState, 'items' | 'settings'>,
): string {
  const limit = limitOf(state.settings);
  if (limit) {
    const fit = files.filter(({ blob }) => blob.size <= limit.bytes).length;
    const all = files.length === 1 ? 'Your PDF is' : `Your ${count(files.length, PDF_NOUN)} are`;
    if (fit === files.length) return `${all} under ${limit.label}`;
    if (fit === 0) return `${all} still over ${limit.label}`;
    return `${n(fit)} of your ${count(files.length, PDF_NOUN)} ${fit === 1 ? 'is' : 'are'} under ${limit.label}`;
  }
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

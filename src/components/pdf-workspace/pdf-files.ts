import { FileUp } from 'lucide-react';
import type { DropWords } from '@/components/files/DropZone';
import { CancelledError, PdfJobError, getPdfEngine } from '@/lib/pdf/engine';
import { PdfError, pdfErrorMessage, toPdfErrorCode } from '@/lib/pdf/errors';
import { thumbnails } from '@/lib/pdf/draw';
import type { PdfFacts } from '@/lib/pdf/open';
import { RunFailed, type Item, type Kind, type Loaded } from './workspace';

/** What the tools that take PDFs have in common: reading them, and what to say about them. */

export const PDF_WORDS: DropWords = {
  icon: FileUp,
  drop: 'Drop your PDFs here',
  dropping: 'Drop to add your PDFs',
  add: 'Add your PDFs',
  choose: 'Choose PDFs',
  hint: 'or choose them from your device',
  formats: 'Up to 500 MB each. Files with a password work too, if you know it.',
  privacy: 'Your files stay on your device',
  accept: 'application/pdf,.pdf',
  multiple: true,
};

/** Reading a file takes a few times its size in memory, and tabs have a limit. */
const MAX_BYTES = 500 * 1024 * 1024;

async function read(
  file: File,
  { password, signal }: { password?: string; signal: AbortSignal },
): Promise<Loaded<PdfFacts>> {
  try {
    if (file.size > MAX_BYTES) throw new PdfError('too-big');
    return {
      status: 'ready',
      facts: await getPdfEngine().inspect({ file, password }, { signal }),
    };
  } catch (error) {
    if (error instanceof CancelledError) throw error;
    const code = toPdfErrorCode(error);
    if (code === 'needs-password' || code === 'wrong-password')
      return { status: 'locked', wrong: code === 'wrong-password' };
    const why =
      code === 'not-pdf' || code === 'is-image'
        ? 'kind'
        : code === 'code-unavailable'
          ? 'code'
          : 'file';
    return { status: 'error', message: pdfErrorMessage(code), why };
  }
}

/** How a workspace of PDFs reads and lets go of its files. */
export const PDF_KIND = {
  likely: (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name),
  read,
  release: (item: Item<PdfFacts, unknown>) => thumbnails.drop(item.id),
} satisfies Partial<Kind<PdfFacts, unknown, unknown>>;

/** Turns a failed job into words, naming the file it was about when that is known. */
export async function explained<T>(names: readonly string[], work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof CancelledError || error instanceof RunFailed) throw error;
    const message = pdfErrorMessage(toPdfErrorCode(error));
    const name = error instanceof PdfJobError ? names[error.item ?? -1] : undefined;
    throw new RunFailed(name && names.length > 1 ? `“${name}”: ${message}` : message);
  }
}

/** What a tool makes, as the notes call it, and how a note about opening it starts. */
const OPENS = {
  'the new PDF': 'The new PDF opens',
  'the new PDFs': 'The new PDFs open',
  'the images': 'The images open',
};
export type Target = keyof typeof OPENS;

/**
 * What to know before the new files are made: what they can't keep, and what the old ones allow.
 * `keepsAll`: bookmarks and attached files are in the new ones too.
 */
export function goodToKnow(
  files: readonly { name: string; facts: PdfFacts }[],
  target: Target,
  { keepsAll = false }: { keepsAll?: boolean } = {},
): string[] {
  const images = target === 'the images';
  const those = (test: (facts: PdfFacts) => boolean) => files.filter(({ facts }) => test(facts));
  const subject = (list: readonly { name: string }[]) =>
    files.length === 1
      ? 'This PDF'
      : list.length === 1
        ? `“${list[0]!.name}”`
        : `${list.length} PDFs`;
  const notes: string[] = [];

  const limited = those((facts) => facts.lock === 'limits');
  if (limited.length > 0)
    notes.push(
      `${subject(limited)} ${limited.length === 1 ? 'opens' : 'open'} without a password, but ${limited.length === 1 ? 'its author limits' : 'their authors limit'} what may be done with ${limited.length === 1 ? 'it' : 'them'}. Go on only if you’re allowed to.`,
    );
  // An image never was more than what shows, so there is nothing to lose.
  const signed = images ? [] : those((facts) => facts.signed);
  if (signed.length > 0)
    notes.push(
      `${subject(signed)} ${signed.length === 1 ? 'is' : 'are'} signed. The stamp still shows in ${target}, but the signature itself is no longer valid.`,
    );
  if (files.some(({ facts }) => facts.lock === 'password'))
    notes.push(`${OPENS[target]} without a password.`);
  if (images || keepsAll) return notes;
  const lost = [
    files.some(({ facts }) => facts.bookmarks) && 'bookmarks',
    files.some(({ facts }) => facts.attachments) && 'attached files',
  ].filter(Boolean);
  if (lost.length > 0) notes.push(`Not kept in ${target}: ${lost.join(' and ')}.`);
  return notes;
}

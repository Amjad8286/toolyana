import { sameFile } from '@/lib/files/bytes';
import { compress, type CompressSettings } from './compress';
import { Assembly } from './copy';
import { PdfError, toPdfErrorCode } from './errors';
import { shrinkThrough } from './line';
import { factsOf, openPdf, type OpenPdf } from './open';
import type { ImagePage, PdfPart, PdfRequest, PdfResult, PdfSource, Smaller } from './protocol';

/**
 * Does the work on PDFs: in a worker, or on the page itself when workers can't be used. It keeps
 * nothing between requests, so a job that is stopped leaves nothing behind.
 */

type OnProgress = (progress: number) => void;

/** An error that says which source or image it came from. */
class ItemError extends Error {
  constructor(
    readonly item: number,
    readonly reason: unknown,
  ) {
    super();
  }
}

async function about<T>(item: number, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw new ItemError(item, error);
  }
}

const open = async ({ file, password }: PdfSource): Promise<OpenPdf> =>
  openPdf(new Uint8Array(await file.arrayBuffer()), password);

const toBlob = (parts: Uint8Array<ArrayBuffer>[]) => new Blob(parts, { type: 'application/pdf' });

function checkPages(source: OpenPdf, pages: readonly number[]) {
  // The file was read before, so this only happens if it changed on the disk since then.
  if (pages.some((page) => !source.pages[page])) throw new PdfError('file-changed');
}

/** For each source, the first one that is the same file: itself, unless a file was added twice. */
async function firstOfEach(sources: readonly PdfSource[]): Promise<number[]> {
  const first: number[] = [];
  for (const [i, { file }] of sources.entries()) {
    let twin = i;
    for (let k = 0; k < i && twin === i; k++) {
      // A file that can't be read is found out, and named, when it is opened.
      if (first[k] === k && (await sameFile(sources[k]!.file, file).catch(() => false))) twin = k;
    }
    first.push(twin);
  }
  return first;
}

async function merge(sources: PdfSource[], parts: PdfPart[], onProgress: OnProgress) {
  const first = await firstOfEach(sources);
  let total = 0;
  const placed = parts.map(({ source, pages }) => {
    const start = total;
    total += pages.length;
    return { source: first[source], pages, places: pages.map((_, i) => start + i) };
  });

  const assembly = await Assembly.create();
  let done = 0;
  for (const [i, source] of sources.entries()) {
    if (first[i] !== i) continue;
    const own = placed.filter((part) => part.source === i);
    const pages = own.flatMap((part) => part.pages);
    // One file at a time, and all its pages at once: what isn't needed of it is let go.
    await about(i, async () => {
      const opened = await open(source);
      checkPages(opened, pages);
      assembly.add(
        opened,
        pages,
        own.flatMap((part) => part.places),
      );
    });
    done += pages.length;
    onProgress(done / total);
  }
  return [toBlob(assembly.finish())];
}

async function split(source: PdfSource, groups: number[][], onProgress: OnProgress) {
  const opened = await open(source);
  const files: Blob[] = [];
  for (const pages of groups) {
    checkPages(opened, pages);
    const assembly = await Assembly.create();
    assembly.add(opened, pages);
    files.push(toBlob(assembly.finish()));
    onProgress(files.length / groups.length);
  }
  return files;
}

async function fromImages(images: ImagePage[], onProgress: OnProgress) {
  const assembly = await Assembly.create();
  for (const [i, { file, orientation, plan }] of images.entries()) {
    await about(i, async () =>
      assembly.addImage(new Uint8Array(await file.arrayBuffer()), orientation, plan),
    );
    onProgress((i + 1) / images.length);
  }
  return [toBlob(assembly.finish())];
}

/** A new file has to be at least this much smaller. Less isn't worth having two of them for. */
const MOST_OF_FILE = 0.98;

async function makeSmaller(
  source: PdfSource,
  settings: CompressSettings,
  maxBytes: number,
  port: MessagePort,
  onProgress: OnProgress,
): Promise<Smaller> {
  const { file: parts, ...counts } = await compress(
    await open(source),
    settings,
    shrinkThrough(port),
    onProgress,
  );
  const file = toBlob(parts);
  const before = source.file.size;
  const worthIt =
    file.size <= before * MOST_OF_FILE || (before > maxBytes && file.size <= maxBytes);
  return { file: worthIt ? file : null, ...counts };
}

export async function handlePdfRequest(
  request: PdfRequest,
  onProgress: OnProgress,
): Promise<PdfResult> {
  try {
    switch (request.type) {
      case 'ready':
        return { type: 'ready' };
      case 'inspect':
        return { type: 'inspected', facts: factsOf(await open(request.source)) };
      case 'merge':
        return { type: 'made', files: await merge(request.sources, request.parts, onProgress) };
      case 'split':
        return { type: 'made', files: await split(request.source, request.groups, onProgress) };
      case 'images':
        return { type: 'made', files: await fromImages(request.images, onProgress) };
      case 'compress': {
        const { source, settings, maxBytes = 0, port } = request;
        const smaller = await makeSmaller(source, settings, maxBytes, port, onProgress);
        return { type: 'compressed', ...smaller };
      }
    }
  } catch (error) {
    if (error instanceof ItemError)
      return { type: 'error', code: toPdfErrorCode(error.reason), item: error.item };
    return { type: 'error', code: toPdfErrorCode(error) };
  }
}

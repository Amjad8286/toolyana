import { explained } from '@/components/pdf-workspace/pdf-files';
import type { Job, Made } from '@/components/pdf-workspace/workspace';
import { PdfJobError, getPdfEngine } from '@/lib/pdf/engine';
import { PdfError } from '@/lib/pdf/errors';
import type { PdfSource } from '@/lib/pdf/protocol';
import { fitUnder, type Step } from './limit';
import { LEVELS, limitOf, madeFrom, type CompressState, type Outcome } from './logic';
import { shrinkPicture } from './pictures';

/** For a file that is small enough as it is. */
const UNTOUCHED: Outcome = { file: null, pictures: 0, shrunk: 0, left: 0 };

/** Makes the files smaller, one after the other: the pictures of one keep the device busy. */
export async function compressFiles(
  state: CompressState,
  { signal, onProgress }: Job,
): Promise<Made[]> {
  const { items, settings } = state;
  const limit = limitOf(settings);
  const names = items.map(({ file }) => file.name);
  const total = items.reduce((sum, { file }) => sum + file.size, 0);
  const results: Outcome[] = [];
  let before = 0;
  const run = (source: PdfSource, { dpi, quality }: Step, report: (part: number) => void) =>
    getPdfEngine().compress(source, { dpi, quality }, shrinkPicture(quality), {
      signal,
      onProgress: report,
      maxBytes: limit?.bytes,
    });
  for (const [i, { file, password }] of items.entries()) {
    const source = { file, password };
    const report = (part: number) => onProgress((before + part * file.size) / total);
    let work: Promise<Outcome>;
    if (!limit) work = run(source, LEVELS[settings.level], report);
    else if (file.size > limit.bytes)
      work = fitUnder(limit.bytes, (step, part) => run(source, step, part), report);
    else work = Promise.resolve(UNTOUCHED);
    const named = work.catch((error: unknown) => {
      throw error instanceof PdfError ? new PdfJobError(error.code, i) : error;
    });
    results.push(await explained(names, named));
    before += file.size;
    onProgress(before / total);
  }
  return madeFrom(state, results);
}

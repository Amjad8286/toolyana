import { explained } from '@/components/pdf-workspace/pdf-files';
import type { Job, Made } from '@/components/pdf-workspace/workspace';
import { PdfJobError, getPdfEngine } from '@/lib/pdf/engine';
import { PdfError } from '@/lib/pdf/errors';
import type { Smaller } from '@/lib/pdf/protocol';
import { LEVELS, madeFrom, type CompressState } from './logic';
import { shrinkPicture } from './pictures';

/** Makes the files smaller, one after the other: the pictures of one keep the device busy. */
export async function compressFiles(
  state: CompressState,
  { signal, onProgress }: Job,
): Promise<Made[]> {
  const { items, settings } = state;
  const { dpi, quality } = LEVELS[settings.level];
  const names = items.map(({ file }) => file.name);
  const total = items.reduce((sum, { file }) => sum + file.size, 0);
  const results: Smaller[] = [];
  let before = 0;
  for (const [i, { file, password }] of items.entries()) {
    const work = getPdfEngine()
      .compress({ file, password }, { dpi, quality }, shrinkPicture(quality), {
        signal,
        onProgress: (part) => onProgress((before + part * file.size) / total),
      })
      .catch((error: unknown) => {
        throw error instanceof PdfError ? new PdfJobError(error.code, i) : error;
      });
    results.push(await explained(names, work));
    before += file.size;
    onProgress(before / total);
  }
  return madeFrom(state, results);
}

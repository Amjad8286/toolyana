import { explained } from '@/components/pdf-workspace/pdf-files';
import { RunFailed, type Job, type Made } from '@/components/pdf-workspace/workspace';
import { PdfJobError } from '@/lib/pdf/engine';
import { PdfError } from '@/lib/pdf/errors';
import { PageFailed, exportPages } from '@/lib/pdf/export';
import { detailOf, imageJobs, noteFor, type ImagesState } from './logic';

/** Saves the chosen pages, one after the other: a page at 300 DPI takes 35 MB while it's drawn. */
export async function saveImages(state: ImagesState, { signal, onProgress }: Job): Promise<Made[]> {
  const jobs = imageJobs(state);
  const files = state.items.map(({ file }) => file.name);
  const dpi = Number(state.settings.dpi);
  const total = jobs.reduce((sum, { pages }) => sum + pages.length, 0);
  const made: Made[] = [];

  for (const [i, { source, pages, names }] of jobs.entries()) {
    const { load } = state.items[i]!;
    if (load.status !== 'ready') continue;
    const work = exportPages(
      source,
      pages,
      { format: state.settings.format, dpi },
      {
        signal,
        onPage(picture, page) {
          made.push({
            name: names[pages.indexOf(page)]!,
            blob: picture.blob,
            sizes: [load.facts.sizes[page]!],
            picture: picture.small,
            detail: detailOf(picture),
            note: noteFor(picture, dpi),
          });
          onProgress(made.length / total);
        },
      },
    ).catch((error: unknown) => {
      if (error instanceof PageFailed)
        throw new RunFailed(
          `Page ${error.page + 1} of “${files[i]}” couldn’t be drawn. It may be damaged. Leave it out, then try again.`,
        );
      throw error instanceof PdfError ? new PdfJobError(error.code, i) : error;
    });
    await explained(files, work);
  }
  return made;
}

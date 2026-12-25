import { explained } from '@/components/pdf-workspace/pdf-files';
import {
  RunFailed,
  type Job,
  type Kind,
  type Loaded,
  type Made,
} from '@/components/pdf-workspace/workspace';
import { mapInTurns } from '@/lib/files/turns';
import { CancelledError, getEngine } from '@/lib/image/engine';
import { ImageError, errorMessage, toErrorCode } from '@/lib/image/errors';
import { LIMITS } from '@/lib/image/limits';
import { readFileInfo } from '@/lib/image/sniff';
import type { ErrorCode, Operation } from '@/lib/image/types';
import { getPdfEngine } from '@/lib/pdf/engine';
import { canHold } from '@/lib/pdf/holds';
import type { ImagePage } from '@/lib/pdf/protocol';
import {
  formatFor,
  newName,
  orientationAfter,
  pageOf,
  type ImagesState,
  type PictureFacts,
  type PictureItem,
  type PictureOptions,
} from './logic';

/** Reading images, and turning them into the pages of a PDF. Browser only. */

let reads = 0;

function failed(code: ErrorCode): Loaded<PictureFacts> {
  const why =
    code === 'unsupported-format' ? 'kind' : code === 'codec-unavailable' ? 'code' : 'file';
  return { status: 'error', message: errorMessage(code), why };
}

async function read(file: File, { signal }: { signal: AbortSignal }) {
  if (file.size > LIMITS.maxFileBytes) return failed('file-too-large');
  // The code that makes the PDF loads meanwhile, so it is there even if the connection goes.
  void getPdfEngine()
    .prepare()
    .catch(() => {});
  const id = `picture-${++reads}`;
  const stop = () => getEngine().cancel(id);
  signal.addEventListener('abort', stop);
  try {
    const info = await readFileInfo(file);
    if (!info) return failed('unsupported-format');
    const { width, height, thumbnail } = await getEngine().probe(id, file, info);
    if (signal.aborted) throw new CancelledError();
    const thumbUrl = URL.createObjectURL(thumbnail);
    return { status: 'ready' as const, facts: { info, width, height, thumbUrl } };
  } catch (error) {
    if (error instanceof CancelledError) throw error;
    return failed(error instanceof DOMException ? 'decode-failed' : toErrorCode(error));
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

export const PICTURE_KIND = {
  read,
  release({ load }: PictureItem) {
    if (load.status === 'ready') URL.revokeObjectURL(load.facts.thumbUrl);
  },
} satisfies Partial<Kind<PictureFacts, PictureOptions, unknown>>;

const WHITE = '#ffffff';
/** High enough that nobody sees a difference, and a third of the size of a perfect copy. */
const QUALITY = 0.92;

/** A JPG or PNG copy of an image that a PDF can't hold as it is. */
async function convert(id: string, file: File, { info, width, height }: PictureFacts) {
  const save = (operations: Operation[]) =>
    getEngine().process(id, {
      file,
      info,
      size: { width, height },
      operations,
      // See-through parts show the paper, which is white.
      output: { format: formatFor(info.format), quality: QUALITY, background: WHITE },
    });
  try {
    return (await save([])).blob;
  } catch (error) {
    // Some phones can't save a very large picture whole. It goes in as large as they can.
    if (!(error instanceof ImageError) || error.code !== 'too-large' || !error.suggestion)
      throw error;
    const smaller = {
      kind: 'resize',
      fit: 'stretch',
      barColor: WHITE,
      ...error.suggestion,
    } as const;
    return (await save([smaller])).blob;
  }
}

/** How many images are read or converted at once. The image engine does fewer on small devices. */
const AT_ONCE = 4;
/** The part of the work, for the progress bar, that comes before the PDF itself. */
const PREPARING = 0.6;

export async function makePdf(state: ImagesState, { signal, onProgress }: Job): Promise<Made[]> {
  const { items, settings } = state;
  const stop = () => getEngine().cancelProcessing(items.map(({ id }) => id));

  async function pageFor(item: PictureItem): Promise<ImagePage> {
    const { id, file, load, options } = item;
    if (load.status !== 'ready') throw new RunFailed(`“${file.name}” couldn’t be read.`);
    const { info } = load.facts;
    const plan = pageOf(item, settings)!;
    if (info.format === 'jpeg' || info.format === 'png') {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (signal.aborted) throw new CancelledError();
      if (canHold(bytes))
        return { file, orientation: orientationAfter(info.orientation, options.turn), plan };
    }
    // The copy is upright already.
    const copy = await convert(id, file, load.facts);
    return { file: copy, orientation: orientationAfter(1, options.turn), plan };
  }

  signal.addEventListener('abort', stop);
  try {
    let done = 0;
    const images = await mapInTurns(items, AT_ONCE, async (item) => {
      try {
        const image = await pageFor(item);
        onProgress((++done / items.length) * PREPARING);
        return image;
      } catch (error) {
        if (error instanceof CancelledError || error instanceof RunFailed) throw error;
        const code = error instanceof DOMException ? 'decode-failed' : toErrorCode(error);
        throw new RunFailed(`“${item.file.name}”: ${errorMessage(code)}`);
      }
    });
    const work = getPdfEngine().images(images, {
      signal,
      onProgress: (part) => onProgress(PREPARING + part * (1 - PREPARING)),
    });
    const [blob] = await explained(
      items.map(({ file }) => file.name),
      work,
    );
    return [{ name: newName(state), blob: blob!, sizes: images.map(({ plan }) => plan.page) }];
  } finally {
    signal.removeEventListener('abort', stop);
    // If one image failed, the others needn't be finished.
    stop();
  }
}

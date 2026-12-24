import { createSurface, drawStepped, releaseSurface } from './canvas';
import { decodeBitmap, decodeImage } from './decode';
import { ImageError, toErrorCode } from './errors';
import { fitWithin, previewOperations } from './geometry';
import type { CanvasLimit } from './limits';
import { makeThumbnail, runPipeline } from './pipeline';
import type { WorkerRequest, WorkerResult } from './protocol';
import type { Operation } from './types';

/**
 * Does one request. Shared by the module worker and the main-thread fallback, so both run the
 * same code. Errors come back as results with a code, never as exceptions.
 */

/** Frees the watermarks the page drew for a job, once it is done with them. */
function closeMarks(operations: readonly Operation[]) {
  for (const op of operations) if (op.kind === 'watermark') op.drawn?.bitmap.close();
}

/** A smaller copy of the file being previewed, reused while its settings change. */
let previewCache: { key: string; bitmap: ImageBitmap } | null = null;

/** A copy of `full` shrunk to fit `box`, drawn in halving steps; closes `full` if it made one. */
async function shrink(full: ImageBitmap, box: number, limit: CanvasLimit): Promise<ImageBitmap> {
  const size = { width: full.width, height: full.height };
  const kept = fitWithin(size, { width: box, height: box });
  if (kept.width === size.width && kept.height === size.height) return full;
  const surface = createSurface(kept.width, kept.height);
  try {
    drawStepped(surface.ctx, full, { x: 0, y: 0, ...size }, { x: 0, y: 0, ...kept }, limit.maxArea);
    return await createImageBitmap(surface.canvas);
  } finally {
    full.close();
    releaseSurface(surface);
  }
}

/**
 * The selected file with the current settings, small. Plans depend only on proportions, so a
 * smaller copy of the source with operations scaled to the preview gives the same framing.
 */
async function preview(
  request: Extract<WorkerRequest, { type: 'preview' }>,
): Promise<WorkerResult> {
  let source = request.source;
  if (!source) {
    if (previewCache?.key !== request.key) {
      previewCache?.bitmap.close();
      previewCache = null;
      // Twice the preview size: enough detail for crops, a fraction of the memory.
      const bitmap = await shrink(
        await decodeBitmap(request.file, request.info),
        request.box * 2,
        request.limit,
      );
      previewCache = { key: request.key, bitmap };
    }
    source = previewCache.bitmap;
  }

  try {
    const result = await runPipeline({
      source,
      info: request.info,
      operations: previewOperations(
        request.size,
        { width: source.width, height: source.height },
        request.operations,
        request.box,
      ),
      output: request.output,
      limit: request.limit,
      thumbnailSize: 0,
      fast: true,
    });
    return { type: 'preview', blob: result.blob, width: result.width, height: result.height };
  } finally {
    request.source?.close();
  }
}

export async function handleRequest(
  request: WorkerRequest,
  onProgress: (p: number) => void,
): Promise<WorkerResult> {
  try {
    return await respond(request, onProgress);
  } finally {
    if (request.type === 'process' || request.type === 'preview') closeMarks(request.operations);
  }
}

async function respond(
  request: WorkerRequest,
  onProgress: (p: number) => void,
): Promise<WorkerResult> {
  try {
    switch (request.type) {
      case 'caps': {
        const ok =
          typeof createImageBitmap === 'function' &&
          typeof OffscreenCanvas !== 'undefined' &&
          new OffscreenCanvas(1, 1).getContext('2d') !== null;
        return { type: 'caps', ok };
      }
      case 'probe': {
        // An SVG arrives drawn by the page, which can always show it.
        const { bitmap, native } = request.source
          ? { bitmap: request.source, native: true }
          : await decodeImage(request.file, request.info);
        try {
          const thumbnail = await makeThumbnail(bitmap, request.thumbnailSize, request.limit);
          const size = request.size ?? { width: bitmap.width, height: bitmap.height };
          return { type: 'probed', ...size, thumbnail, displayable: native };
        } finally {
          bitmap.close();
        }
      }
      case 'process': {
        const source = request.source ?? (await decodeBitmap(request.file, request.info));
        onProgress(0.2);
        try {
          const result = await runPipeline(
            { ...request, source, original: request.file },
            onProgress,
          );
          return { type: 'done', result };
        } finally {
          source.close();
        }
      }
      case 'preview':
        return await preview(request);
    }
  } catch (error) {
    return {
      type: 'error',
      code: toErrorCode(error),
      suggestion: error instanceof ImageError ? error.suggestion : undefined,
    };
  }
}

import type { CanvasLimit } from './limits';
import type { PipelineResult } from './pipeline';
import type { ErrorCode, ImageInfo, Notice, Operation, OutputSettings, Size } from './types';

/**
 * Messages between the page and an image worker. SVG never reaches a worker as text: the page
 * draws it and sends `source`, a transferred ImageBitmap. Watermarks come drawn the same way,
 * in their steps' `drawn`.
 */
export type WorkerRequest =
  | { type: 'caps' }
  | {
      type: 'probe';
      file: Blob;
      info: ImageInfo;
      source?: ImageBitmap;
      /** Size to report instead of the bitmap's (an SVG's own size). */
      size?: Size;
      thumbnailSize: number;
      limit: CanvasLimit;
    }
  | {
      type: 'process';
      file: Blob;
      info: ImageInfo;
      source?: ImageBitmap;
      /** The file's upright size, as probed: watermarks are drawn for it. */
      size: Size;
      operations: Operation[];
      output: OutputSettings;
      notices: Notice[];
      thumbnailSize: number;
      limit: CanvasLimit;
    }
  | {
      type: 'preview';
      /** Identifies the file, so its decoded copy can be reused while settings change. */
      key: string;
      file: Blob;
      info: ImageInfo;
      source?: ImageBitmap;
      /** The file's upright size: operations are in its pixels. */
      size: Size;
      operations: Operation[];
      output: OutputSettings;
      /** Longest side of the preview. */
      box: number;
      limit: CanvasLimit;
    };

export type WorkerResult =
  | { type: 'caps'; ok: boolean }
  | {
      type: 'probed';
      width: number;
      height: number;
      thumbnail: Blob;
      /** The page can show the original in an <img> (not a HEIC outside Safari). */
      displayable: boolean;
    }
  | { type: 'done'; result: PipelineResult }
  | { type: 'preview'; blob: Blob; width: number; height: number }
  | { type: 'error'; code: ErrorCode; suggestion?: Size };

/** Page → worker. */
export interface RequestMessage {
  id: number;
  request: WorkerRequest;
}

/** Worker → page: progress while working, then exactly one result. */
export type ResponseMessage =
  { id: number; progress: number } | { id: number; result: WorkerResult };

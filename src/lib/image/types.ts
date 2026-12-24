/**
 * Shared types for the image engine. No React and no DOM: these travel between the page, the
 * workers and the tests.
 */

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Formats the engine can open, detected from a file's first bytes (never its name or MIME type). */
export type InputFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'bmp' | 'svg' | 'heic';

/** Formats the engine can be asked to write. `WRITABLE` in formats.ts lists the ones it can today. */
export type OutputFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'bmp' | 'ico';

/** What a tool asks for: a format, or "keep the input's format where it can be written". */
export type FormatChoice = OutputFormat | 'original';

/** How an image meets a target box when both sides are set. */
export type FitMethod = 'crop' | 'color-bars' | 'blur-bars' | 'transparent-bars' | 'stretch';

export interface ResizeOperation {
  kind: 'resize';
  width: number;
  height: number;
  fit: FitMethod;
  /** CSS hex colour for `color-bars`. */
  barColor: string;
}

/** One step of a job. Phase 1 has resize; crop, rotate, adjust and watermark join it later. */
export type Operation = ResizeOperation;

export interface OutputSettings {
  format: FormatChoice;
  /** 0–1, used by lossy formats. */
  quality: number;
  maxBytes?: number;
  /** CSS hex colour that transparency is flattened onto, for formats without transparency. */
  background: string;
}

/** What the first bytes of a file say about it. */
export interface ImageInfo {
  format: InputFormat;
  /** Size stored in the header, before EXIF orientation. Missing when the header can't say. */
  width?: number;
  height?: number;
  /** EXIF orientation, 1–8; 1 when there is none. */
  orientation: number;
  animated: boolean;
  hasExif: boolean;
  hasGps: boolean;
}

export type NoticeCode =
  | 'animated-first-frame'
  | 'format-fallback'
  | 'transparency-flattened'
  | 'not-enlarged'
  | 'svg-default-size'
  | 'kept-original';

/** Something the user should know about one result. */
export interface Notice {
  code: NoticeCode;
  /** The format the result was saved as (format-fallback, transparency-flattened). */
  format?: OutputFormat;
  /** The input format that could not be kept (format-fallback). */
  from?: InputFormat;
}

export type ErrorCode =
  | 'unsupported-format'
  | 'file-too-large'
  | 'decode-failed'
  | 'heic-unsupported'
  | 'too-large'
  | 'out-of-memory'
  | 'encode-failed'
  | 'unknown';

export interface Job {
  id: string;
  file: File;
  info: ImageInfo;
  operations: Operation[];
  output: OutputSettings;
}

export interface JobDone {
  status: 'done';
  blob: Blob;
  width: number;
  height: number;
  format: OutputFormat;
  notices: Notice[];
  /** A small copy of the result for the file grid. */
  thumbnail?: Blob;
  /** The original file is the result ("Already optimised"): it keeps its metadata. */
  keptOriginal?: boolean;
}

export type JobState =
  | { status: 'ready' }
  | { status: 'queued' }
  | { status: 'working'; progress: number }
  | JobDone
  | { status: 'error'; code: ErrorCode; suggestion?: Size }
  | { status: 'cancelled' };

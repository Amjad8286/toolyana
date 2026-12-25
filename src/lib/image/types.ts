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

/**
 * Keeps part of the image. Fractions (0–1) of the image the step gets, so a preview or a
 * rasterised SVG keeps the same part; the pipeline rounds them to whole pixels.
 */
export interface CropOperation {
  kind: 'crop';
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What a free angle does with the corners it leaves: fills them, leaves them clear, or cuts them off. */
export type CornerFill = 'color' | 'transparent' | 'crop';

/** Turns the image clockwise by `degrees`, then mirrors it as seen. */
export interface RotateOperation {
  kind: 'rotate';
  degrees: number;
  flipX: boolean;
  flipY: boolean;
  corners: CornerFill;
  /** CSS hex colour for `color` corners. */
  cornerColor: string;
}

/** All 0 changes nothing. */
export interface Adjustments {
  /** −1 (darker) to 1 (lighter). */
  brightness: number;
  /** −1 (flatter) to 1 (punchier). */
  contrast: number;
  /** −1 (bright tones toned down, to bring back detail) to 1 (brighter). */
  highlights: number;
  /** −1 (deeper) to 1 (dark tones lifted, to show what is in them). */
  shadows: number;
  /** 0 to 1: black lifted towards grey, for a soft, matte look. */
  fade: number;
  /** −1 (grey) to 1 (twice as vivid). */
  saturation: number;
  /** −1 to 1: like saturation, but strongest on the dullest colours. */
  vibrance: number;
  /** −1 (cooler, bluer) to 1 (warmer, more orange). */
  warmth: number;
  /** −1 (greener) to 1 (more magenta). */
  tint: number;
  /** 0 to 1 (a strong blur). */
  blur: number;
  /** 0 to 1. */
  sharpen: number;
  /** 0 to 1: how far towards grey. */
  greyscale: number;
  /** 0 to 1: how far towards sepia. */
  sepia: number;
  /** 0 to 1: how much the corners darken. */
  vignette: number;
}

/** Changes the colours and detail of every pixel. Radii follow the image's size. */
export interface AdjustOperation {
  kind: 'adjust';
  values: Adjustments;
}

export type WatermarkPosition =
  | 'top-left'
  | 'top'
  | 'top-right'
  | 'left'
  | 'center'
  | 'right'
  | 'bottom-left'
  | 'bottom'
  | 'bottom-right';

export type WatermarkFont = 'sans-serif' | 'serif' | 'monospace';

export interface TextContent {
  type: 'text';
  text: string;
  font: WatermarkFont;
  bold: boolean;
  /** CSS hex colour. */
  color: string;
  /** A soft shadow, so the text shows on light and dark parts of the image. */
  shadow: boolean;
}

/** A logo the visitor chose. It is read on the page and never leaves it. */
export interface LogoFile {
  /** Tells logos apart: a Blob says nothing about itself in JSON. */
  id: string;
  file: Blob;
  /** What its first bytes say: its format and how to turn it upright. */
  info: ImageInfo;
  /** Its own size, upright. */
  width: number;
  height: number;
}

export interface LogoContent {
  type: 'logo';
  logo: LogoFile;
}

export interface Watermark {
  content: TextContent | LogoContent;
  position: WatermarkPosition;
  /** Repeated across the whole image, in place of one copy at `position`. */
  tiled: boolean;
  /** 0–1. */
  opacity: number;
  /** A fraction of the image's shorter side: the text's font size, or the logo's longer side. */
  size: number;
  /** Degrees, clockwise, about the mark's own centre. */
  rotation: number;
  /** A fraction of the shorter side: the space from the edges, or between copies when tiled. */
  margin: number;
}

/** A mark drawn by the page at the size it gets: text and SVG need the page. */
export interface DrawnMark {
  bitmap: ImageBitmap;
  /** The size of the image it was drawn for. */
  image: Size;
}

/** Draws text or a logo over the image, once or tiled. */
export interface WatermarkOperation {
  kind: 'watermark';
  mark: Watermark;
  /** Added by the page just before the job goes to a worker. */
  drawn?: DrawnMark;
}

/** One step of a job. */
export type Operation =
  ResizeOperation | CropOperation | RotateOperation | AdjustOperation | WatermarkOperation;

export interface OutputSettings {
  format: FormatChoice;
  /** 0–1, used by lossy formats. */
  quality: number;
  /** A target size: the result is at most this many bytes when it can be. */
  maxBytes?: number;
  /** CSS hex colour that transparency is flattened onto, for formats without transparency. */
  background: string;
  /** Smallest files over speed: MozJPEG for JPG, oxipng for PNG (the compressor). */
  optimize?: boolean;
  /** For an optimised JPG of a grey picture: stored as grey, with no room for colours. */
  grey?: boolean;
  /** For "original": the formats an input may keep; the rest fall back. All writable by default. */
  keepFormats?: readonly OutputFormat[];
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
  /**
   * AVIF and HEIC: the file ends before the data its header lists, as when a copy was cut off.
   * Safari still decodes such a file, showing the missing picture as black.
   */
  truncated?: boolean;
}

export type NoticeCode =
  | 'animated-first-frame'
  | 'format-fallback'
  | 'transparency-flattened'
  | 'not-enlarged'
  | 'svg-default-size'
  | 'kept-original'
  | 'resized-for-target'
  | 'target-missed'
  | 'target-needs-lossy'
  | 'ico-limited';

/** Something the user should know about one result. */
export interface Notice {
  code: NoticeCode;
  /** The format the result was saved as (format-fallback, transparency-flattened). */
  format?: OutputFormat;
  /** The input format that could not be kept (format-fallback). */
  from?: InputFormat;
  /** The target size in bytes (resized-for-target, target-missed, target-needs-lossy). */
  bytes?: number;
  /** The size the result was given (resized-for-target, ico-limited). */
  size?: Size;
}

export type ErrorCode =
  | 'unsupported-format'
  | 'file-too-large'
  | 'decode-failed'
  | 'heic-unsupported'
  | 'too-large'
  | 'out-of-memory'
  | 'encode-failed'
  | 'codec-unavailable'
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

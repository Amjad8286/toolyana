import { FORMATS, INPUT_LABELS } from './formats';
import type { ErrorCode, Notice, Size } from './types';
import { kilobytes as kb } from './words';

/** An error the engine understands, carried across the worker boundary as its code. */
export class ImageError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly suggestion?: Size,
  ) {
    super(code);
    this.name = 'ImageError';
  }
}

export function toErrorCode(error: unknown): ErrorCode {
  if (error instanceof ImageError) return error.code;
  if (error instanceof RangeError) return 'out-of-memory';
  return 'unknown';
}

const n = (value: number) => value.toLocaleString('en-US');
const px = (size: Size | undefined) => (size ? `${n(size.width)} × ${n(size.height)} px` : '');

/** The size an image couldn't get under, if one of its notices says so. */
export function missedTarget(notices: readonly Notice[]): number | undefined {
  return notices.find(
    (notice) => notice.code === 'target-missed' || notice.code === 'target-needs-lossy',
  )?.bytes;
}

/** What happened, and what to do next, in plain words. */
export function errorMessage(code: ErrorCode, suggestion?: Size): string {
  switch (code) {
    case 'unsupported-format':
      return 'This file type isn’t supported. Use JPG, PNG, WebP, AVIF, GIF, BMP, SVG or HEIC.';
    case 'file-too-large':
      return 'This file is over 50 MB. Try a smaller file.';
    case 'decode-failed':
      return 'This image couldn’t be opened. The file may be damaged, or it may not really be an image.';
    case 'heic-unsupported':
      return 'This browser can’t open HEIC photos. Try another browser, or save the photo as JPG first.';
    case 'too-large':
      return suggestion
        ? `This image is too large for your browser. Try a width under ${n(suggestion.width)} px.`
        : 'This image is too large for your browser. Try a smaller size.';
    case 'out-of-memory':
      return 'Your browser ran out of memory on this image. Close other tabs, or try a smaller size.';
    case 'encode-failed':
      return 'This image couldn’t be saved in that format. Try JPG or PNG.';
    case 'codec-unavailable':
      return 'Part of this tool didn’t load. Check your connection, then try again.';
    default:
      return 'Something went wrong with this image. Try again.';
  }
}

export function noticeMessage(notice: Notice): string {
  const label = notice.format ? FORMATS[notice.format].label : 'This format';
  switch (notice.code) {
    case 'animated-first-frame':
      return 'Animated image: only the first frame was used.';
    case 'format-fallback':
      return `${notice.from ? INPUT_LABELS[notice.from] : 'This format'} can’t be saved here, so this was saved as ${label}.`;
    case 'transparency-flattened':
      return `${label} has no transparency, so see-through areas were filled with the background colour.`;
    case 'not-enlarged':
      return 'Already smaller than the new size, so it kept its size.';
    case 'svg-default-size':
      return 'This SVG has no size of its own, so it was drawn 1,024 px wide.';
    case 'resized-for-target':
      return `To get under ${kb(notice.bytes ?? 0)}, it was also made smaller: ${px(notice.size)}.`;
    case 'target-missed':
      return `It couldn’t get under ${kb(notice.bytes ?? 0)}, so this is the smallest version it could make.`;
    case 'target-needs-lossy':
      return `PNG keeps every detail, so it couldn’t get under ${kb(notice.bytes ?? 0)}. Choose WebP or JPG to go smaller.`;
    case 'ico-limited':
      return `Icons can be at most 256 × 256 px, so this one is ${px(notice.size)}.`;
    case 'kept-original':
      return 'Already optimised: saving it again made it bigger, so your original file was kept. Its hidden details (such as camera and location) were not removed.';
  }
}

import { drawStepped } from './canvas';
import { decodeBitmap } from './decode';
import { fitWithin, roundSize } from './geometry';
import { LIMITS, type CanvasLimit } from './limits';
import { SNIFF_BYTES, readImageInfo } from './sniff';
import { rasteriseSvg, svgSize } from './svg';
import type { ImageInfo, Size } from './types';

/**
 * Opens the logo a visitor chose, on the page, when they choose it. The file type comes from its
 * first bytes, and the file is opened once to be sure it works. An SVG is opened only through an
 * <img>. Loaded when the first logo is chosen.
 */

export interface OpenedLogo {
  info: ImageInfo;
  /** The logo's own size. */
  size: Size;
  /** A PNG of it as a data URL: nothing to revoke when the logo changes. */
  picture: string;
}

const CHOOSE = 'Choose a PNG, JPG, WebP or SVG image.';

function pictureOf(bitmap: ImageBitmap, longest: number): string {
  const own = { width: bitmap.width, height: bitmap.height };
  const size = fitWithin(own, { width: longest, height: longest });
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas to draw the logo on');
  drawStepped(ctx, bitmap, { x: 0, y: 0, ...own }, { x: 0, y: 0, ...size }, Infinity);
  const url = canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;
  return url;
}

/** The logo, its picture at most `longest` pixels wide and high; or what to do instead. */
export async function openLogo(
  file: File,
  limit: CanvasLimit,
  longest: number,
): Promise<OpenedLogo | { error: string }> {
  if (file.size > LIMITS.maxFileBytes) return { error: `This logo is over 50 MB. ${CHOOSE}` };
  let bitmap: ImageBitmap;
  let size: Size;
  let info: ImageInfo | null;
  try {
    info = readImageInfo(new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer()), file.size);
    if (!info) return { error: `This file can’t be used as a logo. ${CHOOSE}` };
    if (info.format === 'heic') return { error: `HEIC logos can’t be used here. ${CHOOSE}` };
    if (info.format === 'svg') {
      size = svgSize(info).size;
      // Shapes stay sharp at any size, so a small one is drawn larger.
      const k = longest / Math.max(size.width, size.height);
      bitmap = await rasteriseSvg(file, size, roundSize(size.width * k, size.height * k), limit);
    } else {
      bitmap = await decodeBitmap(file, info);
      size = { width: bitmap.width, height: bitmap.height };
    }
  } catch {
    return { error: `This logo couldn’t be opened. The file may be damaged. ${CHOOSE}` };
  }
  try {
    return { info, size, picture: pictureOf(bitmap, longest) };
  } finally {
    bitmap.close();
  }
}

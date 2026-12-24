import { decodeBitmap } from '@/lib/image/decode';
import { fitWithin } from '@/lib/image/geometry';
import { LIMITS, type CanvasLimit } from '@/lib/image/limits';
import { SNIFF_BYTES, readImageInfo } from '@/lib/image/sniff';
import { rasteriseSvg, svgSize } from '@/lib/image/svg';
import type { ImageInfo, Size } from '@/lib/image/types';
import type { WatermarkLogo } from './logic';

/**
 * Reads the logo a visitor chose, on the page, when they choose it. The file type comes from its
 * first bytes, and the file is opened once to be sure it works. An SVG is opened only through an
 * <img>. Loaded when the first logo is chosen.
 */

/** The logo, or why it can't be used and what to do instead. */
export type LogoResult = { logo: WatermarkLogo } | { error: string };

const CHOOSE = 'Choose a PNG, JPG, WebP or SVG image.';

/** Longest side of the logo's picture in the panel, at twice the size it is shown. */
const THUMB_SIZE = 112;

let seq = 0;

/** A small PNG of the logo as a data URL: nothing to revoke when the logo changes. */
function thumbnail(bitmap: ImageBitmap): string {
  const size = fitWithin(
    { width: bitmap.width, height: bitmap.height },
    { width: THUMB_SIZE, height: THUMB_SIZE },
  );
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, size.width, size.height);
  const url = canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;
  return url;
}

export async function readLogo(file: File, limit: CanvasLimit): Promise<LogoResult> {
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
      const small = fitWithin(size, { width: THUMB_SIZE, height: THUMB_SIZE });
      bitmap = await rasteriseSvg(file, size, small, limit);
    } else {
      bitmap = await decodeBitmap(file, info);
      size = { width: bitmap.width, height: bitmap.height };
    }
  } catch {
    return { error: `This logo couldn’t be opened. The file may be damaged. ${CHOOSE}` };
  }
  try {
    const id = `logo-${Date.now().toString(36)}-${++seq}`;
    return { logo: { id, file, info, ...size, name: file.name, thumb: thumbnail(bitmap) } };
  } finally {
    bitmap.close();
  }
}

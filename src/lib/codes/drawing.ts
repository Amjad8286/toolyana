import { withDpi } from '@/lib/files/density';

/**
 * A code as shapes, measured in its own unit: a QR code's squares, a barcode's narrowest bars. The
 * preview, the SVG and the PNG all come from it, so what is saved is what was shown.
 */
export interface Drawing {
  width: number;
  height: number;
  /** From the back to the front. */
  shapes: readonly { d: string; color: string }[];
  logo?: { href: string; x: number; y: number; width: number; height: number };
}

/** At most so many decimals, without zeros at the end. */
export const short = (n: number, decimals = 3): string => String(Number(n.toFixed(decimals)));

/** `unit` is the size of one square or narrow bar, in millimetres. */
export function toSvg({ width, height, shapes, logo }: Drawing, unit: number): string {
  // Older programs know the longer name for a picture's address only.
  const names = `xmlns="http://www.w3.org/2000/svg"${logo ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : ''}`;
  const size = `width="${short(width * unit)}mm" height="${short(height * unit)}mm"`;
  const paths = shapes.map(({ d, color }) => `<path fill="${color}" d="${d}"/>`).join('');
  const picture = logo
    ? `<image x="${short(logo.x)}" y="${short(logo.y)}" width="${short(logo.width)}" height="${short(logo.height)}" xlink:href="${logo.href}"/>`
    : '';
  return `<svg ${names} ${size} viewBox="0 0 ${short(width)} ${short(height)}">${paths}${picture}</svg>`;
}

/**
 * A PNG with `pixels` for each square or narrow bar, which should be a whole number. Its real size,
 * from `unit` in millimetres, is written into the file. Browser only.
 */
export async function toPng(drawing: Drawing, pixels: number, unit: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(drawing.width * pixels);
  canvas.height = Math.round(drawing.height * pixels);
  try {
    const ctx = canvas.getContext('2d')!;
    ctx.scale(pixels, pixels);
    for (const { d, color } of drawing.shapes) {
      ctx.fillStyle = color;
      ctx.fill(new Path2D(d));
    }
    if (drawing.logo) {
      const { href, x, y, width, height } = drawing.logo;
      const image = new Image();
      image.src = href;
      await image.decode();
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, x, y, width, height);
    }
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw new Error('The canvas gave no picture');
    return await withDpi(png, (pixels / unit) * 25.4);
  } finally {
    // iPhones count canvases against a small limit until they are emptied.
    canvas.width = 0;
    canvas.height = 0;
  }
}

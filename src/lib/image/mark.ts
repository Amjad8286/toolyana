import { createSurface, drawStepped, releaseSurface } from './canvas';
import { decodeBitmap } from './decode';
import { ImageError } from './errors';
import { roundSize } from './geometry';
import type { CanvasLimit } from './limits';
import { rasteriseSvg } from './svg';
import type { DrawnMark, LogoFile, Size, TextContent, Watermark, WatermarkFont } from './types';
import { markScale } from './watermark';

/**
 * Draws watermarks, on the page only: the page has the fonts, and an SVG logo may only be
 * opened through an <img> here. Each mark is drawn at the size it gets on the image, and the
 * worker places the bitmap. Loaded with the first watermark job, never with the page.
 */

const FONTS: Record<WatermarkFont, string> = {
  'sans-serif': 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", Times, serif',
  monospace: 'ui-monospace, Menlo, Consolas, "Courier New", monospace',
};

const fontFor = (content: TextContent, px: number) =>
  `${content.bold ? 700 : 400} ${px}px ${FONTS[content.font]}`;

/** Text is measured at this font size, then drawn at the size it gets. */
const MEASURE_PX = 100;
/** Room around the letters for their smoothed edges. */
const PAD = 2;

function pageCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ImageError('too-large');
  return { canvas, ctx };
}

/** The box the letters themselves take up, so the margins are to the text, not its line. */
function measure(ctx: CanvasRenderingContext2D, text: string, content: TextContent) {
  ctx.font = fontFor(content, MEASURE_PX);
  const m = ctx.measureText(text);
  const left = m.actualBoundingBoxLeft ?? 0;
  const ascent = m.actualBoundingBoxAscent ?? MEASURE_PX * 0.8;
  const width = Math.max(1, left + (m.actualBoundingBoxRight ?? m.width));
  const height = Math.max(1, ascent + (m.actualBoundingBoxDescent ?? MEASURE_PX * 0.2));
  return { width, height, left, ascent };
}

async function drawText(content: TextContent, image: Size, mark: Watermark): Promise<ImageBitmap> {
  const text = content.text.trim();
  const probe = pageCanvas(1, 1);
  const m = measure(probe.ctx, text, content);
  const k = markScale(image, m, MEASURE_PX, mark);
  const { canvas, ctx } = pageCanvas(
    Math.ceil(m.width * k) + 2 * PAD,
    Math.ceil(m.height * k) + 2 * PAD,
  );
  try {
    ctx.font = fontFor(content, MEASURE_PX * k);
    ctx.fillStyle = content.color;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, PAD + m.left * k, PAD + m.ascent * k);
    return await createImageBitmap(canvas);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** The latest logo, decoded once for a whole batch. */
let decoded: { id: string; bitmap: Promise<ImageBitmap> } | null = null;

function decodedLogo(logo: LogoFile): Promise<ImageBitmap> {
  if (decoded?.id === logo.id) return decoded.bitmap;
  void decoded?.bitmap.then(
    (bitmap) => bitmap.close(),
    () => {},
  );
  const bitmap = decodeBitmap(logo.file, logo.info);
  decoded = { id: logo.id, bitmap };
  return bitmap;
}

async function drawLogo(
  logo: LogoFile,
  image: Size,
  mark: Watermark,
  limit: CanvasLimit,
): Promise<ImageBitmap> {
  const own = { width: logo.width, height: logo.height };
  const k = markScale(image, own, Math.max(own.width, own.height), mark);
  const target = roundSize(own.width * k, own.height * k);
  // An SVG is drawn afresh at each size, so it stays sharp.
  if (logo.info.format === 'svg') return rasteriseSvg(logo.file, own, target, limit);
  const bitmap = await decodedLogo(logo);
  const surface = createSurface(target.width, target.height);
  try {
    drawStepped(
      surface.ctx,
      bitmap,
      { x: 0, y: 0, width: bitmap.width, height: bitmap.height },
      { x: 0, y: 0, ...target },
      limit.maxArea,
    );
    return await createImageBitmap(surface.canvas);
  } finally {
    releaseSurface(surface);
  }
}

/** The mark drawn for an `image`-sized image, ready to send to a worker. */
export async function drawMark(
  mark: Watermark,
  image: Size,
  limit: CanvasLimit,
): Promise<DrawnMark> {
  const bitmap =
    mark.content.type === 'text'
      ? await drawText(mark.content, image, mark)
      : await drawLogo(mark.content.logo, image, mark, limit);
  return { bitmap, image };
}

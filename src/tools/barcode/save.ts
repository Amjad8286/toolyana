import { toPng, toSvg } from '@/lib/codes/drawing';
import type { NamedBlob } from '@/lib/files/download';
import { claimName } from '@/lib/files/names';
import { barcodeDrawing, pixelsPerBar, type BarcodeSize } from './draw';
import type { Kind } from './kinds';
import { fileName } from './logic';

export type Format = 'png' | 'svg';

/** How long the page may stand still between two reports, in milliseconds. */
const TURN = 60;

/** One barcode as a file: a PNG at 600 dots an inch or more, or an SVG, both with their real size. */
export async function makeFile(
  kind: Kind,
  data: string,
  size: BarcodeSize,
  format: Format,
): Promise<Blob> {
  const drawing = barcodeDrawing(kind, data, size);
  return format === 'png'
    ? toPng(drawing, pixelsPerBar(size.bar), size.bar)
    : new Blob([toSvg(drawing, size.bar)], { type: 'image/svg+xml' });
}

/** A file for each code of a list. `onProgress` gets how many are done. Browser only. */
export async function makeFiles(
  kind: Kind,
  codes: readonly string[],
  size: BarcodeSize,
  format: Format,
  onProgress: (done: number) => void,
  signal: AbortSignal,
): Promise<NamedBlob[]> {
  const taken = new Set<string>();
  const files: NamedBlob[] = [];
  let started = performance.now();
  for (const data of codes) {
    const blob = await makeFile(kind, data, size, format);
    files.push({ name: claimName(taken, `${fileName(data)}.${format}`), blob });
    if (performance.now() - started < TURN) continue;
    onProgress(files.length);
    await new Promise((resolve) => setTimeout(resolve));
    signal.throwIfAborted();
    started = performance.now();
  }
  onProgress(files.length);
  return files;
}

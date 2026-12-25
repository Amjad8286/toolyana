/**
 * Test helpers: the PDFs in fixtures/ (made by fixtures/make.py), and ways to look inside a new
 * PDF that don't use pdf-lib, which wrote it. Tests only.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { getDocument, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

export const fixture = (name: string): Uint8Array<ArrayBuffer> =>
  new Uint8Array(readFileSync(join(process.cwd(), 'src/lib/pdf/fixtures', name)));

/** The body of a stream object, for `pdf()`. */
export const stream = (content: string, entries = '') =>
  `<< /Length ${content.length} ${entries} >>\nstream\n${content}\nendstream`;

/** A PDF from the bodies of its objects, in order. The first is the catalog. */
export function pdf(...objects: string[]): Uint8Array<ArrayBuffer> {
  let text = '%PDF-1.7\n';
  const starts = objects.map((body, i) => {
    const start = text.length;
    text += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return `${String(start).padStart(10, '0')} 00000 n \n`;
  });
  const size = objects.length + 1;
  text += `xref\n0 ${size}\n0000000000 65535 f \n${starts.join('')}`;
  text += `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${text.indexOf('xref\n0')}\n%%EOF`;
  return new Uint8Array(Buffer.from(text, 'latin1'));
}

/** Opens a PDF with PDF.js. It takes the bytes it is given, so it gets a copy. */
export const read = (bytes: Uint8Array): Promise<PDFDocumentProxy> =>
  getDocument({ data: new Uint8Array(bytes), verbosity: 0, stopAtErrors: true }).promise;

/** The text of each page. */
export async function texts(bytes: Uint8Array): Promise<string[]> {
  const doc = await read(bytes);
  const pages = Array.from({ length: doc.numPages }, async (_, i) => {
    const { items } = await (await doc.getPage(i + 1)).getTextContent();
    return items.map((item) => ('str' in item ? item.str : '')).join('');
  });
  return Promise.all(pages);
}

/** Each page's links: the page they lead to (from 1), their web address, or null for neither. */
export async function links(bytes: Uint8Array): Promise<(number | string | null)[][]> {
  const doc = await read(bytes);
  const pages = Array.from({ length: doc.numPages }, async (_, i) => {
    const annotations = await (await doc.getPage(i + 1)).getAnnotations();
    return Promise.all(
      annotations
        .filter((a) => a.subtype === 'Link')
        .map(async (a) => {
          if (a.url) return a.url as string;
          const target = Array.isArray(a.dest) ? a.dest : await doc.getDestination(a.dest ?? '');
          return target ? (await doc.getPageIndex(target[0])) + 1 : null;
        }),
    );
  });
  return Promise.all(pages);
}

/** Everything in the file, with every compressed stream unpacked: what a curious person can find. */
export function everything(bytes: Uint8Array): string {
  const file = Buffer.from(bytes);
  const parts = [file.toString('latin1')];
  for (let at = 0; (at = file.indexOf('stream', at)) !== -1; at += 6) {
    if (file.subarray(at - 3, at).toString() === 'end') continue;
    const start = at + (file[at + 6] === 13 ? 8 : 7);
    const end = file.indexOf('endstream', start);
    try {
      parts.push(inflateSync(file.subarray(start, end)).toString('latin1'));
    } catch {
      // Not compressed, or a picture.
    }
  }
  return parts.join('\n');
}

export const count = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].length;

/** Draws a page as readers do, one pixel for each point. */
export async function draw(bytes: Uint8Array, pageNumber: number) {
  const doc = await read(bytes);
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const [width, height] = [Math.round(viewport.width), Math.round(viewport.height)];
  const factory = doc.canvasFactory as {
    create(w: number, h: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D };
  };
  const { canvas, context } = factory.create(width, height);
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  const { data } = context.getImageData(0, 0, width, height);
  const at = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return [data[i]!, data[i + 1]!, data[i + 2]!];
  };
  return { width, height, at };
}

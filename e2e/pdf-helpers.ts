import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { pdf, stream } from '../src/lib/pdf/fixtures';
import { fixturePath } from './fixtures';
import { chooseFiles, type FilePayload } from './helpers';

/** What the PDF tools' tests share. The new files are read with PDF.js, not with what wrote them. */

export { draw, everything, read, texts } from '../src/lib/pdf/fixtures';

/** The PDFs of the unit tests. src/lib/pdf/fixtures/make.py says what is in each. */
export const pdfPath = (name: string) => join(process.cwd(), 'src/lib/pdf/fixtures', name);

/** Adds PDFs to a tool that takes several. */
export const choosePdfs = (page: Page, files: readonly string[] | readonly FilePayload[]) =>
  chooseFiles(page, files, 'Choose PDFs');

/** Gives Split PDF its file. */
export const choosePdf = (page: Page, file: string | FilePayload) =>
  chooseFiles(page, [file] as string[] | FilePayload[], 'Choose a PDF');

/** A PDF of many pages that say which they are: "Long 1", "Long 2"… */
export function longPdf(pages: number, label = 'Long'): FilePayload {
  const first = 4;
  const kids = Array.from({ length: pages }, (_, i) => `${first + i * 2} 0 R`).join(' ');
  const bytes = pdf(
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages} /Kids [${kids}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...Array.from({ length: pages }, (_, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${first + i * 2 + 1} 0 R >>`,
      stream(`BT /F1 48 Tf 60 740 Td (${label} ${i + 1}) Tj ET`),
    ]).flat(),
  );
  return {
    name: `${label.toLowerCase()}.pdf`,
    mimeType: 'application/pdf',
    buffer: Buffer.from(bytes),
  };
}

/**
 * Pages of A4 as a scanner that reads the words saves them: a picture at 300 dots an inch, and over
 * it the text, which can be selected but isn't seen: "Scanned page 1"…
 */
export async function scannedPdf(pages = 1, name = 'scan.pdf'): Promise<FilePayload> {
  const jpg = (await readFile(fixturePath('scan.jpg'))).toString('latin1');
  const first = 4;
  const at = (page: number) => first + page * 3;
  const numbers = Array.from({ length: pages }, (_, i) => i);
  const bytes = pdf(
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages} /Kids [${numbers.map((i) => `${at(i)} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...numbers.flatMap((i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> /XObject << /Scan ${at(i) + 2} 0 R >> >> /Contents ${at(i) + 1} 0 R >>`,
      stream(
        `q 595 0 0 842 0 0 cm /Scan Do Q BT 3 Tr /F1 10 Tf 48 700 Td (Scanned page ${i + 1}) Tj ET`,
      ),
      // A different ending each time, or the pages would share one picture.
      stream(
        `${jpg}${i}`,
        '/Type /XObject /Subtype /Image /Width 2480 /Height 3508 /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode',
      ),
    ]),
  );
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(bytes) };
}

/** The results heading of a tool that made one PDF. */
export const ready = (page: Page) => page.getByRole('heading', { name: 'Your PDF is ready' });

/** Why the main button can't be used yet. It is there twice: beside the files, and on phones under them. */
export const reason = (page: Page, text: string) => page.getByText(text).filter({ visible: true });

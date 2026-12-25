import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { pdf, stream } from '../src/lib/pdf/fixtures';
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

/** The results heading of a tool that made one PDF. */
export const ready = (page: Page) => page.getByRole('heading', { name: 'Your PDF is ready' });

/** Why the main button can't be used yet. It is there twice: beside the files, and on phones under them. */
export const reason = (page: Page, text: string) => page.getByText(text).filter({ visible: true });

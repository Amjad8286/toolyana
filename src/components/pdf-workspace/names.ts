import { sanitizeBaseName } from '@/lib/files/names';

/** The part of a file's name that new files are named after: "report" for "report.pdf". */
export const baseName = (file: { name: string }) => sanitizeBaseName(file.name, 'document');

/**
 * The name for a new PDF: what the visitor typed, or the suggestion if they typed nothing that
 * can be a file name. Only ".pdf" is taken off a typed name, so "minutes v1.2" stays whole.
 */
export function pdfName(typed: string, suggestion: string): string {
  const stem = typed.trim().replace(/\.pdf$/i, '');
  return `${stem ? sanitizeBaseName(`${stem}.pdf`, suggestion) : suggestion}.pdf`;
}

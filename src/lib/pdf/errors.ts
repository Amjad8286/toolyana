/** Why a PDF, or a job on PDFs, failed. Codes cross the worker boundary; the words are here. */
export type PdfErrorCode =
  | 'not-pdf'
  | 'is-image'
  | 'needs-password'
  | 'wrong-password'
  | 'unsupported-lock'
  | 'damaged'
  | 'xfa-form'
  | 'too-big'
  | 'file-changed'
  | 'out-of-memory'
  | 'code-unavailable'
  | 'image-failed'
  | 'unknown';

export class PdfError extends Error {
  constructor(readonly code: PdfErrorCode) {
    super(code);
    this.name = 'PdfError';
  }
}

export function toPdfErrorCode(error: unknown): PdfErrorCode {
  if (error instanceof PdfError) return error.code;
  // "Array buffer allocation failed", "Invalid array length"
  if (error instanceof RangeError) return 'out-of-memory';
  // What reading a file gives when it was changed, moved or deleted after it was added.
  if (error instanceof DOMException && /^Not(Readable|Found)Error$/.test(error.name))
    return 'file-changed';
  return 'unknown';
}

/** What happened, and what to do next, in plain words. */
export function pdfErrorMessage(code: PdfErrorCode): string {
  switch (code) {
    case 'not-pdf':
      return 'This isn’t a PDF. It may have been saved with the wrong name, or not downloaded fully.';
    case 'is-image':
      return 'This is an image. Turn it into a PDF with JPG to PDF first, then add that here.';
    case 'needs-password':
      return 'This PDF needs its password.';
    case 'wrong-password':
      return 'That password doesn’t open this PDF. Check capital letters and spaces.';
    case 'unsupported-lock':
      return 'This PDF is locked in a way this tool can’t open, such as with a certificate. Open it in the app you use for it, print it to a new PDF, and add that instead.';
    case 'damaged':
      return 'This PDF is damaged and can’t be read. Try downloading it again, or ask for a new copy.';
    case 'xfa-form':
      return 'This is an Adobe XFA form, which only Adobe’s own apps can show. Open it in Adobe Acrobat Reader, print it to a new PDF, and add that instead.';
    case 'too-big':
      return 'This file is over 500 MB, which is more than a browser can work on safely.';
    case 'file-changed':
      return 'This file was changed or moved after you added it. Remove it, then add it again.';
    case 'out-of-memory':
      return 'Your browser ran out of memory. Close other tabs, or work on fewer pages at a time.';
    case 'code-unavailable':
      return 'Part of this tool didn’t load. Check your connection, then try again.';
    case 'image-failed':
      return 'One of the images couldn’t be put in the PDF. It may be damaged.';
    default:
      return 'Something went wrong. Try again.';
  }
}

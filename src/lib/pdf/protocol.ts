import type { PdfErrorCode } from './errors';
import type { PdfFacts } from './open';
import type { PagePlan } from './paper';

/** What the page asks of the worker, and what it answers. Files travel as they are, by reference. */

export interface PdfSource {
  file: Blob;
  password?: string;
}

/** Some pages (from 0) of one of the sources. */
export interface PdfPart {
  source: number;
  pages: number[];
}

export interface ImagePage {
  /** A JPG or PNG that a PDF can hold (`canHold`). */
  file: Blob;
  /** EXIF orientation, 1 to 8. */
  orientation: number;
  plan: PagePlan;
}

export type PdfRequest =
  | { type: 'ready' }
  | { type: 'inspect'; source: PdfSource }
  /** One PDF from parts of others, in order. */
  | { type: 'merge'; sources: PdfSource[]; parts: PdfPart[] }
  /** Several PDFs from one: each list of pages becomes a file. */
  | { type: 'split'; source: PdfSource; groups: number[][] }
  | { type: 'images'; images: ImagePage[] };

export type PdfResult =
  | { type: 'ready' }
  | { type: 'inspected'; facts: PdfFacts }
  | { type: 'made'; files: Blob[] }
  /** `item`: which source or image it was about, when that is known. */
  | { type: 'error'; code: PdfErrorCode; item?: number };

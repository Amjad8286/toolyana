// PDF.js ships its picture decoders without types; this covers the part the PDF tools use.
declare module 'pdfjs-dist/legacy/image_decoders/pdf.image_decoders.mjs' {
  export class JpegImage {
    width: number;
    height: number;
    numComponents: number;
    /** Throws if the data is damaged, or of a kind it doesn't know. */
    parse(data: Uint8Array): void;
    /** `isSourcePDF`: four inks come as they are stored. Without it they come the other way round. */
    getData(options: {
      width: number;
      height: number;
      isSourcePDF: boolean;
    }): Uint8ClampedArray<ArrayBuffer>;
  }
}

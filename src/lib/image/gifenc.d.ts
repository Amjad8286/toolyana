// gifenc ships without types; this covers the part the engine and the test fixtures use.
declare module 'gifenc' {
  type Palette = number[][];
  type ColorFormat = 'rgb565' | 'rgb444' | 'rgba4444';
  interface Encoder {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options?: {
        palette?: Palette;
        delay?: number;
        repeat?: number;
        transparent?: boolean;
        transparentIndex?: number;
      },
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  }
  export function GIFEncoder(): Encoder;
  export function quantize(
    rgba: Uint8Array | Uint8ClampedArray,
    maxColors: number,
    options?: { format?: ColorFormat; oneBitAlpha?: boolean | number },
  ): Palette;
  export function applyPalette(
    rgba: Uint8Array | Uint8ClampedArray,
    palette: Palette,
    format?: ColorFormat,
  ): Uint8Array;
  /**
   * Node's own ESM loader (the e2e fixtures) sees only the CommonJS build's exports object here.
   * Bundlers and Vitest give `GIFEncoder` as the default instead, so app code uses the named
   * exports.
   */
  const commonjs: {
    GIFEncoder: typeof GIFEncoder;
    quantize: typeof quantize;
    applyPalette: typeof applyPalette;
  };
  export default commonjs;
}

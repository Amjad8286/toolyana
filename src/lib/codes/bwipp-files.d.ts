/**
 * bwip-js's encoders, without its fonts and its drawing code. The package has no types for this file
 * and doesn't list it among its entries, so its version is pinned in package.json.
 *
 * Each page imports it under its own name (`?qr`, `?bars`). Under one name the bundler makes one
 * chunk with the encoders of both pages, and each page would load the other's.
 */
declare module '*/bwipp.mjs?qr' {
  type Encoder = import('./bwipp').Encoder;
  export const bwipp_encode: import('./bwipp').Encode;
  export const bwipp_qrcode: Encoder;
}

declare module '*/bwipp.mjs?bars' {
  type Encoder = import('./bwipp').Encoder;
  export const bwipp_encode: import('./bwipp').Encode;
  export const bwipp_code128: Encoder;
  export const bwipp_ean13: Encoder;
  export const bwipp_ean8: Encoder;
  export const bwipp_gs1_128: Encoder;
  export const bwipp_itf14: Encoder;
  export const bwipp_upca: Encoder;
}

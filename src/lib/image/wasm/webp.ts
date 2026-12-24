import encode, { init } from '@jsquash/webp/encode';

/**
 * libwebp, with SIMD where the browser has it. Resolves once its WASM is compiled; calling init
 * again after a failed download replaces jSquash's failed attempt. `quality` is 1–100.
 */
export async function load() {
  await init();
  return (image: ImageData, quality: number) => encode(image, { quality });
}

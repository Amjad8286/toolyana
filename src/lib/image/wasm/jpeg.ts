import factory, { type MozJPEGModule } from '@jsquash/jpeg/codec/enc/mozjpeg_enc.js';
import { defaultOptions } from '@jsquash/jpeg/meta.js';
import { initEmscriptenModule } from '@jsquash/jpeg/utils.js';

/** MozJPEG. Resolves once its WASM is compiled. `quality` is 1–100. */
export async function load() {
  const encoder: MozJPEGModule = await initEmscriptenModule(factory);
  return (image: ImageData, quality: number) =>
    encoder.encode(image.data, image.width, image.height, { ...defaultOptions, quality });
}

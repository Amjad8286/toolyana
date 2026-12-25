import factory, { type MozJPEGModule } from '@jsquash/jpeg/codec/enc/mozjpeg_enc.js';
import { defaultOptions, type MozJpegColorSpace } from '@jsquash/jpeg/meta.js';
import { initEmscriptenModule } from '@jsquash/jpeg/utils.js';

const GREY = 1 as MozJpegColorSpace.GRAYSCALE;

/** MozJPEG. Resolves once its WASM is compiled. `quality` is 1–100. */
export async function load() {
  const encoder: MozJPEGModule = await initEmscriptenModule(factory);
  return (image: ImageData, quality: number, grey?: boolean) =>
    encoder.encode(image.data, image.width, image.height, {
      ...defaultOptions,
      quality,
      ...(grey && { color_space: GREY }),
    });
}

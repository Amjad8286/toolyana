import factory, { type AVIFModule } from '@jsquash/avif/codec/enc/avif_enc.js';
import { defaultOptions } from '@jsquash/avif/meta.js';
import { initEmscriptenModule } from '@jsquash/avif/utils.js';

/** libavif's speed, 0–10: 8 makes a 12 MP photo in seconds instead of minutes. */
const SPEED = 8;

/** libavif, single-threaded. Resolves once its WASM is compiled. `quality` is 1–100. */
export async function load() {
  const encoder: AVIFModule = await initEmscriptenModule(factory);
  return (image: ImageData, quality: number) => {
    const { data, width, height } = image;
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const avif = encoder.encode(bytes, width, height, { ...defaultOptions, quality, speed: SPEED });
    if (!avif) throw new Error('AVIF encoding failed.');
    return avif;
  };
}

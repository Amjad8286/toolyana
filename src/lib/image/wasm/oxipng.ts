import init, { optimise_raw } from '@jsquash/oxipng/codec/pkg/squoosh_oxipng.js';

/** oxipng's effort, 0–6. 2 is jSquash's default: most of the saving, quickly. */
const LEVEL = 2;

/** oxipng, single-threaded. Resolves once its WASM is compiled. */
export async function load() {
  await init();
  return (image: ImageData) =>
    optimise_raw(image.data, image.width, image.height, LEVEL, false, false);
}

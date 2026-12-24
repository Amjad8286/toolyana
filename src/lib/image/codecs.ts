import { ImageError } from './errors';

/**
 * Codecs (WASM encoders, the HEIC decoder) load on first use, inside the worker that needs them.
 * They come from our own domain, as separate chunks, never from a CDN.
 */

const loaded = new Map<string, Promise<unknown>>();

/**
 * Loads a codec once per worker. `load` should resolve only when the codec is ready to use, WASM
 * compiled, so that any failure (offline, or the site updated meanwhile) happens here. It is
 * reported as codec-unavailable rather than as a problem with the image, and forgotten, so the
 * next image, or "Try again", loads it again.
 */
export function loadCodec<T>(name: string, load: () => Promise<T>): Promise<T> {
  let codec = loaded.get(name) as Promise<T> | undefined;
  if (!codec) {
    codec = load().catch(() => {
      loaded.delete(name);
      throw new ImageError('codec-unavailable');
    });
    loaded.set(name, codec);
  }
  return codec;
}

import { GIFEncoder, applyPalette, quantize } from 'gifenc';

/**
 * One still GIF from RGBA pixels: up to 256 colours, and 1-bit transparency when any pixel is
 * see-through (alpha 127 or less becomes clear, the rest opaque). Animated output is out of scope.
 */
export function encodeGif(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  if (rgba.length !== width * height * 4) throw new RangeError('Pixels do not match the size.');

  let clear = false;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i]! <= 127) {
      clear = true;
      break;
    }
  }

  const format = clear ? 'rgba4444' : 'rgb565';
  const palette = quantize(rgba, 256, clear ? { format, oneBitAlpha: true } : { format });
  const index = applyPalette(rgba, palette, format);
  const transparentIndex = clear ? palette.findIndex((c) => c[3] === 0) : -1;

  const gif = GIFEncoder();
  gif.writeFrame(index, width, height, {
    palette,
    ...(transparentIndex >= 0 && { transparent: true, transparentIndex }),
  });
  gif.finish();
  return gif.bytes();
}

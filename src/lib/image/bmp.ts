/**
 * A 24-bit BMP encoder. Browsers can't write BMP from a canvas, and the format is simple enough
 * not to need a library. BMP has no transparency here, so alpha is composited onto `background`.
 */
export function encodeBmp(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  background: readonly [number, number, number],
): Uint8Array {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const imageSize = rowSize * height;
  const out = new Uint8Array(54 + imageSize);
  const v = new DataView(out.buffer);
  // BITMAPFILEHEADER
  out[0] = 0x42; // B
  out[1] = 0x4d; // M
  v.setUint32(2, out.length, true);
  v.setUint32(10, 54, true);
  // BITMAPINFOHEADER (positive height: rows bottom-up)
  v.setUint32(14, 40, true);
  v.setInt32(18, width, true);
  v.setInt32(22, height, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  v.setUint32(30, 0, true);
  v.setUint32(34, imageSize, true);
  v.setInt32(38, 2835, true); // 72 DPI; the pixels are what count
  v.setInt32(42, 2835, true);

  const [br, bg, bb] = background;
  for (let y = 0; y < height; y++) {
    const row = 54 + (height - 1 - y) * rowSize;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = rgba[i + 3]!;
      const o = row + x * 3;
      out[o] = Math.round((rgba[i + 2]! * a + bb * (255 - a)) / 255);
      out[o + 1] = Math.round((rgba[i + 1]! * a + bg * (255 - a)) / 255);
      out[o + 2] = Math.round((rgba[i]! * a + br * (255 - a)) / 255);
    }
  }
  return out;
}

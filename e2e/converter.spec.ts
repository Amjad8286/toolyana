import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { FORMATS, FORMAT_ORDER } from '../src/lib/image/formats';
import { fitWithin } from '../src/lib/image/geometry';
import { detectFormat, readImageInfo } from '../src/lib/image/sniff';
import type { OutputFormat, Size } from '../src/lib/image/types';
import { fixturePath } from './fixtures';
import { chooseFiles, corners, download, isClear, isRed, isWhite } from './helpers';

const FILES: { stem: string; file: string; size: Size }[] = [
  { stem: 'transparent', file: 'transparent.png', size: { width: 1000, height: 800 } },
  { stem: 'photo-01', file: 'photo-01.jpg', size: { width: 1600, height: 1200 } },
  { stem: 'animated', file: 'animated.gif', size: { width: 400, height: 300 } },
];

/** An ICO's directory: each entry's stated size and its PNG. */
function icoEntries(b: Uint8Array) {
  expect([...b.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return Array.from({ length: v.getUint16(4, true) }, (_, i) => {
    const at = 6 + i * 16;
    const length = v.getUint32(at + 8, true);
    const offset = v.getUint32(at + 12, true);
    return {
      width: b[at] || 256,
      height: b[at + 1] || 256,
      png: b.subarray(offset, offset + length),
    };
  });
}

test('converts to all seven formats, each a real file of its type', async ({ page }) => {
  test.setTimeout(420_000);
  await page.goto('/tools/image-converter/');
  await chooseFiles(
    page,
    FILES.map((f) => fixturePath(f.file)),
  );
  await expect(page.getByText('Animated: only the first frame is used.')).toBeVisible();

  for (const format of FORMAT_ORDER) {
    const { label, ext } = FORMATS[format];
    await page.getByRole('radio', { name: label, exact: true }).click();
    await page.getByRole('button', { name: `Convert 3 images to ${label}` }).click();
    await expect(page.getByRole('heading', { name: '3 images converted' })).toBeVisible({
      timeout: 150_000,
    });

    const { name, bytes } = await download(page, 'Download all (ZIP)');
    expect(name).toBe('converted-images.zip');
    const zip = unzipSync(bytes);
    expect(Object.keys(zip).sort()).toEqual(FILES.map((f) => `${f.stem}.${ext}`).sort());

    for (const { stem, size } of FILES) {
      const file = `${stem}.${ext}`;
      let image: Uint8Array = zip[file]!;
      if (format === 'ico') {
        // Every size inside is a PNG of at most 256 × 256, the largest first, in proportion.
        const entries = icoEntries(image);
        const largest = fitWithin(size, { width: 256, height: 256 });
        expect(entries[0], file).toMatchObject({ ...largest });
        for (const entry of entries) {
          expect(detectFormat(entry.png), file).toBe('png');
          expect(readImageInfo(entry.png), file).toMatchObject({
            width: entry.width,
            height: entry.height,
          });
          expect(Math.max(entry.width, entry.height)).toBeLessThanOrEqual(256);
        }
        image = entries[0]!.png;
      } else {
        expect(detectFormat(image), file).toBe(format);
        expect(readImageInfo(image), file).toMatchObject({ ...size });
      }

      const type = format === 'ico' ? 'image/png' : FORMATS[format].mime;
      const { topLeft, topRight } = await corners(page, image, type);
      expect(isRed(topLeft), `${file}: red marker`).toBe(true);
      if (stem === 'transparent') {
        // JPG and BMP fill see-through areas with white; the rest keep them clear.
        const kept = FORMATS[format as OutputFormat].alpha;
        expect(kept ? isClear(topRight) : isWhite(topRight), `${file}: corner ${topRight}`).toBe(
          true,
        );
      }
    }

    if (format === 'ico') {
      await page.getByRole('button', { name: /^Show transparent\.ico/ }).click();
      await expect(
        page.getByText('Icons can be at most 256 × 256 px, so this one is 256 × 205 px.'),
      ).toBeVisible();
    }
    await page.getByRole('button', { name: 'Change settings' }).click();
  }
});

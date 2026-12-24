import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { detectFormat, readImageInfo } from '../src/lib/image/sniff';
import { fixturePath } from './fixtures';
import { chooseFiles, download } from './helpers';

const size = async (file: string) => (await readFile(fixturePath(file))).length;

test('compresses by quality, keeping each format and size', async ({ page }) => {
  await page.goto('/tools/image-compressor/');
  await chooseFiles(page, ['noisy.jpg', 'noisy.png', 'photo.webp'].map(fixturePath));
  await page.getByRole('button', { name: 'Compress 3 images' }).click();
  await expect(page.getByRole('heading', { name: '3 images compressed' })).toBeVisible();

  const { name, bytes } = await download(page, 'Download all (ZIP)');
  expect(name).toBe('compressed-images.zip');
  const zip = unzipSync(bytes);
  expect(Object.keys(zip).sort()).toEqual([
    'noisy-compressed.jpg',
    'noisy-compressed.png',
    'photo-compressed.webp',
  ]);

  const jpg = zip['noisy-compressed.jpg']!;
  expect(detectFormat(jpg)).toBe('jpeg');
  expect(readImageInfo(jpg)).toMatchObject({ width: 1200, height: 900 });
  expect(jpg.length).toBeLessThan((await size('noisy.jpg')) / 2);

  // Lossless: never bigger than the original, which is kept if nothing smaller turns up.
  const png = zip['noisy-compressed.png']!;
  expect(detectFormat(png)).toBe('png');
  expect(readImageInfo(png)).toMatchObject({ width: 600, height: 400 });
  expect(png.length).toBeLessThanOrEqual(await size('noisy.png'));

  const webp = zip['photo-compressed.webp']!;
  expect(detectFormat(webp)).toBe('webp');
  expect(readImageInfo(webp)).toMatchObject({ width: 1200, height: 900 });
  expect(webp.length).toBeLessThan(await size('photo.webp'));
});

test('compresses to at most 50 KB, making an image smaller when it must', async ({ page }) => {
  await page.goto('/tools/image-compressor/');
  await chooseFiles(page, ['noisy.jpg', 'photo-08.jpg'].map(fixturePath));
  await page.getByRole('radio', { name: 'File size' }).click();
  await page.getByRole('radio', { name: '50 KB' }).click();
  await page.getByRole('button', { name: 'Compress 2 images' }).click();
  await expect(page.getByRole('heading', { name: '2 images compressed' })).toBeVisible({
    timeout: 120_000,
  });

  const zip = unzipSync((await download(page, 'Download all (ZIP)')).bytes);
  expect(Object.keys(zip).sort()).toEqual(['noisy-compressed.jpg', 'photo-08-compressed.jpg']);
  for (const [file, bytes] of Object.entries(zip)) {
    expect(bytes.length, file).toBeLessThanOrEqual(50_000);
    expect(detectFormat(bytes), file).toBe('jpeg');
  }

  // The grainy photo can't reach 50 KB at 1200 × 900, so it was made smaller, in proportion.
  const noisy = readImageInfo(zip['noisy-compressed.jpg']!)!;
  expect(noisy.width!).toBeLessThan(1200);
  expect(Math.abs(noisy.width! / noisy.height! - 4 / 3)).toBeLessThan(0.01);
  await page.getByRole('button', { name: /^Show noisy-compressed\.jpg/ }).click();
  await expect(
    page.getByText(
      `To get under 50 KB, it was also made smaller: ${noisy.width!.toLocaleString('en-US')} × ${noisy.height!.toLocaleString('en-US')} px.`,
    ),
  ).toBeVisible();
});

test('says when PNG can’t reach the size without losing detail', async ({ page }) => {
  await page.goto('/tools/image-compressor/');
  await chooseFiles(page, [fixturePath('noisy.png')]);
  await page.getByRole('radio', { name: 'File size' }).click();
  await page.getByRole('radio', { name: '20 KB' }).click();
  await expect(
    page.getByText(/PNG keeps every detail, so some files may not get under/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Compress 1 image' }).click();
  await expect(page.getByRole('heading', { name: '1 image compressed' })).toBeVisible();
  await expect(
    page.getByText(
      'PNG keeps every detail, so it couldn’t get under 20 KB. Choose WebP or JPG to go smaller.',
    ),
  ).toBeVisible();
  // The miss shows without opening the image too: on its card, and in the summary.
  await expect(page.getByText('Done · over 20 KB')).toBeVisible();
  await expect(
    page.getByText('1 image couldn’t get under 20 KB. Select it to see why.'),
  ).toBeVisible();

  const { name, bytes } = await download(page, 'Download');
  expect(name).toBe('noisy-compressed.png');
  expect(detectFormat(bytes)).toBe('png');
  expect(readImageInfo(bytes)).toMatchObject({ width: 600, height: 400 });
});

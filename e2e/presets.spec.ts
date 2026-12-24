import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { detectFormat, readImageInfo } from '../src/lib/image/sniff';
import { fixturePath } from './fixtures';
import { chooseFiles, corners, download, isRed } from './helpers';

const isBlack = ([r, g, b]: readonly number[]) => r! < 12 && g! < 12 && b! < 12;

test('turns iPhone HEIC photos into upright JPGs, skipping a damaged one', async ({ page }) => {
  await page.goto('/tools/heic-to-jpg/');
  await chooseFiles(page, ['photo.heic', 'rotated.heic', 'broken.heic'].map(fixturePath));
  // Chromium has no HEIC decoder, so these open through the WASM one; Safari opens them itself.
  const run = page.getByRole('button', { name: 'Convert 2 images to JPG' });
  await expect(run).toBeEnabled({ timeout: 90_000 });
  await expect(
    page.getByRole('list', { name: 'Images' }).getByText(/couldn’t be opened/),
  ).toBeVisible();
  // And the live region says so too.
  await expect(page.getByText('2 images ready. 1 couldn’t be opened.')).toBeAttached();
  await run.click();
  await expect(page.getByRole('heading', { name: '2 images converted' })).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.getByText(/Hidden camera details were removed from 1 photo/)).toBeVisible();

  const zip = unzipSync((await download(page, 'Download all (ZIP)')).bytes);
  expect(Object.keys(zip).sort()).toEqual(['photo.jpg', 'rotated.jpg']);
  for (const bytes of Object.values(zip)) expect(detectFormat(bytes)).toBe('jpeg');
  expect(readImageInfo(zip['photo.jpg']!)).toMatchObject({ width: 1600, height: 1200 });
  // Stored landscape and turned by the HEIC's own rotation: upright, the marker is top-right.
  expect(readImageInfo(zip['rotated.jpg']!)).toMatchObject({
    width: 1200,
    height: 1600,
    orientation: 1,
  });
  const photo = await corners(page, zip['photo.jpg']!, 'image/jpeg');
  expect(isRed(photo.topLeft)).toBe(true);
  const rotated = await corners(page, zip['rotated.jpg']!, 'image/jpeg');
  expect(isRed(rotated.topRight)).toBe(true);
  expect(isRed(rotated.topLeft)).toBe(false);
});

test('turns WebP into JPG, filling see-through areas and using an animation’s first frame', async ({
  page,
}) => {
  await page.goto('/tools/webp-to-jpg/');
  await chooseFiles(page, ['photo.webp', 'transparent.webp', 'animated.webp'].map(fixturePath));
  await expect(page.getByText('Animated: only the first frame is used.')).toBeVisible();
  await page.getByRole('radio', { name: 'Black' }).click();
  await page.getByRole('button', { name: 'Convert 3 images to JPG' }).click();
  await expect(page.getByRole('heading', { name: '3 images converted' })).toBeVisible();

  const zip = unzipSync((await download(page, 'Download all (ZIP)')).bytes);
  expect(Object.keys(zip).sort()).toEqual(['animated.jpg', 'photo.jpg', 'transparent.jpg']);
  for (const bytes of Object.values(zip)) expect(detectFormat(bytes)).toBe('jpeg');
  expect(readImageInfo(zip['photo.jpg']!)).toMatchObject({ width: 1200, height: 900 });
  expect(readImageInfo(zip['animated.jpg']!)).toMatchObject({ width: 400, height: 300 });
  expect(readImageInfo(zip['transparent.jpg']!)).toMatchObject({ width: 800, height: 600 });
  const filled = await corners(page, zip['transparent.jpg']!, 'image/jpeg');
  expect(isRed(filled.topLeft)).toBe(true);
  expect(isBlack(filled.topRight), `corner ${filled.topRight}`).toBe(true);

  await page.getByRole('button', { name: /^Show animated\.jpg/ }).click();
  await expect(page.getByText('Animated image: only the first frame was used.')).toBeVisible();
});

import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { FORMATS } from '../src/lib/image/formats';
import { detectFormat, readImageInfo } from '../src/lib/image/sniff';
import { BATCH, fixturePath, type Fixture } from './fixtures';
import { chooseFiles, corners, isRed } from './helpers';

/** Each entry's compression method, from the ZIP's central directory: 0 means stored as is. */
function zipMethods(zip: Uint8Array): number[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let end = zip.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const methods: number[] = [];
  for (let i = 0; i < count; i++) {
    methods.push(view.getUint16(at + 10, true));
    at +=
      46 +
      view.getUint16(at + 28, true) +
      view.getUint16(at + 30, true) +
      view.getUint16(at + 32, true);
  }
  return methods;
}

test('resizes 20 mixed images and downloads them in one ZIP', async ({ page }) => {
  await page.goto('/tools/image-resizer/');
  await chooseFiles(
    page,
    BATCH.map((f) => fixturePath(f.file)),
  );

  await expect(page.getByRole('heading', { name: 'Your images' })).toBeVisible();
  // 21 files: the broken one says why, the other 20 are ready.
  const run = page.getByRole('button', { name: 'Resize 20 images' });
  await expect(run).toBeEnabled({ timeout: 90_000 });
  await expect(
    page.getByRole('list', { name: 'Images' }).getByText(/couldn’t be opened/),
  ).toBeVisible();
  // And the live region says so too.
  await expect(page.getByText('20 images ready. 1 couldn’t be opened.')).toBeAttached();
  await expect(page.getByText('Animated: only the first frame is used.')).toBeVisible();

  await page.getByLabel('Width', { exact: true }).fill('800');
  await run.click();

  await expect(page.getByRole('heading', { name: '20 images resized' })).toBeVisible({
    timeout: 150_000,
  });
  await expect(page.getByText(/Hidden camera details were removed from 1 photo/)).toBeVisible();

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all (ZIP)' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('resized-images.zip');

  const raw = new Uint8Array(await readFile(await download.path()));
  // Images are already compressed: the ZIP stores them as they are.
  expect(zipMethods(raw)).toEqual(Array(20).fill(0));
  const zip = unzipSync(raw);
  const names = Object.keys(zip);
  const working = BATCH.filter(
    (f): f is Fixture & { expect: Exclude<Fixture['expect'], { error: true }> } =>
      !('error' in f.expect),
  );

  expect(names).toHaveLength(20);
  expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(20);
  expect(names.sort()).toEqual(working.map((f) => f.expect.name).sort());

  for (const { expect: want } of working) {
    const bytes = zip[want.name]!;
    // The extension matches what the bytes really are, in every browser.
    expect(want.name.endsWith(`.${FORMATS[want.format].ext}`)).toBe(true);
    expect(detectFormat(bytes), want.name).toBe(want.format);
    const info = readImageInfo(bytes);
    expect({ name: want.name, width: info?.width, height: info?.height }).toEqual({
      name: want.name,
      width: want.width,
      height: want.height,
    });
    // Saved fresh, so the EXIF rotation is in the pixels, not in a tag.
    expect(info?.orientation, want.name).toBe(1);
  }

  // The rotated photo was stored landscape with its marker top-left; upright, the marker is top-right.
  const rotated = await corners(page, zip['rotated-800x1067.jpg']!, 'image/jpeg');
  expect(isRed(rotated.topRight)).toBe(true);
  expect(isRed(rotated.topLeft)).toBe(false);
});

test('one image downloads directly, without a ZIP', async ({ page }) => {
  await page.goto('/tools/image-resizer/');
  await chooseFiles(page, [fixturePath('photo-01.jpg')]);
  await page.getByLabel('Width', { exact: true }).fill('640');
  await page.getByRole('button', { name: 'Resize 1 image' }).click();
  await expect(page.getByRole('heading', { name: '1 image resized' })).toBeVisible();

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('photo-01-640x480.jpg');
  const bytes = new Uint8Array(await readFile(await download.path()));
  expect(detectFormat(bytes)).toBe('jpeg');
  expect(readImageInfo(bytes)).toMatchObject({ width: 640, height: 480 });
});

test('crops to an exact social media size', async ({ page }) => {
  await page.goto('/tools/image-resizer/');
  await chooseFiles(page, [fixturePath('photo-04.jpg'), fixturePath('transparent.png')]);
  await page.getByRole('radio', { name: 'Social media' }).click();
  await page.getByLabel('Post type').selectOption('instagram-story');
  await page.getByRole('button', { name: 'Resize 2 images' }).click();
  await expect(page.getByRole('heading', { name: '2 images resized' })).toBeVisible();

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all (ZIP)' }).click();
  const zip = unzipSync(new Uint8Array(await readFile(await (await downloading).path())));
  expect(Object.keys(zip).sort()).toEqual(['photo-04-1080x1920.jpg', 'transparent-1080x1920.png']);
  for (const bytes of Object.values(zip))
    expect(readImageInfo(bytes)).toMatchObject({ width: 1080, height: 1920 });
});

test('one image can have a width of its own', async ({ page }) => {
  await page.goto('/tools/image-resizer/');
  await chooseFiles(page, [fixturePath('photo-01.jpg'), fixturePath('photo-03.jpg')]);
  await page.getByLabel('Width', { exact: true }).fill('800');
  await page.getByRole('button', { name: /^Show photo-03\.jpg/ }).click();
  await page.getByRole('button', { name: /^Customise this image/ }).click();
  await page.getByLabel('Width', { exact: true }).fill('400');
  await expect(page.getByText('These settings are only for')).toBeVisible();

  // The other image still shows, and gets, the shared width.
  await page.getByRole('button', { name: /^Show photo-01\.jpg/ }).click();
  await expect(page.getByLabel('Width', { exact: true })).toHaveValue('800');
  await expect(
    page.getByText('These settings apply to 1 of 2 images; 1 has its own.'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Resize 2 images' }).click();
  await expect(page.getByRole('heading', { name: '2 images resized' })).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all (ZIP)' }).click();
  const zip = unzipSync(new Uint8Array(await readFile(await (await downloading).path())));
  expect(Object.keys(zip).sort()).toEqual(['photo-01-800x600.jpg', 'photo-03-400x300.jpg']);
});

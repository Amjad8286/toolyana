import { readFile } from 'node:fs/promises';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { fixturePath } from './fixtures';
import { chooseFiles, download, watchRequests } from './helpers';

/**
 * The hard rule: image bytes, file names and details never leave the browser. Every request
 * the page or its workers make is checked, and the tool must keep working offline.
 */

const FILES = ['photo-01.jpg', 'photo.webp', 'transparent.png', 'animated.gif', 'तस्वीर.jpg'];
const stemOf = (file: string) => file.replace(/\.\w+$/, '');
const stems = FILES.map(stemOf);

async function resizeAndZip(page: Page): Promise<string[]> {
  await chooseFiles(
    page,
    FILES.map((f) => fixturePath(f)),
  );
  await page.getByLabel('Width', { exact: true }).fill('300');
  await page.getByRole('button', { name: 'Resize 5 images' }).click();
  await expect(page.getByRole('heading', { name: '5 images resized' })).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all (ZIP)' }).click();
  const zip = unzipSync(new Uint8Array(await readFile(await (await downloading).path())));
  return Object.keys(zip);
}

test('no request carries image data or a file name, and it works offline', async ({
  page,
  context,
  baseURL,
}) => {
  const problems = watchRequests(context, new URL(baseURL!).origin, stems);

  await page.goto('/tools/image-resizer/');
  expect(await resizeAndZip(page)).toHaveLength(5);

  // Offline: the page and its workers are loaded; the next batch must not need the network.
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Start over' }).click();
  expect(await resizeAndZip(page)).toHaveLength(5);

  expect(problems).toEqual([]);
});

test('the cropper and the rotator send nothing, and work offline after Continue with', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  const problems = watchRequests(context, new URL(baseURL!).origin, stems);
  await oneWorkerInWebKit(page, browserName);
  await page.goto('/tools/image-cropper/');
  await chooseFiles(
    page,
    FILES.map((f) => fixturePath(f)),
  );
  await page.getByRole('radio', { name: '1:1' }).click();
  await page.getByRole('button', { name: 'Crop 5 images' }).click();
  await expect(page.getByRole('heading', { name: '5 images cropped' })).toBeVisible();
  expect(Object.keys(unzipSync((await download(page, 'Download all (ZIP)')).bytes))).toHaveLength(
    5,
  );

  await page.getByRole('link', { name: 'Rotate these 5 images' }).click();
  const rotate = page.getByRole('button', { name: 'Rotate 5 images' });
  await expect(rotate).toBeEnabled();
  await context.setOffline(true);
  await rotate.click();
  await expect(page.getByRole('heading', { name: '5 images rotated' })).toBeVisible();
  expect(Object.keys(unzipSync((await download(page, 'Download all (ZIP)')).bytes))).toHaveLength(
    5,
  );

  expect(problems).toEqual([]);
});

/**
 * The WebAssembly codecs are fetched from this site too, only when a file needs them: the AVIF
 * and MozJPEG encoders, oxipng, and in Chromium the HEIC decoder. Once a worker has loaded one,
 * it works offline. A worker that hasn't needs the HTTP cache, which Chromium's offline mode still
 * answers but Playwright's WebKit doesn't, so WebKit runs these with a single worker.
 */
const CODEC_FILES = ['photo.heic', 'noisy.png', 'noisy.jpg'];

/** The engine runs min(4, cores − 1) workers, so two cores give one. */
async function oneWorkerInWebKit(page: Page, browserName: string) {
  if (browserName !== 'webkit') return;
  await page.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 2 }),
  );
}

async function runTwice(page: Page, context: BrowserContext, button: string, done: string) {
  for (const offline of [false, true]) {
    await context.setOffline(offline);
    await page.getByRole('button', { name: button }).click();
    await expect(page.getByRole('heading', { name: done })).toBeVisible({ timeout: 150_000 });
    const zip = unzipSync((await download(page, 'Download all (ZIP)')).bytes);
    expect(Object.keys(zip), offline ? 'offline' : 'online').toHaveLength(CODEC_FILES.length);
    await page.getByRole('button', { name: 'Change settings' }).click();
  }
}

test('the converter’s codecs come from this site and keep working offline', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  test.setTimeout(300_000);
  const problems = watchRequests(context, new URL(baseURL!).origin, CODEC_FILES.map(stemOf));
  await oneWorkerInWebKit(page, browserName);
  await page.goto('/tools/image-converter/');
  await chooseFiles(page, CODEC_FILES.map(fixturePath));
  await page.getByRole('radio', { name: 'AVIF', exact: true }).click();
  await runTwice(page, context, 'Convert 3 images to AVIF', '3 images converted');
  expect(problems).toEqual([]);
});

test('the compressor’s codecs come from this site and keep working offline', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  test.setTimeout(300_000);
  const problems = watchRequests(context, new URL(baseURL!).origin, CODEC_FILES.map(stemOf));
  await oneWorkerInWebKit(page, browserName);
  await page.goto('/tools/image-compressor/');
  await chooseFiles(page, CODEC_FILES.map(fixturePath));
  await runTwice(page, context, 'Compress 3 images', '3 images compressed');
  expect(problems).toEqual([]);
});

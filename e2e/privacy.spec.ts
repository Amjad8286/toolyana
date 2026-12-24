import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { fixturePath } from './fixtures';
import { chooseFiles } from './helpers';

/**
 * The hard rule: image bytes, file names and details never leave the browser. Every request
 * the page or its workers make is checked, and the tool must keep working offline.
 */

const FILES = ['photo-01.jpg', 'photo.webp', 'transparent.png', 'animated.gif', 'तस्वीर.jpg'];
const stems = FILES.map((f) => f.replace(/\.\w+$/, ''));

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
  const origin = new URL(baseURL!).origin;
  const problems: string[] = [];
  context.on('request', (request) => {
    const url = request.url();
    if (/^(blob|data):/.test(url)) return;
    if (new URL(url).origin !== origin) problems.push(`another origin: ${url}`);
    if (!['GET', 'HEAD'].includes(request.method())) problems.push(`${request.method()}: ${url}`);
    if (request.postDataBuffer()) problems.push(`a request body: ${url}`);
    const plain = decodeURIComponent(url);
    for (const stem of stems) if (plain.includes(stem)) problems.push(`a file name: ${url}`);
  });

  await page.goto('/tools/image-resizer/');
  expect(await resizeAndZip(page)).toHaveLength(5);

  // Offline: the page and its workers are loaded; the next batch must not need the network.
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Start over' }).click();
  expect(await resizeAndZip(page)).toHaveLength(5);

  expect(problems).toEqual([]);
});

import { readFile } from 'node:fs/promises';
import { devices, expect, test, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles } from './helpers';

/**
 * Memory on small devices: the workspace keeps File objects and small thumbnails, lets go of
 * everything once files are removed, and checks a picture fits the canvas before it starts.
 */

/**
 * Counts the object URLs made on the page and not revoked yet, as window.liveUrls(). Each one
 * keeps its file, thumbnail or result in memory until it is revoked.
 */
function countObjectUrls() {
  const live = new Set<string>();
  const create = URL.createObjectURL.bind(URL);
  const revoke = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (object: Blob | MediaSource) => {
    const url = create(object);
    live.add(url);
    return url;
  };
  URL.revokeObjectURL = (url: string) => {
    live.delete(url);
    revoke(url);
  };
  (window as unknown as { liveUrls: () => number }).liveUrls = () => live.size;
}

const liveUrls = (page: Page) =>
  page.evaluate(() => (window as unknown as { liveUrls: () => number }).liveUrls());

test('removed files are let go once Undo runs out, after Start over and after Clear all', async ({
  page,
}) => {
  test.slow(); // Two 10-second Undo windows.
  await page.addInitScript(countObjectUrls);
  await page.goto('/tools/image-resizer/');
  const photo = await readFile(fixturePath('photo-01.jpg'));
  const batch = Array.from({ length: 20 }, (_, i) => ({
    name: `photo-${String(i + 1).padStart(2, '0')}.jpg`,
    mimeType: 'image/jpeg',
    buffer: photo,
  }));

  await chooseFiles(page, batch);
  await expect(page.getByText('20 images ready.').first()).toBeAttached();
  await page.getByLabel('Width', { exact: true }).fill('300');
  await page.getByRole('button', { name: 'Resize 20 images' }).click();
  await expect(page.getByRole('heading', { name: '20 images resized' })).toBeVisible();
  // At least a thumbnail and a result for each image.
  expect(await liveUrls(page)).toBeGreaterThanOrEqual(40);

  await page.getByRole('button', { name: 'Start over' }).click();
  // Undo needs them for 10 seconds, and then they go.
  expect(await liveUrls(page)).toBeGreaterThanOrEqual(40);
  await expect.poll(() => liveUrls(page), { timeout: 15_000 }).toBe(0);

  await chooseFiles(page, batch.slice(0, 5));
  await expect(page.getByText('5 images ready.').first()).toBeAttached();
  expect(await liveUrls(page)).toBeGreaterThanOrEqual(5);
  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect.poll(() => liveUrls(page), { timeout: 15_000 }).toBe(0);
});

test.describe('with an iPhone’s user agent', () => {
  // iOS allows about 67 million pixels in one canvas, and huge.png has 72 million. Past the
  // limit Safari draws nothing and reports no error, so the engine checks the size first.
  test.use({ userAgent: devices['iPhone 13'].userAgent });

  test('an image too big for one canvas is refused with a width that fits', async ({ page }) => {
    await page.goto('/tools/photo-editor/');
    await chooseFiles(page, [fixturePath('huge.png')]);
    await expect(page.getByText('1 image ready.').first()).toBeAttached();
    await page.getByRole('tab', { name: 'Light', exact: true }).click();
    await page.getByLabel('Brightness', { exact: true }).fill('20');
    await page.getByRole('button', { name: 'Apply edits to 1 image' }).click();
    // 8,688 × 7,723 is the largest size of the same shape that fits.
    await expect(
      page
        .getByText('This image is too large for your browser. Try a width under 8,688 px.')
        .first(),
    ).toBeVisible();
  });

  test('the resizer still makes it smaller, one step at a time', async ({ page }) => {
    await page.goto('/tools/image-resizer/');
    await chooseFiles(page, [fixturePath('huge.png')]);
    await expect(page.getByText('1 image ready.').first()).toBeAttached();
    await page.getByLabel('Width', { exact: true }).fill('1000');
    await page.getByRole('button', { name: 'Resize 1 image' }).click();
    await expect(page.getByRole('heading', { name: '1 image resized' })).toBeVisible();
    await expect(page.getByText('huge-1000x889.png').first()).toBeVisible();
  });
});

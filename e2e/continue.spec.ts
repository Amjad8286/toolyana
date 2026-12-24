import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { fixturePath } from './fixtures';
import { chooseFiles, download, sizeOf, watchRequests } from './helpers';

test('Continue with sends the results on, with no reload and no upload', async ({
  page,
  context,
  baseURL,
}) => {
  const problems = watchRequests(context, new URL(baseURL!).origin, ['photo-07', 'photo-03']);
  await page.goto('/tools/image-cropper/');
  await chooseFiles(page, [fixturePath('photo-07.jpg'), fixturePath('photo-03.jpg')]);
  await page.getByRole('radio', { name: '1:1' }).click();
  await page.getByRole('button', { name: 'Crop 2 images' }).click();
  await expect(page.getByRole('heading', { name: '2 images cropped' })).toBeVisible();

  // A full page load would lose this.
  await page.evaluate(() => Object.assign(window, { stayed: true }));
  await page.getByRole('link', { name: 'Resize these 2 images' }).click();
  await expect(page).toHaveURL(/\/tools\/image-resizer\/$/);
  await expect(page.getByRole('heading', { name: 'Your images' })).toBeVisible();
  expect(await page.evaluate(() => 'stayed' in window)).toBe(true);

  // The cropped images, as the resizer's own files.
  await expect(page.getByRole('button', { name: /^Show photo-07-cropped\.jpg/ })).toBeVisible();
  await page.getByLabel('Width', { exact: true }).fill('300');
  await page.getByRole('button', { name: 'Resize 2 images' }).click();
  await expect(page.getByRole('heading', { name: '2 images resized' })).toBeVisible();
  const zip = unzipSync((await download(page, 'Download all (ZIP)')).bytes);
  expect(Object.keys(zip).sort()).toEqual([
    'photo-03-cropped-300x300.jpg',
    'photo-07-cropped-300x300.jpg',
  ]);
  for (const bytes of Object.values(zip))
    expect(sizeOf(bytes)).toEqual({ width: 300, height: 300 });

  // Back on the cropper, its results are still there.
  await page.goBack();
  await expect(page.getByRole('heading', { name: '2 images cropped' })).toBeVisible();
  expect(problems).toEqual([]);
});

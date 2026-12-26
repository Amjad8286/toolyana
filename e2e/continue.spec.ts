import { PDFDocument } from '@cantoo/pdf-lib';
import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { fixturePath } from './fixtures';
import { chooseFiles, download, sizeOf, watchRequests } from './helpers';
import { choosePdfs, pdfPath, ready, texts } from './pdf-helpers';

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

test('the PDF tools hand on what they made, with no reload and no upload', async ({
  page,
  context,
  baseURL,
}) => {
  const problems = watchRequests(context, new URL(baseURL!).origin, ['ten', 'three']);
  await page.goto('/tools/merge-pdf/');
  await choosePdfs(page, [pdfPath('ten.pdf'), pdfPath('three.pdf')]);
  await page.getByRole('button', { name: /^Merge 2 PDFs/ }).click();
  await expect(ready(page)).toBeVisible();
  const next = page.getByRole('list', { name: 'Continue with' }).getByRole('link');
  await expect(next).toHaveText(['Split this PDF', 'Compress this PDF', 'Make JPGs from this PDF']);
  await page.evaluate(() => Object.assign(window, { stayed: true }));
  await page.getByRole('link', { name: 'Split this PDF' }).click();

  await expect(page).toHaveURL(/\/tools\/split-pdf\/$/);
  await expect(page.getByRole('heading', { name: 'Your PDF' })).toBeVisible();
  expect(await page.evaluate(() => 'stayed' in window)).toBe(true);
  await expect(page.getByText('13 pages').first()).toBeVisible();

  // Back on the first tool, its result is still there.
  await page.goBack();
  await expect(ready(page)).toBeVisible();
  expect(problems).toEqual([]);
});

test('a PDF that is still locked opens in the next tool without its password being typed', async ({
  page,
}) => {
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]).drawText('Locked', { x: 20, y: 150, size: 40 });
  // Nothing in it can be packed any tighter, so it comes back as it was.
  await doc.attach(crypto.getRandomValues(new Uint8Array(60_000)), 'noise.bin');
  doc.encrypt({ userPassword: 'open', ownerPassword: 'boss' });
  const locked = {
    name: 'locked.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save()),
  };
  await page.goto('/tools/compress-pdf/');
  await choosePdfs(page, [locked]);
  await page.getByLabel('Password for locked.pdf').fill('open');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Compress PDF', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your PDF is already compressed' })).toBeVisible();
  await page.getByRole('link', { name: 'Merge this PDF' }).click();

  await expect(page).toHaveURL(/\/tools\/merge-pdf\/$/);
  await expect(page.getByText('locked.pdf').first()).toBeVisible();
  await chooseFiles(page, [pdfPath('three.pdf')], 'Add more');
  await page.getByRole('button', { name: /^Merge 2 PDFs/ }).click();
  await expect(ready(page)).toBeVisible();
  const { bytes } = await download(page, 'Download');
  expect((await texts(bytes))[0]).toBe('Locked');
});

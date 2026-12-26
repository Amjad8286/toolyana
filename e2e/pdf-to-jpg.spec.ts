import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { pdf, stream } from '../src/lib/pdf/fixtures';
import { download, isRed, isWhite, lightness, pixels, scrollsSideways, sizeOf } from './helpers';
import { choosePdfs, longPdf, pdfPath } from './pdf-helpers';

const heading = (page: Page, images: number) =>
  page.getByRole('heading', {
    name: images === 1 ? 'Your image is ready' : `Your ${images} images are ready`,
  });

/** A one-page PDF with this content, for pages that no fixture has. */
const onePage = (entries: string, content: string) => ({
  name: 'page.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from(
    pdf(
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
      `<< /Type /Page /Parent 2 0 R /Contents 4 0 R /Resources << >> ${entries} >>`,
      stream(content),
    ),
  ),
});

/** Dots an inch, as the first header of a JPG gives them. */
function dpiOf(jpg: Uint8Array) {
  const view = new DataView(jpg.buffer, jpg.byteOffset);
  expect(String.fromCharCode(...jpg.subarray(6, 10))).toBe('JFIF');
  expect(jpg[13], 'dots an inch').toBe(1);
  return [view.getUint16(14), view.getUint16(16)];
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/pdf-to-jpg/');
});

test('saves the chosen pages at the chosen resolution', async ({ page }) => {
  await choosePdfs(page, [pdfPath('ten.pdf'), pdfPath('signed.pdf')]);
  await page.getByRole('button', { name: 'Choose pages of ten.pdf' }).click();
  await page.getByRole('textbox', { name: 'Pages to save' }).fill('9-10, 2, 9');
  // A page typed twice is saved once, and counted once.
  await expect(page.getByText('3 pages of 10')).toBeVisible();
  await page.getByRole('button', { name: 'Use 3 pages' }).click();
  await expect(page.getByText('Pages 2, 9-10 (3 of 10)')).toBeVisible();
  await expect(page.getByText('The first page becomes 1,240 × 1,754 pixels.')).toBeVisible();
  await page.getByRole('button', { name: 'Save 4 pages as JPG' }).click();
  await expect(heading(page, 4)).toBeFocused();
  await expect(page.getByText('JPG at 150 DPI · ')).toBeVisible();

  const { name, bytes } = await download(page, 'Download all (ZIP)');
  expect(name).toBe('images.zip');
  const files = unzipSync(bytes);
  expect(Object.keys(files)).toEqual([
    'ten-page-02.jpg',
    'ten-page-09.jpg',
    'ten-page-10.jpg',
    'signed.jpg',
  ]);
  const second = files['ten-page-02.jpg']!;
  expect(sizeOf(second)).toEqual({ width: 1240, height: 1754 });
  expect(dpiOf(second)).toEqual([150, 150]);
  // "Page 2" stands at the top left, on white.
  const [text, paper] = await lightness(page, second, 'image/jpeg', [
    { x: 0, y: 0, width: 620, height: 440 },
    { x: 0, y: 900, width: 1240, height: 854 },
  ]);
  expect(text!.min).toBeLessThan(60);
  expect(paper!.min).toBeGreaterThan(250);
});

test('a turned and cropped page comes out as it is shown, up to its edges', async ({ page }) => {
  // Red up to 60 points from the left. Turned to the right, that is the top. A bit more than half
  // a pixel is left over each way.
  await choosePdfs(page, [
    onePage(
      '/MediaBox [0 0 400 300] /CropBox [10 20 110.7 70.6] /Rotate 90',
      '1 0 0 rg 0 0 60 300 re f 0 0 1 rg 60 0 400 300 re f',
    ),
  ]);
  await page.getByRole('radio', { name: 'PNG' }).click();
  await page.getByRole('radio', { name: '72 DPI' }).click();
  await expect(page.getByText('The page becomes 51 × 101 pixels.')).toBeVisible();
  await page.getByRole('button', { name: 'Save 1 page as PNG' }).click();
  await expect(heading(page, 1)).toBeVisible();
  const { name, bytes } = await download(page, 'Download');
  expect(name).toBe('page.png');
  expect(sizeOf(bytes)).toEqual({ width: 51, height: 101 });
  const colours = await pixels(page, bytes, 'image/png', [
    [0, 0],
    [50, 0],
    [25, 48],
    [25, 52],
    [0, 100],
    [50, 100],
  ]);
  const isBlue = ([r, g, b]: readonly number[]) => r! < 60 && g! < 60 && b! > 200;
  expect(colours.map((c) => (isRed(c) ? 'red' : isBlue(c) ? 'blue' : String(c)))).toEqual([
    'red',
    'red',
    'red',
    'blue',
    'blue',
    'blue',
  ]);
});

test('a page too large for a canvas is saved as large as it can be, and says so', async ({
  page,
}) => {
  // A roll five metres long. The green mark is at its very end.
  await choosePdfs(page, [
    onePage('/MediaBox [0 0 40 14400]', '1 0 0 rg 0 14300 40 100 re f 0 0.6 0 rg 0 0 40 100 re f'),
  ]);
  await page.getByRole('radio', { name: '300 DPI' }).click();
  await page.getByRole('button', { name: 'Save 1 page as JPG' }).click();
  await expect(heading(page, 1)).toBeVisible();
  await expect(
    page.getByText('This page is too large for 300 DPI in a browser. It was saved at 81 DPI.'),
  ).toBeVisible();
  const { bytes } = await download(page, 'Download');
  expect(sizeOf(bytes)).toEqual({ width: 45, height: 16_384 });
  expect(dpiOf(bytes)).toEqual([81, 81]);
  const [top, middle, end] = await pixels(page, bytes, 'image/jpeg', [
    [22, 20],
    [22, 8000],
    [22, 16_360],
  ]);
  expect(isRed(top!)).toBe(true);
  expect(isWhite(middle!)).toBe(true);
  expect(end![1]).toBeGreaterThan(end![0] + 80);
});

test('goes on when the tab is in the background', async ({ page }) => {
  await choosePdfs(page, [longPdf(12)]);
  await expect(page.getByRole('button', { name: 'Save 12 pages as JPG' })).toBeEnabled();
  // What a hidden tab is like: the screen never refreshes.
  await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.getByRole('button', { name: 'Save 12 pages as JPG' }).click();
  await expect(heading(page, 12)).toBeVisible();
});

test('Cancel stops it, and it can start again', async ({ page }) => {
  await choosePdfs(page, [longPdf(400)]);
  const save = page.getByRole('button', { name: 'Save 400 pages as JPG' });
  await save.click();
  await expect(page.getByRole('progressbar').first()).toHaveAttribute('aria-valuenow', /^[1-9]/);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(save).toBeEnabled();
  await expect(page.getByRole('progressbar')).toHaveCount(0);

  await page.getByRole('button', { name: 'Choose pages of long.pdf' }).click();
  await page.getByRole('textbox', { name: 'Pages to save' }).fill('137');
  await page.getByRole('button', { name: 'Use 1 page' }).click();
  await page.getByRole('button', { name: 'Save 1 page as JPG' }).click();
  await expect(heading(page, 1)).toBeVisible();
  expect((await download(page, 'Download')).name).toBe('long-page-137.jpg');
});

test('a locked PDF needs its password, and the page says the images won’t', async ({ page }) => {
  await choosePdfs(page, [pdfPath('locked-aes256.pdf')]);
  await expect(page.getByRole('button', { name: 'Save as JPG' })).toBeDisabled();
  await page.getByLabel('Password for locked-aes256.pdf').fill('open');
  await page.keyboard.press('Enter');
  await expect(page.getByText('The images open without a password.')).toBeVisible();
  await page.getByRole('button', { name: 'Save 3 pages as JPG' }).click();
  await expect(heading(page, 3)).toBeVisible();
  const { bytes } = await download(page, 'Download locked-aes256-page-1.jpg');
  const [text] = await lightness(page, bytes, 'image/jpeg', [
    { x: 0, y: 0, width: sizeOf(bytes).width!, height: sizeOf(bytes).height! },
  ]);
  expect(text!.min).toBeLessThan(60);
});

test('at 320 px wide nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await choosePdfs(page, [pdfPath('ten.pdf')]);
  await page.getByRole('radio', { name: '300 DPI' }).click();
  expect(await scrollsSideways(page), 'with the files').toBe(false);
  await page.getByRole('button', { name: 'Save 10 pages as JPG' }).click();
  await expect(heading(page, 10)).toBeVisible();
  expect(await scrollsSideways(page), 'with the results').toBe(false);
});

import { expect, test, type Page } from '@playwright/test';
import { rotatedSize } from '../src/lib/image/geometry';
import { fixturePath } from './fixtures';
import { chooseFiles, corners, download, isClear, isRed, sizeOf } from './helpers';

/** photo-07.jpg: 800 × 600, with a red marker in its top-left corner. */
const PHOTO = { width: 800, height: 600 };
const isBlack = ([r, g, b, a]: readonly number[]) => r! < 30 && g! < 30 && b! < 30 && a === 255;

async function runAndDownload(page: Page, button: string, done: string) {
  await page.getByRole('button', { name: button }).click();
  await expect(page.getByRole('heading', { name: done })).toBeVisible();
  const file = await download(page, 'Download');
  const type = file.name.endsWith('.png') ? 'image/png' : 'image/jpeg';
  return { ...file, size: sizeOf(file.bytes), ...(await corners(page, file.bytes, type)) };
}

async function changeSettings(page: Page) {
  await page.getByRole('button', { name: 'Change settings' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/image-rotator/');
  await chooseFiles(page, [fixturePath('photo-07.jpg')]);
  await expect(page.getByRole('button', { name: 'Rotate 1 image' })).toBeEnabled();
});

test('turns a quarter right by default, so the top-left marker ends top-right', async ({
  page,
}) => {
  const result = await runAndDownload(page, 'Rotate 1 image', '1 image rotated');
  expect(result.name).toBe('photo-07-rotated.jpg');
  expect(result.size).toEqual({ width: 600, height: 800 });
  expect(isRed(result.topRight)).toBe(true);
  expect(isRed(result.topLeft)).toBe(false);
});

test('turns left, and flips', async ({ page }) => {
  const left = page.getByRole('button', { name: 'Rotate left' });
  await left.click();
  // Not turned and not flipped: there is nothing to do.
  await expect(page.getByText('Choose a turn, an angle or a flip.').first()).toBeVisible();
  await left.click();
  await expect(page.getByText('90° left', { exact: true })).toBeVisible();
  const turned = await runAndDownload(page, 'Rotate 1 image', '1 image rotated');
  expect(turned.size).toEqual({ width: 600, height: 800 });
  // The marker is now bottom-left.
  expect(isRed(turned.topLeft)).toBe(false);
  expect(isRed(turned.topRight)).toBe(false);

  await changeSettings(page);
  await page.getByRole('button', { name: 'Rotate right' }).click();
  await page.getByRole('button', { name: 'Horizontally' }).click();
  const flipped = await runAndDownload(page, 'Flip 1 image', '1 image rotated');
  expect(flipped.name).toBe('photo-07-flipped.jpg');
  expect(flipped.size).toEqual(PHOTO);
  expect(isRed(flipped.topRight)).toBe(true);
  expect(isRed(flipped.topLeft)).toBe(false);
});

test('straightens by any angle, cutting off, filling or clearing the corners', async ({ page }) => {
  await page.getByRole('button', { name: 'Rotate left' }).click();
  await page.getByLabel('Angle').fill('30');

  const cut = await runAndDownload(page, 'Rotate 1 image', '1 image rotated');
  expect(cut.size).toEqual(rotatedSize(PHOTO, 30, 'crop'));
  expect(isBlack(cut.topLeft) || isClear(cut.topLeft)).toBe(false);

  await changeSettings(page);
  await page.getByRole('radio', { name: 'Fill' }).click();
  await page
    .getByRole('radiogroup', { name: 'Corner colour' })
    .getByRole('radio', { name: 'Black' })
    .click();
  const filled = await runAndDownload(page, 'Rotate 1 image', '1 image rotated');
  expect(filled.size).toEqual(rotatedSize(PHOTO, 30, 'color'));
  expect(isBlack(filled.topLeft)).toBe(true);
  expect(isBlack(filled.topRight)).toBe(true);

  // A JPG can't be see-through, so Transparent is offered once the output is PNG.
  await changeSettings(page);
  await page.locator('summary', { hasText: 'Output' }).click();
  await page.getByLabel('Format').selectOption('png');
  await page.getByRole('radio', { name: 'Transparent' }).click();
  const clear = await runAndDownload(page, 'Rotate 1 image', '1 image rotated');
  expect(clear.name).toBe('photo-07-rotated.png');
  expect(clear.size).toEqual(rotatedSize(PHOTO, 30, 'transparent'));
  expect(isClear(clear.topLeft)).toBe(true);
  expect(isClear(clear.topRight)).toBe(true);
});

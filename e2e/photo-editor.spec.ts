import { expect, test, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles, download, pixels, sizeOf } from './helpers';

/** grey.png: 800 × 600 of #808080, with a red marker 75 px square in its top-left corner. */
const GREY = 128;

async function applyAndDownload(page: Page, points: readonly (readonly [number, number])[]) {
  await page.getByRole('button', { name: 'Apply edits to 1 image' }).click();
  await expect(page.getByRole('heading', { name: '1 image edited' })).toBeVisible();
  const file = await download(page, 'Download');
  return {
    ...file,
    size: sizeOf(file.bytes),
    at: await pixels(page, file.bytes, 'image/png', points),
  };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/photo-editor/');
  await chooseFiles(page, [fixturePath('grey.png')]);
});

test('waits for a change, showing the image as it is meanwhile', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Apply edits to 1 image' })).toBeDisabled();
  await expect(
    page.getByText('Move a slider or choose an effect to change your images.').first(),
  ).toBeVisible();
  await expect(
    page.getByRole('img', { name: 'Preview of grey.png with these settings' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reset adjustments' })).toBeDisabled();
});

test('turns an image greyscale, keeping its size, and resets', async ({ page }) => {
  await page.getByRole('radio', { name: 'Greyscale' }).click();
  await expect(page.getByRole('button', { name: 'Reset adjustments' })).toBeEnabled();
  const result = await applyAndDownload(page, [
    [37, 37],
    [400, 300],
  ]);
  expect(result.name).toBe('grey-edited.png');
  expect(result.size).toEqual({ width: 800, height: 600 });
  // The red marker is grey now: Rec. 709 puts pure red at 54.
  const [r, g, b] = result.at[0]!;
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(1);
  expect(r).toBeGreaterThan(44);
  expect(r).toBeLessThan(64);
  expect(result.at[1]!.slice(0, 3)).toEqual([GREY, GREY, GREY]);

  await page.getByRole('button', { name: 'Change settings' }).click();
  await page.getByRole('button', { name: 'Reset adjustments' }).click();
  await expect(page.getByRole('radio', { name: 'None' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Apply edits to 1 image' })).toBeDisabled();
});

test('brightens and turns sepia', async ({ page }) => {
  await page.getByLabel('Brightness').fill('50');
  await expect(page.getByText('+50', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'Sepia' }).click();
  const { at } = await applyAndDownload(page, [[400, 300]]);
  const [r, g, b] = at[0]!;
  expect(r).toBeGreaterThan(g!);
  expect(g).toBeGreaterThan(b!);
  // Lighter than grey in sepia, about 173 for red.
  expect(r).toBeGreaterThan(200);
});

test('blurs the marker’s edge into the grey, and leaves the rest alone', async ({ page }) => {
  await page.getByLabel('Blur').fill('100');
  const [inside, edge, outside, far] = (
    await applyAndDownload(page, [
      [20, 20],
      [80, 37],
      [100, 37],
      [600, 450],
    ])
  ).at;
  expect(inside![0]).toBeGreaterThan(200);
  // Just outside the marker, the red has spread into the grey.
  expect(edge![0]! - edge![1]!).toBeGreaterThan(20);
  expect(outside![0]!).toBeGreaterThanOrEqual(outside![1]!);
  expect(far!.slice(0, 3)).toEqual([GREY, GREY, GREY]);
});

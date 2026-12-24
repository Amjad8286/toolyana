import { expect, test, type Locator, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { fixturePath } from './fixtures';
import { chooseFiles, corners, download, isRed, sizeOf } from './helpers';

const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
const cropBox = (page: Page, name: string) =>
  page.getByRole('group', { name: `Crop box on ${name}` });
const card = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Images' }).getByRole('listitem').filter({ hasText: name });

async function open(page: Page, files: string[]) {
  await page.goto('/tools/image-cropper/');
  await chooseFiles(page, files.map(fixturePath));
  const count = `${files.length} ${files.length === 1 ? 'image' : 'images'}`;
  await expect(page.getByRole('button', { name: `Crop ${count}` })).toBeEnabled();
  return count;
}

/** Drags from the middle of `target` by (dx, dy) screen pixels, with the mouse. */
async function drag(page: Page, target: Locator, dx: number, dy: number) {
  await target.scrollIntoViewIfNeeded();
  const at = (await target.boundingBox())!;
  const x = at.x + at.width / 2;
  const y = at.y + at.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up();
}

/** Width, height, left and top, as the pixel fields show them. */
const cropOf = (page: Page) =>
  Promise.all(['Width', 'Height', 'Left', 'Top'].map((l) => field(page, l).inputValue()));

async function cropAndZip(page: Page, count: string) {
  await page.getByRole('button', { name: `Crop ${count}` }).click();
  await expect(page.getByRole('heading', { name: `${count} cropped` })).toBeVisible();
  return unzipSync((await download(page, 'Download all (ZIP)')).bytes);
}

test('crops to a ratio, and one image to typed pixels', async ({ page }) => {
  const count = await open(page, ['photo-07.jpg', 'photo-03.jpg']);
  await expect(cropBox(page, 'photo-07.jpg')).toBeVisible();

  // The largest square in the middle of the 800 × 600 photo.
  await page.getByRole('radio', { name: '1:1' }).click();
  await expect(field(page, 'Width')).toHaveValue('600');
  await expect(field(page, 'Left')).toHaveValue('100');

  await card(page, 'photo-03.jpg')
    .getByRole('button', { name: /^Show photo-03\.jpg/ })
    .click();
  await expect(cropBox(page, 'photo-03.jpg')).toBeVisible();
  await expect(field(page, 'Width')).toHaveValue('750');
  await field(page, 'Width').fill('400');
  // The ratio sets the other side, and the crop is this image's own.
  await expect(field(page, 'Height')).toHaveValue('400');
  await expect(page.getByText('These settings are only for')).toBeVisible();
  await expect(card(page, 'photo-03.jpg').getByText('Custom')).toBeVisible();
  await expect(card(page, 'photo-07.jpg').getByText('Custom')).toHaveCount(0);

  const zip = await cropAndZip(page, count);
  expect(Object.keys(zip).sort()).toEqual(['photo-03-cropped.jpg', 'photo-07-cropped.jpg']);
  expect(sizeOf(zip['photo-07-cropped.jpg']!)).toEqual({ width: 600, height: 600 });
  expect(sizeOf(zip['photo-03-cropped.jpg']!)).toEqual({ width: 400, height: 400 });
  // Cut from the middle: the red marker in the top-left corner is gone.
  const photo = await corners(page, zip['photo-07-cropped.jpg']!, 'image/jpeg');
  expect(isRed(photo.topLeft)).toBe(false);
});

test('dragging the box changes the crop, never the ratio', async ({ page }) => {
  await open(page, ['photo-01.jpg', 'photo-05.jpg']);
  const box = cropBox(page, 'photo-01.jpg');
  const ratios = page.getByRole('radiogroup', { name: 'Ratio' });

  for (const choice of ['Free', '16:9']) {
    await ratios.getByRole('radio', { name: choice }).click();
    for (const [target, dx, dy] of [
      [page.locator('[data-handle="se"]'), -80, -60],
      [box, 30, 20],
      [page.locator('[data-handle="nw"]'), 25, 15],
      [box, -10, 25],
    ] as const) {
      const before = await cropOf(page);
      await drag(page, target, dx, dy);
      await expect
        .poll(() => cropOf(page), `${choice}: the drag moves the box`)
        .not.toEqual(before);
      // One ratio control, still on the visitor's choice, and the box keeps the focus.
      await expect(ratios).toHaveCount(1);
      await expect(ratios.getByRole('radio', { name: choice })).toHaveAttribute(
        'aria-checked',
        'true',
      );
      await expect(box).toBeFocused();
    }
  }
  const [width, height] = (await cropOf(page)).map(Number);
  expect(width! / height!).toBeCloseTo(16 / 9, 2);

  // Only the dragged image got settings of its own: the other one is still on Free.
  await card(page, 'photo-05.jpg')
    .getByRole('button', { name: /^Show photo-05\.jpg/ })
    .click();
  await expect(ratios.getByRole('radio', { name: 'Free' })).toHaveAttribute('aria-checked', 'true');
  await expect(ratios).toHaveCount(1);
});

test('one image’s crop can be reset, or shared with every image', async ({ page }) => {
  const count = await open(page, ['photo-07.jpg', 'photo-03.jpg']);

  await field(page, 'Width').fill('400');
  await expect(card(page, 'photo-07.jpg').getByText('Custom')).toBeVisible();
  await page.getByRole('button', { name: /^Reset/ }).click();
  // Back on the shared settings: the whole image.
  await expect(field(page, 'Width')).toHaveValue('800');
  await expect(card(page, 'photo-07.jpg').getByText('Custom')).toHaveCount(0);

  await field(page, 'Width').fill('400');
  await page.getByRole('button', { name: 'Use this crop for all images' }).click();
  await expect(card(page, 'photo-07.jpg').getByText('Custom')).toHaveCount(0);
  await expect(page.getByText('These settings apply to all 2 images.')).toBeVisible();
  // The same share of each image: half its width.
  await card(page, 'photo-03.jpg')
    .getByRole('button', { name: /^Show photo-03\.jpg/ })
    .click();
  await expect(field(page, 'Width')).toHaveValue('500');

  const zip = await cropAndZip(page, count);
  expect(sizeOf(zip['photo-07-cropped.jpg']!)).toEqual({ width: 400, height: 600 });
  expect(sizeOf(zip['photo-03-cropped.jpg']!)).toEqual({ width: 500, height: 750 });
});

test('the crop box moves and resizes by keyboard and by pointer', async ({ page }) => {
  await open(page, ['photo-07.jpg']);
  const box = cropBox(page, 'photo-07.jpg');

  await box.focus();
  await page.keyboard.press('-'); // 95 % around the centre: 760 × 570 at 20, 15
  await page.keyboard.press('ArrowRight'); // 1 % of 800 px
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown'); // 10 % of 600 px, stopped by the bottom edge
  await expect(field(page, 'Width')).toHaveValue('760');
  await expect(field(page, 'Height')).toHaveValue('570');
  await expect(field(page, 'Left')).toHaveValue('36');
  await expect(field(page, 'Top')).toHaveValue('30');
  await expect(
    page.getByText('760 × 570 pixels, 36 from the left, 30 from the top.'),
  ).toBeAttached();

  // Dragging the bottom-right handle up and left shrinks the box from that corner. Focus
  // scrolls less in Firefox, so the handle can still be below the window.
  const corner = page.locator('[data-handle="se"]');
  await corner.scrollIntoViewIfNeeded();
  const handle = (await corner.boundingBox())!;
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 60, y - 40, { steps: 5 });
  await page.mouse.up();
  await expect(field(page, 'Width')).not.toHaveValue('760');
  await expect(field(page, 'Left')).toHaveValue('36');
  await expect(field(page, 'Top')).toHaveValue('30');
  const width = Number(await field(page, 'Width').inputValue());
  const height = Number(await field(page, 'Height').inputValue());
  expect(width).toBeLessThan(760);
  expect(height).toBeLessThan(570);

  // Zoomed in, the box is drawn twice as big.
  const before = (await box.boundingBox())!.width;
  await page.getByLabel('Zoom').fill('200');
  await expect.poll(async () => (await box.boundingBox())!.width).toBeCloseTo(before * 2, 0);

  await page.getByRole('button', { name: 'Crop 1 image' }).click();
  await expect(page.getByRole('heading', { name: '1 image cropped' })).toBeVisible();
  const file = await download(page, 'Download');
  expect(file.name).toBe('photo-07-cropped.jpg');
  expect(sizeOf(file.bytes)).toEqual({ width, height });
  // 36 px in and 30 px down, the corner still shows part of the 75 px red marker.
  expect(isRed((await corners(page, file.bytes, 'image/jpeg')).topLeft)).toBe(true);
});

test('a file the browser can’t show as is still gets a crop area', async ({ page }) => {
  // An animated GIF is drawn as the still frame the crop is made from.
  await open(page, ['animated.gif']);
  await expect(cropBox(page, 'animated.gif')).toBeVisible();
  await expect(page.getByText('Loading the image')).toHaveCount(0);
  await expect(page.locator('img[src^="blob:"][alt=""]').last()).toHaveJSProperty('complete', true);
});

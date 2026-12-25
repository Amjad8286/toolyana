import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles, download, isRed, isWhite, scrollsSideways } from './helpers';
import { draw, everything, read, ready, reason } from './pdf-helpers';

/** The size of each page, in whole points. */
async function sizes(bytes: Uint8Array): Promise<[number, number][]> {
  const doc = await read(bytes);
  return Promise.all(
    Array.from({ length: doc.numPages }, async (_, i) => {
      const { width, height } = (await doc.getPage(i + 1)).getViewport({ scale: 1 });
      return [Math.round(width), Math.round(height)] as [number, number];
    }),
  );
}

const names = (page: Page) =>
  page.getByRole('list', { name: 'Images, in the order of their pages' }).locator('p[title]');

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/jpg-to-pdf/');
});

/** Paper is chosen by where people are, so the tests choose it themselves. */
const useA4 = (page: Page) => page.getByRole('radio', { name: 'A4' }).click();

test('images of every kind become the pages of one PDF, upright and in order', async ({ page }) => {
  const files = ['photo-01.jpg', 'rotated.jpg', 'photo.heic', 'transparent.png', 'photo.webp'];
  await chooseFiles(page, [...files, 'animated.gif', 'bitmap.bmp', 'logo.svg'].map(fixturePath));
  await useA4(page);
  await expect(
    page.getByText('“animated.gif” is animated. The PDF shows its first frame.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Make a PDF with 8 pages' }).click();
  await expect(ready(page)).toBeFocused();
  const { name, bytes } = await download(page, 'Download');
  expect(name).toBe('images.pdf');

  const [wide, tall] = [
    [842, 595],
    [595, 842],
  ];
  // rotated.jpg is stored on its side and says so: its page is upright.
  expect(await sizes(bytes)).toEqual([wide, tall, wide, wide, wide, wide, wide, wide]);
  // Every test picture has a red square in its stored top left corner.
  const first = await draw(bytes, 1);
  expect(isRed(first.at(40, 12)), 'photo-01.jpg').toBe(true);
  const second = await draw(bytes, 2);
  expect(isRed(second.at(595 - 12, 40)), 'rotated.jpg, top right').toBe(true);
  expect(isRed(second.at(12, 40)), 'rotated.jpg, top left').toBe(false);
  // See-through parts show the paper.
  const fourth = await draw(bytes, 4);
  expect(isWhite([...fourth.at(842 - 80, 595 - 30), 255]), 'transparent.png').toBe(true);
});

test('turns, order, page size and margins end up in the PDF', async ({ page }) => {
  await chooseFiles(page, ['photo-01.jpg', 'photo-05.jpg', 'photo-06.jpg'].map(fixturePath));
  await page.getByRole('radio', { name: 'US Letter' }).click();
  await page.getByRole('radio', { name: 'Portrait' }).click();
  await page.getByRole('radio', { name: 'Large' }).click();
  await page.getByRole('button', { name: 'Turn photo-01.jpg to the right' }).click();
  // The arrow keys move the image whose button has the focus.
  await page.getByRole('button', { name: 'Move photo-06.jpg earlier' }).focus();
  await page.keyboard.press('Home');
  await expect(names(page)).toHaveText(['photo-06.jpg', 'photo-01.jpg', 'photo-05.jpg']);
  await page.getByLabel('Name of the PDF').fill('scans');
  await page.getByRole('button', { name: 'Make a PDF with 3 pages' }).click();
  await expect(ready(page)).toBeVisible();
  const { name, bytes } = await download(page, 'Download');
  expect(name).toBe('scans.pdf');
  expect(await sizes(bytes)).toEqual([
    [612, 792],
    [612, 792],
    [612, 792],
  ]);
  // photo-01.jpg, 1,600 × 1,200, was turned: it is upright now, and its red corner is top right.
  const turned = await draw(bytes, 2);
  const box = { top: 792, bottom: 0, left: 612, right: 0 };
  for (let y = 0; y < 792; y += 2)
    for (let x = 0; x < 612; x += 2)
      if (!isWhite([...turned.at(x, y), 255])) {
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
      }
  const [width, height] = [box.right - box.left, box.bottom - box.top];
  expect(height / width).toBeCloseTo(1600 / 1200, 1);
  expect(Math.min(box.left, box.top), 'a large margin').toBeGreaterThan(40);
  expect(isRed(turned.at(box.right - 8, box.top + 8))).toBe(true);
});

test('a photo goes in as it is, without the place it was taken', async ({ page }) => {
  await chooseFiles(page, [fixturePath('rotated.jpg')]);
  await page.getByRole('radio', { name: 'Same as image' }).click();
  await page.getByRole('button', { name: 'Make a PDF with 1 page' }).click();
  await expect(ready(page)).toBeVisible();
  const { name, bytes } = await download(page, 'Download');
  expect(name).toBe('rotated.pdf');
  const [[width, height]] = (await sizes(bytes)) as [[number, number]];
  expect(height / width).toBeCloseTo(1600 / 1200, 2);

  // The picture's own data, unchanged, and none of its camera details.
  const photo = await readFile(fixturePath('rotated.jpg'));
  const scan = photo.subarray(photo.indexOf(Buffer.from([0xff, 0xda])));
  expect(photo.includes('Exif')).toBe(true);
  expect(Buffer.from(bytes).includes(scan)).toBe(true);
  expect(everything(bytes)).not.toContain('Exif');
});

test('says which image it can’t read, and goes on without it', async ({ page }) => {
  await chooseFiles(page, ['photo-06.jpg', 'corrupt.jpg'].map(fixturePath));
  await expect(reason(page, '“corrupt.jpg” can’t be used. Remove it to go on.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Make a PDF/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Remove corrupt.jpg' }).click();
  await page.getByRole('button', { name: 'Make a PDF with 1 page' }).click();
  await expect(ready(page)).toBeVisible();
});

test('images are dragged into another order, by the grip or the picture', async ({ page }) => {
  await chooseFiles(page, ['photo-01.jpg', 'photo-06.jpg', 'photo-07.jpg'].map(fixturePath));
  await expect(page.getByRole('button', { name: 'Make a PDF with 3 pages' })).toBeEnabled();
  const list = page.getByRole('list', { name: 'Images, in the order of their pages' });
  const middle = async (what: string, i: number) => {
    const box = (await list.locator(what).nth(i).boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  for (const [what, order] of [
    ['[data-grip]', ['photo-06.jpg', 'photo-07.jpg', 'photo-01.jpg']],
    ['img', ['photo-07.jpg', 'photo-01.jpg', 'photo-06.jpg']],
  ] as const) {
    const [start, end] = [await middle(what, 0), await middle(what, 2)];
    await page.mouse.move(...start);
    await page.mouse.down();
    await page.mouse.move(...end, { steps: 10 });
    await page.mouse.up();
    await expect(names(page)).toHaveText([...order]);
  }
});

test('Continue with brings an image tool’s results here, with no reload', async ({ page }) => {
  await page.goto('/tools/image-resizer/');
  await chooseFiles(page, ['photo-01.jpg', 'photo-05.jpg'].map(fixturePath));
  await page.getByLabel('Width', { exact: true }).fill('300');
  await page.getByRole('button', { name: 'Resize 2 images' }).click();
  await expect(page.getByRole('heading', { name: '2 images resized' })).toBeVisible();
  await page.evaluate(() => Object.assign(window, { stayed: true }));
  await page.getByRole('link', { name: 'Make a PDF from these 2 images' }).click();
  await expect(page).toHaveURL(/\/tools\/jpg-to-pdf\/$/);
  await expect(names(page)).toHaveText(['photo-01-300x225.jpg', 'photo-05-300x400.jpg']);
  expect(await page.evaluate(() => 'stayed' in window)).toBe(true);
  await page.getByRole('button', { name: 'Make a PDF with 2 pages' }).click();
  await expect(ready(page)).toBeVisible();

  // The resizer still has its results, and coming back here doesn't bring them in twice.
  await page.goBack();
  await expect(page.getByRole('heading', { name: '2 images resized' })).toBeVisible();
  await page.goForward();
  await expect(ready(page)).toBeVisible();
});

test('at 320 px wide nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await chooseFiles(page, ['photo-01.jpg', 'photo-05.jpg', 'corrupt.jpg'].map(fixturePath));
  await expect(names(page)).toHaveCount(3);
  await expect(reason(page, '“corrupt.jpg” can’t be used.')).toBeVisible();
  expect(await scrollsSideways(page), 'with images').toBe(false);
  await page.getByRole('button', { name: 'Remove corrupt.jpg' }).click();
  await page.getByRole('button', { name: 'Make a PDF with 2 pages' }).click();
  await expect(ready(page)).toBeVisible();
  expect(await scrollsSideways(page), 'with the result').toBe(false);
});

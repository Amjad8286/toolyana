import { expect, test, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles, download, lightness, pixels, sizeOf } from './helpers';

/** grey.png: 800 × 600 of #808080 (lightness 128), with a red marker in its top-left corner. */
const QUARTERS = {
  topLeft: { x: 100, y: 100, width: 300, height: 200 },
  topRight: { x: 400, y: 0, width: 400, height: 300 },
  bottomLeft: { x: 0, y: 300, width: 400, height: 300 },
  bottomRight: { x: 400, y: 300, width: 400, height: 300 },
};

async function watermark(page: Page) {
  await page.getByRole('button', { name: 'Watermark 1 image' }).click();
  await expect(page.getByRole('heading', { name: '1 image watermarked' })).toBeVisible();
  const file = await download(page, 'Download');
  const [topLeft, topRight, bottomLeft, bottomRight] = await lightness(
    page,
    file.bytes,
    'image/png',
    Object.values(QUARTERS),
  );
  return { ...file, size: sizeOf(file.bytes), topLeft, topRight, bottomLeft, bottomRight };
}

async function chooseLogo(page: Page, file: string, button: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button, exact: true }).click();
  await (await chooser).setFiles(fixturePath(file));
}

/** White text at 60 % over mid-grey is about 204; the grey alone is 128. */
const MARKED = 180;
const PLAIN = 140;

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/image-watermark/');
  await chooseFiles(page, [fixturePath('grey.png')]);
});

test('asks for the words, then puts white text in the bottom-right corner', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Watermark 1 image' })).toBeDisabled();
  await expect(page.getByText('Type the text for your watermark.').first()).toBeVisible();
  await page.getByRole('textbox', { name: 'Text' }).fill('© Toolyana');
  await expect(page.getByRole('button', { name: 'Watermark 1 image' })).toBeEnabled();

  const result = await watermark(page);
  expect(result.name).toBe('grey-watermarked.png');
  expect(result.size).toEqual({ width: 800, height: 600 });
  expect(result.bottomRight.max).toBeGreaterThan(MARKED);
  expect(result.topRight.max).toBeLessThan(PLAIN);
  expect(result.bottomLeft.max).toBeLessThan(PLAIN);
  expect(result.topLeft.max).toBeLessThan(PLAIN);
});

test('moves with the arrow keys through the nine places', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Text' }).fill('© Toolyana');
  await page.getByRole('radio', { name: 'Bottom right' }).focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  const top = page.getByRole('radio', { name: 'Top', exact: true });
  await expect(top).toBeChecked();
  await expect(top).toBeFocused();
  await expect(page.getByText('Top', { exact: true }).first()).toBeVisible();

  const result = await watermark(page);
  expect(result.topRight.max).toBeGreaterThan(MARKED);
  expect(result.bottomRight.max).toBeLessThan(PLAIN);
});

test('tiles the text across the whole image', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Text' }).fill('PROOF');
  await page.getByRole('radio', { name: 'Tiled' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Position' })).toHaveCount(0);
  const result = await watermark(page);
  for (const quarter of ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const)
    expect(result[quarter].max, quarter).toBeGreaterThan(MARKED);
});

test('a tick box answers a tap anywhere on its row, not only on the box or the words', async ({
  page,
}) => {
  await page.getByText('Style and spacing').click();
  const bold = page.getByRole('checkbox', { name: 'Bold' });
  await expect(bold).toBeChecked();
  // The row's far corner, away from the box and the word: a 44 px row on a phone.
  const row = bold.locator('..');
  const { width, height } = (await row.boundingBox())!;
  await row.click({ position: { x: width - 4, y: height - 4 } });
  await expect(bold).not.toBeChecked();
});

test('places a logo, SVG or PNG, read on this device', async ({ page }) => {
  await page.getByRole('radio', { name: 'Logo' }).click();
  await expect(page.getByText('Choose a logo image.').first()).toBeVisible();
  await chooseLogo(page, 'logo.svg', 'Choose a logo');
  await expect(page.getByText('logo.svg')).toBeVisible();
  await expect(page.getByText('200 × 100 px')).toBeVisible();
  await page.getByRole('radio', { name: 'Centre' }).click();
  await page.getByLabel('Opacity').fill('100');

  const svg = await watermark(page);
  const [centre, corner] = await pixels(page, svg.bytes, 'image/png', [
    [400, 300],
    [700, 500],
  ]);
  // The logo's green: #16a34a.
  expect(centre!.slice(0, 3)).toEqual([22, 163, 74]);
  expect(corner!.slice(0, 3)).toEqual([128, 128, 128]);

  // A transparent PNG: its purple disc, #7c3aed, at the centre; around it the grey shows.
  await page.getByRole('button', { name: 'Change settings' }).click();
  await chooseLogo(page, 'transparent.png', 'Change');
  await expect(page.getByText('1,000 × 800 px')).toBeVisible();
  const png = await watermark(page);
  const [disc] = await pixels(page, png.bytes, 'image/png', [[400, 300]]);
  expect(disc!.slice(0, 3)).toEqual([124, 58, 237]);
});

test('refuses a file that is not an image as a logo, saying what to use', async ({ page }) => {
  await page.getByRole('radio', { name: 'Logo' }).click();
  await chooseLogo(page, 'corrupt.jpg', 'Choose a logo');
  await expect(page.getByRole('alert').filter({ hasText: 'logo' })).toHaveText(
    'This logo couldn’t be opened. The file may be damaged. Choose a PNG, JPG, WebP or SVG image.',
  );
  await expect(page.getByRole('button', { name: 'Watermark 1 image' })).toBeDisabled();
});

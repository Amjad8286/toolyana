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

/** Opens one of the editor's tabs: Looks, Light, Colour, Effects, Detail or Output. */
async function openTab(page: Page, name: string) {
  const tab = page.getByRole('tab', { name, exact: true });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
}

const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });

/** How far a colour is from grey: 0 when red, green and blue are the same. */
const spread = ([r, g, b]: readonly number[]) => Math.max(r!, g!, b!) - Math.min(r!, g!, b!);

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/photo-editor/');
  await chooseFiles(page, [fixturePath('grey.png')]);
});

test('waits for a change, showing the image as it is meanwhile', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Apply edits to 1 image' })).toBeDisabled();
  await expect(
    page.getByText('Choose a look or move a slider to change your images.').first(),
  ).toBeVisible();
  await expect(
    page.getByRole('img', { name: 'Preview of grey.png with these settings' }),
  ).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Looks' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('radio', { name: 'Original' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Reset adjustments' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Redo' })).toBeDisabled();
});

test('turns an image greyscale, keeping its size, and resets', async ({ page }) => {
  await openTab(page, 'Effects');
  await page.getByRole('radio', { name: 'Greyscale' }).click();
  await expect(page.getByRole('tab', { name: 'Effects' })).toHaveAccessibleDescription(
    '1 setting changed',
  );
  await expect(page.getByRole('button', { name: 'Reset adjustments' })).toBeEnabled();
  const result = await applyAndDownload(page, [
    [37, 37],
    [400, 300],
  ]);
  expect(result.name).toBe('grey-edited.png');
  expect(result.size).toEqual({ width: 800, height: 600 });
  // The red marker is grey now: Rec. 709 puts pure red at 54.
  const [r] = result.at[0]!;
  expect(spread(result.at[0]!)).toBeLessThanOrEqual(1);
  expect(r).toBeGreaterThan(44);
  expect(r).toBeLessThan(64);
  expect(result.at[1]!.slice(0, 3)).toEqual([GREY, GREY, GREY]);

  // Back from the results, the tab that was open still is.
  await page.getByRole('button', { name: 'Change settings' }).click();
  await expect(page.getByRole('tab', { name: 'Effects' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Reset adjustments' }).click();
  await expect(page.getByRole('radio', { name: 'None' })).toBeChecked();
  await expect(page.getByRole('tab', { name: 'Effects' })).not.toHaveAttribute('aria-describedby');
  await expect(page.getByRole('button', { name: 'Apply edits to 1 image' })).toBeDisabled();
});

test('brightens and turns sepia', async ({ page }) => {
  await openTab(page, 'Light');
  await slider(page, 'Brightness').fill('50');
  await expect(page.getByText('+50', { exact: true })).toBeVisible();
  await openTab(page, 'Effects');
  await page.getByRole('radio', { name: 'Sepia' }).click();
  const { at } = await applyAndDownload(page, [[400, 300]]);
  const [r, g, b] = at[0]!;
  expect(r).toBeGreaterThan(g!);
  expect(g).toBeGreaterThan(b!);
  // Lighter than grey in sepia, about 173 for red.
  expect(r).toBeGreaterThan(200);
});

test('blurs the marker’s edge into the grey, and leaves the rest alone', async ({ page }) => {
  await openTab(page, 'Detail');
  await slider(page, 'Blur').fill('100');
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

test('a look sets the sliders, shows on the photo, and can be fine-tuned', async ({ page }) => {
  const looks = page.getByRole('radiogroup', { name: 'Looks' });
  // Each look is drawn on the photo itself.
  await expect(looks.locator('img')).toHaveCount(10);
  const noir = looks.getByRole('radio', { name: 'Noir' });
  await noir.click();
  await expect(noir).toBeChecked();
  await expect(looks.getByRole('radio', { name: 'Original' })).not.toBeChecked();

  await openTab(page, 'Light');
  await expect(slider(page, 'Contrast')).toHaveValue('50');
  await expect(slider(page, 'Shadows')).toHaveValue('-30');
  await expect(page.getByRole('tab', { name: 'Light' })).toHaveAccessibleDescription(
    '2 settings changed',
  );
  await openTab(page, 'Effects');
  await expect(page.getByRole('radio', { name: 'Greyscale' })).toBeChecked();
  await expect(slider(page, 'Vignette')).toHaveValue('60');

  // Grey in the middle, and the vignette darkens the corners.
  const [middle, corner] = (
    await applyAndDownload(page, [
      [400, 300],
      [790, 590],
    ])
  ).at;
  expect(spread(middle!)).toBeLessThanOrEqual(1);
  expect(spread(corner!)).toBeLessThanOrEqual(1);
  expect(corner![0]!).toBeLessThan(middle![0]! - 30);

  // A slider moved away from the look makes it the visitor's own.
  await page.getByRole('button', { name: 'Change settings' }).click();
  await openTab(page, 'Light');
  await slider(page, 'Brightness').fill('10');
  await openTab(page, 'Looks');
  await expect(looks.getByRole('radio', { checked: true })).toHaveCount(0);
});

test('undoes and redoes changes with the buttons and the keyboard', async ({ page }) => {
  const undo = page.getByRole('button', { name: 'Undo' });
  const redo = page.getByRole('button', { name: 'Redo' });
  const brightness = slider(page, 'Brightness');
  const contrast = slider(page, 'Contrast');
  await openTab(page, 'Light');
  await brightness.fill('40');
  await contrast.fill('25');
  await expect(undo).toBeEnabled();

  await undo.click();
  await expect(contrast).toHaveValue('0');
  await expect(brightness).toHaveValue('40');
  await expect(page.getByRole('status').filter({ hasText: 'Undid the last change.' })).toHaveCount(
    1,
  );
  // Still focused once there is nothing left to undo, so the keyboard carries on from here.
  await undo.press('ControlOrMeta+z');
  await expect(brightness).toHaveValue('0');
  await expect(undo).toBeDisabled();
  await expect(undo).toBeFocused();
  await expect(page.getByRole('button', { name: 'Apply edits to 1 image' })).toBeDisabled();

  await redo.click();
  await expect(brightness).toHaveValue('40');
  await redo.press('ControlOrMeta+Shift+z');
  await expect(contrast).toHaveValue('25');
  await expect(redo).toBeDisabled();

  // A new change after an undo can't be redone past.
  await undo.click();
  await brightness.fill('10');
  await expect(redo).toBeDisabled();
  await expect(contrast).toHaveValue('0');
});

test('puts one slider back to 0 with its button or a double-click', async ({ page }) => {
  await openTab(page, 'Light');
  const contrast = slider(page, 'Contrast');
  const reset = page.getByRole('button', { name: 'Reset Contrast' });
  await expect(reset).toBeHidden();
  await contrast.fill('30');
  await slider(page, 'Brightness').fill('20');
  await reset.click();
  await expect(contrast).toHaveValue('0');
  await expect(contrast).toBeFocused();
  await expect(reset).toBeHidden();
  await expect(slider(page, 'Brightness')).toHaveValue('20');

  await contrast.fill('30');
  const box = (await contrast.boundingBox())!;
  await contrast.dblclick({ position: { x: box.width * 0.85, y: box.height / 2 } });
  await expect(contrast).toHaveValue('0');
});

test('compares the result with the original', async ({ page }) => {
  await openTab(page, 'Effects');
  await page.getByRole('radio', { name: 'Sepia' }).click();
  const compare = page.getByRole('button', { name: 'Compare' });
  await compare.click();
  await expect(compare).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('slider', { name: 'Compare the original and the result: grey.png' }),
  ).toHaveValue('50');
  const result = page.getByRole('img', { name: 'Result: grey.png' });
  await expect(result).toBeVisible();

  // The original on the left of the handle, grey; the result on its right, sepia.
  const shot = await result.screenshot({ animations: 'disabled' });
  const { width = 0, height = 0 } = sizeOf(shot);
  expect(width).toBeGreaterThan(0);
  const [left, right] = await pixels(page, shot, 'image/png', [
    [Math.round(width * 0.3), Math.round(height * 0.6)],
    [Math.round(width * 0.7), Math.round(height * 0.6)],
  ]);
  expect(spread(left!)).toBeLessThanOrEqual(2);
  expect(right![0]!).toBeGreaterThan(right![2]! + 20);

  await compare.click();
  await expect(compare).toHaveAttribute('aria-pressed', 'false');
  await expect(
    page.getByRole('img', { name: 'Preview of grey.png with these settings' }),
  ).toBeVisible();
});

test('moves between the tabs and the looks with the arrow keys', async ({ page }) => {
  const tab = (name: string) => page.getByRole('tab', { name, exact: true });
  await tab('Looks').focus();
  await page.keyboard.press('ArrowRight');
  await expect(tab('Light')).toBeFocused();
  await expect(tab('Light')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Light' })).toBeVisible();
  await page.keyboard.press('End');
  await expect(tab('Output')).toBeFocused();
  await expect(page.getByRole('combobox', { name: 'Format' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(tab('Looks')).toBeFocused();

  // One stop for the looks, on the chosen one; the arrows choose.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Original' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Vivid' })).toBeFocused();
  await expect(page.getByRole('radio', { name: 'Vivid' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Apply edits to 1 image' })).toBeEnabled();
});

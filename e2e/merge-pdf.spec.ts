import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { fixturePath } from './fixtures';
import { deliver, download, scrollsSideways, waitForWorkspace } from './helpers';
import { choosePdfs, longPdf, pdfPath, read, ready, reason, texts } from './pdf-helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/merge-pdf/');
});

test('joins PDFs in the order on the page, with the pages asked for', async ({ page }) => {
  await choosePdfs(page, ['ten.pdf', 'three.pdf', 'turned.pdf'].map(pdfPath));
  await expect(page.getByRole('button', { name: 'Merge 3 PDFs, 15 pages' })).toBeEnabled();

  const list = page.getByRole('list', { name: 'PDFs to merge' });
  await page.getByRole('button', { name: 'Move three.pdf up' }).click();
  await expect(list.getByRole('listitem').first()).toContainText('three.pdf');
  await expect(page.getByText('three.pdf is now 1 of 3.')).toBeAttached();

  // Some pages of a file, in an order of their own.
  await page.getByRole('button', { name: 'Choose pages of ten.pdf' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose pages' });
  await dialog.getByLabel('Pages to use', { exact: true }).fill('9, 1-2');
  await expect(dialog.getByRole('option', { selected: true })).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Use 3 pages' }).click();
  await expect(dialog).toBeHidden();
  await expect(list).toContainText('Pages 9, 1-2 (3 of 10)');

  await page.getByRole('button', { name: 'Merge 3 PDFs, 8 pages' }).click();
  await expect(ready(page)).toBeFocused();
  const { name, bytes } = await download(page, 'Download');
  expect(name).toBe('three-merged.pdf');
  expect(await texts(bytes)).toEqual([
    ...['Sheet 1', 'Sheet 2', 'Sheet 3'],
    ...['Page 9', 'Page 1', 'Page 2'],
    ...['Turned 1', 'Turned 2'],
  ]);

  // Back to the files as they were, to give it a name of its own.
  await page.getByRole('button', { name: 'Change something' }).click();
  await expect(page.getByRole('heading', { name: 'Your PDFs' })).toBeFocused();
  await page.getByLabel('Name of the new PDF').fill('Minutes 2026.pdf');
  await page.getByRole('button', { name: 'Merge 3 PDFs, 8 pages' }).click();
  expect((await download(page, 'Download')).name).toBe('Minutes 2026.pdf');
});

test('files are dragged into another order', async ({ page }) => {
  await choosePdfs(page, ['ten.pdf', 'three.pdf', 'turned.pdf'].map(pdfPath));
  await expect(page.getByRole('button', { name: 'Merge 3 PDFs, 15 pages' })).toBeEnabled();
  const list = page.getByRole('list', { name: 'PDFs to merge' });
  const names = list.locator('p[title]');
  /** Drags a row by its grip to just past another one. */
  const drag = async (from: number, to: number) => {
    const grips = list.locator('[data-grip]');
    const [start, end] = [
      (await grips.nth(from).boundingBox())!,
      (await grips.nth(to).boundingBox())!,
    ];
    const x = start.x + start.width / 2;
    await page.mouse.move(x, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, end.y + end.height / 2 + (to > from ? 6 : -6), { steps: 10 });
  };
  await drag(0, 2);
  await page.mouse.up();
  await expect(names).toHaveText(['three.pdf', 'turned.pdf', 'ten.pdf']);

  // Escape puts it back where it was.
  await drag(2, 0);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(names).toHaveText(['three.pdf', 'turned.pdf', 'ten.pdf']);
  await page.getByRole('button', { name: 'Sort by name' }).click();
  await expect(names).toHaveText(['ten.pdf', 'three.pdf', 'turned.pdf']);
});

test('asks for the password of a locked file, and the new PDF has none', async ({ page }) => {
  await choosePdfs(page, ['locked-aes256.pdf', 'ten.pdf', 'locked-rc4.pdf'].map(pdfPath));
  const merge = page.getByRole('button', { name: /^Merge 3 PDFs/ });
  await expect(
    reason(page, '2 PDFs are locked. Type their passwords, or remove them.'),
  ).toBeVisible();
  await expect(merge).toBeDisabled();

  const password = page.getByLabel('Password for locked-aes256.pdf');
  await password.fill('Open');
  await password.press('Enter');
  await expect(page.getByText('That password doesn’t open it.')).toBeVisible();
  // It opens both files: they share a password, as a year of bank statements often does.
  await password.fill('open');
  await page
    .getByRole('listitem')
    .filter({ hasText: 'locked-aes256.pdf' })
    .getByRole('button', { name: 'Unlock' })
    .click();
  await expect(page.getByText('Unlocked', { exact: true })).toHaveCount(2);
  await expect(page.getByText('The new PDF opens without a password.')).toBeVisible();

  await page.getByRole('button', { name: 'Merge 3 PDFs, 16 pages' }).click();
  await expect(ready(page)).toBeVisible();
  const { bytes } = await download(page, 'Download');
  const sheets = ['Sheet 1', 'Sheet 2', 'Sheet 3'];
  const pages = Array.from({ length: 10 }, (_, i) => `Page ${i + 1}`);
  expect(await texts(bytes)).toEqual([...sheets, ...pages, ...sheets]);
});

test('says what is wrong with a file it can’t use, and goes on without it', async ({ page }) => {
  const ten = await readFile(pdfPath('ten.pdf'));
  const file = (name: string, buffer: Buffer) => ({ name, mimeType: 'application/pdf', buffer });
  await choosePdfs(page, [
    file('ten.pdf', ten),
    file('cut.pdf', ten.subarray(0, ten.length / 2)),
    file('photo.pdf', await readFile(fixturePath('photo-01.jpg'))),
    file('form.pdf', await readFile(pdfPath('please-wait.pdf'))),
    file('empty.pdf', Buffer.alloc(0)),
    file('three.pdf', await readFile(pdfPath('three.pdf'))),
  ]);
  const row = (name: string) => page.getByRole('listitem').filter({ hasText: name });
  await expect(row('cut.pdf')).toContainText('This PDF is damaged and can’t be read.');
  await expect(row('photo.pdf')).toContainText('This is an image. Turn it into a PDF with JPG to');
  await expect(row('form.pdf')).toContainText('This is an Adobe XFA form');
  await expect(row('empty.pdf')).toContainText('This isn’t a PDF.');
  await expect(page.getByRole('button', { name: /^Merge 6 PDFs/ })).toBeDisabled();
  await expect(reason(page, '4 PDFs can’t be used. Remove them to go on.')).toBeVisible();

  for (const name of ['cut.pdf', 'photo.pdf', 'form.pdf', 'empty.pdf'])
    await page.getByRole('button', { name: `Remove ${name}` }).click();
  await page.getByRole('button', { name: 'Merge 2 PDFs, 13 pages' }).click();
  await expect(ready(page)).toBeVisible();
});

test('hundreds of pages can be chosen from and joined', async ({ page }) => {
  await choosePdfs(page, [longPdf(200), longPdf(450, 'More')]);
  await page.getByRole('button', { name: 'Choose pages of long.pdf' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose pages' });
  // By keyboard to the last page: the grid is one Tab stop, and draws what comes into view.
  await dialog.getByRole('button', { name: 'None' }).click();
  await dialog.getByRole('option', { name: 'Page 1', exact: true }).focus();
  await page.keyboard.press('End');
  const last = dialog.getByRole('option', { name: 'Page 200', exact: true });
  await expect(last).toBeFocused();
  await expect(last.locator('img')).toBeVisible();
  await page.keyboard.press('Space');
  await dialog.getByRole('option', { name: 'Page 198', exact: true }).click({
    modifiers: ['Shift'],
  });
  await expect(dialog.getByLabel('Pages to use', { exact: true })).toHaveValue('198-200');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Merge 2 PDFs, 650 pages' }).click();
  await expect(ready(page)).toBeVisible();
  const { bytes } = await download(page, 'Download');
  const doc = await read(bytes);
  expect(doc.numPages).toBe(650);
  const words = async (page: number) =>
    (await (await doc.getPage(page)).getTextContent()).items
      .map((i) => 'str' in i && i.str)
      .join('');
  expect([await words(200), await words(201), await words(650)]).toEqual([
    'Long 200',
    'More 1',
    'More 450',
  ]);
});

test('Cancel stops a run, and leaves the files as they were', async ({ page }) => {
  await choosePdfs(page, [longPdf(12_000), longPdf(12_000, 'More')]);
  const merge = page.getByRole('button', { name: 'Merge 2 PDFs, 24,000 pages' });
  await expect(merge).toBeEnabled();
  // Even this takes less than a second, so the page itself clicks, a moment after the start.
  const running = await merge.evaluate(async (button) => {
    (button as HTMLButtonElement).click();
    await new Promise((done) => setTimeout(done, 150));
    const cancel = [...document.querySelectorAll('button')].find(
      (b) => b.textContent === 'Cancel' && b.offsetParent,
    );
    cancel?.click();
    return cancel !== undefined;
  });
  expect(running).toBe(true);
  await expect(merge).toBeEnabled();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  // Nothing comes of it later either.
  await page.waitForTimeout(2000);
  await expect(ready(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Remove more.pdf' }).click();
  await expect(reason(page, 'Add another PDF to merge.')).toBeVisible();
});

test('keeps the files while another page is looked at, and Start over can be undone', async ({
  page,
}) => {
  await waitForWorkspace(page, 'Choose PDFs');
  await deliver(page, 'drop', ['three.pdf', 'ten.pdf'].map(pdfPath));
  await expect(page.getByRole('heading', { name: 'Your PDFs' })).toBeVisible();
  await page.getByRole('button', { name: 'Merge 2 PDFs, 13 pages' }).click();
  await expect(ready(page)).toBeVisible();

  await page.evaluate(() => Object.assign(window, { stayed: true }));
  await page
    .getByRole('link', { name: /^Split PDF/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/tools\/split-pdf\/$/);
  await expect(page.getByRole('button', { name: 'Choose a PDF' })).toBeVisible();
  await page.goBack();
  await expect(ready(page)).toBeVisible();
  expect(await page.evaluate(() => 'stayed' in window)).toBe(true);

  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByText('2 PDFs removed.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(ready(page)).toBeVisible();
});

test('at 320 px wide nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await choosePdfs(page, ['locked-aes256.pdf', 'ten.pdf', 'signed.pdf'].map(pdfPath));
  await expect(page.getByLabel('Password for locked-aes256.pdf')).toBeVisible();
  expect(await scrollsSideways(page), 'with files').toBe(false);
  await page.getByRole('button', { name: 'Remove locked-aes256.pdf' }).click();
  await page.getByRole('button', { name: 'Choose pages of ten.pdf' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose pages' });
  await expect(dialog).toBeVisible();
  expect(await scrollsSideways(page), 'choosing pages').toBe(false);
  const box = (await dialog.boundingBox())!;
  expect([box.x >= 0, box.x + box.width <= 320], 'the dialog fits').toEqual([true, true]);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Merge 2 PDFs, 11 pages' }).click();
  await expect(ready(page)).toBeVisible();
  expect(await scrollsSideways(page), 'with the result').toBe(false);
});

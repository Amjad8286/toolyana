import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { fixturePath } from './fixtures';
import { chooseFiles, waitForWorkspace } from './helpers';

/** Sends files to the page as a paste or a drop, the way the browser would deliver them. */
async function deliver(page: Page, how: 'paste' | 'drop', files: string[]) {
  const payload = await Promise.all(
    files.map(async (f) => ({
      name: f.split('/').pop()!,
      base64: (await readFile(fixturePath(f))).toString('base64'),
    })),
  );
  await page.evaluate(
    ({ how, payload }) => {
      const data = new DataTransfer();
      for (const { name, base64 } of payload) {
        data.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], name));
      }
      if (how === 'paste') {
        document.body.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
        );
      } else {
        for (const type of ['dragenter', 'dragover', 'drop']) {
          document.body.dispatchEvent(
            new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true }),
          );
        }
      }
    },
    { how, payload },
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/image-resizer/');
});

test('takes pasted and dropped images', async ({ page }) => {
  await waitForWorkspace(page);
  await deliver(page, 'paste', ['photo-01.jpg']);
  await expect(page.getByRole('heading', { name: 'Your images' })).toBeVisible();
  await deliver(page, 'drop', ['photo-03.jpg', 'transparent.png']);
  await expect(page.getByRole('button', { name: 'Resize 3 images' })).toBeEnabled();
});

test('moves focus to each stage as it opens', async ({ page }) => {
  await chooseFiles(page, [fixturePath('photo-01.jpg')]);
  await expect(page.getByRole('heading', { name: 'Your images' })).toBeFocused();
  await page.getByRole('button', { name: 'Resize 1 image' }).click();
  await expect(page.getByRole('heading', { name: '1 image resized' })).toBeFocused();
  await page.getByRole('button', { name: 'Change settings' }).click();
  await expect(page.getByRole('heading', { name: 'Your images' })).toBeFocused();
});

test('Clear all can be undone', async ({ page }) => {
  await chooseFiles(page, [fixturePath('photo-01.jpg'), fixturePath('photo-02.jpg')]);
  await expect(page.getByRole('button', { name: 'Resize 2 images' })).toBeEnabled();
  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(page.getByText('2 images removed.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Resize 2 images' })).toBeEnabled();
});

test('downloads only the selected results as a ZIP', async ({ page }) => {
  await chooseFiles(page, ['photo-01.jpg', 'photo-02.jpg', 'photo-03.jpg'].map(fixturePath));
  await page.getByLabel('Width', { exact: true }).fill('400');
  await page.getByRole('button', { name: 'Resize 3 images' }).click();
  await expect(page.getByRole('heading', { name: '3 images resized' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Select photo-01-400x300.jpg' }).check();
  await page.getByRole('checkbox', { name: 'Select photo-03-400x300.jpg' }).check();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download 2 selected (ZIP)' }).click();
  const zip = unzipSync(new Uint8Array(await readFile(await (await downloading).path())));
  expect(Object.keys(zip).sort()).toEqual(['photo-01-400x300.jpg', 'photo-03-400x300.jpg']);
});

test('asks before closing only while results are not downloaded', async ({ page }) => {
  await chooseFiles(page, [fixturePath('photo-01.jpg')]);
  await page.getByRole('button', { name: 'Resize 1 image' }).click();
  await expect(page.getByRole('heading', { name: '1 image resized' })).toBeVisible();

  const asked = page.waitForEvent('dialog');
  await page.close({ runBeforeUnload: true });
  const dialog = await asked;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.dismiss();
  await expect(page.getByRole('heading', { name: '1 image resized' })).toBeVisible();

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  await downloading;
  let prompted = false;
  page.on('dialog', (d) => {
    prompted = true;
    void d.accept();
  });
  await page.close({ runBeforeUnload: true });
  await page.waitForEvent('close');
  expect(prompted).toBe(false);
});

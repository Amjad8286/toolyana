import { expect, test, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles } from './helpers';
import { choosePdfs, pdfPath, scannedPdf } from './pdf-helpers';

/**
 * The image code loads only when the first image is added, so a connection lost before then
 * means it can't. The page says so, in words that say what to do, and once the connection is
 * back it recovers with its workers, rather than carrying on without them.
 */
test('a connection lost before the first image is said plainly, and the tool recovers', async ({
  page,
  context,
}) => {
  await page.goto('/tools/image-resizer/');
  await context.setOffline(true);
  await chooseFiles(page, [fixturePath('photo-01.jpg')]);

  const card = page.getByRole('list', { name: 'Images' }).getByRole('listitem');
  await expect(card).toContainText(
    'Part of this tool didn’t load. Check your connection, then try again.',
  );
  const alert = page.getByText(
    '1 image couldn’t be opened because part of this tool didn’t load. Check your connection, then try again.',
  );
  await expect(alert).toBeVisible();

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(card).toContainText('1,600 × 1,200');
  await expect(alert).toBeHidden();

  await page.getByLabel('Width', { exact: true }).fill('300');
  await page.getByRole('button', { name: 'Resize 1 image' }).click();
  await expect(page.getByRole('heading', { name: '1 image resized' })).toBeVisible();
  expect(page.workers().map((worker) => worker.url())).toContainEqual(
    expect.stringContaining('/_next/static/'),
  );
});

/** The same for the PDF tools, whose libraries also wait for the first file. */
for (const { slug, add, one, button, run, done = 'Your PDF is ready' } of [
  {
    slug: 'merge-pdf',
    add: (page: Page) => choosePdfs(page, ['ten.pdf', 'three.pdf'].map(pdfPath)),
    one: '2 PDFs',
    button: /^Merge/,
    run: 'Merge 2 PDFs, 13 pages',
  },
  {
    slug: 'jpg-to-pdf',
    add: (page: Page) => chooseFiles(page, [fixturePath('photo-01.jpg')]),
    one: '1 image',
    button: /^Make a PDF/,
    run: 'Make a PDF with 1 page',
  },
  {
    slug: 'pdf-to-jpg',
    add: (page: Page) => choosePdfs(page, [pdfPath('three.pdf')]),
    one: '1 PDF',
    button: 'Save as JPG',
    run: 'Save 3 pages as JPG',
    done: 'Your 3 images are ready',
  },
  {
    slug: 'compress-pdf',
    add: async (page: Page) => choosePdfs(page, [await scannedPdf()]),
    one: '1 PDF',
    button: /^Compress/,
    run: 'Compress PDF',
  },
])
  test(`${slug} says when a lost connection stops it, and recovers`, async ({ page, context }) => {
    await page.goto(`/tools/${slug}/`);
    await context.setOffline(true);
    await add(page);
    const alert = page.getByText(
      `${one} couldn’t be opened because part of this tool didn’t load. Check your connection, then try again.`,
    );
    await expect(alert).toBeVisible();
    await expect(page.getByRole('button', { name: button })).toBeDisabled();

    await context.setOffline(false);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(alert).toBeHidden();
    await expect(page.locator('section[aria-label="Tool"] img').first()).toBeVisible();
    await page.getByRole('button', { name: run, exact: true }).click();
    await expect(page.getByRole('heading', { name: done })).toBeVisible();
    // With its worker, rather than carrying on without.
    expect(page.workers().map((worker) => worker.url())).toContainEqual(
      expect.stringContaining('/_next/static/'),
    );
  });

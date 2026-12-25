import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { download, scrollsSideways } from './helpers';
import { choosePdf, everything, longPdf, pdfPath, ready, reason, texts } from './pdf-helpers';

const sheets = (label: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${label} ${from + i}`);

/** The files of the downloaded ZIP, with the text of each page. */
async function unzipped(page: Page) {
  const { name, bytes } = await download(page, 'Download all (ZIP)');
  const files = Object.entries(unzipSync(bytes));
  const pages = await Promise.all(files.map(async ([file, pdf]) => [file, await texts(pdf)]));
  return { name, files: Object.fromEntries(pages) as Record<string, string[]> };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/split-pdf/');
});

test('takes pages out into one PDF, which holds nothing of the others', async ({ page }) => {
  // Its first page links to the others, and an article thread runs through all of them.
  await choosePdf(page, pdfPath('linked.pdf'));
  await expect(reason(page, 'Choose the pages to take out.')).toBeVisible();
  await page.getByRole('option', { name: 'Page 1', exact: true }).click();
  await expect(page.getByLabel('Pages to take out', { exact: true }).first()).toHaveValue('1');
  await page.getByRole('button', { name: 'Take out 1 page' }).click();
  await expect(ready(page)).toBeFocused();
  const { name, bytes } = await download(page, 'Download');
  expect(name).toBe('linked-page-1.pdf');

  const whole = await texts(await readFile(pdfPath('linked.pdf')));
  expect(await texts(bytes)).toEqual([whole[0]]);
  const inside = everything(bytes);
  for (const other of whole.slice(1)) expect(inside).not.toContain(other);
});

test('pages come out in the order they were typed', async ({ page }) => {
  await choosePdf(page, pdfPath('ten.pdf'));
  const field = page.getByRole('textbox', { name: 'Pages to take out' });
  await field.fill('9-12');
  await expect(reason(page, 'This PDF has 10 pages.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Take out/ })).toBeDisabled();
  await field.fill('7, 3-1');
  await page.getByRole('button', { name: 'Take out 4 pages' }).click();
  await expect(ready(page)).toBeVisible();
  const { bytes } = await download(page, 'Download');
  expect(await texts(bytes)).toEqual(['Page 7', 'Page 3', 'Page 2', 'Page 1']);
});

test('a click starts a new PDF at a page, and each range becomes a file', async ({ page }) => {
  await choosePdf(page, pdfPath('ten.pdf'));
  await page.getByRole('radio', { name: 'By range' }).click();
  await page.getByRole('option', { name: /^Page 4\b/ }).click();
  await page.getByRole('option', { name: /^Page 9\b/ }).click();
  await expect(page.getByLabel('Ranges')).toHaveValue('1-3, 4-8, 9-10');
  await expect(page.getByRole('option', { name: 'Page 5 PDF 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Split into 3 PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Your 3 PDFs are ready' })).toBeFocused();
  expect(await unzipped(page)).toEqual({
    name: 'ten-split.zip',
    files: {
      'ten-pages-01-03.pdf': sheets('Page', 1, 3),
      'ten-pages-04-08.pdf': sheets('Page', 4, 8),
      'ten-pages-09-10.pdf': sheets('Page', 9, 10),
    },
  });

  // One of them by itself.
  const one = await download(page, 'Download ten-pages-04-08.pdf');
  expect(one.name).toBe('ten-pages-04-08.pdf');
  expect(await texts(one.bytes)).toEqual(sheets('Page', 4, 8));
});

test('cuts a locked PDF every few pages, once it has its password', async ({ page }) => {
  await choosePdf(page, pdfPath('locked-aes128.pdf'));
  await page.getByLabel('Password for locked-aes128.pdf').fill('open');
  await page.keyboard.press('Enter');
  await page.getByRole('radio', { name: 'Every few pages' }).click();
  await page.getByLabel('Pages in each PDF').fill('2');
  await expect(page.getByText('The new PDFs open without a password.')).toBeVisible();
  await page.getByRole('button', { name: 'Split into 2 PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Your 2 PDFs are ready' })).toBeVisible();
  expect((await unzipped(page)).files).toEqual({
    'locked-aes128-pages-1-2.pdf': ['Sheet 1', 'Sheet 2'],
    'locked-aes128-page-3.pdf': ['Sheet 3'],
  });
});

test('every page of a long PDF becomes a file', async ({ page }) => {
  await choosePdf(page, longPdf(200));
  await page.getByRole('radio', { name: 'Every few pages' }).click();
  await page.getByRole('button', { name: 'Split into 200 PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Your 200 PDFs are ready' })).toBeVisible();
  // They are listed a hundred at a time.
  const results = page.getByRole('list', { name: 'Results' }).getByRole('listitem');
  await expect(results).toHaveCount(100);
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(results).toHaveCount(200);

  const zip = unzipSync((await download(page, 'Download all (ZIP)')).bytes);
  const names = Object.keys(zip);
  expect([names.length, names[0], names[199]]).toEqual([
    200,
    'long-page-001.pdf',
    'long-page-200.pdf',
  ]);
  expect([...names].sort()).toEqual(names);
  expect(await texts(zip['long-page-137.pdf']!)).toEqual(['Long 137']);
  // Each is about as small as one page is, not a copy of the file.
  expect(Math.max(...Object.values(zip).map((bytes) => bytes.length))).toBeLessThan(3000);
});

test('another PDF takes the place of the first, and one page can’t be split', async ({ page }) => {
  await choosePdf(page, pdfPath('ten.pdf'));
  await page.getByRole('textbox', { name: 'Pages to take out' }).fill('2');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Another PDF' }).click();
  await (await chooser).setFiles(pdfPath('signed.pdf'));
  await expect(page.getByRole('list', { name: 'PDF to split' })).toContainText('signed.pdf');
  await expect(page.getByRole('list', { name: 'PDF to split' })).not.toContainText('ten.pdf');
  await expect(
    reason(page, 'This PDF has only one page, so there’s nothing to split.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /^Take out/ })).toBeDisabled();
});

test('at 320 px wide nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await choosePdf(page, pdfPath('ten.pdf'));
  for (const way of ['By range', 'Every few pages', 'Take pages out']) {
    await page.getByRole('radio', { name: way }).click();
    expect(await scrollsSideways(page), way).toBe(false);
  }
  await page.getByRole('radio', { name: 'Every few pages' }).click();
  await page.getByRole('button', { name: 'Split into 10 PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Your 10 PDFs are ready' })).toBeVisible();
  expect(await scrollsSideways(page), 'with the results').toBe(false);
});

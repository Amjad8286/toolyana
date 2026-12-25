import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { pixelsOf, zxing } from '../src/lib/codes/fixtures';
import { paste } from './calculator-helpers';
import { copied, openSlowly, recordCopies, saveBoth, sizeInMm, tool } from './code-helpers';
import { download, expectAtBottom, scrollsSideways, waitForHydration } from './helpers';

const PATH = '/tools/barcode-generator/';
const field = (page: Page) => page.locator('#barcode-text');
const list = (page: Page) => page.locator('#barcode-list');
const panel = (page: Page) => page.locator('#barcode');
const button = (page: Page, name: string) => tool(page).getByRole('button', { name, exact: true });
const chooseType = (page: Page, name: string) =>
  tool(page)
    .getByRole('radiogroup', { name: 'Barcode type' })
    .getByRole('radio', { name, exact: true })
    .click();
const chooseList = (page: Page) =>
  tool(page).getByRole('radio', { name: 'Many from a list' }).click();
const openSize = (page: Page) => tool(page).locator('summary', { hasText: 'Size' }).click();

async function open(page: Page) {
  await page.goto(PATH);
  await waitForHydration(page, '#barcode-text');
}

/** What is typed, what a scanner reads (a UPC-A as an EAN-13 with a 0), and the files' name. */
const TYPES = [
  {
    type: 'EAN-13',
    typed: '950600013435',
    reads: 'EAN13: 9506000134352',
    name: '9506000134352',
  },
  {
    type: 'UPC-A',
    typed: '0 36000 29145 2',
    reads: 'EAN13: 0036000291452',
    name: '036000291452',
  },
  { type: 'EAN-8', typed: '96385074', reads: 'EAN8: 96385074', name: '96385074' },
  {
    type: 'ITF-14',
    typed: '1540014128876',
    reads: 'ITF: 15400141288763',
    name: '15400141288763',
  },
  {
    type: 'GS1-128',
    typed: '(01)9506000134352(10)ABC123(17)271231',
    reads: 'Code128: (01)09506000134352(10)ABC123(17)271231',
    name: '(01)09506000134352(10)ABC123(17)271231',
  },
  { type: 'Code 128', typed: 'Shelf-B 0042', reads: 'Code128: Shelf-B 0042', name: 'Shelf-B 0042' },
];

test('every type comes back from the files, which have the size the page gives', async ({
  page,
}) => {
  await open(page);
  for (const { type, typed, reads, name } of TYPES)
    await test.step(type, async () => {
      await field(page).fill('');
      await chooseType(page, type);
      // An example until something is typed, and nothing of it can be saved.
      await expect(panel(page).getByText('Example', { exact: true })).toBeVisible();
      await expect(tool(page).locator('svg[role="img"]')).toBeVisible();
      await expect(button(page, 'Download PNG')).toBeDisabled();

      await field(page).fill(typed);
      const saved = await saveBoth(page);
      expect(saved.reads).toBe(reads);
      expect([saved.png.name, saved.svg.name]).toEqual([`${name}.png`, `${name}.svg`]);

      const text = await panel(page)
        .getByText(/^[\d.]+ × [\d.]+ mm/)
        .textContent();
      const [width, height] = /^([\d.]+) × ([\d.]+) mm/.exec(text!)!.slice(1).map(Number);
      const png = sizeInMm(saved.png.bytes);
      expect(png.width).toBeCloseTo(width!, 0);
      expect(png.height).toBeCloseTo(height!, 0);
      const [, svgWidth] = /<svg[^>]* width="([\d.]+)mm"/.exec(saved.svg.text)!;
      expect(Number(svgWidth)).toBeCloseTo(width!, 1);
    });
});

test('a missing or wrong last digit is put right, and nothing is guessed in silence', async ({
  page,
}) => {
  await open(page);
  await field(page).fill('950600013435');
  await expect(
    panel(page).getByText('The last digit, 2, was missing. The page worked it out.'),
  ).toBeVisible();

  await field(page).fill('9506000134351');
  await expect(panel(page).getByText(/^The last digit should be 2, not 1\./)).toBeVisible();
  await expect(button(page, 'Download PNG')).toBeDisabled();
  await button(page, 'Change it to 2').click();
  await expect(field(page)).toHaveValue('9506000134352');
  await expect(panel(page)).toBeFocused();
  await expect(field(page)).not.toHaveAttribute('aria-invalid', 'true');
  await expect(button(page, 'Download PNG')).toBeEnabled();

  // 12 digits that can be a whole number of one type, or most of another: the visitor decides.
  await field(page).fill('036000291452');
  await expect(button(page, 'Add a last digit, 2')).toBeVisible();
  await button(page, 'Switch to UPC-A').click();
  await expect(tool(page).getByRole('radio', { name: 'UPC-A' })).toBeChecked();
  expect((await saveBoth(page)).png.name).toBe('036000291452.png');

  await chooseType(page, 'ITF-14');
  await field(page).fill('9506000134352');
  await expect(button(page, 'It is the carton’s: put 0 in front')).toBeVisible();
  await button(page, 'It is the product’s: make 19506000134359').click();
  await expect(field(page)).toHaveValue('19506000134359');
  expect((await saveBoth(page)).reads).toBe('ITF: 19506000134359');
});

test('a mistake shows at the field once typing pauses, not during it', async ({ page }) => {
  await open(page);
  await field(page).pressSequentially('95060', { delay: 30 });
  await expect(field(page)).not.toHaveAttribute('aria-invalid', 'true');
  await expect(field(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(field(page)).toHaveAccessibleDescription(
    /^EAN-13 has 13 digits, or 12 without the last one\. This has 5\./,
  );
  await field(page).pressSequentially('0');
  await expect(field(page)).not.toHaveAttribute('aria-invalid', 'true', { timeout: 700 });
});

test('a GS1-128 is put together with buttons, which say what comes next', async ({ page }) => {
  await open(page);
  await chooseType(page, 'GS1-128');
  await button(page, '(01) Product').click();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveAccessibleDescription(
    'The product number, (01), takes 14 digits.',
  );
  // What is still to come is no mistake, however long the visitor looks it up.
  await page.waitForTimeout(1000);
  await expect(field(page)).not.toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.type('9506000134352');
  await button(page, '(17) Expiry').click();
  await expect(field(page)).toHaveAccessibleDescription(/YYMMDD: 271231 for 31 December 2027/);
  await page.keyboard.type('280229');
  await button(page, '(10) Batch').click();
  await page.keyboard.type('LOT-7');
  await expect(field(page)).toHaveValue('(01)9506000134352(17)280229(10)LOT-7');
  await expect(panel(page).getByText('Expiry date: 29 February 2028.')).toBeVisible();
  await expect(
    panel(page).getByText(/^The product number has a 0 in front, because it needs 14 digits/),
  ).toBeVisible();
  expect((await saveBoth(page)).reads).toBe('Code128: (01)09506000134352(17)280229(10)LOT-7');

  // The same text as a Code 128 would lose its meaning, so the page asks.
  await chooseType(page, 'Code 128');
  await button(page, 'This looks like GS1-128: switch to it').click();
  await expect(tool(page).getByRole('radio', { name: 'GS1-128' })).toBeChecked();
});

test('the size options change the files, and stay within what scanners can read', async ({
  page,
}) => {
  await open(page);
  await field(page).fill('9506000134352');
  await openSize(page);
  const bar = tool(page).getByRole('slider', { name: 'Thinnest bar' });
  const height = tool(page).getByLabel('Height of the bars');
  await expect(height).toHaveValue('22.85');
  await bar.fill('0.264');
  await expect(tool(page).getByText('0.264 mm (80%)')).toBeVisible();
  // The standard height goes with the width, until another is chosen.
  await expect(height).toHaveValue('18.28');
  await height.fill('10');
  await expect(tool(page).getByText('2 changed')).toBeVisible();
  await expect(
    panel(page).getByText(/^At this width the standard height is 18\.3 mm\./),
  ).toBeVisible();
  await tool(page).getByLabel('Show the number under the bars').uncheck();
  const small = await saveBoth(page);
  expect(small.reads).toBe('EAN13: 9506000134352');
  expect(sizeInMm(small.png.bytes).width).toBeCloseTo(113 * 0.264, 1);
  expect(sizeInMm(small.png.bytes).height).toBeCloseTo(10, 1);

  await height.fill('2');
  await expect(height).toHaveAccessibleDescription(
    'The bars can be 5 to 150 mm high. This is drawn with 5.',
  );
  expect(sizeInMm((await download(page, 'Download PNG')).bytes).height).toBeCloseTo(5, 1);
  // An empty field goes back to the standard height.
  await height.fill('');
  await height.blur();
  await expect(height).toHaveValue('18.28');

  await button(page, 'Standard size').click();
  await expect(bar).toBeFocused();
  await expect(bar).toHaveValue('0.33');
  await expect(height).toHaveValue('22.85');
  // Each type has a size of its own.
  await bar.fill('0.66');
  await chooseType(page, 'Code 128');
  await expect(bar).toHaveValue('0.25');
  await chooseType(page, 'EAN-13');
  await expect(bar).toHaveValue('0.66');
});

test('says when a GS1-128 gets wider than GS1 allows', async ({ page }) => {
  await open(page);
  await chooseType(page, 'GS1-128');
  await field(page).fill('(01)09506000134352(17)271231(10)ABC123(21)SERIAL-000123');
  await expect(panel(page).getByText(/^This is 218 mm wide, and GS1 allows 165\.1/)).toBeVisible();
  await expect(button(page, 'Download PNG')).toBeEnabled();
});

const LINES = [
  'GTIN',
  '9506000134352\tBlue shirt',
  '9506000134352',
  '950600013436',
  '9506000134351',
  '9506000134352',
  '978-0-306-40615-7',
];

test('a list becomes one ZIP, and the lines that can’t be used are named', async ({ page }) => {
  await recordCopies(page);
  await open(page);
  await chooseList(page);
  await expect(panel(page).getByText('Example', { exact: true })).toBeVisible();
  await expect(button(page, 'Download PNGs')).toBeDisabled();
  await list(page).fill(LINES.join('\n'));
  await expect(panel(page).getByText('The first of 3: 9506000134352')).toBeVisible();
  await expect(panel(page).getByText('1 repeat is left out.')).toBeVisible();
  await expect(
    panel(page).getByText('1 number was missing its last digit. The page worked it out.'),
  ).toBeVisible();
  await expect(panel(page).getByText('3 lines can’t be used')).toBeVisible();
  await expect(panel(page).getByRole('listitem')).toHaveText([
    /^Line 1: GTIN.*EAN-13 holds digits only\.$/,
    /^Line 2: 9506000134352.Blue shirt.*more than one column/,
    /^Line 5: 9506000134351.*The last digit should be 2, not 1/,
  ]);

  const codes = ['9506000134352', '9506000134369', '9780306406157'];
  for (const [name, ending] of [
    ['Download 3 PNGs', 'png'],
    ['SVGs download', 'svg'],
  ] as const) {
    const zip = await download(page, name);
    expect(zip.name).toBe('ean-13-barcodes.zip');
    const files = unzipSync(zip.bytes);
    expect(Object.keys(files)).toEqual(codes.map((code) => `${code}.${ending}`));
    for (const code of codes)
      expect(await zxing(await pixelsOf(files[`${code}.${ending}`]!, 1200))).toEqual([
        `EAN13: ${code}`,
      ]);
    await expect(panel(page).getByText('3 barcodes saved in ean-13-barcodes.zip.')).toBeVisible();
    // The button that was pressed, or the main one when that went away.
    await expect(button(page, 'Download 3 PNGs')).toBeFocused();
  }

  await button(page, 'Copy the numbers').click();
  await expect(panel(page).getByText('3 copied, one on each line.')).toBeVisible();
  expect(await copied<string>(page)).toBe(codes.join('\n'));
});

test('several lines pasted into the field for one barcode become a list', async ({ page }) => {
  await open(page);
  await paste(page, '9506000134352\n9506000134369', '#barcode-text');
  await expect(list(page)).toBeFocused();
  await expect(list(page)).toHaveValue('9506000134352\n9506000134369');
  await expect(panel(page).getByText('The first of 2: 9506000134352')).toBeVisible();

  // One line stays one barcode, with or without the break at its end that spreadsheets add.
  await tool(page).getByRole('radio', { name: 'One barcode' }).click();
  await paste(page, '9506000134369\n', '#barcode-text');
  await expect(field(page)).toHaveValue('9506000134369');
});

test('a long list shows how far it is, and Stop ends it with nothing saved', async ({ page }) => {
  await open(page);
  await chooseType(page, 'Code 128');
  await chooseList(page);
  const codes = Array.from({ length: 1000 }, (_, i) => `BOX-${i}`);
  await list(page).fill(codes.join('\n'));
  let downloads = 0;
  page.on('download', () => downloads++);
  await button(page, 'Download 1,000 PNGs').click();
  const progress = panel(page).getByRole('progressbar');
  await expect(progress).toBeVisible();
  await expect.poll(() => progress.getAttribute('aria-valuenow').then(Number)).toBeGreaterThan(1);
  await button(page, 'Stop').click();
  await expect(panel(page).getByText('Stopped. Nothing was saved.')).toBeVisible();
  await expect(progress).toBeHidden();
  await expect(button(page, 'Download 1,000 PNGs')).toBeFocused();

  // The same list as SVGs, to the end.
  const zip = await download(page, 'SVGs download');
  expect(Object.keys(unzipSync(zip.bytes))).toHaveLength(1000);
  expect(downloads).toBe(1);
});

test('what is typed before the page’s code has loaded counts', async ({ page }) => {
  const letGo = await openSlowly(page, PATH);
  await field(page).fill('950600013435');
  letGo();
  await expect(tool(page).getByRole('img', { name: /9 5 0 6 0 0 0 1 3 4 3 5 2$/ })).toBeVisible();
  await expect(button(page, 'Download PNG')).toBeEnabled();
  await expect(field(page)).toHaveValue('950600013435');
});

test.describe('on a small phone', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('nothing is cut off or scrolls sideways, and the bar leads to the barcode', async ({
    page,
  }) => {
    await open(page);
    const bar = page.locator('[data-sticky-actions]');
    for (const { type, typed } of TYPES) {
      await chooseType(page, type);
      await field(page).fill(typed);
      expect(await scrollsSideways(page), type).toBe(false);
    }
    // Buttons with long words wrap.
    await chooseType(page, 'ITF-14');
    await field(page).fill('9506000134352');
    await expect(button(page, 'It is the product’s: make 19506000134359')).toBeVisible();
    expect(await scrollsSideways(page), 'with fixes').toBe(false);
    await openSize(page);
    expect(await scrollsSideways(page), 'with the size options').toBe(false);
    await chooseType(page, 'Code 128');
    await field(page).fill('W'.repeat(80));
    expect(await scrollsSideways(page), 'with the longest text').toBe(false);

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(bar).toContainText('Your barcode');
    await expectAtBottom(page, bar);
    await bar.getByRole('button', { name: 'See the code' }).click();
    await expect(panel(page)).toBeFocused();
    await expect(tool(page).locator('svg[role="img"]')).toBeInViewport();
    await expect(bar).toBeHidden();
  });
});

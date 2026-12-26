import { readFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { PDFDocument } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { pdf, stream } from '../src/lib/pdf/fixtures';
import { encodeInks } from '../src/lib/pdf/inks';
import { fixturePath } from './fixtures';
import { download, lightness, scrollsSideways, sizeOf, type FilePayload } from './helpers';
import { choosePdfs, draw, longPdf, pdfPath, ready, scannedPdf, texts } from './pdf-helpers';

const asPdf = (name: string, bytes: Uint8Array): FilePayload => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.from(bytes),
});

const compress = (page: Page) =>
  page.getByRole('button', { name: 'Compress PDF', exact: true }).click();

/** The pictures that a PDF keeps as JPGs. */
function jpgs(bytes: Uint8Array): Uint8Array[] {
  const file = Buffer.from(bytes);
  const found: Uint8Array[] = [];
  let at = 0;
  while ((at = file.indexOf(Buffer.of(0xff, 0xd8, 0xff), at)) !== -1) {
    const end = file.indexOf('endstream', at);
    found.push(new Uint8Array(file.subarray(at, end)));
    at = end;
  }
  return found;
}

/** Numbers that look random, the same ones every time. */
function noise(length: number, most = 256): Uint8Array {
  let seed = 11;
  return Uint8Array.from({ length }, () => (seed = (seed * 48271) % 2147483647) % most);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/compress-pdf/');
});

test('a scan gets much smaller, stays readable, and its text can still be selected', async ({
  page,
}) => {
  const scan = await scannedPdf();
  await choosePdfs(page, [scan]);
  await compress(page);
  await expect(ready(page)).toBeFocused();
  await expect(page.getByText(/^[\d.]+ MB → [\d.]+ [MK]B, \d\d% smaller$/)).toBeVisible();
  const { name, bytes } = await download(page, 'Download');
  expect(name).toBe('scan-compressed.pdf');
  expect(bytes.length).toBeLessThan(scan.buffer.length / 2);
  expect(await texts(bytes)).toEqual(['Scanned page 1']);

  // 150 dots an inch are left of 300, with the words still dark on light paper.
  const [picture] = jpgs(bytes);
  expect(sizeOf(picture!)).toEqual({ width: 1240, height: 1754 });
  const [words, gap] = await lightness(page, picture!, 'image/jpeg', [
    { x: 100, y: 264, width: 800, height: 16 },
    { x: 100, y: 288, width: 800, height: 3 },
  ]);
  expect(words!.min).toBeLessThan(70);
  expect(gap!.min).toBeGreaterThan(190);
});

/** A page with five pictures of 800 by 600 dots or more, each shown 200 by 150 points large. */
async function album() {
  const [width, height] = [800, 600];
  const grain = noise(width * height, 24);
  const dots = (parts: number, colour: (x: number, y: number, part: number) => number) =>
    new Uint8Array(width * height * parts).map((_, i) => {
      const dot = Math.floor(i / parts);
      return (
        colour((dot % width) / width, Math.floor(dot / width) / height, i % parts) + grain[dot]!
      );
    });
  const picture = (data: Uint8Array, entries: string) =>
    stream(
      Buffer.from(data).toString('latin1'),
      `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /BitsPerComponent 8 ${entries}`,
    );
  const packed = (data: Uint8Array, entries: string) =>
    picture(deflateSync(data), `/Filter /FlateDecode ${entries}`);
  const inks = dots(4, (x, _, part) => [200 * x, 90, 30, 10][part]!);
  // Its camera says that it lies on its side. PDF readers don't listen to that.
  const turned = await readFile(fixturePath('rotated.jpg'));
  return pdf(
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 300] /Contents 4 0 R /Resources << /XObject << /A 5 0 R /B 6 0 R /C 7 0 R /D 8 0 R /E 9 0 R >> >> >>',
    stream(
      '0.9 0.8 0.2 rg 0 0 600 300 re f ' +
        ['A', 'B', 'C', 'D', 'E']
          .map((name, i) => `q 200 0 0 150 ${(i % 3) * 200} ${i < 3 ? 150 : 0} cm /${name} Do Q`)
          .join(' '),
    ),
    stream(
      turned.toString('latin1'),
      '/Type /XObject /Subtype /Image /Width 1600 /Height 1200 /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode',
    ),
    packed(
      dots(1, (x, y) => 60 + 60 * x + 60 * y),
      '/ColorSpace /DeviceGray',
    ),
    picture(
      encodeInks({ samples: inks, width, height }, 96),
      '/ColorSpace /DeviceCMYK /Filter /DCTDecode',
    ),
    packed(
      noise(width * height, 4),
      '/ColorSpace [/Indexed /DeviceRGB 3 <2060A02868A83070B03878B8>]',
    ),
    packed(
      dots(3, (x, _, part) => [180, 40, 60 + 100 * x][part]!),
      '/ColorSpace /DeviceRGB /SMask 10 0 R',
    ),
    // Half of it can be seen through.
    packed(
      new Uint8Array(width * height).map((_, i) => (i % width < width / 2 ? 255 : 128)),
      '/ColorSpace /DeviceGray',
    ),
  );
}

test('every kind of picture gets smaller, and keeps its colours and its place', async ({
  page,
}) => {
  const before = await album();
  await choosePdfs(page, [asPdf('album.pdf', before)]);
  await compress(page);
  await expect(ready(page)).toBeVisible();
  const { bytes } = await download(page, 'Download');
  // 200 by 150 points at 150 dots an inch.
  const sizes = jpgs(bytes).map(sizeOf);
  expect(sizes).toEqual(Array(5).fill({ width: 417, height: 313 }));

  const [a, b] = [await draw(before, 1), await draw(bytes, 1)];
  const average = ({ at }: typeof a, left: number, top: number) => {
    const sum = [0, 0, 0];
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 12; x++)
        at(left + x, top + y).forEach((value, i) => (sum[i]! += value / 144));
    return sum;
  };
  for (const [what, x, y] of [
    ['the corner of the photo', 2, 2],
    ['the photo', 120, 80],
    ['grey', 250, 40],
    ['grey, lower right', 380, 130],
    ['inks', 420, 60],
    ['inks, right', 580, 60],
    ['a palette', 90, 220],
    ['a colour on its own', 230, 220],
    ['a colour that lets the page through', 370, 220],
  ] as const) {
    const [old, now] = [average(a, x, y), average(b, x, y)];
    const most = Math.max(...old.map((value, i) => Math.abs(value - now[i]!)));
    expect(most, `${what}: ${old.map(Math.round)} is now ${now.map(Math.round)}`).toBeLessThan(3);
  }
});

test('a file that can’t get smaller comes back as it was, and the page says why', async ({
  page,
}) => {
  await choosePdfs(page, [pdfPath('ten.pdf')]);
  await compress(page);
  await expect(ready(page)).toBeVisible();
  const first = await download(page, 'Download');
  expect(await texts(first.bytes)).toHaveLength(10);

  await page.getByRole('button', { name: 'Start over' }).click();
  await choosePdfs(page, [asPdf('again.pdf', first.bytes)]);
  await compress(page);
  const same = page.getByRole('heading', { name: 'Your PDF is already compressed' });
  await expect(same).toBeFocused();
  await expect(
    page.getByText(
      'Nothing was changed: it has no large pictures, and the rest is packed tightly already.',
    ),
  ).toBeVisible();
  const again = await download(page, 'Download');
  expect(again.name).toBe('again.pdf');
  expect(Buffer.from(again.bytes).equals(first.bytes)).toBe(true);

  // Locked, and full of what can't be packed.
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]).drawText('Locked', { x: 20, y: 150, size: 40 });
  await doc.attach(noise(200_000), 'noise.bin');
  doc.encrypt({ userPassword: 'open', ownerPassword: 'boss' });
  const locked = asPdf('locked.pdf', await doc.save());
  await page.getByRole('button', { name: 'Start over' }).click();
  await choosePdfs(page, [locked]);
  await page.getByLabel('Password for locked.pdf').fill('open');
  await page.keyboard.press('Enter');
  await compress(page);
  await expect(same).toBeVisible();
  // It needs its password to be drawn, too.
  await expect(page.getByRole('list', { name: 'Results' }).locator('img')).toBeVisible();
  const { bytes } = await download(page, 'Download');
  expect(Buffer.from(bytes).equals(locked.buffer)).toBe(true);
});

const bySize = async (page: Page, size: string) => {
  await page.getByRole('radio', { name: 'File size' }).click();
  await page.getByRole('radio', { name: size, exact: true }).click();
};

test('a scan fits under the size that is asked for, and is as sharp as that allows', async ({
  page,
}) => {
  const scan = await scannedPdf(3);
  await choosePdfs(page, [scan]);
  await bySize(page, '500 KB');
  await compress(page);
  await expect(page.getByRole('heading', { name: 'Your PDF is under 500 KB' })).toBeFocused();
  const large = (await download(page, 'Download')).bytes;
  expect(large.length).toBeLessThanOrEqual(500_000);
  expect(await texts(large)).toHaveLength(3);

  await page.getByRole('button', { name: 'Change something' }).click();
  await page.getByRole('radio', { name: 'Custom', exact: true }).click();
  const size = page.getByRole('spinbutton', { name: 'Size' });
  await size.fill('5');
  await expect(page.getByText('Enter a size from 10 to 50,000 KB.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Compress PDF', exact: true })).toBeDisabled();
  await size.fill('150');
  await compress(page);
  await expect(page.getByRole('heading', { name: 'Your PDF is under 150 KB' })).toBeVisible();
  const small = (await download(page, 'Download')).bytes;
  expect(small.length).toBeLessThanOrEqual(150_000);
  // The larger limit left more of the pictures.
  expect(sizeOf(jpgs(large)[0]!)!.width!).toBeGreaterThan(sizeOf(jpgs(small)[0]!)!.width!);
});

test('a size that can’t be reached is said plainly, and a small file is left alone', async ({
  page,
}) => {
  // Its attachment can't be packed any tighter.
  const doc = await PDFDocument.create();
  for (let i = 0; i < 2; i++) doc.addPage([200, 200]);
  await doc.attach(noise(300_000), 'noise.bin');
  const full = asPdf('full.pdf', await doc.save());
  await choosePdfs(page, [full, asPdf('ten.pdf', await readFile(pdfPath('ten.pdf')))]);
  await bySize(page, '200 KB');
  await page.getByRole('button', { name: 'Compress 2 PDFs' }).click();
  await expect(
    page.getByRole('heading', { name: '1 of your 2 PDFs is under 200 KB' }),
  ).toBeVisible();
  const rows = page.getByRole('list', { name: 'Results' }).getByRole('listitem');
  await expect(rows.nth(0)).toContainText(
    'Still over 200 KB: it has no large pictures to make smaller. With Split PDF you can keep only the pages you need.',
  );
  await expect(rows.nth(1)).toContainText('It was under 200 KB already, so nothing was changed.');
  await expect(rows.nth(1)).toContainText('ten.pdf');
});

test('several files go one after another, and into one ZIP', async ({ page }) => {
  const scan = await scannedPdf(2);
  await choosePdfs(page, [scan, longPdf(3), await scannedPdf(1)]);
  await page.getByRole('radio', { name: 'Strong' }).click();
  await expect(page.getByText('The smallest file. Pictures look softer.')).toBeVisible();
  await page.getByRole('button', { name: 'Compress 3 PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Your 3 PDFs are ready' })).toBeVisible();
  const rows = page.getByRole('list', { name: 'Results' }).getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText(/2 pages · [\d.]+ MB → [\d.]+ [KM]B, \d\d% smaller/);
  await expect(rows.nth(1)).toContainText(/3 pages · /);
  const { name, bytes } = await download(page, 'Download all (ZIP)');
  expect(name).toBe('compressed-pdfs.zip');
  const files = unzipSync(bytes);
  expect(Object.keys(files)).toEqual([
    'scan-compressed.pdf',
    'long-compressed.pdf',
    'scan-compressed-2.pdf',
  ]);
  const strong = files['scan-compressed.pdf']!;
  // 100 dots an inch.
  expect(jpgs(strong).map(sizeOf)).toEqual(Array(2).fill({ width: 827, height: 1169 }));
  expect(await texts(strong)).toEqual(['Scanned page 1', 'Scanned page 2']);
});

test('Cancel stops it, and it can start again', async ({ page }) => {
  await choosePdfs(page, [await scannedPdf(16, 'long-scan.pdf')]);
  // This takes three runs, so a fast computer isn't done before Cancel is pressed.
  await bySize(page, '500 KB');
  await compress(page);
  await expect(page.getByRole('progressbar').first()).toHaveAttribute('aria-valuenow', /^[1-9]/);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Compress PDF', exact: true })).toBeEnabled();

  await page.getByRole('button', { name: 'Remove long-scan.pdf' }).click();
  await choosePdfs(page, [await scannedPdf()]);
  await page.getByRole('radio', { name: 'Level' }).click();
  await compress(page);
  await expect(ready(page)).toBeVisible();
});

test('says what a signed or locked PDF loses', async ({ page }) => {
  await choosePdfs(page, [pdfPath('signed.pdf'), pdfPath('locked-aes256.pdf')]);
  await page.getByLabel('Password for locked-aes256.pdf').fill('open');
  await page.keyboard.press('Enter');
  await expect(
    page.getByText(
      '“signed.pdf” is signed. The stamp still shows in the new PDFs, but the signature itself is no longer valid.',
    ),
  ).toBeVisible();
  await expect(page.getByText('The new PDFs open without a password.')).toBeVisible();
});

test('at 320 px wide nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await choosePdfs(page, [pdfPath('ten.pdf'), pdfPath('three.pdf')]);
  expect(await scrollsSideways(page), 'with the files').toBe(false);
  await page.getByRole('button', { name: 'Compress 2 PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Your 2 PDFs are ready' })).toBeVisible();
  expect(await scrollsSideways(page), 'with the results').toBe(false);
});

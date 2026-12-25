import { readFile } from 'node:fs/promises';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { saveBoth } from './code-helpers';
import { fixturePath } from './fixtures';
import { chooseFiles, download, watchRequests } from './helpers';
import { choosePdf, choosePdfs, pdfPath, read, scannedPdf } from './pdf-helpers';

/**
 * The hard rule: image bytes, file names and details never leave the browser. Every request
 * the page or its workers make is checked, and the tool must keep working offline.
 */

/**
 * The test pictures, under names no address on this site could contain, so a leaked name can't
 * hide inside a page's own URL (one tool is called "photo-editor").
 */
const FILES: readonly (readonly [fixture: string, name: string])[] = [
  ['photo-01.jpg', 'qx7-holiday.jpg'],
  ['photo.webp', 'qx7-sunset.webp'],
  ['transparent.png', 'qx7-clear.png'],
  ['animated.gif', 'qx7-moving.gif'],
  ['तस्वीर.jpg', 'तस्वीर.jpg'],
];
const stemOf = (file: string) => file.replace(/\.\w+$/, '');
const stems = FILES.map(([, name]) => stemOf(name));

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  svg: 'image/svg+xml',
};

/** The pictures as the page gets them: their bytes, under their private names. */
function asFiles(list: readonly (readonly [fixture: string, name: string])[]) {
  return Promise.all(
    list.map(async ([fixture, name]) => ({
      name,
      mimeType: TYPES[name.split('.').pop()!]!,
      buffer: await readFile(fixturePath(fixture)),
    })),
  );
}

async function resizeAndZip(page: Page): Promise<string[]> {
  await chooseFiles(page, await asFiles(FILES));
  await page.getByLabel('Width', { exact: true }).fill('300');
  await page.getByRole('button', { name: 'Resize 5 images' }).click();
  await expect(page.getByRole('heading', { name: '5 images resized' })).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all (ZIP)' }).click();
  const zip = unzipSync(new Uint8Array(await readFile(await (await downloading).path())));
  return Object.keys(zip);
}

test('no request carries image data or a file name, and it works offline', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  const problems = watchRequests(context, new URL(baseURL!).origin, stems);
  // In WebKit the WebP file is saved with the WebAssembly encoder: see oneWorkerInWebKit.
  await oneWorkerInWebKit(page, browserName);

  await page.goto('/tools/image-resizer/');
  expect(await resizeAndZip(page)).toHaveLength(5);

  // Offline: the page and its workers are loaded; the next batch must not need the network.
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Start over' }).click();
  expect(await resizeAndZip(page)).toHaveLength(5);

  expect(problems).toEqual([]);
});

test('the cropper and the rotator send nothing, and work offline after Continue with', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  const problems = watchRequests(context, new URL(baseURL!).origin, stems);
  await oneWorkerInWebKit(page, browserName);
  await page.goto('/tools/image-cropper/');
  await chooseFiles(page, await asFiles(FILES));
  await page.getByRole('radio', { name: '1:1' }).click();
  await page.getByRole('button', { name: 'Crop 5 images' }).click();
  await expect(page.getByRole('heading', { name: '5 images cropped' })).toBeVisible();
  expect(Object.keys(unzipSync((await download(page, 'Download all (ZIP)')).bytes))).toHaveLength(
    5,
  );

  await page.getByRole('link', { name: 'Rotate these 5 images' }).click();
  const rotate = page.getByRole('button', { name: 'Rotate 5 images' });
  await expect(rotate).toBeEnabled();
  await context.setOffline(true);
  await rotate.click();
  await expect(page.getByRole('heading', { name: '5 images rotated' })).toBeVisible();
  expect(Object.keys(unzipSync((await download(page, 'Download all (ZIP)')).bytes))).toHaveLength(
    5,
  );

  expect(problems).toEqual([]);
});

test('the watermark and the photo editor send nothing, logo included, and work offline', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  const problems = watchRequests(context, new URL(baseURL!).origin, [...stems, 'qx7-mark']);
  await oneWorkerInWebKit(page, browserName);
  await page.goto('/tools/image-watermark/');
  await chooseFiles(page, await asFiles(FILES));
  await page.getByRole('radio', { name: 'Logo' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a logo' }).click();
  await (await chooser).setFiles(await asFiles([['logo.svg', 'qx7-mark.svg']]));
  const run = page.getByRole('button', { name: 'Watermark 5 images' });
  const done = page.getByRole('heading', { name: '5 images watermarked' });
  await expect(run).toBeEnabled();
  await run.click();
  await expect(done).toBeVisible();
  expect(Object.keys(unzipSync((await download(page, 'Download all (ZIP)')).bytes))).toHaveLength(
    5,
  );

  // Offline, the page draws the SVG logo again, then text.
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Change settings' }).click();
  await run.click();
  await expect(done).toBeVisible();
  expect(Object.keys(unzipSync((await download(page, 'Download all (ZIP)')).bytes))).toHaveLength(
    5,
  );
  await page.getByRole('button', { name: 'Change settings' }).click();
  await page.getByRole('radio', { name: 'Text' }).click();
  await page.getByRole('textbox', { name: 'Text' }).fill('© Private');
  await run.click();
  await expect(done).toBeVisible();
  expect(Object.keys(unzipSync((await download(page, 'Download all (ZIP)')).bytes))).toHaveLength(
    5,
  );
  await context.setOffline(false);

  await page.getByRole('link', { name: 'Edit these 5 images' }).click();
  await page.getByRole('tab', { name: 'Effects', exact: true }).click();
  await page.getByRole('radio', { name: 'Sepia' }).click();
  const apply = page.getByRole('button', { name: 'Apply edits to 5 images' });
  await expect(apply).toBeEnabled();
  await context.setOffline(true);
  await apply.click();
  await expect(page.getByRole('heading', { name: '5 images edited' })).toBeVisible();
  expect(Object.keys(unzipSync((await download(page, 'Download all (ZIP)')).bytes))).toHaveLength(
    5,
  );

  expect(problems).toEqual([]);
});

/**
 * The WebAssembly codecs are fetched from this site too, only when a file needs them: the AVIF
 * and MozJPEG encoders, oxipng, and in Chromium the HEIC decoder. Once a worker has loaded one,
 * it works offline. A worker that hasn't needs the HTTP cache, which Chromium's offline mode still
 * answers but Playwright's WebKit doesn't, so WebKit runs these with a single worker.
 */
const CODEC_FILES = [
  ['photo.heic', 'qx7-phone.heic'],
  ['noisy.png', 'qx7-grain-a.png'],
  ['noisy.jpg', 'qx7-grain-b.jpg'],
] as const;
const codecStems = CODEC_FILES.map(([, name]) => stemOf(name));

/** The engine runs min(4, cores − 1) workers, so two cores give one. */
async function oneWorkerInWebKit(page: Page, browserName: string) {
  if (browserName !== 'webkit') return;
  await page.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 2 }),
  );
}

async function runTwice(page: Page, context: BrowserContext, button: string, done: string) {
  for (const offline of [false, true]) {
    await context.setOffline(offline);
    await page.getByRole('button', { name: button }).click();
    await expect(page.getByRole('heading', { name: done })).toBeVisible({ timeout: 150_000 });
    const zip = unzipSync((await download(page, 'Download all (ZIP)')).bytes);
    expect(Object.keys(zip), offline ? 'offline' : 'online').toHaveLength(CODEC_FILES.length);
    await page.getByRole('button', { name: 'Change settings' }).click();
  }
}

test('the converter’s codecs come from this site and keep working offline', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  test.setTimeout(300_000);
  const problems = watchRequests(context, new URL(baseURL!).origin, codecStems);
  await oneWorkerInWebKit(page, browserName);
  await page.goto('/tools/image-converter/');
  await chooseFiles(page, await asFiles(CODEC_FILES));
  await page.getByRole('radio', { name: 'AVIF', exact: true }).click();
  await runTwice(page, context, 'Convert 3 images to AVIF', '3 images converted');
  expect(problems).toEqual([]);
});

test('the compressor’s codecs come from this site and keep working offline', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  test.setTimeout(300_000);
  const problems = watchRequests(context, new URL(baseURL!).origin, codecStems);
  await oneWorkerInWebKit(page, browserName);
  await page.goto('/tools/image-compressor/');
  await chooseFiles(page, await asFiles(CODEC_FILES));
  await runTwice(page, context, 'Compress 3 images', '3 images compressed');
  expect(problems).toEqual([]);
});

/** The test PDFs, under private names. The locked one opens with "open". */
const asPdfs = (list: readonly (readonly [fixture: string, name: string])[]) =>
  Promise.all(
    list.map(async ([fixture, name]) => ({
      name,
      mimeType: 'application/pdf',
      buffer: await readFile(pdfPath(fixture)),
    })),
  );

/** Types the password of the locked one. The second time, the tool still knows it. */
async function unlock(page: Page, run: string) {
  const password = page.getByLabel('Password for qx7-statement.pdf');
  await expect(password.or(page.getByRole('button', { name: run })).first()).toBeVisible();
  if (await password.isVisible()) {
    await password.fill('open');
    await password.press('Enter');
  }
}

const pagesOfPdf = async (page: Page) =>
  (await read((await download(page, 'Download')).bytes)).numPages;
const filesInZip = async (page: Page) =>
  Object.keys(unzipSync((await download(page, 'Download all (ZIP)')).bytes)).length;

/** How each PDF tool is used: what it is given, its button, and how much it makes of that. */
const PDF_TOOLS: Record<
  string,
  {
    add: (page: Page) => Promise<void>;
    run: string;
    done?: string;
    save?: (page: Page) => Promise<number>;
    makes: number;
  }
> = {
  'merge-pdf': {
    async add(page) {
      await choosePdfs(
        page,
        await asPdfs([
          ['ten.pdf', 'qx7-contract.pdf'],
          ['locked-aes256.pdf', 'qx7-statement.pdf'],
        ]),
      );
      await unlock(page, 'Merge 2 PDFs, 13 pages');
    },
    run: 'Merge 2 PDFs, 13 pages',
    makes: 13,
  },
  'split-pdf': {
    async add(page) {
      await choosePdf(page, (await asPdfs([['form.pdf', 'qx7-contract.pdf']]))[0]!);
      await page.getByRole('option', { name: 'Page 1', exact: true }).click();
    },
    run: 'Take out 1 page',
    makes: 1,
  },
  'jpg-to-pdf': {
    async add(page) {
      await chooseFiles(page, await asFiles(FILES));
    },
    run: 'Make a PDF with 5 pages',
    makes: 5,
  },
  'pdf-to-jpg': {
    async add(page) {
      await choosePdfs(page, await asPdfs([['locked-aes256.pdf', 'qx7-statement.pdf']]));
      await unlock(page, 'Save 3 pages as JPG');
    },
    run: 'Save 3 pages as JPG',
    done: 'Your 3 images are ready',
    save: filesInZip,
    makes: 3,
  },
  // Its pictures go through the image engine too, with an encoder of its own.
  'compress-pdf': {
    add: async (page) => choosePdfs(page, [await scannedPdf(2, 'qx7-contract.pdf')]),
    run: 'Compress PDF',
    makes: 2,
  },
};

for (const [slug, tool] of Object.entries(PDF_TOOLS))
  test(`${slug} sends nothing, passwords included, and works offline after the first use`, async ({
    page,
    context,
    baseURL,
    browserName,
  }) => {
    const { add, run, done = 'Your PDF is ready', save = pagesOfPdf, makes } = tool;
    const names = [...stems, 'qx7-contract', 'qx7-statement'];
    const problems = watchRequests(context, new URL(baseURL!).origin, names);
    await oneWorkerInWebKit(page, browserName);
    await page.goto(`/tools/${slug}/`);
    for (const offline of [false, true]) {
      await context.setOffline(offline);
      await add(page);
      // The page's own pictures too, which another library draws.
      await expect(page.locator('section[aria-label="Tool"] img').first()).toBeVisible();
      await page.getByRole('button', { name: run, exact: true }).click();
      await expect(page.getByRole('heading', { name: done })).toBeVisible();
      await expect(
        page.getByRole('list', { name: 'Results' }).locator('img').first(),
      ).toBeVisible();
      expect(await save(page), offline ? 'offline' : 'online').toBe(makes);
      await page.getByRole('button', { name: 'Start over' }).click();
    }
    expect(problems).toEqual([]);
  });

test('what is typed into a QR code or a barcode goes nowhere, and both work offline', async ({
  page,
  context,
  baseURL,
}) => {
  const problems = watchRequests(context, new URL(baseURL!).origin, ['qx7', 'QX7', '9506000134']);
  await page.goto('/tools/qr-code-generator/', { waitUntil: 'networkidle' });
  await page.getByLabel('Web address', { exact: true }).fill('qx7.example/private');
  await page.locator('summary', { hasText: 'Colours and logo' }).first().click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a logo' }).click();
  await (await chooser).setFiles(await asFiles([['logo.svg', 'qx7-mark.svg']]));
  await expect(page.getByText('qx7-mark.svg')).toBeVisible();
  await context.setOffline(true);
  expect((await saveBoth(page)).reads).toBe('QRCode: https://qx7.example/private');
  await page.getByRole('radio', { name: 'Wi-Fi', exact: true }).click();
  await page.getByLabel('Network name', { exact: true }).fill('qx7-home');
  await page.getByLabel('Password', { exact: true }).fill('qx7-secret');
  expect((await saveBoth(page)).reads).toBe('QRCode: WIFI:T:WPA;S:qx7-home;P:qx7-secret;;');
  await context.setOffline(false);

  await page.goto('/tools/barcode-generator/', { waitUntil: 'networkidle' });
  await page.getByRole('radio', { name: 'Many from a list' }).click();
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await page.locator('#barcode-list').fill('9506000134352\n9506000134369');
  const { bytes } = await download(page, 'Download 2 PNGs');
  expect(Object.keys(unzipSync(bytes))).toEqual(['9506000134352.png', '9506000134369.png']);
  await page.getByRole('radio', { name: 'One barcode' }).click();
  await page.getByRole('radio', { name: 'Code 128', exact: true }).click();
  await page.locator('#barcode-text').fill('QX7-STOCK');
  expect((await saveBoth(page)).reads).toBe('Code128: QX7-STOCK');

  expect(problems).toEqual([]);
});

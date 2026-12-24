import { expect, test, type Page } from '@playwright/test';

/**
 * What a tool page downloads before anything is done on it: its own tool's code, and nothing
 * that only some visitors need. "No codec, ZIP or crop code in the first page load."
 */

/** A string found only in each tool's own code. The converter's two presets share its panel. */
const MARKERS: Record<string, string> = {
  'no-tax-on-tips-overtime-calculator': 'Qualified tips received this year',
  '8th-pay-commission-salary-calculator': 'Current basic pay (7th CPC)',
  'image-resizer': 'Use 300 for print',
  'image-compressor': 'Largest file size',
  'image-converter': 'At 90%, most photos look the same',
  'heic-to-jpg': 'At 90%, most photos look the same',
  'webp-to-jpg': 'At 90%, most photos look the same',
  'image-cropper': 'Each image starts with all of it kept',
  'image-rotator': 'Straighten a tilted photo',
  'image-watermark': 'Shadow, so it shows on light and dark parts',
  'photo-editor': 'Move a slider or choose an effect',
};

/** Code that loads only when a file needs it. */
const LAZY: Record<string, string> = {
  'the crop area': 'crop box',
  'the watermark drawing': 'ui-monospace, Menlo, Consolas',
  'the logo reader': 'HEIC logos can',
  'the ZIP library': 'Invalid modification date.',
  'the GIF encoder': 'First frame must include a { palette } option',
  'the HEIC decoder': 'libheif',
  'a WebAssembly codec': '.wasm',
};

async function firstLoad(page: Page, path: string, origin: string) {
  const scripts: { url: string; body: string }[] = [];
  const pending: Promise<void>[] = [];
  page.on('response', (response) => {
    const url = response.url();
    if (!url.startsWith(origin) || !/\.m?js(\?|$)/.test(new URL(url).pathname)) return;
    pending.push(
      response.text().then(
        (body) => void scripts.push({ url, body }),
        () => undefined,
      ),
    );
  });
  const wasm: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('.wasm')) wasm.push(request.url());
  });
  await page.goto(path, { waitUntil: 'networkidle' });
  await Promise.all(pending);
  return { scripts, wasm };
}

for (const slug of Object.keys(MARKERS)) {
  test(`/tools/${slug}/ loads only its own tool`, async ({ page, baseURL }) => {
    const { scripts, wasm } = await firstLoad(page, `/tools/${slug}/`, new URL(baseURL!).origin);
    const found = (marker: string) =>
      scripts.filter((s) => s.body.includes(marker)).map((s) => s.url.replace(baseURL!, ''));

    expect(found(MARKERS[slug]!), 'its own code').not.toEqual([]);
    for (const [other, marker] of Object.entries(MARKERS))
      if (marker !== MARKERS[slug]) expect(found(marker), `${other}'s code`).toEqual([]);
    for (const [what, marker] of Object.entries(LAZY)) expect(found(marker), what).toEqual([]);
    expect(wasm, 'WebAssembly files').toEqual([]);
  });
}

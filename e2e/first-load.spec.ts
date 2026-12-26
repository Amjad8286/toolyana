import { expect, test, type Page } from '@playwright/test';

/**
 * What a tool page downloads before anything is done on it: its own tool's code, and nothing
 * that only some visitors need. "No codec, ZIP or crop code in the first page load", none of the
 * token counter's tokenizer until its box is used, and no PDF library until a file is added.
 */

/** A string found only in each tool's own code. The converter's two presets share its panel. */
const MARKERS: Record<string, string> = {
  'gst-calculator': 'Paise left over from rounding each tax',
  'in-hand-salary-calculator': 'Enter your yearly CTC to see your in-hand pay',
  'income-tax-calculator-india': 'Enter your income to see your tax in both regimes',
  'gratuity-calculator': 'Enter the basic pay and the years of service',
  'no-tax-on-tips-overtime-calculator': 'Check you qualify',
  'car-loan-interest-deduction-calculator': 'Does your loan qualify?',
  'senior-deduction-calculator': 'My Social Security number is on the return',
  'trump-account-calculator': 'First year money goes in',
  '8th-pay-commission-salary-calculator': 'Where things stand on',
  'llm-token-cost-calculator': 'Count the tokens in a prompt',
  'roof-pitch-calculator': 'Common roof pitches',
  'image-resizer': 'Use 300 for print',
  'image-compressor': 'Each image gets as close to this size',
  'image-converter': 'At 90%, most photos look the same',
  'heic-to-jpg': 'At 90%, most photos look the same',
  'webp-to-jpg': 'At 90%, most photos look the same',
  'image-cropper': 'Each image starts with all of it kept',
  'image-rotator': 'Straighten a tilted photo',
  'image-watermark': 'Shadow, so it shows on light and dark parts',
  'photo-editor': 'Choose a look or move a slider',
  'merge-pdf': 'Joined from top to bottom',
  'split-pdf': 'Each range becomes a PDF of its own',
  'jpg-to-pdf': 'Each page is turned to suit its image',
  'pdf-to-jpg': 'Crisper text and lines, in larger files.',
  'compress-pdf': 'Pictures stay sharp, in print too.',
  'qr-code-generator': 'This is too long for a QR code.',
  'barcode-generator': 'This looks like GS1-128',
};

/** One library draws QR codes and barcodes. Each page loads the part for its own kinds only. */
const ENCODERS: Record<string, string> = {
  'qr-code-generator': 'bwipp.qrcodeNoValidSymbol',
  'barcode-generator': 'bwipp.ean13badLength',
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
  'the tokenizer': 'Harmony chat format requires dedicated special tokens',
  'the library that writes PDFs': 'PDFDocument.load',
  'the library that draws PDFs': 'Rendering cancelled, page',
  'the decoder for pictures in printing inks': 'JpegImage.parse - ',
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
  const files: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.endsWith('.wasm') || /^\/(tokenizers|pdfjs)\//.test(pathname))
      files.push(request.url());
  });
  await page.goto(path, { waitUntil: 'networkidle' });
  await Promise.all(pending);
  return { scripts, files };
}

for (const slug of Object.keys(MARKERS)) {
  test(`/tools/${slug}/ loads only its own tool`, async ({ page, baseURL }) => {
    const { scripts, files } = await firstLoad(page, `/tools/${slug}/`, new URL(baseURL!).origin);
    const found = (marker: string) =>
      scripts.filter((s) => s.body.includes(marker)).map((s) => s.url.replace(baseURL!, ''));

    expect(found(MARKERS[slug]!), 'its own code').not.toEqual([]);
    for (const [other, marker] of Object.entries(MARKERS))
      if (marker !== MARKERS[slug]) expect(found(marker), `${other}'s code`).toEqual([]);
    for (const [owner, marker] of Object.entries(ENCODERS))
      expect(found(marker), `${owner}'s encoder`).toHaveLength(owner === slug ? 1 : 0);
    for (const [what, marker] of Object.entries(LAZY)) expect(found(marker), what).toEqual([]);
    expect(files, 'WebAssembly, tokenizer and PDF.js files').toEqual([]);
  });
}

/** The calculators of the suite: the hub loads each one's code only when it is opened. */
const SUITE = [
  'gst-calculator',
  'in-hand-salary-calculator',
  'income-tax-calculator-india',
  'gratuity-calculator',
  'no-tax-on-tips-overtime-calculator',
  'car-loan-interest-deduction-calculator',
  'senior-deduction-calculator',
  'trump-account-calculator',
  '8th-pay-commission-salary-calculator',
  'roof-pitch-calculator',
  'llm-token-cost-calculator',
];

test('/calculators/ loads only the calculator it shows, and the next when it is opened', async ({
  page,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  const { scripts } = await firstLoad(page, '/calculators/', origin);
  const loaded = (slug: string) => scripts.some((s) => s.body.includes(MARKERS[slug]!));
  expect(SUITE.filter(loaded)).toEqual(['gst-calculator']);

  // Opening another adds its code, and only its code.
  await page
    .getByRole('navigation', { name: 'Calculators' })
    .getByRole('link', { name: /roof pitch/i })
    .click();
  await expect(page.locator('#roof-pitch')).toBeVisible();
  await expect
    .poll(() => SUITE.filter(loaded))
    .toEqual(['gst-calculator', 'roof-pitch-calculator']);
});

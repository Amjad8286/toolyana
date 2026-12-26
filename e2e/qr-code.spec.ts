import { expect, test, type Page } from '@playwright/test';
import { jsqr, pixelsOf, zxing } from '../src/lib/codes/fixtures';
import { copied, openSlowly, recordCopies, saveBoth, sizeInMm, tool } from './code-helpers';
import { fixturePath } from './fixtures';
import { download, expectAtBottom, pixels, scrollsSideways, waitForHydration } from './helpers';

const PATH = '/tools/qr-code-generator/';
const panel = (page: Page) => page.locator('#qr-code');
const field = (page: Page, name: string) => tool(page).getByLabel(name, { exact: true });
const choose = (page: Page, group: string, name: string) =>
  tool(page)
    .getByRole('radiogroup', { name: group })
    .getByRole('radio', { name, exact: true })
    .click();
const button = (page: Page, name: string) => tool(page).getByRole('button', { name, exact: true });

async function open(page: Page) {
  await page.goto(PATH);
  await waitForHydration(page, '#qr-link-url');
}

/** What is typed, what a phone gets from the code, and what the files are called. */
const CONTENTS: { type: string; typed: Record<string, string>; text: string; name: string }[] = [
  {
    type: 'Link',
    typed: { 'Web address': 'example.com/menu?table=4' },
    text: 'https://example.com/menu?table=4',
    name: 'qr-example-com',
  },
  {
    type: 'Text',
    typed: { Text: 'नमस्ते!\nTable 4 is ready 🎉' },
    text: 'नमस्ते!\nTable 4 is ready 🎉',
    name: 'qr-text',
  },
  {
    type: 'Wi-Fi',
    typed: { 'Network name': 'Cafe Guest', Password: 'chai;with"ginger' },
    text: 'WIFI:T:WPA;S:Cafe Guest;P:chai\\;with\\"ginger;;',
    name: 'qr-wifi-Cafe-Guest',
  },
  {
    type: 'Contact',
    typed: { 'First name': 'Asha', 'Last name': 'Rao', Phone: '+91 98765 43210' },
    text: 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Rao;Asha;;;\r\nFN:Asha Rao\r\nTEL;TYPE=CELL:+919876543210\r\nEND:VCARD',
    name: 'qr-Asha-Rao',
  },
  {
    type: 'Email',
    typed: { 'Send to': 'asha@example.com', 'Subject (optional)': 'Order & bill' },
    text: 'mailto:asha@example.com?subject=Order%20%26%20bill',
    name: 'qr-email',
  },
  {
    type: 'Phone',
    typed: { 'Phone number': '+91 (22) 1234-5678' },
    text: 'tel:+912212345678',
    name: 'qr-phone',
  },
  {
    type: 'WhatsApp',
    typed: { 'WhatsApp number': '+91 98765 43210', 'Message (optional)': 'Table 4 & tea' },
    text: 'https://wa.me/919876543210?text=Table%204%20%26%20tea',
    name: 'qr-whatsapp',
  },
  {
    type: 'SMS',
    typed: { 'Phone number': '+91 98765 43210', 'Message (optional)': 'Order: 2 × tea\nThanks' },
    text: 'SMSTO:+919876543210:Order: 2 × tea\nThanks',
    name: 'qr-sms',
  },
  {
    type: 'UPI payment',
    typed: {
      'UPI ID': 'asha@okbank',
      'Name of the person or business': 'Asha Stores',
      'Amount in ₹ (optional)': '1,250.5',
    },
    text: 'upi://pay?pa=asha@okbank&pn=Asha%20Stores&am=1250.50&cu=INR',
    name: 'qr-upi-Asha-Stores',
  },
  {
    type: 'Product code',
    typed: {
      'Product number (GTIN)': '9506000134352',
      'Your web address': 'id.example.com',
      'Batch or lot (optional)': 'ABC/1',
      'Expiry date (optional)': '2027-12-31',
    },
    text: 'https://id.example.com/01/09506000134352/10/ABC%2F1?17=271231',
    name: 'qr-09506000134352',
  },
];

test('every kind of content comes back from the files as it was typed', async ({ page }) => {
  await open(page);
  for (const { type, typed, text, name } of CONTENTS)
    await test.step(type, async () => {
      await choose(page, 'Type', type);
      // An example until something is typed, and nothing of it can be saved.
      await expect(panel(page).getByText('Example', { exact: true })).toBeVisible();
      await expect(button(page, 'Download PNG')).toBeDisabled();
      for (const [label, value] of Object.entries(typed)) await field(page, label).fill(value);
      await expect(button(page, 'Download PNG')).toBeEnabled();
      const { reads, png, svg } = await saveBoth(page);
      expect(reads).toBe(`QRCode: ${text}`);
      expect(jsqr(await pixelsOf(png.bytes)), 'the stricter decoder').toBe(text);
      expect([png.name, svg.name]).toEqual([`${name}.png`, `${name}.svg`]);
    });

  // What was typed for a kind is still there on the way back.
  await choose(page, 'Type', 'Wi-Fi');
  await expect(field(page, 'Network name')).toHaveValue('Cafe Guest');
});

test('the PNG comes in three sizes, sharp and large enough for print', async ({ page }) => {
  await open(page);
  await field(page, 'Web address').fill('example.com/menu');
  const text = tool(page).getByText(/^[\d,]+ × [\d,]+ pixels\./);
  for (const [size, about] of [
    ['Small', 500],
    ['Medium', 1000],
    ['Large', 2000],
  ] as const) {
    await choose(page, 'PNG size', size);
    const width = Number(/^[\d,]+/.exec((await text.textContent())!)![0].replace(',', ''));
    expect(Math.abs(width - about)).toBeLessThan(about / 10);
    const { bytes } = await download(page, 'Download PNG');
    expect(Buffer.from(bytes).readUInt32BE(16)).toBe(width);
    expect(sizeInMm(bytes).width).toBeGreaterThan(20);
    // Only black and white: every square is whole pixels.
    const { data } = await pixelsOf(bytes);
    expect([...new Set(data)].sort((a, b) => a - b)).toEqual([0, 255]);
  }
});

test('a logo and other colours still scan', async ({ page }) => {
  await open(page);
  await field(page, 'Web address').fill('example.com/menu');
  await tool(page).locator('summary', { hasText: 'Colours and logo' }).click();
  await field(page, 'Squares').fill('#14532d');
  await field(page, 'Background').fill('#fef9c3');
  const chooser = page.waitForEvent('filechooser');
  await button(page, 'Choose a logo').click();
  await (await chooser).setFiles(fixturePath('logo.svg'));
  await choose(page, 'Logo size', 'Large');
  await expect(tool(page).getByText('3 changed')).toBeVisible();

  const { reads, png } = await saveBoth(page);
  expect(reads).toBe('QRCode: https://example.com/menu');
  expect(jsqr(await pixelsOf(png.bytes))).toBe('https://example.com/menu');
  // The logo, which is green, is in the middle, and the background reaches the edge.
  const middle = Buffer.from(png.bytes).readUInt32BE(16) / 2;
  const [logo, edge] = await pixels(page, png.bytes, 'image/png', [
    [middle, middle],
    [1, 1],
  ]);
  expect(logo![1]).toBeGreaterThan(Math.max(logo![0], logo![2]) + 50);
  expect(edge).toEqual([254, 249, 195, 255]);
});

test('colours that would not scan are pointed out, and one press puts them right', async ({
  page,
}) => {
  await open(page);
  await field(page, 'Web address').fill('example.com');
  await tool(page).locator('summary', { hasText: 'Colours and logo' }).click();
  await field(page, 'Squares').fill('#fbbf24');
  const faint = panel(page).getByText(
    'These two colours are too close to each other to scan well.',
  );
  await expect(faint).toBeVisible();
  await expect(tool(page).getByText('Needs fixing')).toBeVisible();
  // It is advice: the code can be saved all the same.
  await expect(button(page, 'Download PNG')).toBeEnabled();
  await button(page, 'Use black on white').click();
  await expect(faint).toBeHidden();
  await expect(panel(page)).toBeFocused();
  await expect(field(page, 'Squares')).toHaveValue('#000000');

  await field(page, 'Squares').fill('#ffffff');
  await field(page, 'Background').fill('#1e3a8a');
  await expect(panel(page).getByText(/^The squares are lighter than the background/)).toBeVisible();
  await button(page, 'Swap the colours').click();
  await expect(field(page, 'Squares')).toHaveValue('#1e3a8a');
  await expect(field(page, 'Background')).toHaveValue('#ffffff');

  // Phones read red squares, but the scanners in shops see by red light.
  await field(page, 'Squares').fill('#dc2626');
  await expect(tool(page).getByText('Needs fixing')).toBeHidden();
  await choose(page, 'Type', 'Product code');
  await expect(panel(page).getByText(/^Shop scanners use red light/)).toBeVisible();
});

test('says what is missing or wrong, and gives no code until it is right', async ({ page }) => {
  await open(page);
  const address = field(page, 'Web address');
  await address.fill('hello');
  const error = 'Enter a full web address, such as example.com/menu.';
  await expect(panel(page).getByText(error)).toBeVisible();
  await expect(tool(page).locator('svg[role="img"]')).toBeHidden();
  await expect(button(page, 'Download PNG')).toBeDisabled();
  // The field itself waits until the visitor has left it.
  await expect(address).not.toHaveAttribute('aria-invalid', 'true');
  await address.blur();
  await expect(address).toHaveAttribute('aria-invalid', 'true');
  await expect(address).toHaveAccessibleDescription(error);
  await address.fill('hello.example');
  await expect(address).not.toHaveAttribute('aria-invalid', 'true');
  await expect(button(page, 'Download PNG')).toBeEnabled();

  await choose(page, 'Type', 'Text');
  await field(page, 'Text').fill('long '.repeat(700));
  await expect(panel(page).getByText(/^This is too long for a QR code\./)).toBeVisible();
  await expect(button(page, 'Download PNG')).toBeDisabled();
  await field(page, 'Text').fill('long '.repeat(500));
  await expect(button(page, 'Download PNG')).toBeEnabled();
  expect((await saveBoth(page)).reads).toBe(`QRCode: ${'long '.repeat(500)}`);
});

test('the image can be copied, and shared where the browser can', async ({ page }) => {
  await recordCopies(page);
  await page.addInitScript(() =>
    Object.assign(Navigator.prototype, {
      canShare: () => true,
      share: async ({ files }: { files: File[] }) =>
        void Object.assign(window, { shared: files.map((file) => `${file.name} ${file.type}`) }),
    }),
  );
  await open(page);
  // Nothing to share while the code is the example.
  await expect(button(page, 'Share')).toBeHidden();
  await field(page, 'Web address').fill('example.com/menu');
  await button(page, 'Copy image').click();
  await expect(tool(page).getByText('Image copied.')).toBeVisible();
  const picture = Uint8Array.from(await copied<number[]>(page));
  expect(await zxing(await pixelsOf(picture))).toEqual(['QRCode: https://example.com/menu']);

  await button(page, 'Share').click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared))
    .toEqual(['qr-example-com.png image/png']);
});

test('says so when the browser can’t copy images', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { write: () => Promise.reject(new Error('no')) },
    }),
  );
  await open(page);
  await field(page, 'Web address').fill('example.com/menu');
  await button(page, 'Copy image').click();
  await expect(
    tool(page).getByText('Your browser can’t copy images. Download it instead.'),
  ).toBeVisible();
});

test('what is typed before the page’s code has loaded counts', async ({ page }) => {
  const letGo = await openSlowly(page, PATH);
  await page.locator('#qr-link-url').fill('example.com/early');
  letGo();
  await expect(panel(page).getByText('Opens https://example.com/early')).toBeVisible();
  await expect(field(page, 'Web address')).toHaveValue('example.com/early');
});

test.describe('on a small phone', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('nothing is cut off or scrolls sideways, and the bar leads to the code', async ({
    page,
  }) => {
    await open(page);
    await field(page, 'Web address').fill(`example.com/${'a'.repeat(300)}`);
    expect(await scrollsSideways(page)).toBe(false);
    const bar = page.locator('[data-sticky-actions]');
    await expect(bar).toContainText('Your QR code');
    await expectAtBottom(page, bar);
    await bar.getByRole('button', { name: 'See the code' }).click();
    await expect(panel(page)).toBeFocused();
    await expect(tool(page).locator('svg[role="img"]')).toBeInViewport();
    // Out of the way once the code itself is on the screen.
    await expect(bar).toBeHidden();
    for (const { type } of CONTENTS) {
      await choose(page, 'Type', type);
      expect(await scrollsSideways(page), type).toBe(false);
    }
  });
});

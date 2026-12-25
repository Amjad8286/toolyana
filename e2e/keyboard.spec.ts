import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles, waitForHydration, waitForWorkspace } from './helpers';
import { choosePdfs, pdfPath, ready } from './pdf-helpers';

/** Presses Tab until `target` has the focus, as a keyboard user would reach it. */
async function tabTo(page: Page, target: Locator, limit = 80) {
  for (let i = 0; i < limit; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab never reached ${target}`);
}

test('a batch can be resized and downloaded with the keyboard alone', async ({ page }) => {
  await page.goto('/tools/image-resizer/');
  await waitForWorkspace(page);
  await tabTo(page, page.getByRole('button', { name: 'Choose images' }));
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  await (await chooser).setFiles([fixturePath('photo-01.jpg'), fixturePath('photo-05.jpg')]);
  await expect(page.getByText('2 images ready.').first()).toBeAttached();

  const width = page.getByLabel('Width', { exact: true });
  await tabTo(page, width);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('300');
  await expect(width).toHaveValue('300');
  await tabTo(page, page.getByRole('button', { name: 'Resize 2 images' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '2 images resized' })).toBeVisible();

  await tabTo(page, page.getByRole('button', { name: 'Download all (ZIP)' }));
  const download = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  expect((await download).suggestedFilename()).toMatch(/\.zip$/);
});

test('pages can be taken out of a PDF with the keyboard alone', async ({ page }) => {
  await page.goto('/tools/split-pdf/');
  await waitForWorkspace(page, 'Choose a PDF');
  await tabTo(page, page.getByRole('button', { name: 'Choose a PDF' }));
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  await (await chooser).setFiles(pdfPath('ten.pdf'));

  // The pages are one Tab stop: arrows move, Space chooses, and with Shift it goes on to there.
  await tabTo(page, page.getByRole('option', { name: 'Page 1', exact: true }));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+Space');
  const field = page.getByRole('textbox', { name: 'Pages to take out' });
  await expect(field).toHaveValue('3-6');
  await expect(page.getByRole('option', { selected: true })).toHaveCount(4);

  // The main button is just before them.
  await page.keyboard.press('Shift+Tab');
  const run = page.getByRole('button', { name: 'Take out 4 pages' });
  await expect(run).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(ready(page)).toBeFocused();
  await tabTo(page, page.getByRole('button', { name: 'Download', exact: true }));
  const download = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  expect((await download).suggestedFilename()).toBe('ten-pages-03-06.pdf');
});

/** One Tab stop: what it is, whether it shows its focus, and whether it is out of sight. */
interface Stop {
  name: string;
  ring: boolean;
  hidden: boolean;
}

/**
 * Presses Tab from where the focus is to the end of the tool, noting each stop. A stop is out
 * of sight when it is entirely behind the sticky header, the sticky bar of actions or, in the
 * photo editor, the preview that stays in view on phones (WCAG 2.4.11).
 */
async function tabStops(page: Page): Promise<Stop[]> {
  const stops: Stop[] = [];
  const look = () =>
    page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || !el.closest('section[aria-label="Tool"]')) return null;
      const r = el.getBoundingClientRect();
      let top = document.querySelector('header')!.getBoundingClientRect().bottom;
      const canvas = document.querySelector<HTMLElement>('[data-studio-canvas]');
      if (canvas && !canvas.contains(el) && getComputedStyle(canvas).position === 'sticky')
        top = Math.max(top, canvas.getBoundingClientRect().bottom);
      const bar = document.querySelector('[data-sticky-actions]');
      const barTop = bar && !bar.contains(el) ? bar.getBoundingClientRect().top : Infinity;
      const style = getComputedStyle(el);
      return {
        name: (el.getAttribute('aria-label') ?? el.textContent ?? el.id).trim().slice(0, 40),
        ring:
          (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 1) ||
          style.boxShadow !== 'none',
        hidden: r.bottom <= top || r.top >= barTop,
      };
    });
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press('Tab');
    let stop = await look();
    if (stop?.hidden) {
      // WebKit scrolls to a text field a moment after it gets the focus.
      await page.waitForTimeout(300);
      stop = await look();
    }
    if (!stop) break;
    stops.push(stop);
  }
  return stops;
}

function expectAllInSight(stops: Stop[], least: number) {
  expect(stops.length, 'controls reached').toBeGreaterThan(least);
  expect(
    stops.filter((s) => !s.ring).map((s) => s.name),
    'no focus ring',
  ).toEqual([]);
  expect(
    stops.filter((s) => s.hidden).map((s) => s.name),
    'hidden by a sticky bar',
  ).toEqual([]);
}

test.describe('on a phone-sized screen', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('each control shows its focus, and none hides behind the sticky header or bar', async ({
    page,
  }) => {
    await page.goto('/tools/image-watermark/');
    await chooseFiles(page, [fixturePath('photo-01.jpg')]);
    await expect(page.getByText('1 image ready.').first()).toBeAttached();
    await page.getByRole('textbox', { name: 'Text' }).fill('© Sample');
    await page.getByText('Style and spacing').click();
    await page.getByText('Output', { exact: true }).click();

    // From the toolbar above the images to the end of the tool, by Tab alone.
    await page.getByRole('button', { name: 'Add more' }).focus();
    expectAllInSight(await tabStops(page), 15);
  });

  test('nor in the PDF tools, with files to unlock, choose from, order and turn', async ({
    page,
  }) => {
    await page.goto('/tools/merge-pdf/');
    await choosePdfs(page, ['ten.pdf', 'locked-aes256.pdf', 'three.pdf'].map(pdfPath));
    await expect(page.getByLabel('Password for locked-aes256.pdf')).toBeVisible();
    await page.getByRole('button', { name: 'Add more' }).focus();
    expectAllInSight(await tabStops(page), 14);

    // The bar is taller while it says why its button can't be used. Fields stay clear of all of it.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'Remove three.pdf' }).focus();
    await page.keyboard.press('Tab');
    const field = page.getByRole('textbox', { name: 'Name of the new PDF' });
    await expect(field).toBeFocused();
    const bar = page.locator('[data-sticky-actions]');
    await expect
      .poll(async () => {
        const [input, sticky] = [(await field.boundingBox())!, (await bar.boundingBox())!];
        return input.y + input.height - sticky.y;
      })
      .toBeLessThanOrEqual(0);

    await page.goto('/tools/jpg-to-pdf/');
    await chooseFiles(page, ['photo-01.jpg', 'photo-05.jpg', 'photo-06.jpg'].map(fixturePath));
    await expect(page.getByRole('button', { name: 'Make a PDF with 3 pages' })).toBeEnabled();
    await page.getByRole('button', { name: 'Add more' }).focus();
    expectAllInSight(await tabStops(page), 17);

    await page.goto('/tools/pdf-to-jpg/');
    await choosePdfs(page, ['ten.pdf', 'three.pdf', 'signed.pdf'].map(pdfPath));
    await expect(page.getByRole('button', { name: 'Save 14 pages as JPG' })).toBeEnabled();
    await page.getByRole('button', { name: 'Add more' }).focus();
    expectAllInSight(await tabStops(page), 8);
  });

  test('nor in the code tools, with their options open and a mistake to fix', async ({ page }) => {
    await page.goto('/tools/qr-code-generator/');
    await waitForHydration(page, '#qr-link-url');
    await page.getByRole('radio', { name: 'Product code' }).click();
    await page.getByLabel('Product number (GTIN)').fill('9506000134352');
    await page.getByLabel('Your web address').fill('id.example.com');
    const tool = page.getByRole('region', { name: 'Tool' });
    await tool.locator('summary', { hasText: 'Colours and logo' }).click();
    await page.getByLabel('Squares', { exact: true }).fill('#fbbf24');
    await page.getByRole('radio', { name: 'Product code' }).focus();
    expectAllInSight(await tabStops(page), 14);

    await page.goto('/tools/barcode-generator/');
    await waitForHydration(page, '#barcode-text');
    await page.getByRole('radio', { name: 'GS1-128' }).click();
    await page.locator('#barcode-text').fill('(01)09506000134351');
    await expect(page.getByRole('button', { name: 'Change it to 2' })).toBeVisible();
    await tool.locator('summary', { hasText: 'Size' }).click();
    await page.locator('#barcode-bar').fill('0.6');
    await page.getByRole('radio', { name: 'GS1-128' }).focus();
    expectAllInSight(await tabStops(page), 14);
  });

  test('in the photo editor, none hides behind the preview that stays in view', async ({
    page,
  }) => {
    await page.goto('/tools/photo-editor/');
    await chooseFiles(page, [fixturePath('photo-01.jpg'), fixturePath('photo-05.jpg')]);
    await expect(page.getByText('2 images ready.').first()).toBeAttached();
    await page.getByRole('tab', { name: 'Light', exact: true }).click();
    await page.getByLabel('Brightness', { exact: true }).fill('20');

    // The preview stays at the top while the options under it scroll.
    const canvas = page.locator('[data-studio-canvas]');
    await expect(canvas).toHaveCSS('position', 'sticky');

    // From Undo, above the preview, through the tabs, sliders and images, by Tab alone.
    await page.getByRole('button', { name: 'Undo' }).focus();
    const stops = await tabStops(page);
    const names = stops.map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(['Reset Brightness', 'Reset adjustments']));
    // The open tab, the one stop in the tab list.
    expect(names.filter((name) => name.startsWith('Light'))).toHaveLength(1);
    expectAllInSight(stops, 12);
  });
});

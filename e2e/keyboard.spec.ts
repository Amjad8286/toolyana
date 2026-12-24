import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles, waitForWorkspace } from './helpers';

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
    const stops: { name: string; ring: boolean; hidden: boolean }[] = [];
    for (let i = 0; i < 100; i++) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || !el.closest('section[aria-label="Tool"]')) return null;
        const r = el.getBoundingClientRect();
        const header = document.querySelector('header')!.getBoundingClientRect();
        const bar = document.querySelector('[data-sticky-actions]');
        const barTop = bar && !bar.contains(el) ? bar.getBoundingClientRect().top : Infinity;
        const style = getComputedStyle(el);
        return {
          name: (el.getAttribute('aria-label') ?? el.textContent ?? el.id).trim().slice(0, 40),
          ring:
            (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 1) ||
            style.boxShadow !== 'none',
          // Entirely behind the header or the bar (WCAG 2.4.11).
          hidden: r.bottom <= header.bottom || r.top >= barTop,
        };
      });
      if (!stop) break;
      stops.push(stop);
    }
    expect(stops.length, 'controls reached').toBeGreaterThan(15);
    expect(
      stops.filter((s) => !s.ring).map((s) => s.name),
      'no focus ring',
    ).toEqual([]);
    expect(
      stops.filter((s) => s.hidden).map((s) => s.name),
      'hidden by a sticky bar',
    ).toEqual([]);
  });
});

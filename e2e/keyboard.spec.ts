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
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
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

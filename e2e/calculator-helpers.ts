import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** What the calculator tests share: finding things in the hub, the clipboard, and axe. */

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** The big figure at the top of a result card. */
export const headline = (page: Page, id: string) => page.locator(`#${id} > p`).first();
export const panel = (page: Page, slug: string) =>
  page.locator(`section[aria-labelledby="hub-${slug}"]`);
/** A calculator's link in the hub: the rail on wide screens, a chip on narrow ones. */
export const hubLink = (page: Page, name: RegExp) =>
  page.getByRole('navigation', { name: 'Calculators' }).getByRole('link', { name });

/**
 * A real paste over a field's text: copied from a text area with the keyboard, pasted the same
 * way. (A made-up paste event carries no text in Firefox.)
 */
export async function paste(page: Page, text: string, selector: string) {
  await page.evaluate((value) => {
    const area = document.createElement('textarea');
    area.id = 'e2e-clipboard';
    area.value = value;
    document.body.append(area);
  }, text);
  await page.locator('#e2e-clipboard').selectText();
  await page.keyboard.press('ControlOrMeta+C');
  await page.evaluate(() => document.getElementById('e2e-clipboard')?.remove());
  await page.locator(selector).selectText();
  await page.keyboard.press('ControlOrMeta+V');
}

/** The clipboard as a page sees it, recorded instead of written (no permission prompt). */
export async function recordClipboard(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => Object.assign(window, { copied: text }),
      },
    });
  });
}

/** Presses Copy link and returns what it wrote. */
export async function copyLink(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText('Link copied.')).toBeVisible();
  return page.evaluate(() => (window as unknown as { copied: string }).copied);
}

export async function problems(page: Page): Promise<string[]> {
  // Axe measures targets where they sit on screen, so a label scrolled under the sticky header
  // reads as covered. From the top of the page, the header covers nothing.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map(
    (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`,
  );
}

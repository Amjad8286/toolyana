import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { waitForHydration, watchRequests } from './helpers';

/**
 * The calculator suite. The hub switches in place and keeps what was typed; Back, Forward and
 * ?tool= links work. A copied link carries the inputs, and only when pressed. The GST worked
 * example, the money field, Reset, the phone's result bar, axe, and the privacy rule: typed
 * figures never leave the page.
 */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const GST = 'gst-calculator';
const PAY = '8th-pay-commission-salary-calculator';
const TIPS = 'no-tax-on-tips-overtime-calculator';

const ready = (page: Page) => waitForHydration(page, '#gst-amount');
const panel = (page: Page, slug: string) => page.locator(`section[aria-labelledby="hub-${slug}"]`);
/** A calculator's link in the hub: the rail on wide screens, a chip on narrow ones. */
const hubLink = (page: Page, name: RegExp) =>
  page.getByRole('navigation', { name: 'Calculators' }).getByRole('link', { name });
const rate = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });

/**
 * A real paste over a field's text: copied from a text area with the keyboard, pasted the same
 * way. (A made-up paste event carries no text in Firefox.)
 */
async function paste(page: Page, text: string, selector: string) {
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

async function problems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map(
    (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`,
  );
}

test('the hub switches in place and keeps what was typed in each calculator', async ({ page }) => {
  await page.goto('/calculators/');
  await ready(page);
  await page.evaluate(() => Object.assign(window, { samePage: true }));

  const amount = page.locator('#gst-amount');
  await amount.fill('4321');
  await expect(amount).toHaveValue('4,321');
  await expect(page.locator('#gst-result')).toContainText('₹5,098.78');

  await hubLink(page, /8th Pay Commission/).click();
  await expect(page).toHaveURL(new RegExp(`/calculators/\\?tool=${PAY}$`));
  await expect(page.locator(`#hub-${PAY}`)).toBeFocused();
  await expect(panel(page, GST)).toBeHidden();
  const basic = panel(page, PAY).getByLabel('Current basic pay (7th CPC)');
  await basic.fill('56100');

  await hubLink(page, /GST/).click();
  await expect(page).toHaveURL(new RegExp(`\\?tool=${GST}$`));
  await expect(amount).toHaveValue('4,321');
  await expect(page.locator('#gst-result')).toContainText('₹5,098.78');

  await hubLink(page, /8th Pay Commission/).click();
  await expect(basic).toHaveValue('56100');
  // Switched without loading a page.
  expect(await page.evaluate(() => 'samePage' in window)).toBe(true);
});

test('Back and Forward step through the calculators opened', async ({ page }) => {
  await page.goto('/calculators/');
  await ready(page);
  await hubLink(page, /8th Pay Commission/).click();
  await expect(page.locator(`#hub-${PAY}`)).toBeVisible();
  await hubLink(page, /tips and overtime/i).click();
  await expect(page.locator(`#hub-${TIPS}`)).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`\\?tool=${PAY}$`));
  await expect(page.locator(`#hub-${PAY}`)).toBeVisible();
  await expect(page.locator(`#hub-${TIPS}`)).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(/\/calculators\/$/);
  await expect(page.locator(`#hub-${GST}`)).toBeVisible();
  await page.goForward();
  await expect(page.locator(`#hub-${PAY}`)).toBeVisible();
  await expect(hubLink(page, /8th Pay Commission/)).toHaveAttribute('aria-current', 'page');
});

test('a ?tool= link opens that calculator; an unknown one opens the first', async ({ page }) => {
  await page.goto(`/calculators/?tool=${TIPS}`);
  await expect(page.locator(`#hub-${TIPS}`)).toBeVisible();
  await expect(hubLink(page, /tips and overtime/i)).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('html')).not.toHaveAttribute('data-hub-pending');
  await expect(page.locator('[data-hub-workspace]')).toHaveCSS('visibility', 'visible');

  await page.goto('/calculators/?tool=nope');
  await expect(page.locator(`#hub-${GST}`)).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-hub-pending');
});

test('before its code runs, a ?tool= link hides the calculator built in, for 4 s at most', async ({
  page,
}) => {
  // The hub's code never arrives: the page as built, with its styles and inline scripts only.
  await page.route(/\/_next\/static\/chunks\/.+\.js(\?|$)/, (route) => route.abort());
  await page.goto(`/calculators/?tool=${TIPS}`);
  const workspace = page.locator('[data-hub-workspace]');
  await expect(page.locator('html')).toHaveAttribute('data-hub-pending', '');
  await expect(workspace).toHaveCSS('visibility', 'hidden');
  await expect(workspace).toHaveCSS('visibility', 'visible', { timeout: 10_000 });
});

test('GST: removing 5% from ₹999 leaves ₹951.43, with a round-off of −₹0.01', async ({ page }) => {
  await page.goto('/tools/gst-calculator/');
  await ready(page);
  await page.getByRole('radio', { name: 'Remove GST' }).click();
  await page.locator('#gst-amount').fill('999');
  await rate(page, '5%').click();
  const result = page.locator('#gst-result');
  await expect(result).toContainText('Price before GST');
  await expect(result).toContainText('₹951.43');
  await expect(result).toContainText('₹23.79');
  await expect(result).toContainText('−₹0.01');
});

test('the rate chips work from the keyboard', async ({ page }) => {
  await page.goto('/tools/gst-calculator/');
  await ready(page);
  await rate(page, '18%').focus();
  await page.keyboard.press('ArrowRight');
  await expect(rate(page, '40%')).toBeChecked();
  await expect(rate(page, '40%')).toBeFocused();
  await expect(page.locator('#gst-result')).toContainText('₹14,000');
});

test('the price field groups digits as typed, keeps the caret, and cleans pasted amounts', async ({
  page,
}) => {
  await page.goto('/tools/gst-calculator/');
  await ready(page);
  const field = page.locator('#gst-amount');
  await field.fill('');
  await field.pressSequentially('1234567');
  await expect(field).toHaveValue('12,34,567');
  await expect(page.locator('#gst-amount-words')).toHaveText('12.34 lakh');

  // A digit typed between others: the commas move, the caret stays just after it.
  await field.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 1));
  await page.keyboard.type('9');
  await expect(field).toHaveValue('1,92,34,567');
  expect(await field.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(3);

  // Text as people paste it: currency and commas are dropped.
  await paste(page, 'Rs. 2,50,000.50', '#gst-amount');
  await expect(field).toHaveValue('2,50,000.50');

  // A paste with anything else in it is refused whole, and the field says why.
  await paste(page, 'about 5 lakh', '#gst-amount');
  await expect(page.getByText('Paste a plain amount, such as 12,00,000.')).toBeVisible();
  await expect(field).toHaveValue('2,50,000.50');
});

test('Reset goes back to the example, and Undo brings the figures back', async ({ page }) => {
  await page.goto('/tools/gst-calculator/');
  await ready(page);
  const field = page.locator('#gst-amount');
  await field.fill('4321');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(field).toHaveValue('10,000');
  await expect(page.locator('#gst-result')).toContainText('₹11,800');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(field).toHaveValue('4,321');
});

test('Copy link carries the inputs; the link fills them in, then leaves the address clean', async ({
  page,
}) => {
  // The clipboard as a page sees it, recorded instead of written (no permission prompt).
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => Object.assign(window, { copied: text }),
      },
    });
  });
  await page.goto('/tools/gst-calculator/');
  await ready(page);
  await page.getByRole('radio', { name: 'Remove GST' }).click();
  await page.locator('#gst-amount').fill('999');
  await rate(page, '5%').click();
  expect(page.url()).not.toContain('999');

  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText('Link copied.')).toBeVisible();
  const link = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(link).toMatch(/\/tools\/gst-calculator\/#c=gst&v=1&/);
  expect(new URL(link).search).toBe('');
  expect(page.url()).not.toContain('#');

  const other = await page.context().newPage();
  await other.goto(link);
  await ready(other);
  await expect(other.locator('#gst-amount')).toHaveValue('999');
  await expect(other.getByRole('radio', { name: 'Remove GST' })).toBeChecked();
  await expect(rate(other, '5%')).toBeChecked();
  await expect(other.locator('#gst-result')).toContainText('₹951.43');
  await expect(other).toHaveURL(/\/tools\/gst-calculator\/$/);
});

test('a damaged link keeps the example where it is spoilt, and says so', async ({ page }) => {
  await page.goto('/tools/gst-calculator/#c=gst&v=1&mode=remove&amount=12abc&rate=5');
  await ready(page);
  await expect(page.getByText(/couldn’t be used, so they show the example: price/)).toBeVisible();
  await expect(page.locator('#gst-amount')).toHaveValue('10,000');
  await expect(page.getByRole('radio', { name: 'Remove GST' })).toBeChecked();
  await expect(rate(page, '5%')).toBeChecked();
});

test('a link to a place on the page is left alone', async ({ page }) => {
  await page.goto('/tools/gst-calculator/#faq');
  await ready(page);
  await expect(page.locator('#gst-amount')).toHaveValue('10,000');
  await expect(page.getByText(/couldn’t be used/)).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe('#faq');
});

test('typed figures never leave the page or reach its address', async ({
  page,
  context,
  baseURL,
}) => {
  const figures = ['73914', '73,914'];
  const sent = watchRequests(context, new URL(baseURL!).origin, figures);
  await page.goto('/calculators/');
  await ready(page);
  await page.locator('#gst-amount').fill('');
  await page.locator('#gst-amount').pressSequentially('73914');
  await hubLink(page, /8th Pay Commission/).click();
  await panel(page, PAY).getByLabel('Current basic pay (7th CPC)').fill('73914');
  await hubLink(page, /tips and overtime/i).click();
  await panel(page, TIPS).locator('#magi').fill('73914');
  await hubLink(page, /GST/).click();
  // Long enough for anything the typing set off (prefetches, timers) to go out.
  await page.waitForTimeout(1500);

  for (const figure of figures) expect(decodeURIComponent(page.url())).not.toContain(figure);
  expect(sent).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a bar shows the answer while the result is below, and See details goes to it', async ({
    page,
  }) => {
    await page.goto('/tools/gst-calculator/');
    await ready(page);
    const bar = page.locator('[data-sticky-actions]').filter({ hasText: 'See details' });
    await expect(bar).toBeVisible();
    await expect(bar).toContainText('₹11,800');
    await page.locator('#gst-amount').fill('4321');
    await expect(bar).toContainText('₹5,098.78');
    await bar.getByRole('button', { name: 'See details' }).click();
    await expect(page.locator('#gst-result')).toBeFocused();
    await expect(page.locator('#gst-result')).toBeInViewport();
    await expect(bar).toBeHidden();
  });

  test('the chip row keeps the chosen calculator in view', async ({ page }) => {
    await page.goto(`/calculators/?tool=${TIPS}`);
    const chip = hubLink(page, /tips and overtime/i);
    await expect(chip).toHaveAttribute('aria-current', 'page');
    await expect(chip).toBeInViewport({ ratio: 1 });
  });
});

test.describe('at 320 px wide', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const path of ['/calculators/', '/tools/gst-calculator/']) {
    test(`${path} doesn't scroll sideways`, async ({ page }) => {
      await page.goto(path);
      await ready(page);
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test('axe finds no WCAG A or AA problem in the hub', async ({ page }) => {
      await page.goto('/calculators/');
      await ready(page);
      expect(await problems(page)).toEqual([]);
      await hubLink(page, /8th Pay Commission/).click();
      await expect(page.locator(`#hub-${PAY}`)).toBeVisible();
      expect(await problems(page)).toEqual([]);
    });

    test('axe finds no WCAG A or AA problem in the GST calculator, opened up', async ({ page }) => {
      await page.goto('/tools/gst-calculator/');
      await ready(page);
      await page.locator('summary', { hasText: 'More options' }).click();
      await page.locator('summary', { hasText: 'How we worked this out' }).click();
      await page.getByRole('button', { name: /Special rates/ }).click();
      expect(await problems(page)).toEqual([]);

      // An error, and the invoice lines.
      await page.getByLabel('Quantity').fill('0');
      await expect(page.getByText('Enter a quantity above 0.')).toBeVisible();
      expect(await problems(page)).toEqual([]);
      await page.getByLabel('Quantity').fill('1');
      await page.getByRole('checkbox', { name: /Several lines/ }).check();
      expect(await problems(page)).toEqual([]);
    });
  });
}

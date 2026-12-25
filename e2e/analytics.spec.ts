import { chromium, expect, test, type Page } from '@playwright/test';
import { waitForHydration } from './helpers';

/**
 * Analytics: Google Tag Manager loads on the live site only, and never while a calculator link is
 * in the address (its hash holds the figures typed, and page addresses go to analytics). For the
 * live site, a Chromium of its own sends toolyana.com to the test server; Google's script is
 * answered here with an empty one and anything else off the site is refused, so nothing reaches
 * Google.
 */
const PORT = 4174;
const LIVE = `http://toolyana.com:${PORT}`;
const CONTAINER = 'https://www.googletagmanager.com/gtm.js?id=GTM-PSNSKV7B';
const GST_LINK = '#c=gst&v=1&mode=remove&amount=999&rate=5';

type Tagged = Window & { dataLayer?: Record<string, unknown>[]; tagAddedAt?: string[] };

/** Runs `body` on a page of the "live" site, with the container's requests recorded. */
async function onLiveSite(body: (page: Page, requests: string[]) => Promise<void>) {
  const browser = await chromium.launch({
    args: ['--host-resolver-rules=MAP toolyana.com 127.0.0.1', '--disable-features=HttpsUpgrades'],
  });
  try {
    const context = await browser.newContext();
    const requests: string[] = [];
    await context.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith('https://www.googletagmanager.com/')) {
        requests.push(url);
        return route.fulfill({ contentType: 'text/javascript', body: '' });
      }
      return url.startsWith(`${LIVE}/`) ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    // Where the address stood when the container's script went into the page.
    await page.addInitScript(() => {
      const append = Node.prototype.appendChild;
      Node.prototype.appendChild = function <T extends Node>(this: Node, node: T): T {
        if (node instanceof HTMLScriptElement && node.src.includes('googletagmanager.com')) {
          const tagged = window as Tagged;
          tagged.tagAddedAt = [...(tagged.tagAddedAt ?? []), location.href];
        }
        return append.call(this, node) as T;
      };
    });
    await body(page, requests);
  } finally {
    await browser.close();
  }
}

test('off the live site, the container never loads', async ({ page }) => {
  const google: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('googletagmanager.com')) google.push(request.url());
  });
  await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
  await page.goto('/tools/gst-calculator/');
  await waitForHydration(page, '#gst-amount');
  await page.waitForTimeout(1000);
  expect(google).toEqual([]);
  expect(await page.evaluate(() => 'dataLayer' in window)).toBe(false);
});

test.describe('on the live site', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'Only Chromium can point a host name at the test server.',
  );

  test('the container loads once, after Google’s start event', async () => {
    await onLiveSite(async (page, requests) => {
      await page.goto(`${LIVE}/`);
      await expect.poll(() => requests).toEqual([CONTAINER]);
      const first = await page.evaluate(() => (window as Tagged).dataLayer?.[0]);
      expect(first).toMatchObject({ event: 'gtm.js', 'gtm.start': expect.any(Number) });

      // Pages opened from links inside the site keep the container already running.
      await page.locator('a[href="/calculators/"]').first().click();
      await expect(page).toHaveURL(`${LIVE}/calculators/`);
      await waitForHydration(page, '#gst-amount');
      await page.waitForTimeout(500);
      expect(requests).toEqual([CONTAINER]);
    });
  });

  test('a calculator link is read and cleared before the container loads', async () => {
    await onLiveSite(async (page, requests) => {
      await page.goto(`${LIVE}/tools/gst-calculator/${GST_LINK}`);
      await waitForHydration(page, '#gst-amount');
      await expect(page.locator('#gst-amount')).toHaveValue('999');
      await expect.poll(() => requests).toEqual([CONTAINER]);
      expect(await page.evaluate(() => (window as Tagged).tagAddedAt)).toEqual([
        `${LIVE}/tools/gst-calculator/`,
      ]);
    });
  });

  test('a link the page can’t read keeps the container away until the next page', async () => {
    await onLiveSite(async (page, requests) => {
      // A salary link opened on the GST page: nothing reads it, so it stays in the address.
      await page.goto(`${LIVE}/tools/gst-calculator/#c=salary&v=1&ctc=73914`);
      await waitForHydration(page, '#gst-amount');
      await page.waitForTimeout(1500);
      expect(requests).toEqual([]);

      await page.locator('a[href="/calculators/"]').first().click();
      await expect(page).toHaveURL(`${LIVE}/calculators/`);
      await expect.poll(() => requests).toEqual([CONTAINER]);
      expect(await page.evaluate(() => (window as Tagged).tagAddedAt)).toEqual([
        `${LIVE}/calculators/`,
      ]);
    });
  });
});

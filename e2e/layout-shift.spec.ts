import { expect, test } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles } from './helpers';

/**
 * Nothing on the page jumps while a batch runs. Chrome counts any shift more than half a second
 * after the last click or key towards CLS, for as long as the page is open, so the results must
 * keep their place when files finish and when the whole batch is done.
 */
// A phone (narrow, with touch, which makes the buttons their full 44px) and a laptop.
const SCREENS = {
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true },
  laptop: { viewport: { width: 1280, height: 720 }, hasTouch: false },
};

for (const [screen, use] of Object.entries(SCREENS)) {
  test.describe(`on a ${screen}`, () => {
    test.use(use);

    test('the results keep their place while a batch runs and when it finishes', async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'Only Chromium reports layout shifts.');
      await page.addInitScript(() => {
        const w = window as unknown as { shifts: { t: number; value: string; what: string[] }[] };
        w.shifts = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
            sources: { node?: Node; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[];
          })[]) {
            if (e.hadRecentInput) continue;
            w.shifts.push({
              t: e.startTime,
              value: e.value.toFixed(4),
              what: e.sources.map(
                (s) =>
                  `${(s.node?.textContent ?? '').trim().slice(0, 30)} y ${Math.round(s.previousRect.y)}→${Math.round(s.currentRect.y)}, h ${Math.round(s.previousRect.height)}→${Math.round(s.currentRect.height)}`,
              ),
            });
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto('/tools/photo-editor/');
      // A strong blur on 48 million pixels takes seconds, so the batch ends long after the click,
      // and that image comes first, so its card finishes in view.
      await chooseFiles(page, ['large.png', 'photo-01.jpg', 'photo-05.jpg'].map(fixturePath));
      await expect(page.getByText('3 images ready.').first()).toBeAttached();
      await page.getByRole('tab', { name: 'Detail', exact: true }).click();
      await page.getByRole('slider', { name: 'Blur', exact: true }).fill('30');
      const clicked = await page.evaluate(() => performance.now());
      await page.getByRole('button', { name: 'Apply edits to 3 images' }).click();
      await expect(page.getByRole('heading', { name: '3 images edited' })).toBeVisible({
        timeout: 60_000,
      });
      await page.waitForTimeout(500);

      const shifts = (
        await page.evaluate(
          () =>
            (window as unknown as { shifts: { t: number; value: string; what: string[] }[] })
              .shifts,
        )
      ).filter((s) => s.t > clicked);
      const total = shifts.reduce((sum, s) => sum + Number(s.value), 0);
      // The budget is 0.1 for the whole visit. The side panel keeps its place for the Continue
      // with buttons while the batch runs; the cards' buttons still move a few pixels when it
      // ends (about 0.004 on a laptop), which this allows.
      expect(total, JSON.stringify(shifts, null, 1)).toBeLessThan(0.02);
    });
  });
}

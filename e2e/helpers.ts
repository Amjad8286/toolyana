import type { Page } from '@playwright/test';

/**
 * Waits until React has hydrated the workspace and run its effects, so its click handlers and
 * window listeners (drop, paste) exist. Before that, a synthetic event would be lost. It looks
 * for React's own markers on the "Choose images" button, then lets two frames pass.
 */
export async function waitForWorkspace(page: Page) {
  await page.waitForFunction(() => {
    const button = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Choose images'),
    );
    return !!button && Object.keys(button).some((key) => key.startsWith('__reactProps'));
  });
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

/** Adds files through the "Choose images" picker, as a visitor would. */
export async function chooseFiles(page: Page, files: readonly string[]) {
  await waitForWorkspace(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose images' }).click();
  await (await chooser).setFiles([...files]);
}

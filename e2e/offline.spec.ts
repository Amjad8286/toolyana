import { expect, test } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles } from './helpers';

/**
 * The image code loads only when the first image is added, so a connection lost before then
 * means it can't. The page says so, in words that say what to do, and once the connection is
 * back it recovers with its workers, rather than carrying on without them.
 */
test('a connection lost before the first image is said plainly, and the tool recovers', async ({
  page,
  context,
}) => {
  await page.goto('/tools/image-resizer/');
  await context.setOffline(true);
  await chooseFiles(page, [fixturePath('photo-01.jpg')]);

  const card = page.getByRole('list', { name: 'Images' }).getByRole('listitem');
  await expect(card).toContainText(
    'Part of this tool didn’t load. Check your connection, then try again.',
  );
  const alert = page.getByText(
    '1 image couldn’t be opened because part of this tool didn’t load. Check your connection, then try again.',
  );
  await expect(alert).toBeVisible();

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(card).toContainText('1,600 × 1,200');
  await expect(alert).toBeHidden();

  await page.getByLabel('Width', { exact: true }).fill('300');
  await page.getByRole('button', { name: 'Resize 1 image' }).click();
  await expect(page.getByRole('heading', { name: '1 image resized' })).toBeVisible();
  expect(page.workers().map((worker) => worker.url())).toContainEqual(
    expect.stringContaining('/_next/static/'),
  );
});

import { expect, test, type Page } from '@playwright/test';
import { copyLink, headline, panel, problems, recordClipboard } from './calculator-helpers';
import { waitForHydration } from './helpers';

/**
 * The US calculators for the 2026 tax season: car loan interest, the senior deduction and Trump
 * Accounts. Their worked examples, what stops a claim, copied links, the links between them and
 * the tips calculator, 320 px, and axe with everything opened. Their maths has its own unit tests.
 */
const CAR = 'car-loan-interest-deduction-calculator';
const SENIOR = 'senior-deduction-calculator';
const TRUMP = 'trump-account-calculator';
const TIPS = 'no-tax-on-tips-overtime-calculator';

const carReady = (page: Page) => waitForHydration(page, '#car-magi');
const seniorReady = (page: Page) => waitForHydration(page, '#senior-magi');
const trumpReady = (page: Page) => waitForHydration(page, '#trump-rate');
const year = (page: Page, value: string) => page.getByRole('radio', { name: value, exact: true });

test('car loan: the worked example, year by year, then the phase-out', async ({ page }) => {
  await page.goto(`/tools/${CAR}/`);
  await carReady(page);
  const result = page.locator('#car-result');
  await expect(headline(page, 'car-result')).toHaveText('$532.44');
  await expect(result).toContainText('Monthly payment $681.96');
  await expect(result.getByRole('row', { name: /^2027/ })).toContainText('$2,256.54');
  await expect(result.getByRole('row', { name: /In all/ })).toContainText('$1,431.06');
  await expect(result).toContainText('The $2,596.33 of interest you pay after that');

  // The IRS example: $7,000 of interest at $124,200 is cut by 25 steps of $200.
  await page.getByRole('radio', { name: 'My lender’s statement' }).click();
  await page.locator('#car-interest').fill('7000');
  await page.locator('#car-magi').fill('124200');
  await expect(result).toContainText('Deduction $2,000');
  await expect(result).toContainText('$5,000 lost to the income phase-out');
  await expect(headline(page, 'car-result')).toHaveText('$480');
});

test('car loan: part that doesn’t count, a year with no payments, and a used car', async ({
  page,
}) => {
  await page.goto(`/tools/${CAR}/`);
  await carReady(page);
  const result = page.locator('#car-result');
  await page.locator('#car-excluded').fill('4000');
  await expect(result).toContainText('$36,000 of $40,000');
  await expect(result).toContainText('So 90% of every interest payment counts.');
  await expect(result).toContainText('Deduction $2,178.15');

  // From a statement, the split needs the loan's size too.
  await page.getByRole('radio', { name: 'My lender’s statement' }).click();
  await page.locator('#car-interest').fill('1000');
  await page.locator('#car-amount').fill('');
  await expect(page.getByText('Enter the amount financed, so we can split the')).toBeVisible();
  await page.locator('#car-amount').fill('20000');
  await expect(result).toContainText('Deduction $800');

  await page.getByRole('radio', { name: 'My loan', exact: true }).click();
  await year(page, '2025').click();
  await expect(result).toContainText('Your first payment is in February 2026');
  await expect(headline(page, 'car-result')).toHaveText('$0');

  await year(page, '2026').click();
  await page.getByRole('checkbox', { name: /The vehicle was new/ }).uncheck();
  await expect(result).toContainText('You can’t deduct this interest: the vehicle has to be new');
});

test('car loan: a copied link carries the inputs', async ({ page }) => {
  await recordClipboard(page);
  await page.goto(`/tools/${CAR}/`);
  await carReady(page);
  await page.locator('#car-status').selectOption('mfj');
  await page.locator('#car-amount').fill('52350');
  await page.locator('#car-first-month').selectOption('11');
  const link = await copyLink(page);
  expect(link).toMatch(new RegExp(`/tools/${CAR}/#c=car&v=1&`));
  expect(new URL(link).search).toBe('');

  const other = await page.context().newPage();
  await other.goto(link);
  await carReady(other);
  await expect(other.locator('#car-amount')).toHaveValue('52,350');
  await expect(other.locator('#car-status')).toHaveValue('mfj');
  await expect(other.locator('#car-first-month')).toHaveValue('11');
  await expect(other).toHaveURL(new RegExp(`/tools/${CAR}/$`));
});

test('senior deduction: a couple, one person at $95,000, and a January 1 birthday', async ({
  page,
}) => {
  await page.goto(`/tools/${SENIOR}/`);
  await seniorReady(page);
  const result = page.locator('#senior-result');
  await expect(headline(page, 'senior-result')).toHaveText('$12,000');
  await expect(result).toContainText('Estimated federal tax saved $1,440');
  await expect(result).toContainText('Off your income: $47,500');

  await page.locator('#senior-status').selectOption('single');
  await expect(page.locator('#senior-spouse-born')).toHaveCount(0);
  await page.locator('#senior-magi').fill('95000');
  await expect(headline(page, 'senior-result')).toHaveText('$4,800');
  await expect(result).toContainText('Your MAGI is $20,000 over $75,000.');
  const own = page.getByRole('row', { name: /^\$95,000 You/ });
  await expect(own).toContainText('$4,800');
  await expect(own).toContainText('$1,056');

  // Born in the cut-off year: only January 1 counts, so the question appears.
  await page.locator('#senior-you-born').fill('1962');
  await expect(result).toContainText('You turn 65 in 2027, so 2027 is the first year');
  await expect(headline(page, 'senior-result')).toHaveText('$0');
  await page.getByRole('checkbox', { name: /born on January 1, 1962/ }).check();
  await expect(headline(page, 'senior-result')).toHaveText('$4,800');

  await page.locator('#senior-you-born').fill('1970');
  await expect(result).toContainText('You turn 65 in 2035. The deduction ends with 2028.');
  await expect(page.getByRole('checkbox', { name: /born on January 1/ })).toHaveCount(0);
});

test('senior deduction: a separate return and a missing number stop the claim', async ({
  page,
}) => {
  await page.goto(`/tools/${SENIOR}/`);
  await seniorReady(page);
  const result = page.locator('#senior-result');
  await page.getByRole('checkbox', { name: /My spouse’s Social Security number/ }).uncheck();
  await expect(headline(page, 'senior-result')).toHaveText('$6,000');
  await expect(result).toContainText('only one $6,000 counts');

  await page.locator('#senior-status').selectOption('mfs');
  await expect(result).toContainText(
    'You can’t claim it: married people have to file a joint return.',
  );
  await expect(headline(page, 'senior-result')).toHaveText('$0');
});

test('senior deduction: a copied link carries the inputs', async ({ page }) => {
  await recordClipboard(page);
  await page.goto(`/tools/${SENIOR}/`);
  await seniorReady(page);
  await year(page, '2027').click();
  await page.locator('#senior-you-born').fill('1955');
  await page.locator('#senior-magi').fill('162000');
  const link = await copyLink(page);
  expect(link).toMatch(new RegExp(`/tools/${SENIOR}/#c=senior&v=1&`));

  const other = await page.context().newPage();
  await other.goto(link);
  await seniorReady(other);
  await expect(other.locator('#senior-you-born')).toHaveValue('1955');
  await expect(other.locator('#senior-magi')).toHaveValue('162,000');
  await expect(year(other, '2027')).toBeChecked();
  await expect(other).toHaveURL(new RegExp(`/tools/${SENIOR}/$`));
});

test('Trump Account: the example, the limits, and a teenager with one year left', async ({
  page,
}) => {
  await page.goto(`/tools/${TRUMP}/`);
  await trumpReady(page);
  const result = page.locator('#trump-result');
  await expect(headline(page, 'trump-result')).toHaveText('$39,960');
  await expect(result).toContainText('About $26,262 in today’s money');
  await expect(result).toContainText('Projection');
  const at60 = page.getByRole('row', { name: /^Age 60/ });
  await expect(at60).toContainText('$733,048');
  await expect(at60).toContainText('$3.21M');

  await page.locator('#trump-employer').fill('4000');
  await expect(page.getByText('An employer can put in up to $2,500 a year')).toBeVisible();
  await page.locator('#trump-employer').fill('2000');
  await page.locator('#trump-family').fill('4000');
  await expect(page.getByText('can’t be more than $5,000 a year together')).toBeVisible();
  await expect(result).toContainText('Fix the highlighted field');
  await page.locator('#trump-family').fill('3000');
  await expect(result).toContainText('$85,000 has gone in over 17 years');

  // Born in 2009: 2026 is the only year left, and there is no $1,000.
  await page.locator('#trump-born').selectOption('2009');
  await expect(page.locator('#trump-first')).toHaveValue('2026');
  await expect(page.locator('#trump-first option')).toHaveCount(1);
  await expect(page.getByText('is only for children born from 2025 to 2028')).toBeVisible();
  await expect(page.locator('#trump-pilot')).toHaveCount(0);
  await expect(headline(page, 'trump-result')).toHaveText('$5,000');
  await expect(result).toContainText('$5,000 has gone in over 1 year.');
});

test('Trump Account: a copied link carries the inputs', async ({ page }) => {
  await recordClipboard(page);
  await page.goto(`/tools/${TRUMP}/`);
  await trumpReady(page);
  await page.locator('#trump-born').selectOption('2020');
  await page.locator('#trump-first').selectOption('2030');
  await page.locator('#trump-rate').fill('6.5');
  const link = await copyLink(page);
  expect(link).toMatch(new RegExp(`/tools/${TRUMP}/#c=trump&v=1&`));

  const other = await page.context().newPage();
  await other.goto(link);
  await trumpReady(other);
  await expect(other.locator('#trump-born')).toHaveValue('2020');
  await expect(other.locator('#trump-first')).toHaveValue('2030');
  await expect(other.locator('#trump-rate')).toHaveValue('6.5');
  await expect(other).toHaveURL(new RegExp(`/tools/${TRUMP}/$`));
});

test('the tips calculator and the two deduction pages link to each other', async ({ page }) => {
  await page.goto(`/tools/${TIPS}/`);
  await waitForHydration(page, '#tips-magi');
  await page.locator('summary', { hasText: 'Other deductions on the same form' }).click();
  await page.getByRole('link', { name: 'car loan interest calculator' }).click();
  await expect(page).toHaveURL(new RegExp(`/tools/${CAR}/$`));
  await carReady(page);
  await page
    .locator('#car-result')
    .getByRole('link', { name: /tips and\s+overtime/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/tools/${TIPS}/$`));

  // In the hub, the same link switches in place.
  await page.goto(`/calculators/?tool=${SENIOR}`);
  await seniorReady(page);
  await page.locator('#senior-magi').fill('81000');
  await page
    .locator('#senior-result')
    .getByRole('link', { name: /tips and/ })
    .click();
  await expect(page.locator(`#hub-${TIPS}`)).toBeFocused();
  await expect(panel(page, SENIOR)).toBeHidden();
  await page.goBack();
  await expect(page.locator('#senior-magi')).toHaveValue('81,000');
});

const PAGES: [string, (page: Page) => Promise<void>][] = [
  [CAR, carReady],
  [SENIOR, seniorReady],
  [TRUMP, trumpReady],
];

test.describe('at 320 px wide', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  for (const [slug, isReady] of PAGES) {
    test(`/tools/${slug}/ doesn't scroll sideways`, async ({ page }) => {
      await page.goto(`/tools/${slug}/`);
      await isReady(page);
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over).toBeLessThanOrEqual(0);
    });
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test('axe finds no WCAG A or AA problem in the car loan calculator, opened up', async ({
      page,
    }) => {
      await page.goto(`/tools/${CAR}/`);
      await carReady(page);
      await page.locator('summary', { hasText: 'More options' }).click();
      await page.locator('summary', { hasText: 'How we worked this out' }).click();
      await page.locator('#car-excluded').fill('4000');
      await page.locator('#car-magi').fill('130000');
      await year(page, '2028').click();
      await expect(page.locator('#car-result')).toContainText('lost to the income phase-out');
      expect(await problems(page)).toEqual([]);

      // An error, then a claim that can't be made, from a statement.
      await page.locator('#car-rate').fill('90');
      await expect(page.getByText('Enter a rate from 0% to 40%.')).toBeVisible();
      expect(await problems(page)).toEqual([]);
      await page.getByRole('radio', { name: 'My lender’s statement' }).click();
      await page.locator('#car-interest').fill('900');
      await page.getByRole('checkbox', { name: /Final assembly/ }).uncheck();
      await expect(page.locator('#car-result')).toContainText('Not claimable');
      expect(await problems(page)).toEqual([]);
    });

    test('axe finds no WCAG A or AA problem in the senior calculator, opened up', async ({
      page,
    }) => {
      await page.goto(`/tools/${SENIOR}/`);
      await seniorReady(page);
      await page.locator('summary', { hasText: 'More options' }).click();
      await page.locator('summary', { hasText: 'How we worked this out' }).click();
      await page.locator('#senior-spouse-born').fill('1964');
      await page.locator('#senior-magi').fill('180000');
      await year(page, '2028').click();
      await expect(page.getByRole('checkbox', { name: /January 1, 1964/ })).toBeVisible();
      await expect(page.locator('#senior-result')).toContainText('Left after the income limit');
      expect(await problems(page)).toEqual([]);
      await page.locator('#senior-you-born').fill('1850');
      await expect(page.getByText('Enter a year from 1900 to 2028.')).toBeVisible();
      expect(await problems(page)).toEqual([]);
    });

    test('axe finds no WCAG A or AA problem in the Trump Account calculator, opened up', async ({
      page,
    }) => {
      await page.goto(`/tools/${TRUMP}/`);
      await trumpReady(page);
      await page.locator('summary', { hasText: 'More options' }).click();
      await page.locator('summary', { hasText: 'How we worked this out' }).click();
      await page.locator('#trump-gift').fill('250');
      await page.locator('#trump-employer').fill('1000');
      expect(await problems(page)).toEqual([]);
      await page.locator('#trump-family').fill('4500');
      await expect(page.getByText('can’t be more than $5,000 a year together')).toBeVisible();
      expect(await problems(page)).toEqual([]);
    });
  });
}

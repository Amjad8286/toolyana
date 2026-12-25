import { expect, test, type Page } from '@playwright/test';
import {
  copyLink,
  headline,
  hubLink,
  panel,
  problems,
  recordClipboard,
} from './calculator-helpers';
import { waitForHydration } from './helpers';

/**
 * The India income tax and gratuity calculators: their worked examples, what closed sections
 * hide, copied links, the links between them and the salary calculator, 320 px, and axe with
 * everything opened. Their maths has its own unit tests.
 */
const TAX = 'income-tax-calculator-india';
const GRATUITY = 'gratuity-calculator';
const SALARY = 'in-hand-salary-calculator';

const taxReady = (page: Page) => waitForHydration(page, '#tax-salary');
const gratuityReady = (page: Page) => waitForHydration(page, '#grat-basic');
/** A closed section of the calculator: the page's questions below are `summary`s too. */
const section = (page: Page, title: string) =>
  page.locator('[data-calculator] summary', { hasText: title });
const open = (page: Page, title: string) => section(page, title).click();
/** A line of the gratuity result: its label, then its amount. */
const line = (page: Page, label: string) =>
  page.locator('#grat-result dl > div', { hasText: label }).locator('dd');
const choose = (page: Page, name: string) => page.getByRole('radio', { name, exact: true }).click();

test('income tax: the worked example in both regimes, then one where the old regime wins', async ({
  page,
}) => {
  await page.goto(`/tools/${TAX}/`);
  await taxReady(page);
  const result = page.locator('#tax-result');
  await expect(headline(page, 'tax-result')).toHaveText('₹1,05,300');
  await expect(result).toContainText('New regime · ₹2,800 still to pay');
  await expect(result.getByRole('row', { name: /^Income tax/ })).toContainText('₹2,73,000');
  await expect(result.getByRole('columnheader', { name: 'Lower New regime' })).toBeVisible();
  await choose(page, 'Old regime');
  await expect(headline(page, 'tax-result')).toHaveText('₹2,73,000');
  await expect(result).toContainText('The new regime would be ₹1,67,700 less.');
  await choose(page, 'Lower tax');

  await page.locator('#tax-salary').fill('1800000');
  await page.locator('#tax-other').fill('40000');
  await page.locator('#tax-paid').fill('');
  await open(page, 'Deductions');
  for (const [id, amount] of [
    ['exempt-pay', '240000'],
    ['investments', '150000'],
    ['health-self', '25000'],
    ['health-parents', '60000'],
    ['own-nps', '50000'],
    ['home-loan', '200000'],
    ['interest', '10000'],
    ['professional', '2500'],
    ['other-off', '30000'],
  ])
    await page.locator(`#tax-${id}`).fill(amount!);
  await page.locator('#tax-parents-senior').check();
  await expect(headline(page, 'tax-result')).toHaveText('₹1,27,140');
  await expect(result.getByRole('columnheader', { name: 'Lower Old regime' })).toBeVisible();
  await expect(result).toContainText('unless you choose the old one in a return filed by');
  await expect(
    page.getByRole('heading', { name: 'Slab by slab, old regime', exact: true }),
  ).toBeVisible();
});

test('income tax: a small gain over ₹12 lakh, a loss from rent, and freelance receipts', async ({
  page,
}) => {
  await page.goto(`/tools/${TAX}/`);
  await taxReady(page);
  const result = page.locator('#tax-result');
  await page.locator('#tax-salary').fill('1260000');
  await page.locator('#tax-other').fill('');
  await page.locator('#tax-paid').fill('');
  await expect(headline(page, 'tax-result')).toHaveText('₹0');
  await open(page, 'Capital gains');
  await page.locator('#tax-listed-long').fill('50000');
  await expect(headline(page, 'tax-result')).toHaveText('₹36,400');
  await expect(result).toContainText('Your gains take your total income over ₹12,00,000');
  await page.locator('#tax-listed-long').fill('');

  await page.locator('#tax-salary').fill('2000000');
  await open(page, 'Rent from property');
  await page.locator('#tax-rent').fill('200000');
  await page.locator('#tax-rent-loan').fill('400000');
  await expect(result).toContainText('The new regime doesn’t count your ₹2,60,000 loss from rent');
  await expect(headline(page, 'tax-result')).toHaveText('₹1,92,400');

  // An error in a closed section shows on its summary.
  await open(page, 'Freelance or business income');
  await page.locator('#tax-work').selectOption('profession');
  await page.locator('#tax-receipts-bank').fill('8000000');
  await expect(page.getByText('This scheme stops at ₹75 lakh of receipts.')).toBeVisible();
  await open(page, 'Freelance or business income');
  await expect(section(page, 'Freelance')).toContainText('Needs fixing');
  await expect(result).toContainText('Fix the highlighted field');
});

test('income tax: a copied link carries the inputs', async ({ page }) => {
  await recordClipboard(page);
  await page.goto(`/tools/${TAX}/`);
  await taxReady(page);
  await page.locator('#tax-salary').fill('1845000');
  await choose(page, '60 to 79');
  await open(page, 'Capital gains');
  await page.locator('#tax-other-long').fill('310000');
  const link = await copyLink(page);
  expect(link).toMatch(new RegExp(`/tools/${TAX}/#c=tax&v=1&`));
  expect(new URL(link).search).toBe('');

  const other = await page.context().newPage();
  await other.goto(link);
  await taxReady(other);
  await expect(other.locator('#tax-salary')).toHaveValue('18,45,000');
  await expect(other.locator('#tax-other-long')).toHaveValue('3,10,000');
  await expect(other.getByRole('radio', { name: '60 to 79' })).toBeChecked();
  await expect(section(other, 'Capital gains')).toContainText('1 changed');
  await expect(other).toHaveURL(new RegExp(`/tools/${TAX}/$`));
});

test('gratuity: the worked example, the half-pay rule and the ₹20 lakh limit', async ({ page }) => {
  await page.goto(`/tools/${GRATUITY}/`);
  await gratuityReady(page);
  const result = page.locator('#grat-result');
  await expect(headline(page, 'grat-result')).toHaveText('₹2,30,769');
  await expect(result).toContainText('All of it tax-free');
  await expect(page.getByRole('row', { name: /^8 years \(this service\)/ })).toContainText(
    '₹2,30,769',
  );

  await page.locator('#grat-basic').fill('30000');
  await page.locator('#grat-total').fill('80000');
  await expect(headline(page, 'grat-result')).toHaveText('₹1,84,615');
  await expect(result).toContainText('Half of all pay, as basic and DA are only ₹30,000');

  await page.locator('#grat-total').fill('');
  await page.locator('#grat-basic').fill('200000');
  await page.locator('#grat-years').fill('20');
  await page.locator('#grat-months').fill('5');
  await expect(headline(page, 'grat-result')).toHaveText('₹20,00,000');
  await expect(line(page, 'Above the ₹20 lakh limit')).toHaveText('−₹3,07,692');
  await open(page, 'More options');
  await page.locator('#grat-offered').fill('2307692');
  await expect(line(page, 'Taxable')).toHaveText('₹3,07,692');
  await page.locator('#grat-offered').fill('1900000');
  await expect(result).toContainText('The employer pays ₹1,00,000 less than the law requires.');
});

test('gratuity: under five years, a fixed term, a death, and an employer outside the law', async ({
  page,
}) => {
  await page.goto(`/tools/${GRATUITY}/`);
  await gratuityReady(page);
  const result = page.locator('#grat-result');
  await page.locator('#grat-years').fill('4');
  await expect(headline(page, 'grat-result')).toHaveText('₹0');
  await expect(result).toContainText('With 240 days worked in the last 12 months');
  await expect(result).toContainText('That would be ₹1,44,231.');

  await choose(page, 'Fixed term');
  await page.locator('#grat-years').fill('2');
  await page.locator('#grat-months').fill('4');
  await expect(headline(page, 'grat-result')).toHaveText('₹57,692');
  await expect(result).toContainText('Read as counting every month, that gives ₹67,308.');

  await choose(page, 'Death');
  await page.locator('#grat-years').fill('10');
  await page.locator('#grat-months').fill('3');
  await expect(headline(page, 'grat-result')).toHaveText('₹2,95,673');
  await expect(result).toContainText('to the nominee, or to the heirs if there is none');

  await choose(page, 'Leaving');
  await page.locator('#grat-years').fill('7');
  await page.getByRole('checkbox', { name: /10 or more employees/ }).uncheck();
  await expect(headline(page, 'grat-result')).toHaveText('₹0');
  await expect(page.getByLabel('Average monthly basic pay and DA')).toHaveValue('50,000');
  await expect(page.locator('#grat-total')).toHaveCount(0);
  await page.locator('#grat-offered').fill('500000');
  await expect(headline(page, 'grat-result')).toHaveText('₹5,00,000');
  await expect(line(page, 'The least of these')).toHaveText('₹1,75,000');
  await expect(line(page, 'Taxable')).toHaveText('₹3,25,000');
  await result.getByRole('link', { name: 'income tax calculator' }).click();
  await expect(page).toHaveURL(new RegExp(`/tools/${TAX}/$`));
});

test('gratuity: a copied link carries the inputs', async ({ page }) => {
  await recordClipboard(page);
  await page.goto(`/tools/${GRATUITY}/`);
  await gratuityReady(page);
  await page.locator('#grat-basic').fill('64250.75');
  await page.locator('#grat-years').fill('11');
  await choose(page, 'Disability');
  const link = await copyLink(page);
  expect(link).toMatch(new RegExp(`/tools/${GRATUITY}/#c=gratuity&v=1&`));

  const other = await page.context().newPage();
  await other.goto(link);
  await gratuityReady(other);
  await expect(other.locator('#grat-basic')).toHaveValue('64,250.75');
  await expect(other.locator('#grat-years')).toHaveValue('11');
  await expect(other.getByRole('radio', { name: 'Disability' })).toBeChecked();
  await expect(other).toHaveURL(new RegExp(`/tools/${GRATUITY}/$`));
});

test('the salary calculator links to both, on their pages and inside the hub', async ({ page }) => {
  const working = 'How we worked this out';
  await page.goto(`/tools/${SALARY}/`);
  await waitForHydration(page, '#sal-ctc');
  await open(page, working);
  await page.getByRole('link', { name: 'gratuity calculator', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/tools/${GRATUITY}/$`));

  await page.goto(`/calculators/?tool=${SALARY}`);
  await waitForHydration(page, '#sal-ctc');
  await page.locator('#sal-ctc').fill('1450000');
  const salary = panel(page, SALARY);
  await salary.locator('summary', { hasText: working }).click();
  await salary.getByRole('link', { name: 'income tax calculator', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/calculators/\\?tool=${TAX}$`));
  await expect(page.locator(`#hub-${TAX}`)).toBeFocused();
  await expect(salary).toBeHidden();
  await hubLink(page, /in-hand salary/i).click();
  await expect(page.locator('#sal-ctc')).toHaveValue('14,50,000');
});

const PAGES: [string, (page: Page) => Promise<void>][] = [
  [TAX, taxReady],
  [GRATUITY, gratuityReady],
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

    test('axe finds no WCAG A or AA problem in the income tax calculator, opened up', async ({
      page,
    }) => {
      await page.goto(`/tools/${TAX}/`);
      await taxReady(page);
      for (const title of [
        'Deductions',
        'Rent from property',
        'Freelance or business income',
        'Capital gains',
        'How we worked this out',
      ])
        await open(page, title);
      await page.locator('#tax-rent').fill('200000');
      await page.locator('#tax-rent-loan').fill('400000');
      await page.locator('#tax-listed-short').fill('30000');
      await page.locator('#tax-listed-long').fill('250000');
      await page.locator('#tax-work').selectOption('business');
      await page.locator('#tax-receipts-bank').fill('4000000');
      await expect(page.locator('#tax-result')).toContainText('Tax on gains');
      expect(await problems(page)).toEqual([]);

      await page.locator('#tax-receipts-bank').fill('40000000');
      await expect(page.getByText('This scheme stops at ₹3 crore of receipts.')).toBeVisible();
      expect(await problems(page)).toEqual([]);
    });

    test('axe finds no WCAG A or AA problem in the gratuity calculator, opened up', async ({
      page,
    }) => {
      await page.goto(`/tools/${GRATUITY}/`);
      await gratuityReady(page);
      await open(page, 'More options');
      await open(page, 'How we worked this out');
      await page.locator('#grat-offered').fill('100000');
      await expect(page.locator('#grat-result')).toContainText('less than the law requires');
      expect(await problems(page)).toEqual([]);

      await page.getByRole('checkbox', { name: /10 or more employees/ }).uncheck();
      await page.locator('#grat-earlier').fill('1950000');
      await expect(page.locator('#grat-result')).toContainText('Lifetime limit');
      expect(await problems(page)).toEqual([]);

      await page.locator('#grat-months').fill('14');
      await expect(page.getByText('Enter 0 to 11 months.')).toBeVisible();
      expect(await problems(page)).toEqual([]);
    });
  });
}

import { expect, test, type Page } from '@playwright/test';
import {
  copyLink,
  headline,
  hubLink,
  panel,
  paste,
  problems,
  recordClipboard,
} from './calculator-helpers';
import { expectAtBottom, waitForHydration, watchRequests } from './helpers';

/**
 * The calculator suite. The hub switches in place and keeps what was typed; Back, Forward and
 * ?tool= links work. A copied link carries the inputs, and only when pressed. The GST worked
 * example, the money field, Reset, the phone's result bar, axe, and the privacy rule: typed
 * figures never leave the page.
 */
const GST = 'gst-calculator';
const PAY = '8th-pay-commission-salary-calculator';
const TIPS = 'no-tax-on-tips-overtime-calculator';
const CAR = 'car-loan-interest-deduction-calculator';
const SENIOR = 'senior-deduction-calculator';
const TRUMP = 'trump-account-calculator';
const SALARY = 'in-hand-salary-calculator';
const TAX = 'income-tax-calculator-india';
const GRATUITY = 'gratuity-calculator';
const LLM = 'llm-token-cost-calculator';
const ROOF = 'roof-pitch-calculator';

const ready = (page: Page) => waitForHydration(page, '#gst-amount');
const salaryReady = (page: Page) => waitForHydration(page, '#sal-ctc');
const tipsReady = (page: Page) => waitForHydration(page, '#tips-magi');
const payReady = (page: Page) => waitForHydration(page, '#pay-factor');
const llmReady = (page: Page) => waitForHydration(page, '#llm-model');
const roofReady = (page: Page) => waitForHydration(page, '#roof-pitch');
/** A count in the token counter: the figure under its label. */
const stat = (page: Page, label: string) =>
  page.locator('dt', { hasText: label }).locator('xpath=following-sibling::dd[1]');
const rate = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });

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
  await panel(page, PAY).locator('#pay-cell').selectOption('0');
  const basic = panel(page, PAY).locator('#pay-basic');
  await basic.fill('56100');
  await expect(page.locator('#pay-result')).toContainText('₹1,44,177');

  await hubLink(page, /GST/).click();
  await expect(page).toHaveURL(new RegExp(`\\?tool=${GST}$`));
  await expect(amount).toHaveValue('4,321');
  await expect(page.locator('#gst-result')).toContainText('₹5,098.78');

  await hubLink(page, /8th Pay Commission/).click();
  await expect(basic).toHaveValue('56,100');
  await expect(page.locator('#pay-result')).toContainText('₹1,44,177');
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
  await panel(page, PAY).locator('#pay-cell').selectOption('0');
  await panel(page, PAY).locator('#pay-basic').fill('73914');
  await panel(page, PAY).getByRole('radio', { name: 'A pensioner' }).click();
  await panel(page, PAY).locator('#pay-pension').fill('73914');
  await hubLink(page, /tips and overtime/i).click();
  await panel(page, TIPS).locator('#tips-magi').fill('73914');
  await panel(page, TIPS).locator('#tips-tips').fill('73914');
  await hubLink(page, /car loan interest/i).click();
  await panel(page, CAR).locator('#car-magi').fill('73914');
  await panel(page, CAR).locator('#car-amount').fill('73914');
  await hubLink(page, /senior deduction/i).click();
  await panel(page, SENIOR).locator('#senior-magi').fill('73914');
  await hubLink(page, /trump account/i).click();
  await panel(page, TRUMP).locator('summary', { hasText: 'More options' }).click();
  await panel(page, TRUMP).locator('#trump-gift').fill('73914');
  await hubLink(page, /in-hand salary/i).click();
  await page.locator('#sal-ctc').fill('');
  await page.locator('#sal-ctc').pressSequentially('73914');
  await page.getByRole('radio', { name: 'Old regime' }).click();
  await page.locator('#sal-rent').fill('73914');
  await hubLink(page, /income tax/i).click();
  await panel(page, TAX).locator('#tax-salary').fill('73914');
  await panel(page, TAX).locator('summary', { hasText: 'Capital gains' }).click();
  await panel(page, TAX).locator('#tax-listed-long').fill('73914');
  await hubLink(page, /gratuity/i).click();
  await panel(page, GRATUITY).locator('#grat-basic').fill('73914');
  await hubLink(page, /Roof pitch/i).click();
  await panel(page, ROOF).locator('#roof-pitch').fill('73914');
  await panel(page, ROOF).getByRole('radio', { name: 'Rise and run', exact: true }).click();
  await panel(page, ROOF).locator('#roof-rise').fill(`73914'`);
  await hubLink(page, /LLM token/i).click();
  await panel(page, LLM).locator('#llm-text').fill('Prompt 73914');
  await expect(panel(page, LLM).getByText('Exact for this text')).toBeVisible();
  await panel(page, LLM).locator('#llm-input').fill('73914');
  await hubLink(page, /GST/).click();
  // Long enough for anything the typing set off (prefetches, timers) to go out.
  await page.waitForTimeout(1500);

  for (const figure of figures) expect(decodeURIComponent(page.url())).not.toContain(figure);
  expect(sent).toEqual([]);
});

test('salary: the worked examples, typed and pasted', async ({ page }) => {
  await page.goto(`/tools/${SALARY}/`);
  await salaryReady(page);
  const result = page.locator('#sal-result');
  await expect(result).toContainText('₹91,388');
  await expect(result).toContainText('₹10,96,654 a year');

  await page.locator('#sal-ctc').fill('1360000');
  await expect(page.locator('#sal-ctc')).toHaveValue('13,60,000');
  await expect(result).toContainText('₹1,02,987');
  await expect(result).toContainText('over ₹12 lakh');

  await paste(page, '₹20,00,000', '#sal-ctc');
  await expect(page.locator('#sal-ctc')).toHaveValue('20,00,000');
  await expect(result).toContainText('₹1,41,876');

  await page.locator('#sal-ctc').fill('800000');
  await page.locator('summary', { hasText: 'More options' }).click();
  await page.getByLabel('Basic pay, % of CTC').fill('30');
  await expect(result).toContainText('₹58,893');
  await expect(result).toContainText('worked out on ₹3,90,610');
});

test('salary: the old regime with deductions, compared with the new', async ({ page }) => {
  await page.goto(`/tools/${SALARY}/`);
  await salaryReady(page);
  await page.getByRole('radio', { name: 'Old regime' }).click();
  await page.getByLabel('Rent, a month').fill('25000');
  await page.getByLabel('80C investments, a year').fill('114000');
  await page.getByLabel('Health insurance for you and family, a year').fill('25000');
  await page.getByLabel('Your own NPS, a year').fill('50000');
  const result = page.locator('#sal-result');
  await expect(result).toContainText('₹88,265');
  await expect(result).toContainText('₹6,17,650');
  await expect(result).toContainText('The new regime saves you ₹37,470 a year.');
});

test('salary: from a pay slip', async ({ page }) => {
  await page.goto(`/tools/${SALARY}/`);
  await salaryReady(page);
  await page.getByRole('radio', { name: 'Pay slip' }).click();
  await page.getByLabel('Basic pay, a month').fill('50000');
  await page.getByLabel('HRA, a month').fill('25000');
  await page.getByLabel('Other allowances, a month').fill('20000');
  await expect(page.locator('#sal-result')).toContainText('₹91,792');
});

test('salary: a copied link carries the inputs and nothing else', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => Object.assign(window, { copied: text }),
      },
    });
  });
  await page.goto(`/tools/${SALARY}/`);
  await salaryReady(page);
  await page.locator('#sal-ctc').fill('1360000');
  await page.getByLabel('State, for professional tax').selectOption('karnataka');
  await page.getByRole('radio', { name: 'Old regime' }).click();
  expect(page.url()).not.toContain('1360000');

  await page.getByRole('button', { name: 'Copy link' }).click();
  const link = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(link).toMatch(new RegExp(`/tools/${SALARY}/#c=salary&v=1&`));
  expect(new URL(link).search).toBe('');

  const other = await page.context().newPage();
  await other.goto(link);
  await salaryReady(other);
  await expect(other.locator('#sal-ctc')).toHaveValue('13,60,000');
  await expect(other.getByLabel('State, for professional tax')).toHaveValue('karnataka');
  await expect(other.getByRole('radio', { name: 'Old regime' })).toBeChecked();
  await expect(other).toHaveURL(new RegExp(`/tools/${SALARY}/$`));
});

const BILLIONS = '99999999999999';
/** Every closed section: a field in it, and a figure that the field refuses. */
const CLOSED: [slug: string, title: string, field: string, wrong: string][] = [
  [GST, 'More options', '#gst-quantity', '0'],
  [SALARY, 'Old regime deductions', '#sal-rent', BILLIONS],
  [SALARY, 'More options', '#sal-hra', '150'],
  [PAY, 'More options', '#pay-new-da', '900'],
  [LLM, 'Cache writes and rupees', '#llm-write', '150'],
  [ROOF, 'Building size', '#roof-waste', '900'],
  [TIPS, 'Other deductions', '#tips-car', BILLIONS],
  [TIPS, 'More options', '#tips-other', BILLIONS],
  [CAR, 'More options', '#car-other', BILLIONS],
  [SENIOR, 'More options', '#senior-other', BILLIONS],
  [TRUMP, 'More options', '#trump-inflation', '150'],
];

test('a closed section says when a field inside needs fixing', async ({ page }) => {
  for (const [slug, title, field, wrong] of CLOSED) {
    await test.step(`${slug}: ${title}`, async () => {
      await page.goto(`/tools/${slug}/`);
      await waitForHydration(page, field);
      const summary = page.locator('[data-calculator] summary', { hasText: title });
      await expect(summary).not.toContainText('Needs fixing');
      await summary.click();
      await page.locator(field).fill(wrong);
      await summary.click();
      await expect(page.locator(field)).toBeHidden();
      await expect(summary).toContainText('Needs fixing');
    });
  }
});

test('the hub keeps the salary figures while switching', async ({ page }) => {
  await page.goto(`/calculators/?tool=${SALARY}`);
  await salaryReady(page);
  await page.locator('#sal-ctc').fill('1360000');
  await expect(page.locator('#sal-result')).toContainText('₹1,02,987');
  await hubLink(page, /GST/).click();
  await expect(panel(page, SALARY)).toBeHidden();
  await hubLink(page, /in-hand salary/i).click();
  await expect(page.locator('#sal-ctc')).toHaveValue('13,60,000');
  await expect(page.locator('#sal-result')).toContainText('₹1,02,987');
});

test('tips: the worked example, then the phase-out above $150,000', async ({ page }) => {
  await page.goto(`/tools/${TIPS}/`);
  await tipsReady(page);
  const result = page.locator('#tips-result');
  await expect(result).toContainText('$1,224');
  await expect(result).toContainText('Total deduction $10,200');
  await expect(result).toContainText('$5,620');
  await expect(result).toContainText('$4,396');
  await expect(result).toContainText('$8,000 of $25,000');
  await expect(result).toContainText('$2,200 of $12,500');

  // $10,000 of tips at $200,000: the limit first, then $100 off for each full $1,000 above.
  await page.locator('#tips-magi').fill('200000');
  await page.locator('#tips-tips').fill('10000');
  await page.locator('#tips-ot-hours').fill('');
  await expect(result).toContainText('Total deduction $5,000');
  await expect(result).toContainText('$5,000 lost to the income phase-out');
  await expect(result).toContainText('$1,200');
});

test('tips: double time, the car loan, and a deduction that can’t be claimed', async ({ page }) => {
  await page.goto(`/tools/${TIPS}/`);
  await tipsReady(page);
  const result = page.locator('#tips-result');

  // 100 double-time hours at $30 pay $6,000; only the $1,500 federal half-time part counts.
  await page.locator('#tips-ot-method').selectOption('double');
  await page.locator('#tips-ot-double').fill('6000');
  await expect(result).toContainText('$1,500 of $12,500');

  // $4,000 of car loan interest at $110,500: $200 off for each $1,000 or part above $100,000.
  await page.locator('summary', { hasText: 'Other deductions on the same form' }).click();
  await page.locator('#tips-car').fill('4000');
  await page.locator('#tips-magi').fill('110500');
  await expect(result).toContainText('$1,800 of $10,000');

  await page.getByRole('checkbox', { name: /tipped occupations/ }).uncheck();
  await expect(result).toContainText('Not claimable');
  await expect(result).toContainText('Total deduction $3,300');

  await page.locator('#tips-status').selectOption('mfs');
  await expect(page.getByText('Filing separately, you can’t claim')).toBeVisible();
  await expect(result).toContainText('Total deduction $1,800');
});

test('tips: a copied link carries the inputs', async ({ page }) => {
  await recordClipboard(page);
  await page.goto(`/tools/${TIPS}/`);
  await tipsReady(page);
  await page.getByRole('radio', { name: '2027', exact: true }).click();
  await page.locator('#tips-status').selectOption('mfj');
  await page.locator('#tips-magi').fill('320000');
  expect(page.url()).not.toContain('320000');

  const link = await copyLink(page);
  expect(link).toMatch(new RegExp(`/tools/${TIPS}/#c=tips&v=1&`));
  expect(new URL(link).search).toBe('');

  const other = await page.context().newPage();
  await other.goto(link);
  await tipsReady(other);
  await expect(other.locator('#tips-magi')).toHaveValue('320,000');
  await expect(other.locator('#tips-status')).toHaveValue('mfj');
  await expect(other.getByRole('radio', { name: '2027', exact: true })).toBeChecked();
  await expect(other).toHaveURL(new RegExp(`/tools/${TIPS}/$`));
});

test('8th CPC: the worked examples, a preset, and a factor too low', async ({ page }) => {
  await page.goto(`/tools/${PAY}/`);
  await payReady(page);
  const result = page.locator('#pay-result');
  await expect(result).toContainText('Projection');
  await expect(result).toContainText('₹90,978');
  await expect(result).toContainText('₹4,05,684');

  await rate(page, '1.83, Broker estimate').click();
  await expect(page.locator('#pay-factor')).toHaveValue('1.83');
  await expect(result).toContainText('₹64,782');
  await expect(result).toContainText('₹91,332');

  // Each month uses the DA in force then: 60% from January 2026, 63% from July.
  await page.locator('summary', { hasText: 'Month by month' }).click();
  await expect(result.getByRole('row', { name: /Jun 2026/ })).toContainText('60%');
  await expect(result.getByRole('row', { name: /Jul 2026/ })).toContainText('63%');

  await page.locator('#pay-factor').fill('1.6');
  await expect(page.getByText('A factor of at least 1.63 keeps it where it is.')).toBeVisible();
});

test('8th CPC: a pensioner’s new pension and arrears', async ({ page }) => {
  await page.goto(`/tools/${PAY}/`);
  await payReady(page);
  await page.getByRole('radio', { name: 'A pensioner' }).click();
  await page.locator('#pay-pension').fill('20000');
  const result = page.locator('#pay-result');
  await expect(result).toContainText('New basic pension');
  await expect(result).toContainText('₹51,400');
  await expect(result).toContainText('₹2,29,200');
});

test('8th CPC: a copied link carries the inputs', async ({ page }) => {
  await recordClipboard(page);
  await page.goto(`/tools/${PAY}/`);
  await payReady(page);
  await page.locator('#pay-level').selectOption('10');
  await rate(page, '2.86, Scenario').click();
  await page.getByRole('radio', { name: 'Y', exact: true }).click();
  await expect(page.locator('#pay-result')).toContainText('₹1,60,446');

  const link = await copyLink(page);
  expect(link).toMatch(new RegExp(`/tools/${PAY}/#c=pay8&v=1&`));
  expect(new URL(link).search).toBe('');

  const other = await page.context().newPage();
  await other.goto(link);
  await payReady(other);
  await expect(other.locator('#pay-level')).toHaveValue('10');
  await expect(other.locator('#pay-factor')).toHaveValue('2.86');
  await expect(other.getByRole('radio', { name: 'Y', exact: true })).toBeChecked();
  await expect(other.locator('#pay-result')).toContainText('₹1,60,446');
  await expect(other).toHaveURL(new RegExp(`/tools/${PAY}/$`));
});

const GOV = 'My employer is a Central or State Government';

test('the 8th CPC and salary calculators link to each other’s pages', async ({ page }) => {
  await page.goto(`/tools/${PAY}/`);
  await payReady(page);
  await page
    .locator('#pay-result')
    .getByRole('link', { name: 'in-hand salary calculator' })
    .click();
  await expect(page).toHaveURL(new RegExp(`/tools/${SALARY}/$`));
  await salaryReady(page);

  // Only for someone who says their employer is a government.
  await page.locator('summary', { hasText: 'More options' }).click();
  const toPay = page.getByRole('link', { name: '8th Pay Commission calculator' });
  await page.locator('#sal-nps').fill('14');
  await expect(toPay).toBeHidden();
  await page.getByLabel(GOV).check();
  await toPay.click();
  await expect(page).toHaveURL(new RegExp(`/tools/${PAY}/$`));
});

test('in the hub, a link to another calculator opens it in place, and both keep their figures', async ({
  page,
}) => {
  await page.goto(`/calculators/?tool=${PAY}`);
  await payReady(page);
  await page.evaluate(() => Object.assign(window, { samePage: true }));
  const pay = panel(page, PAY);
  await pay.locator('#pay-cell').selectOption('0');
  await pay.locator('#pay-basic').fill('56100');
  await expect(page.locator('#pay-result')).toContainText('₹1,44,177');

  await page
    .locator('#pay-result')
    .getByRole('link', { name: 'in-hand salary calculator' })
    .click();
  await expect(page).toHaveURL(new RegExp(`/calculators/\\?tool=${SALARY}$`));
  await expect(page.locator(`#hub-${SALARY}`)).toBeFocused();
  await expect(pay).toBeHidden();
  await salaryReady(page);

  const salary = panel(page, SALARY);
  await salary.locator('summary', { hasText: 'More options' }).click();
  await salary.locator('#sal-nps').fill('14');
  await salary.getByLabel(GOV).check();
  // From the keyboard, the same.
  await salary.getByRole('link', { name: '8th Pay Commission calculator' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`\\?tool=${PAY}$`));
  await expect(page.locator(`#hub-${PAY}`)).toBeFocused();
  await expect(pay.locator('#pay-basic')).toHaveValue('56,100');
  await expect(page.locator('#pay-result')).toContainText('₹1,44,177');

  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`\\?tool=${SALARY}$`));
  await expect(salary.locator('#sal-nps')).toHaveValue('14');
  expect(await page.evaluate(() => 'samePage' in window)).toBe(true);
});

test('LLM: the worked examples, Batch, and a long Haiku prompt', async ({ page }) => {
  await page.goto(`/tools/${LLM}/`);
  await llmReady(page);
  const result = page.locator('#llm-result');
  // Claude Sonnet 5.6: 10,000 input (80% from the cache), 1,000 output, 1,000 a day for 30 days.
  await expect(result).toContainText('$444');
  await expect(result).toContainText('$0.0148 a request');
  const batch = page.getByRole('checkbox', { name: /Use the Batch API/ });
  await batch.check();
  await expect(result).toContainText('$0.0074 a request');
  await expect(result).toContainText('$222');
  await batch.uncheck();

  // Claude Haiku 5.5: 120,000 uncached input and 1,000 output, at the rates over 100,000.
  await page.locator('#llm-model').selectOption('claude-haiku-5-5');
  await page.locator('#llm-input').fill('120000');
  await page.locator('#llm-cached').fill('0');
  await expect(result).toContainText('$0.0625 a request');
  await expect(result).toContainText('$1,875');
  await expect(result).toContainText('long-prompt rates for all of it');
});

test('LLM: the counter loads on focus and counts in the browser', async ({
  page,
  context,
  baseURL,
}) => {
  const sent = watchRequests(context, new URL(baseURL!).origin, ['Hello, world', 'Hello%2C']);
  const tokenizer: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/tokenizers/')) tokenizer.push(r.url());
  });
  await page.goto(`/tools/${LLM}/`, { waitUntil: 'networkidle' });
  await llmReady(page);
  expect(tokenizer, 'nothing of the tokenizer before the box is used').toEqual([]);

  const loaded = page.waitForResponse((r) => r.url().includes('/tokenizers/o200k_base-'));
  await page.locator('#llm-text').focus();
  expect((await loaded).ok()).toBe(true);
  await page.locator('#llm-text').fill('Hello, world!');
  // tiktoken's o200k_base: "Hello", ",", " world", "!". Claude: 4 × 1.3 ≈ 5.
  await expect(stat(page, 'o200k_base tokens')).toHaveText('4');
  await expect(stat(page, 'Characters')).toHaveText('13');
  await expect(stat(page, 'Words')).toHaveText('2');
  await expect(page.getByText('Rough estimate', { exact: true })).toBeVisible();
  await expect(page.locator('#llm-input')).toHaveValue('5');

  await page.locator('#llm-model').selectOption('gpt-6.2-sol');
  await expect(page.locator('#llm-input')).toHaveValue('4');
  await expect(page.getByText('Estimate', { exact: true })).toBeVisible();
  // Gemini: 13 characters ÷ 4 ≈ 3.
  await page.locator('#llm-model').selectOption('gemini-4-neon');
  await expect(page.locator('#llm-input')).toHaveValue('3');

  // A typed number wins until the count is asked for again.
  await page.locator('#llm-input').fill('2500');
  await page.locator('#llm-text').fill('Hello, world! Hello, world!');
  await expect(page.locator('#llm-input')).toHaveValue('7');
  await page.locator('#llm-input').fill('2500');
  await page.getByRole('button', { name: 'Use the text’s 7' }).click();
  await expect(page.locator('#llm-input')).toHaveValue('7');

  await page.locator('#llm-model').selectOption('gpt-6-luna');
  await page.getByRole('checkbox', { name: /Show where the tokens split/ }).check();
  await expect(page.getByText('Each shade is one token')).toBeVisible();

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.locator('#llm-text')).toHaveValue('');
  await expect(page.getByText('Exact for this text')).toBeHidden();
  await page.waitForTimeout(1000);
  expect(sent).toEqual([]);
});

test('LLM: opening a file counts it on this device', async ({ page }) => {
  await page.goto(`/tools/${LLM}/`);
  await llmReady(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open a file' }).click();
  await (
    await chooser
  ).setFiles({ name: 'notes.md', mimeType: 'text/markdown', buffer: Buffer.from('Hello, world!') });
  await expect(page.getByText('Counting notes.md, opened on this device.')).toBeVisible();
  await expect(page.locator('#llm-text')).toHaveValue('Hello, world!');
  await expect(stat(page, 'o200k_base tokens')).toHaveText('4');
  await expect(page.locator('#llm-input')).toHaveValue('5');
});

test('LLM: a copied link carries the numbers, never the text', async ({ page }) => {
  await recordClipboard(page);
  await page.goto(`/tools/${LLM}/`);
  await llmReady(page);
  await page.locator('#llm-text').fill('A secret prompt');
  await expect(stat(page, 'o200k_base tokens')).toHaveText(/\d/);
  await page.locator('#llm-model').selectOption('gpt-6.2-sol');
  await page.locator('#llm-input').fill('300000');
  await page.locator('#llm-output').fill('2000');
  await page.locator('#llm-cached').fill('0');
  // Over 272,000 input tokens: $4 input and $15 output a million, for the whole request.
  await expect(page.locator('#llm-result')).toContainText('$1.23 a request');
  await expect(page.locator('#llm-result')).toContainText('$36,900');

  const link = await copyLink(page);
  expect(link).toMatch(new RegExp(`/tools/${LLM}/#c=llm&v=1&`));
  expect(decodeURIComponent(link)).not.toContain('secret');

  const other = await page.context().newPage();
  await other.goto(link);
  await llmReady(other);
  await expect(other.locator('#llm-model')).toHaveValue('gpt-6.2-sol');
  await expect(other.locator('#llm-input')).toHaveValue('300000');
  await expect(other.locator('#llm-text')).toHaveValue('');
  await expect(other.locator('#llm-result')).toContainText('$36,900');
  await expect(other).toHaveURL(new RegExp(`/tools/${LLM}/$`));
});

test('roof: the worked examples, 6 in 12 and the 30 × 40 ft gable', async ({ page }) => {
  await page.goto(`/tools/${ROOF}/`);
  await roofReady(page);
  const result = page.locator('#roof-result');
  await expect(headline(page, 'roof-result')).toHaveText('6 in 12');
  await expect(result).toContainText('26.57° · 50% slope');
  await expect(result).toContainText('1.1180');
  await expect(result).toContainText('17.89 ft');
  await expect(result).toContainText('17 ft 10 5/8 in: a line length');
  await expect(result).toContainText('1,502.6 sq ft');
  await expect(result).toContainText('16.5 squares');

  // A single slope covers the whole width: one rafter, 34.66 ft.
  await page.locator('summary', { hasText: 'Building size' }).click();
  await page.getByRole('radio', { name: 'Single slope' }).click();
  await expect(result).toContainText('34.66 ft');
  await expect(result).toContainText('1,455.7 sq ft');
});

test('roof: every way in keeps the slope, and lengths read as typed', async ({ page }) => {
  await page.goto(`/tools/${ROOF}/`);
  await roofReady(page);
  const known = (name: string) => page.getByRole('radio', { name, exact: true });
  const pitch = headline(page, 'roof-result');

  await known('Angle').click();
  await expect(page.locator('#roof-angle')).toHaveValue('26.5651');
  await known('Slope %').click();
  await expect(page.locator('#roof-slope')).toHaveValue('50');
  await known('Rise and run').click();
  await expect(page.locator('#roof-rise')).toHaveValue('6');
  await expect(page.locator('#roof-run')).toHaveValue('12');
  await known('Rafter and run').click();
  await expect(page.locator('#roof-rafter-run')).toHaveValue('15');
  await expect(page.locator('#roof-rafter')).toHaveValue('16.7705');
  await expect(pitch).toHaveText('6 in 12');

  // A rafter of 16' 9" over 15 ft of run.
  await page.locator('#roof-rafter').fill(`16' 9"`);
  await expect(page.getByText('Reads as 16 ft 9 in.')).toBeVisible();
  await expect(pitch).toHaveText('5.96 in 12');

  // Feet and inches, typed or pasted with curly marks.
  await known('Rise and run').click();
  await page.locator('#roof-rise').fill(`7' 6"`);
  await page.locator('#roof-run').fill('15 ft');
  await expect(page.getByText('Reads as 7 ft 6 in.')).toBeVisible();
  await expect(pitch).toHaveText('6 in 12');
  await page.locator('#roof-rise').fill('7’ 6”');
  await expect(pitch).toHaveText('6 in 12');
  await page.locator('#roof-rise').fill('7 1/2');
  await expect(page.getByText('Reads as 7 1/2 in.')).toBeVisible();
  await expect(pitch).toHaveText('0.5 in 12');
  await page.locator('#roof-rise').fill('-6');
  await expect(page.getByText('A length can’t be negative.')).toBeVisible();
});

test('roof: a pitch in the table fills in the calculator', async ({ page }) => {
  await page.goto(`/tools/${ROOF}/`);
  await roofReady(page);
  await page.getByRole('radio', { name: 'Angle', exact: true }).click();
  await page.getByRole('button', { name: 'Use 8 in 12' }).click();
  await expect(page.locator('#roof-pitch')).toHaveValue('8');
  await expect(headline(page, 'roof-result')).toHaveText('8 in 12');
  await expect(page.locator('#roof-result')).toContainText('33.69°');
  await expect(page.locator('#roof-result')).toContainText('19.23 ft');
  await expect(page.getByRole('button', { name: 'Use 8 in 12 (in use)' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('roof: in metres, the same roof', async ({ page }) => {
  await page.goto(`/tools/${ROOF}/`);
  await roofReady(page);
  const result = page.locator('#roof-result');
  await page.getByRole('radio', { name: 'Metres' }).click();
  await page.locator('summary', { hasText: 'Building size' }).click();
  await expect(page.locator('#roof-width')).toHaveValue('9.144');
  await expect(page.locator('#roof-length')).toHaveValue('12.192');
  await expect(page.locator('#roof-overhang')).toHaveValue('30.48');
  await expect(result).toContainText('5.45 m');
  await expect(result).toContainText('139.6 m²');
  await page.locator('#roof-width').fill('9 m 50 cm');
  await expect(page.getByText('Reads as 9.5 m.')).toBeVisible();
  await page.getByRole('radio', { name: 'Feet and inches' }).click();
  await expect(page.locator('#roof-width')).toHaveValue('31.168');
});

test('roof: 90° is refused, and a flat roof is called flat', async ({ page }) => {
  await page.goto(`/tools/${ROOF}/`);
  await roofReady(page);
  await page.getByRole('radio', { name: 'Angle', exact: true }).click();
  await page.locator('#roof-angle').fill('90');
  await expect(
    page.getByText('Enter an angle below 90°: at 90° a roof would be a wall.'),
  ).toBeVisible();
  await expect(page.locator('#roof-result')).toContainText(
    'Fix the highlighted field to see the pitch.',
  );
  await page.locator('#roof-angle').fill('0');
  await expect(headline(page, 'roof-result')).toHaveText('0 in 12');
  await expect(page.locator('#roof-result')).toContainText('Flat roof');
});

test('roof: a copied link carries plain numbers, never what was typed', async ({ page }) => {
  await recordClipboard(page);
  await page.goto(`/tools/${ROOF}/`);
  await roofReady(page);
  await page.getByRole('radio', { name: 'Rise and run', exact: true }).click();
  await page.locator('#roof-rise').fill(`7' 6"`);
  await page.locator('#roof-run').fill(`15'`);
  await expect(headline(page, 'roof-result')).toHaveText('6 in 12');

  const link = await copyLink(page);
  expect(link).toMatch(new RegExp(`/tools/${ROOF}/#c=roof&v=1&`));
  expect(link).toContain('rise=90&run=180');
  expect(decodeURIComponent(link)).not.toMatch(/['"’”]/);

  const other = await page.context().newPage();
  await other.goto(link);
  await waitForHydration(other, '#roof-rise');
  await expect(other.locator('#roof-rise')).toHaveValue('90');
  await expect(other.locator('#roof-run')).toHaveValue('180');
  await expect(headline(other, 'roof-result')).toHaveText('6 in 12');
  await expect(other).toHaveURL(new RegExp(`/tools/${ROOF}/$`));
});

test.describe('roof: the phone level', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'Only Chromium emulates a phone with motion sensors here.',
  );
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the form keeps its place when the button appears', async ({ page }) => {
    // The page is built without the button, which only a touch screen with sensors shows.
    await page.addInitScript(() => {
      const w = window as unknown as { shift: number };
      w.shift = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[])
          if (!e.hadRecentInput) w.shift += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    // Scripts arrive late, as on a phone's connection, so the built page is on screen first.
    await page.route('**/_next/static/**/*.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await route.continue();
    });
    await page.goto(`/tools/${ROOF}/`);
    await roofReady(page);
    await expect(page.getByRole('button', { name: 'Measure with your phone' })).toBeVisible();
    await page.waitForTimeout(500);
    const shift = await page.evaluate(() => (window as unknown as { shift: number }).shift);
    expect(shift).toBeLessThan(0.005);
  });

  test('says so when motion access isn’t allowed', async ({ page }) => {
    // Chromium asks for motion access the way Safari on iOS does, and says no without the grant.
    await page.goto(`/tools/${ROOF}/`);
    await roofReady(page);
    await page.getByRole('button', { name: 'Measure with your phone' }).click();
    await expect(page.getByText('Motion access wasn’t allowed')).toBeVisible();
  });

  test('reads the angle from the motion sensors, as an estimate', async ({ page, context }) => {
    await context.grantPermissions(['accelerometer', 'gyroscope']);
    await page.goto(`/tools/${ROOF}/`);
    await roofReady(page);
    await page.getByRole('button', { name: 'Measure with your phone' }).click();
    const level = page.getByRole('group', { name: 'Measure with your phone' });
    await expect(level).toBeFocused();
    // The phone tipped 20° forward and 20° to the side: 27.99° from level.
    await page.evaluate(() => {
      window.setInterval(() => {
        window.dispatchEvent(
          new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 20, gamma: 20 }),
        );
      }, 50);
    });
    await expect(level.getByText('28.0°')).toBeVisible();
    await expect(level.getByText('Steady')).toBeVisible();
    expect(await problems(page)).toEqual([]);
    // Long enough for the readings the tap averages: from 1.8 s to 0.3 s before it.
    await page.waitForTimeout(1900);
    await level.getByRole('button', { name: 'Use this angle' }).click();

    await expect(page.locator('#roof-angle')).toHaveValue('28');
    await expect(headline(page, 'roof-result')).toHaveText('6.38 in 12');
    await expect(page.locator('#roof-result')).toContainText('Estimate: phone reading');
    await expect(level.getByRole('status')).toContainText('Angle set to 28.0°, close to 6 in 12.');
    await level.getByRole('button', { name: 'Use 6 in 12 instead' }).click();
    await expect(page.locator('#roof-pitch')).toHaveValue('6');
    await expect(page.locator('#roof-result')).toContainText('Estimate: phone reading');

    // Typing over the reading takes the label away.
    await page.locator('#roof-pitch').fill('7');
    await expect(page.locator('#roof-result')).not.toContainText('Estimate: phone reading');
    await level.getByRole('button', { name: 'Close the phone level' }).click();
    await expect(page.getByRole('button', { name: 'Measure with your phone' })).toBeFocused();
  });
});

test('roof: on a computer, the phone level isn’t offered', async ({ page }) => {
  await page.goto(`/tools/${ROOF}/`);
  await roofReady(page);
  await expect(page.getByRole('button', { name: 'Measure with your phone' })).toHaveCount(0);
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
    await expectAtBottom(page, bar);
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

  const pages: [string, (page: Page) => Promise<void>][] = [
    ['/calculators/', ready],
    ['/tools/gst-calculator/', ready],
    [`/tools/${SALARY}/`, salaryReady],
    [`/tools/${TIPS}/`, tipsReady],
    [`/tools/${PAY}/`, payReady],
    [`/tools/${LLM}/`, llmReady],
    [`/tools/${ROOF}/`, roofReady],
  ];
  for (const [path, isReady] of pages) {
    test(`${path} doesn't scroll sideways`, async ({ page }) => {
      await page.goto(path);
      await isReady(page);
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

    test('axe finds no WCAG A or AA problem in the hub, with every calculator opened', async ({
      page,
    }) => {
      await page.goto('/calculators/');
      await ready(page);
      expect(await problems(page)).toEqual([]);
      // Each stays in the page once opened, so this also finds clashes between them.
      const opened: [RegExp, string, string][] = [
        [/in-hand salary/i, SALARY, '#sal-ctc'],
        [/income tax/i, TAX, '#tax-salary'],
        [/gratuity/i, GRATUITY, '#grat-basic'],
        [/tips and overtime/i, TIPS, '#tips-magi'],
        [/car loan interest/i, CAR, '#car-magi'],
        [/senior deduction/i, SENIOR, '#senior-magi'],
        [/trump account/i, TRUMP, '#trump-rate'],
        [/8th Pay Commission/, PAY, '#pay-factor'],
        [/roof pitch/i, ROOF, '#roof-pitch'],
        [/LLM/, LLM, '#llm-model'],
      ];
      for (const [name, slug, field] of opened) {
        await hubLink(page, name).click();
        await expect(page.locator(`#hub-${slug}`)).toBeVisible();
        await waitForHydration(page, field);
        expect(await problems(page), slug).toEqual([]);
      }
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

    test('axe finds no WCAG A or AA problem in the salary calculator, opened up', async ({
      page,
    }) => {
      await page.goto(`/tools/${SALARY}/`);
      await salaryReady(page);
      await page.locator('summary', { hasText: 'Old regime deductions' }).click();
      await page.locator('summary', { hasText: 'More options' }).click();
      await page.locator('summary', { hasText: 'How we worked this out' }).click();
      expect(await problems(page)).toEqual([]);

      // The old regime, an error, and a pay slip.
      await page.getByRole('radio', { name: 'Old regime' }).click();
      await page.getByLabel('Variable pay in the CTC, a year').fill('1200000');
      await expect(page.getByText('Variable pay has to be less than the CTC.')).toBeVisible();
      expect(await problems(page)).toEqual([]);
      await page.getByLabel('Variable pay in the CTC, a year').fill('');
      await page.getByRole('radio', { name: 'Pay slip' }).click();
      await expect(page.getByLabel('HRA, a month')).toBeVisible();
      expect(await problems(page)).toEqual([]);
    });

    test('axe finds no WCAG A or AA problem in the tips calculator, opened up', async ({
      page,
    }) => {
      await page.goto(`/tools/${TIPS}/`);
      await tipsReady(page);
      await page.locator('summary', { hasText: 'Other deductions on the same form' }).click();
      await page.locator('summary', { hasText: 'More options' }).click();
      await page.locator('summary', { hasText: 'How we worked this out' }).click();
      await page.locator('#tips-status').selectOption('mfj');
      await expect(page.getByLabel('My spouse is 65 or over')).toBeVisible();
      expect(await problems(page)).toEqual([]);

      // An error, a deduction that can't be claimed, a phase-out and the 2028 estimate.
      await page.locator('#tips-tips').fill('90000');
      await expect(page.getByText('they can’t be more than your MAGI')).toBeVisible();
      expect(await problems(page)).toEqual([]);
      await page.locator('#tips-tips').fill('8000');
      await page.getByRole('checkbox', { name: /The tips were voluntary/ }).uncheck();
      await page.locator('#tips-magi').fill('400000');
      await page.getByRole('radio', { name: '2028', exact: true }).click();
      await expect(page.locator('#tips-result')).toContainText('Not claimable');
      expect(await problems(page)).toEqual([]);
    });

    test('axe finds no WCAG A or AA problem in the 8th CPC calculator, opened up', async ({
      page,
    }) => {
      await page.goto(`/tools/${PAY}/`);
      await payReady(page);
      await page.locator('summary', { hasText: 'More options' }).click();
      await page.locator('summary', { hasText: 'Month by month' }).click();
      await page.locator('summary', { hasText: 'How we worked this out' }).click();
      await page.getByRole('checkbox', { name: /Include HRA/ }).check();
      await page.locator('#pay-to').selectOption('2027-03');
      expect(await problems(page)).toEqual([]);

      // A factor too low, an error, and a pensioner.
      await page.locator('#pay-factor').fill('1.5');
      await expect(page.getByText(/A factor of at least/)).toBeVisible();
      expect(await problems(page)).toEqual([]);
      await page.locator('#pay-factor').fill('9');
      await expect(page.getByText('Enter a fitment factor from 1 to 5.')).toBeVisible();
      expect(await problems(page)).toEqual([]);
      await page.locator('#pay-factor').fill('2.57');
      await page.getByRole('radio', { name: 'A pensioner' }).click();
      await page.locator('#pay-pension').fill('20000');
      await expect(page.locator('#pay-result')).toContainText('₹51,400');
      expect(await problems(page)).toEqual([]);
    });

    test('axe finds no WCAG A or AA problem in the LLM calculator, opened up', async ({ page }) => {
      await page.goto(`/tools/${LLM}/`);
      await llmReady(page);
      await page.locator('summary', { hasText: 'Cache writes and rupees' }).click();
      await page.locator('summary', { hasText: 'How we worked this out' }).click();
      await page.locator('#llm-inr').fill('88.5');
      await expect(page.locator('#llm-result')).toContainText('to the dollar');
      expect(await problems(page)).toEqual([]);

      // Counted text with its token split, a long prompt, an error and the storage note.
      await page.locator('#llm-model').selectOption('gpt-6.2-sol');
      await page.locator('#llm-text').fill('Hello, world! '.repeat(20));
      await page.getByRole('checkbox', { name: /Show where the tokens split/ }).check();
      await expect(page.getByText('Each shade is one token')).toBeVisible();
      expect(await problems(page)).toEqual([]);
      await page.locator('#llm-input').fill('300000');
      await expect(page.locator('#llm-result')).toContainText('long-prompt rates');
      await page.locator('#llm-write').fill('30');
      await expect(page.getByText('Reads and writes together')).toBeVisible();
      expect(await problems(page)).toEqual([]);
      await page.locator('#llm-write').fill('10');
      await page.locator('#llm-model').selectOption('gemini-3.8-flash');
      await expect(page.locator('#llm-result')).toContainText('charges for storage');
      expect(await problems(page)).toEqual([]);
    });

    test('axe finds no WCAG A or AA problem in the roof calculator, opened up', async ({
      page,
    }) => {
      await page.goto(`/tools/${ROOF}/`);
      await roofReady(page);
      await page.locator('summary', { hasText: 'Building size' }).click();
      await page.locator('summary', { hasText: 'How we worked this out' }).click();
      expect(await problems(page)).toEqual([]);

      // Rise and run with an error, then a steep roof in metres, then a flat one.
      await page.getByRole('radio', { name: 'Rise and run', exact: true }).click();
      await page.locator('#roof-run').fill('0');
      await expect(page.getByText('Enter a run above zero.')).toBeVisible();
      expect(await problems(page)).toEqual([]);
      await page.locator('#roof-run').fill('12');
      await page.locator('#roof-rise').fill('14');
      await page.getByRole('radio', { name: 'Metres' }).click();
      await expect(page.locator('#roof-result')).toContainText('Steep roof');
      expect(await problems(page)).toEqual([]);
      await page.locator('#roof-rise').fill('0');
      await expect(page.locator('#roof-result')).toContainText('Flat roof');
      expect(await problems(page)).toEqual([]);
    });
  });
}

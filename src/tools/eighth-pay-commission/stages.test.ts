import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PayInput } from './logic';
import { APPROVED, BARE, BY_LEVEL, NOTIFIED, RECOMMENDED } from './made-up.fixture';
import type { LevelKey, Official } from './rates';

/** What the page says once `rates.ts` has this entry, for a visitor who starts with these values. */
async function load(official: Official | null, start: Partial<PayInput> = {}) {
  vi.resetModules();
  vi.doMock('./rates', async (original) => ({
    ...(await original<typeof import('./rates')>()),
    OFFICIAL: official,
  }));
  vi.doMock('./state', async (original) => {
    const state = await original<typeof import('./state')>();
    return { ...state, EXAMPLE: { ...state.EXAMPLE, ...start } };
  });
  const [{ default: meta }, { default: Calculator }, logic, { payText }, { EXAMPLE }] =
    await Promise.all([
      import('./meta'),
      import('./PayCommissionCalculator'),
      import('./logic'),
      import('./summary'),
      import('./state'),
    ]);
  const html = renderToStaticMarkup(createElement(Calculator));
  return {
    meta,
    /** The calculator as it opens, as text. */
    page: html
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .replace(/ ([.,])/g, '$1'),
    copied(input: Partial<PayInput> = {}) {
      const outcome = logic.calculatePay({ ...EXAMPLE, ...input }, '2026-12-25');
      if (outcome.status !== 'ok') throw new Error(JSON.stringify(outcome));
      return payText(outcome.result);
    },
  };
}
afterEach(() => {
  vi.doUnmock('./rates');
  vi.doUnmock('./state');
});

const answer = (meta: { faqs: { q: string; a: string }[] }, question: RegExp) =>
  meta.faqs.find(({ q }) => question.test(q))!.a;

const EVERY: [string, Official | null][] = [
  ['nothing yet', null],
  ['a recommendation', RECOMMENDED],
  ['an approval', APPROVED],
  ['the rules', NOTIFIED],
  ['a report with one factor and nothing else', BARE],
  ['a factor for each level', BY_LEVEL],
];

describe.each(EVERY)('with %s', (_, official) => {
  it('the page has a title and a description of the right length', async () => {
    const { meta } = await load(official);
    expect(meta.title.length).toBeLessThanOrEqual(60);
    expect(meta.description.length).toBeGreaterThanOrEqual(140);
    expect(meta.description.length).toBeLessThanOrEqual(160);
    expect(meta.faqs).toHaveLength(7);
    expect(JSON.stringify(meta)).not.toMatch(/undefined|null|NaN|\[object/);
  });

  it('the calculator opens with a result, and nothing is missing in its words', async () => {
    const { page } = await load(official);
    expect(page).toMatch(/New basic pay ₹[\d,]+/);
    expect(page).not.toMatch(/undefined|null|NaN|\[object/);
  });
});

describe('before the report', () => {
  it('calls everything a projection', async () => {
    const { meta, page, copied } = await load(null);
    expect(page).toContain('No fitment factor, pay matrix or start date has been announced.');
    expect(page).toContain('Projection');
    expect(page).toContain('None is official.');
    expect(copied()).toMatch(/^8th Pay Commission projection \(nothing has been announced\)/);
    expect(meta.title).toBe('8th Pay Commission Salary Calculator 2026 (with Arrears)');
    expect(meta.disclaimer).toMatch(/^A projection, not an official figure/);
  });
});

describe('after the report', () => {
  it('calls the figures recommended, never final, approved or notified', async () => {
    const { meta, page, copied } = await load(RECOMMENDED);
    expect(page).toContain('The 8th Pay Commission reported on 3 May 2027.');
    expect(page).toContain('It recommends 1 January 2026 as the start date.');
    expect(page).toContain('Recommended, not final');
    expect(page).toContain('2.1 (Recommended)');
    expect(page).toContain('Made-up report');
    expect(page).toContain('1 January 2026 is the recommended start.');
    expect(copied()).toMatch(/^8th Pay Commission pay as recommended, not final\n/);
    expect(meta.title).toContain('Recommended');
    const all = `${page} ${copied()} ${JSON.stringify(meta)}`;
    expect(all).not.toMatch(/Official\b|(Cabinet|government) (has )?(approved|notified)/);
    expect(all).not.toMatch(/nothing has been announced|has not reported|is due around/);
    expect(meta.disclaimer).toContain('aren’t final');
  });

  it('shows how the pay matrix comes into it', async () => {
    const { page, copied } = await load(RECOMMENDED);
    expect(page).toContain(
      'At the recommended fitment factor of 2.1, your basic pay of ₹35,400 comes to ₹74,340, and the new pay matrix makes it ₹75,000.',
    );
    expect(page).toContain('₹35,400 × 2.1 = ₹74,340, then the next cell in Level 6');
    expect(page).not.toContain('once there is one');
    expect(copied()).toContain('New basic pay: ₹75,000 a month (now ₹35,400, Level 6)');
  });

  it('doesn’t ask about HRA that is known', async () => {
    expect((await load(null)).page).toContain('HRA after the revision');
    const { page } = await load(RECOMMENDED);
    expect(page).not.toContain('HRA after the revision');
    expect(page).toContain('New HRA is counted from 1 July 2026, its recommended start.');
    expect((await load(BARE)).page).toContain('HRA after the revision');
  });

  it('marks any other factor as a comparison', async () => {
    const { copied } = await load(RECOMMENDED);
    const [title, factor] = copied({ factor: 2.57 }).split('\n');
    expect(title).toBe('8th Pay Commission projection for comparison (recommended factor: 2.1)');
    expect(factor).toBe('Fitment factor: 2.57 (7th CPC)');
  });

  it('says on the page that another factor is for comparison', async () => {
    const note = 'With a factor for comparison, new pay is pay × factor';
    const { page } = await load(RECOMMENDED, { factor: 2.57 });
    expect(page).toMatch(/New basic pay For comparison|For comparison ₹90,978/);
    expect(page).toContain(note);
    expect(page).toContain('At a fitment factor of 2.57, your basic pay of ₹35,400 becomes');
    expect((await load(RECOMMENDED)).page).not.toContain(note);
  });

  it('says where the factors to tap come from', async () => {
    expect((await load(RECOMMENDED)).page).toContain(
      'The Commission recommends 2.1, which isn’t final. For comparison: 2.57 is what the 7th CPC used;',
    );
    // 2.57 can't be both.
    expect((await load({ ...RECOMMENDED, factor: 2.57 })).page).toContain(
      'The Commission recommends 2.57, which isn’t final. The others are for comparison.',
    );
    expect((await load(BARE, { mode: 'pensioner', pension: 20_000 })).page).toContain(
      'No factor for pensions has been given, so none is official.',
    );
  });

  it('explains arrears in which the new HRA starts later', async () => {
    const hra = { ...RECOMMENDED.hra!, from: '2026-04-01' };
    const { page } = await load({ ...RECOMMENDED, hra }, { includeHra: true });
    expect(page).toContain(
      '₹85,620 a month at first, and ₹90,000 from April 2026, when the new HRA starts.',
    );
    // Two kinds of month at the same DA.
    expect(page).toContain('Arrears for a month at 60% DA');
    expect(page).toContain('Arrears for a month at 60% DA, with the new HRA');
    expect((await load(RECOMMENDED)).page).toContain('₹75,000 a month throughout.');
  });

  it('says what the report leaves open', async () => {
    const { page, meta, copied } = await load(BARE);
    // In the box at the top and at the arrears.
    expect(page.match(/No start date has been given\./g)).toHaveLength(2);
    expect(page).toContain('There is no new pay matrix yet');
    expect(page).toContain(
      'At the recommended fitment factor of 2.1, your basic pay of ₹35,400 becomes ₹74,340.',
    );
    expect(answer(meta, /pension/)).toContain('No factor for pensions has been given yet.');
    expect(copied({ mode: 'pensioner', pension: 20_000 })).toMatch(
      /^8th Pay Commission projection for a pensioner \(no factor for pensions has been given\)/,
    );
  });

  it('works its answers out from the entry', async () => {
    const { meta } = await load(RECOMMENDED);
    expect(answer(meta, /What is the fitment factor/)).toContain(
      'recommends 2.1. The 7th CPC used 2.57. At 2.1 a basic pay of ₹35,400 comes to ₹74,340, and the new pay matrix makes it ₹75,000.',
    );
    expect(answer(meta, /arrears calculated/)).toContain(
      'January to December 2026 comes to ₹2,13,948.',
    );
    expect(answer(meta, /pension revised/)).toContain('₹20,000 becomes ₹41,000');
    expect(answer(meta, /minimum basic pay/)).toContain('₹40,000');
    expect(answer(meta, /HRA/)).toContain('1 July 2026');
    const factor = { ...(BY_LEVEL.factor as Record<LevelKey, number>), '1': 1.9 };
    const lowest = await load({ ...BARE, factor });
    expect(answer(lowest.meta, /minimum basic pay/)).toContain('1.9 that makes ₹34,200');
    expect(answer((await load(BY_LEVEL)).meta, /What is the fitment factor/)).toContain(
      'recommends 2 to 2.2, depending on the level.',
    );
  });
});

describe('after the approval', () => {
  it('says so, and that the rules are still to come', async () => {
    const { meta, page, copied } = await load(APPROVED);
    expect(page).toContain(
      'The Cabinet approved the 8th Pay Commission’s figures on 10 November 2027.',
    );
    expect(page).toContain('Approved, rules to come');
    expect(copied()).toMatch(/^8th Pay Commission pay as approved, rules not yet notified\n/);
    expect(meta.title).toContain('Approved');
    const all = `${page} ${copied()} ${JSON.stringify(meta)}`;
    expect(all).not.toMatch(/Official\b|rules were notified on|notified the new pay rules on/);
    expect(all).not.toMatch(/recommended (fitment|factor|start)/i);
  });
});

describe('after the notification', () => {
  it('calls the figures official', async () => {
    const { meta, page, copied } = await load(NOTIFIED);
    expect(page).toContain('The government notified the new pay rules on 1 December 2027.');
    expect(page).toContain('2.1 (Official)');
    expect(page).toContain('By the notified rules');
    expect(copied()).toMatch(/^8th Pay Commission pay by the rules notified on 1 December 2027\n/);
    const all = `${page} ${copied()} ${JSON.stringify(meta)}`;
    expect(all).not.toMatch(
      /not final|aren’t final|to come|not yet notified|recommended (fitment|factor|start)/i,
    );
    expect(answer(meta, /When/)).toContain('notified on 1 December 2027');
    // It is still our working, not the office's.
    expect(meta.disclaimer).toContain('Your office');
  });
});

import type { Tool } from '@/data/types';
import { formatDate, formatNumber } from '@/lib/calculator/format';
import { calculatePay, type PayInput } from './logic';
import { officialFactor, stageOf, type Stage } from './official';
import { CHECKED, LEVELS, type Official } from './rates';
import { EXAMPLE } from './state';
import { inr, monthName } from './summary';
import { ADJECTIVE, factorText } from './words';

/**
 * The page's texts once there is an official entry in `rates.ts`, for each stage. The figures in
 * them are worked out by the calculator.
 */
type Copy = Pick<Tool, 'title' | 'description' | 'intro' | 'howTo' | 'faqs' | 'disclaimer'>;

const TITLES: Record<Stage, string> = {
  recommended: '8th Pay Commission Calculator: Recommended Pay & Arrears',
  approved: '8th Pay Commission Calculator: Approved Pay & Arrears',
  notified: '8th Pay Commission Salary Calculator: New Pay & Arrears',
};

const DESCRIPTIONS: Record<Stage, string> = {
  recommended:
    'Work out your basic pay, pay in hand and arrears from the 8th Pay Commission’s recommended figures, which aren’t final yet. For pensioners too.',
  approved:
    'Work out your basic pay, pay in hand and arrears from the 8th Pay Commission figures that the Cabinet approved. Rules still to come. For pensioners too.',
  notified:
    'Work out your new basic pay, pay in hand and month-by-month arrears by the 8th Pay Commission rules the government notified. For pensioners too.',
};

/** The example with other values. */
function example(input: Partial<PayInput> = {}) {
  const outcome = calculatePay({ ...EXAMPLE, ...input }, CHECKED);
  if (outcome.status !== 'ok') throw new Error('The example has no result.');
  return outcome.result;
}

const employee = () => {
  const result = example({ mode: 'employee' });
  if (result.mode !== 'employee') throw new Error('The example is an employee.');
  return result;
};

const pension = (factor: number) => {
  const result = example({ mode: 'pensioner', pension: 20_000, factor });
  if (result.mode !== 'pensioner') throw new Error('This is a pensioner.');
  return result;
};

/** "2.1", or "2 to 2.2, depending on the level". */
function factors({ factor }: Official): string {
  const all = LEVELS.map(({ key }) => (typeof factor === 'number' ? factor : factor[key]));
  const [least, most] = [Math.min(...all), Math.max(...all)];
  return least === most
    ? factorText(least)
    : `${factorText(least)} to ${factorText(most)}, depending on the level`;
}

export function officialCopy(official: Official): Copy {
  const stage = stageOf(official);
  const adjective = ADJECTIVE[stage];
  const { reported, approved, notified, startsOn, hra, matrix } = official;
  const worked = employee();
  const { factor } = worked;
  const start = startsOn && formatDate(startsOn);

  const news = {
    recommended: `The 8th Central Pay Commission reported on ${formatDate(reported)}. Its figures are recommendations, and the government can still change them.`,
    approved: `The Cabinet approved the 8th Central Pay Commission’s figures on ${formatDate(approved ?? '')}. The new pay rules aren’t notified yet.`,
    notified: `The government notified the pay rules that follow the 8th Central Pay Commission on ${formatDate(notified ?? '')}.`,
  }[stage];
  const says = {
    recommended: 'The 8th Pay Commission recommends',
    approved: 'For the 8th CPC the Cabinet approved',
    notified: 'The 8th CPC pay rules have',
  }[stage];
  const byFactor =
    worked.newBasic === worked.multiplied
      ? `becomes ${inr(worked.newBasic)}`
      : `comes to ${inr(worked.multiplied)}, and the new pay matrix makes it ${inr(worked.newBasic)}`;

  const when = {
    recommended: `Not decided yet. The Commission reported on ${formatDate(reported)}${start ? ` and recommends ${start} as the start date` : ''}. The government now has to accept the report and notify new pay rules. For the 7th CPC that took about eight months, from November 2015 to 25 July 2016.`,
    approved: `The Cabinet approved it on ${formatDate(approved ?? '')}${start ? `, and the new pay counts from ${start}` : ''}. It is paid once the new pay rules are notified. Arrears cover the months in between.`,
    notified: `The pay rules were notified on ${formatDate(notified ?? '')}${start ? `, and the new pay counts from ${start}` : ''}. Arrears cover the months until your office starts to pay it.`,
  }[stage];

  const forPensions = officialFactor({ mode: 'pensioner', level: '1' });
  const pensioner = pension(forPensions ?? factor);
  const relief = `against ${inr(pensioner.now.total)} a month with ${formatNumber(pensioner.now.drPercent)}% relief`;

  const lowest = matrix ? matrix['1'][0]! : null;
  const least = officialFactor({ mode: 'employee', level: '1' }) ?? factor;

  return {
    title: TITLES[stage],
    description: DESCRIPTIONS[stage],
    intro: `${news} Choose your pay level or pension to see your new basic pay, your pay now and after, and your arrears month by month at the DA in force each month. The calculator opens with the ${adjective} fitment factor, and you can set other factors beside it.`,
    howTo: [
      'Choose whether you are a serving employee or a pensioner.',
      'Pick your pay level and basic pay from the 7th CPC pay matrix, or type your basic pension.',
      'Set your city class, Transport Allowance and pension scheme to see pay in hand.',
      `Keep the ${adjective} fitment factor, or tap another one to compare.`,
      'Choose the months the arrears cover, and whether to include HRA.',
    ],
    faqs: [
      {
        q: 'What is the fitment factor in the 8th Pay Commission?',
        a: `The number your basic pay is multiplied by to get the new basic pay. ${says} ${factors(official)}. The 7th CPC used 2.57. At ${factorText(factor)} a basic pay of ${inr(worked.basic)} ${byFactor}.`,
      },
      {
        q: 'What happens to DA after the 8th Pay Commission?',
        a: 'DA is merged into the new basic pay through the fitment factor and restarts at 0%. So a factor has to be more than 1 + DA just to keep pay level: with DA at 63%, anything below 1.63 pays less than basic pay plus DA. The new DA then rises twice a year again.',
      },
      { q: 'When will the 8th Pay Commission be implemented?', a: when },
      {
        q: 'How are arrears calculated?',
        a: `For each month from the start date to the month before the new pay is paid: the new basic pay (plus any new DA) less the basic pay and DA paid that month. DA was 60% from January 2026 and 63% from July 2026. For a basic pay of ${inr(worked.basic)} at ${factorText(factor)}, ${monthName(worked.from).replace(/ \d+$/, '')} to ${monthName(worked.to)} comes to ${inr(worked.arrears)}.`,
      },
      {
        q: 'Is HRA included in the arrears?',
        a: hra
          ? `Not by default. The ${adjective} start of the new HRA is ${formatDate(hra.from)}. Switch HRA on, and it counts from then; until then the old HRA goes on.`
          : 'Not by default. Under the 7th CPC, new pay was backdated to 1 January 2016, but the revised HRA and other allowances were paid only from 1 July 2017. Switch HRA on if you expect it to be backdated this time.',
      },
      {
        q: 'How is a pension revised?',
        a: forPensions
          ? `The basic pension is multiplied by the ${adjective} factor of ${factorText(forPensions)}, and dearness relief restarts at 0%. A basic pension of ₹20,000 becomes ${inr(pensioner.newPension)}, ${relief}.`
          : `No factor for pensions has been given yet. In 2016 pensions were multiplied by 2.57, like pay. At ${factorText(factor)} a basic pension of ₹20,000 would become ${inr(pensioner.newPension)}, ${relief}.`,
      },
      {
        q: 'What will the minimum basic pay be under the 8th CPC?',
        a: lowest
          ? `${inr(lowest)} a month, the first cell of Level 1 in the ${adjective} pay matrix. The 7th CPC minimum is ₹18,000.`
          : `There is no new pay matrix yet. The 7th CPC minimum is ₹18,000, and at the ${adjective} factor of ${factorText(least)} that makes ${inr(Math.round(18_000 * least))}.`,
      },
    ],
    disclaimer: `${
      {
        recommended:
          'A projection, not a decision: the 8th Pay Commission’s recommendations aren’t final until the government approves them and notifies new pay rules.',
        approved:
          'A projection: the government approved these figures, but the new pay rules are still to come and their details can differ.',
        notified:
          'An estimate by the notified rules. Your office works out your real pay and arrears.',
      }[stage]
    } DA, dearness relief, HRA and Transport Allowance today come from the government’s orders; DA from 2027, DA on the new pay and any other factor are your assumptions. This site is not connected with the Government of India.`,
  };
}

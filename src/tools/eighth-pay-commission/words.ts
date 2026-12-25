import { formatDate, formatNumber } from '@/lib/calculator/format';
import { FACTOR_PRESETS, OFFICIAL, STATUS, type Official } from './rates';
import { officialFactor, stageOf, type Person, type Stage } from './official';

/**
 * How the calculator speaks about its figures at each stage. A recommendation is never called final
 * or official, and approved figures aren't called notified.
 */

export const factorText = (factor: number) => formatNumber(factor, { maxDecimals: 3 });

/** "the recommended factor". */
export const ADJECTIVE: Record<Stage, string> = {
  recommended: 'recommended',
  approved: 'approved',
  notified: 'official',
};

/** The box at the top, on where things stand. */
export function statusText(): string {
  if (!OFFICIAL)
    return `The 8th Pay Commission was set up on ${formatDate(STATUS.constituted)} and has ${STATUS.reportMonths} months to report, so its report is due around May 2027. No fitment factor, pay matrix or start date has been announced. 1 January 2026 is the expected start, going by the 6th and 7th Pay Commissions, not a decided date. Every new figure here is a projection.`;
  const { matrix, startsOn } = OFFICIAL;
  const stage = stageOf(OFFICIAL);
  return [
    where(OFFICIAL),
    !startsOn
      ? 'No start date has been given.'
      : stage === 'recommended'
        ? `It recommends ${formatDate(startsOn)} as the start date.`
        : `The new pay counts from ${formatDate(startsOn)}.`,
    ...(matrix ? [] : ['There is no new pay matrix yet, so new basic pay here is pay × factor.']),
    `Factors other than the ${ADJECTIVE[stage]} one are only for comparison.`,
  ].join(' ');
}

function where(official: Official): string {
  const { reported, approved, notified } = official;
  if (notified)
    return `The government notified the new pay rules on ${formatDate(notified)}. Your office works out your own pay by them.`;
  if (approved)
    return `The Cabinet approved the 8th Pay Commission’s figures on ${formatDate(approved)}. The new pay rules aren’t notified yet, and their details can still differ.`;
  return `The 8th Pay Commission reported on ${formatDate(reported)}. Its figures are recommendations: the government can still change them, and nothing is final until it approves them and notifies new pay rules.`;
}

/** The badge on a result. */
export function badge(isOfficial: boolean): { text: string; tone: 'warning' | 'success' } {
  if (!OFFICIAL) return { text: 'Projection', tone: 'warning' };
  if (!isOfficial) return { text: 'For comparison', tone: 'warning' };
  const stage = stageOf(OFFICIAL);
  if (stage === 'notified') return { text: 'By the notified rules', tone: 'success' };
  return {
    text: stage === 'approved' ? 'Approved, rules to come' : 'Recommended, not final',
    tone: 'warning',
  };
}

/** Under the factors to tap: where they come from. */
export function presetHint(person: Person): string {
  const official = officialFactor(person);
  const compared =
    '2.57 is what the 7th CPC used; 1.83 is a reported broker estimate and 3.833 a reported staff-side demand. The rest are round scenarios.';
  if (!OFFICIAL) return `None is official. ${compared}`;
  if (official === null)
    return `No factor for pensions has been given, so none is official. ${compared}`;
  const f = factorText(official);
  const says = {
    recommended: `The Commission recommends ${f}, which isn’t final.`,
    approved: `The Cabinet approved ${f}.`,
    notified: `The rules have ${f}.`,
  }[stageOf(OFFICIAL)];
  const isShown = FACTOR_PRESETS.some((preset) => preset.value === official);
  return isShown ? `${says} The others are for comparison.` : `${says} For comparison: ${compared}`;
}

/** Under the first month of the arrears. */
export function startHint(): string {
  if (!OFFICIAL) return '1 January 2026 is the expected start.';
  const { startsOn } = OFFICIAL;
  if (!startsOn) return 'No start date has been given.';
  return `${formatDate(startsOn)} is the ${ADJECTIVE[stageOf(OFFICIAL)]} start.`;
}

/** Under the choice to count HRA in the arrears. */
export function hraHint(): string {
  if (!OFFICIAL?.hra)
    return 'Under the 7th CPC, the new HRA was paid from 1 July 2017, not backdated to 2016.';
  return `New HRA is counted from ${formatDate(OFFICIAL.hra.from)}, its ${ADJECTIVE[stageOf(OFFICIAL)]} start.`;
}

/** The first line of a copied result. */
export function copiedTitle(person: Person, isOfficial: boolean): string {
  const whom = person.mode === 'pensioner' ? ' for a pensioner' : '';
  const projection = `8th Pay Commission projection${whom}`;
  if (!OFFICIAL) return `${projection} (nothing has been announced)`;
  const official = officialFactor(person);
  if (official === null) return `${projection} (no factor for pensions has been given)`;
  const stage = stageOf(OFFICIAL);
  if (!isOfficial)
    return `${projection} for comparison (${ADJECTIVE[stage]} factor: ${factorText(official)})`;
  const by = {
    recommended: 'as recommended, not final',
    approved: 'as approved, rules not yet notified',
    notified: `by the rules notified on ${formatDate(OFFICIAL.notified ?? '')}`,
  }[stage];
  return `8th Pay Commission ${person.mode === 'pensioner' ? 'pension' : 'pay'} ${by}`;
}

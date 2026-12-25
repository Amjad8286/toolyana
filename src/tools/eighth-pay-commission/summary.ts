import { formatMoney, formatNumber } from '@/lib/calculator/format';
import type { PayResult } from './logic';
import { presetsFor, type Person } from './official';
import { copiedTitle, factorText } from './words';

/** Whole rupees: ₹4,05,684. */
export const inr = (rupees: number) => formatMoney(rupees, 'INR', { decimals: 0 });

const LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "January 2026", or "Jan 2026" for tables. */
export function monthName(month: string, style: 'long' | 'short' = 'long'): string {
  const [year, m] = month.split('-');
  const name = LONG[Number(m) - 1] ?? '';
  return `${style === 'short' ? name.slice(0, 3) : name} ${year}`;
}

/** The factor with what it stands for: "2.57 (7th CPC)". */
export function factorLabel(result: PayResult): string {
  const preset = presetsFor(personOf(result)).find((p) => p.value === result.factor);
  return `${factorText(result.factor)} (${preset ? preset.tag : 'your own'})`;
}

/** Pensions have no level, and their factor doesn't depend on one. */
export const personOf = (result: PayResult): Person =>
  result.mode === 'employee' ? result : { mode: 'pensioner', level: '1' };

/** The result as plain lines for "Copy result": ready to paste into a message or a note. */
export function payText(result: PayResult): string {
  const period = `${monthName(result.from)} to ${monthName(result.to)}`;
  const out = [copiedTitle(personOf(result), result.isOfficial)];
  if (result.mode === 'employee') {
    const { now, projected } = result;
    out.push(
      `Fitment factor: ${factorLabel(result)}`,
      `New basic pay: ${inr(result.newBasic)} a month (now ${inr(result.basic)}, Level ${result.level})`,
      `Gross pay: ${inr(now.gross)} now, ${inr(projected.gross)} projected (${inr(Math.abs(result.gain))} ${result.gain >= 0 ? 'more' : 'less'} a month)`,
      `In hand before income tax: ${inr(now.inHand)} now, ${inr(projected.inHand)} projected`,
      `Arrears, ${period}: ${inr(result.arrears)} (${result.includeHra ? 'basic, DA and HRA' : 'basic and DA'})`,
      `After the revision: DA ${formatNumber(result.newDa)}%, HRA ${projected.hraPercent}%.`,
    );
  } else {
    const { now, projected } = result;
    out.push(
      `Fitment factor: ${factorLabel(result)}`,
      `New basic pension: ${inr(result.newPension)} a month (now ${inr(result.pension)})`,
      `Pension with dearness relief: ${inr(now.total)} now, ${inr(projected.total)} projected (${inr(Math.abs(result.gain))} ${result.gain >= 0 ? 'more' : 'less'} a month)`,
      `Arrears, ${period}: ${inr(result.arrears)}`,
    );
    if (result.newDa > 0)
      out.push(`Dearness relief after the revision: ${formatNumber(result.newDa)}%.`);
  }
  if (result.assumedMonths > 0) {
    const first = result.months.find((m) => m.assumed)!;
    out.push(
      `${result.mode === 'employee' ? 'DA' : 'Dearness relief'} from ${monthName(first.month)} assumed at ${formatNumber(result.daAssumption)}%.`,
    );
  }
  return out.join('\n');
}

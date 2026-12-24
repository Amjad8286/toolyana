import { formatMoney } from '@/lib/calculator/format';
import type { Blocked, DeductionKey, DeductionLine, TipsResult } from './logic';
import type { FilingStatus } from './rates';

/** Cents as whole dollars, or dollars and cents when there are cents: $1,224 or $5,999.94. */
export const usd = (cents: number) => formatMoney(cents / 100, 'USD', { decimals: 'auto' });

export const STATUS_NAME: Record<FilingStatus, string> = {
  single: 'single',
  mfj: 'married filing jointly',
  hoh: 'head of household',
  mfs: 'married filing separately',
};

export const DEDUCTION_NAME: Record<DeductionKey, string> = {
  tips: 'Tips',
  overtime: 'Overtime premium',
  car: 'Car loan interest',
  senior: 'Age 65 or over',
};

export const BLOCKED_REASON: Record<Blocked, string> = {
  separate: 'not for married filing separately',
  ssn: 'needs a valid Social Security number',
  occupation: 'the job is not on the IRS list of tipped occupations',
  voluntary: 'tips must be voluntary',
  flsa: 'overtime not required by the FLSA',
};

/** Whether a deduction line is worth showing: something was entered for it. */
export const entered = (line: DeductionLine) => line.amount > 0;

function deductionText(line: DeductionLine): string {
  const name = DEDUCTION_NAME[line.key];
  if (line.blocked) return `${name}: not claimable (${BLOCKED_REASON[line.blocked]})`;
  const lost = line.phaseOut > 0 ? ` (${usd(line.phaseOut)} lost to the income phase-out)` : '';
  if (line.key === 'senior') return `${name}: ${usd(line.deduction)}${lost}`;
  return `${name}: ${usd(line.deduction)} of the ${usd(line.limit)} limit${lost}`;
}

/** The result as plain lines for "Copy result": ready to paste into a message or a note. */
export function tipsText(result: TipsResult): string {
  const out = [
    `No tax on tips and overtime, ${result.year} (${STATUS_NAME[result.status]})`,
    `Estimated federal income tax saved: ${usd(result.saved)}`,
    `Total deduction: ${usd(result.total)}`,
  ];
  for (const line of result.deductions) {
    if (entered(line)) out.push(deductionText(line));
  }
  out.push(
    `Taxable income: ${usd(result.before.taxable)} before, ${usd(result.after.taxable)} after`,
    `Federal income tax: ${usd(result.before.tax)} before, ${usd(result.after.tax)} after`,
  );
  if (result.estimate) {
    out.push(
      `${result.year} figures are not published yet: estimated from ${Number(result.year) - 1}.`,
    );
  }
  out.push(
    'Social Security and Medicare tax still apply. This lowers your tax; it is not a refund.',
  );
  return out.join('\n');
}

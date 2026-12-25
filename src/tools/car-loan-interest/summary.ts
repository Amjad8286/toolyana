import { STATUS_NAME, usd } from '@/lib/us-tax/text';
import { MONTHS, type CarBlocked, type CarLoanResult, type Month } from './logic';

export const MONTH_NAME = Object.fromEntries(
  MONTHS.map((month) => [
    month,
    new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(
      Date.UTC(2026, Number(month) - 1, 1),
    ),
  ]),
) as Record<Month, string>;

/** "February 2026". */
export const monthYear = ({ month, year }: { month: number; year: number }) =>
  `${MONTH_NAME[String(month) as Month]} ${year}`;

/** Why nothing can be claimed, after "You can’t deduct this interest: ". */
export const BLOCKED_REASON: Record<CarBlocked, string> = {
  date: 'the loan has to be taken out after December 31, 2024',
  used: 'the vehicle has to be new, with you as its first owner',
  assembly: 'the vehicle’s final assembly has to be in the United States',
  business: 'the vehicle has to be for personal use more than half the time',
};

/** Why a year has no interest, as a sentence. */
export function quietReason({ chosen, loan, quiet }: CarLoanResult): string | null {
  if (!loan || quiet === null) return null;
  if (quiet === 'free') return 'A 0% loan has no interest to deduct.';
  return quiet === 'before'
    ? `Your first payment is in ${monthYear(loan.first)}, so there is no interest to deduct for ${chosen.year}.`
    : `Your last payment is in ${monthYear(loan.last)}, so there is no interest to deduct for ${chosen.year}.`;
}

/** The result as plain lines for "Copy result": ready to paste into a message or a note. */
export function carText(result: CarLoanResult): string {
  const { chosen, years, total, loan, split, blocked } = result;
  const out = [
    `Car loan interest deduction, ${chosen.year} (${STATUS_NAME[result.status]})`,
    `Estimated federal income tax saved: ${usd(chosen.change.saved)}`,
    `Interest paid: ${usd(chosen.interest)}`,
  ];
  if (split) {
    out.push(
      `Part of the loan that counts: ${usd(split.amount - split.excluded)} of ${usd(split.amount)}`,
    );
  }
  out.push(
    blocked
      ? `Not claimable: ${BLOCKED_REASON[blocked]}.`
      : `Deduction: ${usd(chosen.line.deduction)}${
          chosen.line.phaseOut > 0
            ? ` (${usd(chosen.line.phaseOut)} lost to the income phase-out)`
            : ''
        }`,
  );
  const reason = quietReason(result);
  if (reason) out.push(reason);
  if (loan) {
    out.push(`Monthly payment: ${usd(loan.payment)} for ${loan.months} months`);
    if (years.length > 1 && !blocked) {
      for (const y of years) {
        out.push(
          `${y.year}: ${usd(y.interest)} interest, ${usd(y.line.deduction)} deducted, ${usd(y.change.saved)} saved`,
        );
      }
      out.push(`Saved in all, 2025 to 2028: ${usd(total.saved)}`);
    }
  }
  if (chosen.estimate) {
    out.push(
      `${chosen.year} figures are not published yet: estimated from ${Number(chosen.year) - 1}.`,
    );
  }
  out.push('An estimate. It lowers your tax; it is not a refund.');
  return out.join('\n');
}

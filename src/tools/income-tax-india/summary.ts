import { toMinor } from '@/lib/calculator/money';
import { REGIME_NAME, rupees } from '@/lib/india-tax/text';
import type { TaxResult } from './logic';

/** What is left after the tax already paid, in rupees: to pay, or below nil a refund. */
export function balanceText(balance: number): string {
  if (balance === 0) return 'nothing left to pay';
  const amount = rupees(toMinor(Math.abs(balance)));
  return balance > 0 ? `${amount} still to pay` : `${amount} refund due`;
}

/** The result as plain lines for "Copy result": ready to paste into a message or a note. */
export function taxText({ year, regimes, better, saving, paid, shown }: TaxResult): string {
  const line = (name: string, { tax, totalIncome }: TaxResult['shown']) =>
    `${name}: ${rupees(toMinor(tax.total))} on a total income of ${rupees(toMinor(totalIncome))}`;
  const out = [
    `Income tax, tax year ${year}`,
    line('New regime', regimes.new),
    line('Old regime', regimes.old),
    better
      ? `The ${REGIME_NAME[better]} saves ${rupees(toMinor(saving))}.`
      : 'Both regimes come to the same tax.',
  ];
  if (paid > 0) {
    out.push(
      `Already paid: ${rupees(toMinor(paid))}`,
      `In the ${REGIME_NAME[shown.regime]}: ${balanceText(shown.balance)}`,
    );
  }
  return out.join('\n');
}

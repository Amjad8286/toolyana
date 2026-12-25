import { formatMoney, formatPercent } from '@/lib/calculator/format';
import type { TrumpResult } from './logic';

/** Cents as whole dollars: a projection to the cent would look more certain than it is. */
export const dollars = (cents: number) =>
  formatMoney(Math.round(cents / 100), 'USD', { decimals: 0 });

/** The same, with millions written short ("$3.21M"), so a table of them fits a phone. */
export const compactDollars = (cents: number) =>
  cents < 1e8 ? dollars(cents) : `${formatMoney(cents / 1e8, 'USD', { decimals: 2 })}M`;

export const yearsText = (years: number) => `${years} ${years === 1 ? 'year' : 'years'}`;

/** "a", "a and b", "a, b and c". */
const list = (parts: string[]) =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;

/** What is taxed as income when it comes out: everything family money didn't pay for. */
export const taxedParts = ({ growth, paidIn }: TrumpResult): string =>
  list([
    ...(growth > 0 ? ['the growth'] : []),
    ...(paidIn.pilot > 0 ? [`the government’s ${dollars(paidIn.pilot)}`] : []),
    ...(paidIn.employer > 0 ? ['employer money'] : []),
    ...(paidIn.gift > 0 ? ['the gift'] : []),
  ]);

/** Everything paid in, by whoever paid it, in cents. */
export const totalPaidIn = ({ paidIn }: TrumpResult) =>
  paidIn.family + paidIn.employer + paidIn.pilot + paidIn.gift;

/** The result as plain lines for "Copy result": no year of birth, so it is safe to share. */
export function trumpText(result: TrumpResult): string {
  const { end, years, balance, real, scenarios, chosen, paidIn, growth, taxed, later } = result;
  const others = scenarios
    .filter((_, i) => i !== chosen)
    .map((s) => ` At ${formatPercent(s.rate)}: ${dollars(s.balance)}.`)
    .join('');
  const at = (age: number) => dollars(later.find((l) => l.age === age)!.amounts[chosen]!.balance);
  const part = (label: string, cents: number) =>
    cents > 0 ? [`- ${label}: ${dollars(cents)}`] : [];
  return [
    'Trump Account projection',
    `On December 31, ${end}: ${dollars(balance)} (about ${dollars(real)} in today’s money)`,
    `Return: ${formatPercent(scenarios[chosen]!.rate)} a year.${others}`,
    `Paid in over ${yearsText(years)}: ${dollars(totalPaidIn(result))}`,
    ...part('Family and friends', paidIn.family),
    ...part('Employer', paidIn.employer),
    ...part('Government', paidIn.pilot),
    ...part('Gift', paidIn.gift),
    `Growth: ${dollars(growth)}`,
    `Taxed as income when it comes out: ${dollars(taxed)}`,
    `Left alone to 30: ${at(30)}. To 60: ${at(60)}.`,
    'A projection, not a promise. The value can go down as well as up.',
  ].join('\n');
}

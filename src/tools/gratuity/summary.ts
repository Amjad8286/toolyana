import { rupees } from '@/lib/india-tax/text';
import type { GratuityResult, Reason } from './logic';

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** A length of service: "7 years and 8 months". */
export function serviceText(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [
    ...(years > 0 || rest === 0 ? [count(years, 'year')] : []),
    ...(rest > 0 ? [count(rest, 'month')] : []),
  ];
  return parts.join(' and ');
}

/** All of the service, as entered. */
export const servedText = ({ service }: GratuityResult) =>
  serviceText(service.years * 12 + service.months);

/** The wage's name: outside the law, tax looks at the average of ten months. */
export const wageName = (covered: boolean) =>
  covered ? 'Monthly basic pay and DA' : 'Average monthly basic pay and DA';

/** The figure at the top: what the law requires, or what is paid when it requires nothing. */
export function headline(result: GratuityResult | null): { label: string; value: string } {
  if (result && result.due === 0 && result.paid > 0) {
    return { label: 'Gratuity the employer pays', value: rupees(result.paid) };
  }
  return { label: 'Gratuity due by law', value: result ? rupees(result.due) : '—' };
}

const REASON: Record<Reason, (result: GratuityResult) => string> = {
  notCovered: () => 'as the law doesn’t cover the employer',
  under5: ({ rules }) => `as leaving a permanent job takes ${count(rules.minYears, 'year')}`,
  fixedUnder1: ({ rules }) => `as a fixed-term job takes ${count(rules.minYearsFixed, 'year')}`,
  sixMonths: ({ rules }) =>
    `as a part year counts only when it is over ${count(rules.partYearOverMonths, 'month')}`,
};

/** The result as plain lines for "Copy result": ready to paste into a message or a note. */
export function gratuityText(result: GratuityResult): string {
  const { wage, countedMonths, service, reason, due, paid, entered, tax } = result;
  const allTaxFree = !entered && due > 0;
  const rounded = !reason && countedMonths !== service.years * 12 + service.months;
  const out = [
    'Gratuity',
    `${wageName(reason !== 'notCovered')}: ${rupees(wage.basic)}${
      wage.raised ? `, counted as ${rupees(wage.used)} (half of all pay)` : ''
    }`,
    `Service: ${servedText(result)}${rounded ? `, counted as ${serviceText(countedMonths)}` : ''}`,
    reason
      ? `Due by law: nothing, ${REASON[reason](result)}`
      : `Due by law: ${rupees(due)}${allTaxFree ? ', all of it tax-free' : ''}`,
  ];
  if (entered) {
    out.push(
      `Employer pays: ${rupees(paid)}`,
      `Tax-free: ${rupees(tax.free)}`,
      `Taxable: ${rupees(tax.taxable)}`,
    );
  }
  return out.join('\n');
}

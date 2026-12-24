import { formatMoney } from '@/lib/calculator/format';
import type { Regime, SalaryResult } from './logic';

/** Paise as whole rupees: ₹10,96,654. */
export const rupees = (paise: number) => formatMoney(paise / 100, 'INR', { decimals: 0 });

export const REGIME_NAME: Record<Regime, string> = { new: 'new regime', old: 'old regime' };

/** The result as plain lines for "Copy result": ready to paste into a message or a note. */
export function salaryText(result: SalaryResult): string {
  const { chosen, regimes, pf, esi, pt, variable } = result;
  const other = chosen.regime === 'new' ? regimes.old : regimes.new;
  const year = chosen.year;
  const out = [
    `In-hand salary, tax year ${result.taxYear} (${REGIME_NAME[chosen.regime]})`,
    `CTC: ${rupees(result.ctc)} a year`,
    `In-hand: ${rupees(chosen.inHandMonth * 100)} a month, ${rupees(chosen.inHandYear)} a year`,
    `Gross pay: ${rupees(year.gross)} a year`,
  ];
  if (variable.amount > 0) {
    out.push(
      `Variable pay: ${rupees(variable.amount)} a year, ${variable.counted ? 'counted' : 'not counted'}`,
    );
  }
  out.push(`Your PF: ${rupees(pf.employee)} a year`);
  if (pf.vpf > 0) out.push(`Voluntary PF: ${rupees(pf.vpf)} a year`);
  if (esi.employee > 0) out.push(`ESI: ${rupees(esi.employee)} a year`);
  out.push(`Professional tax: ${rupees(pt.yearly)} a year`);
  if (result.otherDeductions > 0) {
    out.push(`Other deductions: ${rupees(result.otherDeductions)} a year`);
  }
  out.push(`Income tax: ${rupees(year.tax)} a year`);
  const otherName = other.regime === 'new' ? 'New regime' : 'Old regime';
  out.push(
    `${otherName}: ${rupees(other.year.tax)} tax a year, ${rupees(other.inHandMonth * 100)} a month in hand`,
  );
  out.push(
    result.better
      ? `The ${REGIME_NAME[result.better]} saves ${rupees(result.saving * 100)} a year.`
      : 'Both regimes come to the same tax.',
  );
  return out.join('\n');
}

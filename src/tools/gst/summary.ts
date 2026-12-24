import { formatMoney, formatNumber, formatPercent } from '@/lib/calculator/format';
import type { GstResult, Supply } from './logic';

/** The tax names for a supply: CGST and SGST (or UTGST), or IGST. */
export function taxNames(supply: Supply, territory: boolean): string[] {
  return supply === 'inter' ? ['IGST'] : ['CGST', territory ? 'UTGST' : 'SGST'];
}

/** Paise as rupees, always to the paisa, as on an invoice. */
const rupees = (paise: number) => formatMoney(paise / 100, 'INR', { decimals: 2 });

/** Half a rate, for CGST and SGST: 9% of 18%, 0.125% of 0.25%. */
export const halfRate = (rate: number) => formatPercent(rate / 2, 4);

/**
 * The result as plain lines for "Copy result": ready to paste into an invoice note or a message.
 */
export function invoiceText(result: GstResult, { territory }: { territory: boolean }): string {
  const { mode, supply, totals, lines } = result;
  const [central, state] = taxNames(supply, territory);
  const out = [
    `GST: ${mode === 'add' ? 'added to the price' : 'taken out of the price'}, ${
      supply === 'intra' ? 'within the state' : 'between states'
    }`,
  ];

  if (lines.length > 1 || result.byRate.length > 1) {
    lines.forEach((line, i) => {
      out.push(
        `Line ${i + 1}: ${formatNumber(line.quantity, { maxDecimals: 3 })} × ${rupees(line.unit)} at ${formatPercent(line.rate)}, taxable ${rupees(line.taxable)}, GST ${rupees(line.tax)}`,
      );
    });
    for (const group of result.byRate) {
      out.push(
        `At ${formatPercent(group.rate)}: taxable ${rupees(group.taxable)}, GST ${rupees(group.tax)}`,
      );
    }
    out.push(`Taxable value: ${rupees(totals.taxable)}`);
    if (supply === 'intra') {
      out.push(`${central}: ${rupees(totals.cgst)}`, `${state}: ${rupees(totals.sgst)}`);
    } else {
      out.push(`${central}: ${rupees(totals.igst)}`);
    }
  } else {
    const line = lines[0]!;
    if (mode === 'remove') {
      out.push(
        line.quantity === 1
          ? `Price including GST: ${rupees(line.gross)}`
          : `Price including GST: ${formatNumber(line.quantity, { maxDecimals: 3 })} × ${rupees(line.unit)} = ${rupees(line.gross)}`,
      );
    } else if (line.quantity !== 1) {
      out.push(
        `Price: ${formatNumber(line.quantity, { maxDecimals: 3 })} × ${rupees(line.unit)} = ${rupees(line.gross)}`,
      );
    }
    if (line.discount > 0) {
      const pct = line.discountPercent === null ? '' : ` (${formatPercent(line.discountPercent)})`;
      out.push(`Discount${pct}: −${rupees(line.discount)}`);
    }
    out.push(`Taxable value: ${rupees(line.taxable)}`);
    if (supply === 'intra') {
      out.push(
        `${central} at ${halfRate(line.rate)}: ${rupees(line.cgst)}`,
        `${state} at ${halfRate(line.rate)}: ${rupees(line.sgst)}`,
      );
    } else {
      out.push(`${central} at ${formatPercent(line.rate)}: ${rupees(line.igst)}`);
    }
  }

  out.push(`Total GST: ${rupees(totals.tax)}`);
  if (totals.roundOff !== 0) out.push(`Round-off: ${rupees(totals.roundOff)}`);
  out.push(`Total: ${rupees(totals.total)}`);
  return out.join('\n');
}

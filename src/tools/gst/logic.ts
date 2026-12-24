import { formatMoney } from '@/lib/calculator/format';
import { HUNDRED_PERCENT, mulDivRound, rateToMilli, toMinor } from '@/lib/calculator/money';

/**
 * GST on a price, in whole paise. Add: the price is before tax, `tax = taxable × rate ÷ 100`.
 * Remove: the price includes tax, `taxable = price × 100 ÷ (100 + rate)`. Within a state, CGST
 * and SGST (or UTGST) are each worked out at half the rate and rounded to the paisa on their own,
 * so the two are always equal; when tax is removed, the paisa that rounding leaves over shows as
 * a round-off. An itemised invoice rounds each line, then totals them by rate.
 */

export type GstMode = 'add' | 'remove';
/** Within a state (CGST + SGST or UTGST) or between states (IGST). */
export type Supply = 'intra' | 'inter';
export type DiscountKind = 'percent' | 'amount';

export interface GstLine {
  /** Price of one, in rupees: before tax (Add) or including it (Remove). */
  amount: number | '';
  /** Percent. */
  rate: number | '';
  quantity: number | '';
}

export interface GstInput {
  mode: GstMode;
  supply: Supply;
  amount: number | '';
  rate: number | '';
  quantity: number | '';
  /** Before tax, in Add mode only. */
  discount: number | '';
  discountKind: DiscountKind;
  itemised: boolean;
  lines: GstLine[];
}

/** One line, in paise. `gross` is price × quantity, before any discount. */
export interface GstAmounts {
  gross: number;
  discount: number;
  taxable: number;
  cgst: number;
  /** SGST, or UTGST in a union territory without a legislature. */
  sgst: number;
  igst: number;
  tax: number;
  total: number;
  /** What the entered total and the rounded parts differ by (Remove mode only). */
  roundOff: number;
}

export interface GstLineResult extends GstAmounts {
  rate: number;
  quantity: number;
  /** Price of one, in paise. */
  unit: number;
  /** The discount as entered, when it was a percentage. */
  discountPercent: number | null;
}

export interface GstRateGroup {
  rate: number;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
  total: number;
  roundOff: number;
}

export interface GstResult {
  mode: GstMode;
  supply: Supply;
  lines: GstLineResult[];
  /** The lines totalled by rate, lowest rate first. */
  byRate: GstRateGroup[];
  totals: GstAmounts;
}

export interface LineErrors {
  amount?: string;
  rate?: string;
  quantity?: string;
}

export interface GstErrors extends LineErrors {
  discount?: string;
  /** Errors in an itemised invoice, by line index. */
  lines?: Record<number, LineErrors>;
}

export type GstOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: GstErrors }
  | { status: 'ok'; result: GstResult };

/** Highest price × quantity: ₹1,00,000 crore, well inside exact integer maths in paise. */
export const MAX_TOTAL = 1e12;
export const MAX_QUANTITY = 1_000_000;
export const MAX_LINES = 20;

const QUANTITY_SCALE = 1000; // quantities to three decimals: 2.5 kg, 0.125 m

function lineErrors(line: GstLine): LineErrors {
  const errors: LineErrors = {};
  if (line.rate === '') errors.rate = 'Enter a GST rate, such as 18.';
  else if (!(line.rate >= 0 && line.rate <= 100)) errors.rate = 'Enter a rate from 0 to 100%.';
  if (line.quantity === '' || !(line.quantity > 0)) {
    errors.quantity = 'Enter a quantity above 0.';
  } else if (line.quantity > MAX_QUANTITY) {
    errors.quantity = 'Enter a quantity up to 10,00,000.';
  }
  if (
    line.amount !== '' &&
    (!(line.amount >= 0) || line.amount * (Number(line.quantity) || 1) > MAX_TOTAL)
  ) {
    errors.amount = 'Keep the price under ₹1,00,000 crore (with the quantity).';
  }
  return errors;
}

const isEmpty = (errors: object) => Object.keys(errors).length === 0;

/** One line, assumed valid: everything in paise. */
function calculateLine(
  mode: GstMode,
  supply: Supply,
  line: { amount: number; rate: number; quantity: number },
  discount: { kind: DiscountKind; value: number } | null,
): GstLineResult {
  const unit = toMinor(line.amount);
  const quantityMilli = Math.round(line.quantity * QUANTITY_SCALE);
  const gross = mulDivRound(unit, quantityMilli, QUANTITY_SCALE);
  const rateMilli = rateToMilli(line.rate);

  let discountMinor = 0;
  if (mode === 'add' && discount) {
    discountMinor =
      discount.kind === 'percent'
        ? mulDivRound(gross, rateToMilli(discount.value), HUNDRED_PERCENT)
        : Math.min(gross, toMinor(discount.value));
  }

  // Add: what's entered is the taxable value. Remove: take the tax out of the total first.
  const taxable =
    mode === 'add'
      ? gross - discountMinor
      : mulDivRound(gross, HUNDRED_PERCENT, HUNDRED_PERCENT + rateMilli);

  const half = supply === 'intra' ? mulDivRound(taxable, rateMilli, 2 * HUNDRED_PERCENT) : 0;
  const igst = supply === 'inter' ? mulDivRound(taxable, rateMilli, HUNDRED_PERCENT) : 0;
  const tax = 2 * half + igst;
  const total = mode === 'add' ? taxable + tax : gross;
  const roundOff = mode === 'add' ? 0 : gross - (taxable + tax);

  return {
    rate: line.rate,
    quantity: line.quantity,
    unit,
    discountPercent: mode === 'add' && discount?.kind === 'percent' ? discount.value : null,
    gross,
    discount: discountMinor,
    taxable,
    cgst: half,
    sgst: half,
    igst,
    tax,
    total,
    roundOff: roundOff === 0 ? 0 : roundOff,
  };
}

const zero = (): GstAmounts => ({
  gross: 0,
  discount: 0,
  taxable: 0,
  cgst: 0,
  sgst: 0,
  igst: 0,
  tax: 0,
  total: 0,
  roundOff: 0,
});

function addUp(lines: GstLineResult[]): GstAmounts {
  const sum = zero();
  for (const line of lines) {
    for (const key of Object.keys(sum) as (keyof GstAmounts)[]) sum[key] += line[key];
  }
  return sum;
}

function groupByRate(lines: GstLineResult[]): GstRateGroup[] {
  const groups = new Map<number, GstLineResult[]>();
  for (const line of lines) groups.set(line.rate, [...(groups.get(line.rate) ?? []), line]);
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rate, members]) => {
      const { taxable, cgst, sgst, igst, tax, total, roundOff } = addUp(members);
      return { rate, taxable, cgst, sgst, igst, tax, total, roundOff };
    });
}

export function calculateGst(input: GstInput): GstOutcome {
  const { mode, supply } = input;

  if (input.itemised) {
    const lines = input.lines.slice(0, MAX_LINES);
    const filled = lines.map((line, i) => ({ line, i })).filter(({ line }) => line.amount !== '');
    if (filled.length === 0) return { status: 'empty' };
    const errors: Record<number, LineErrors> = {};
    for (const { line, i } of filled) {
      const found = lineErrors(line);
      if (!isEmpty(found)) errors[i] = found;
    }
    if (!isEmpty(errors)) return { status: 'invalid', errors: { lines: errors } };
    const results = filled.map(({ line }) =>
      calculateLine(mode, supply, line as { amount: number; rate: number; quantity: number }, null),
    );
    return {
      status: 'ok',
      result: {
        mode,
        supply,
        lines: results,
        byRate: groupByRate(results),
        totals: addUp(results),
      },
    };
  }

  if (input.amount === '') return { status: 'empty' };
  const errors: GstErrors = lineErrors(input);
  let discount: { kind: DiscountKind; value: number } | null = null;
  if (mode === 'add' && input.discount !== '' && input.discount !== 0) {
    if (input.discountKind === 'percent') {
      if (!(input.discount >= 0 && input.discount <= 100)) {
        errors.discount = 'Enter a discount from 0 to 100%.';
      }
    } else if (isEmpty(errors)) {
      const gross = mulDivRound(
        toMinor(input.amount),
        Math.round(Number(input.quantity) * QUANTITY_SCALE),
        QUANTITY_SCALE,
      );
      if (!(input.discount >= 0) || toMinor(input.discount) > gross) {
        errors.discount = `The discount can’t be more than the price (${formatMoney(gross / 100, 'INR')}).`;
      }
    }
    discount = { kind: input.discountKind, value: input.discount };
  }
  if (!isEmpty(errors)) return { status: 'invalid', errors };

  const line = calculateLine(
    mode,
    supply,
    { amount: input.amount, rate: input.rate as number, quantity: input.quantity as number },
    discount,
  );
  return {
    status: 'ok',
    result: { mode, supply, lines: [line], byRate: groupByRate([line]), totals: addUp([line]) },
  };
}

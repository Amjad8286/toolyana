/**
 * Money maths in whole paise or cents. Amounts entered have at most two decimals, so turning them
 * into minor units is exact; every product and quotient after that is done in integers (BigInt in
 * the middle, where it can pass 2^53) and rounded once, where a rule says to round.
 */

/** Rupees or dollars (at most two decimals) to paise or cents. */
export const toMinor = (major: number): number => {
  const minor = Math.round(major * 100);
  return minor === 0 ? 0 : minor;
};

/** Paise or cents back to rupees or dollars. */
export const fromMinor = (minor: number): number => minor / 100;

/** round(a × b ÷ c) for integers, halves rounded away from zero, exactly. */
export function mulDivRound(a: number, b: number, c: number): number {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(c)) {
    throw new RangeError('mulDivRound needs whole numbers');
  }
  if (c <= 0) throw new RangeError('mulDivRound needs a positive divisor');
  const negative = a < 0 !== b < 0 && a !== 0 && b !== 0;
  const product = BigInt(Math.abs(a)) * BigInt(Math.abs(b));
  const divisor = BigInt(c);
  const quotient = product / divisor;
  const rounded = (product % divisor) * 2n >= divisor ? quotient + 1n : quotient;
  const n = Number(rounded);
  return n === 0 ? 0 : negative ? -n : n;
}

/**
 * ceil(a × b ÷ c) for whole numbers that are not negative, exactly: for rules that pay any
 * fraction as the next unit, such as NPS and dearness relief.
 */
export function mulDivCeil(a: number, b: number, c: number): number {
  if (![a, b, c].every((n) => Number.isSafeInteger(n) && n >= 0)) {
    throw new RangeError('mulDivCeil needs whole numbers, not negative');
  }
  if (c === 0) throw new RangeError('mulDivCeil needs a positive divisor');
  const product = BigInt(a) * BigInt(b);
  const divisor = BigInt(c);
  const quotient = product / divisor;
  return Number(product % divisor > 0n ? quotient + 1n : quotient);
}

/** A percentage rate in thousandths of a percent: 18% is 18,000 and 0.125% is 125. */
export const rateToMilli = (ratePercent: number): number => Math.round(ratePercent * 1000);

/** 100% in thousandths of a percent. */
export const HUNDRED_PERCENT = 100_000;

/** `rateMilli` thousandths of a percent of an amount in minor units, rounded to the paisa. */
export const percentOfMinor = (minor: number, rateMilli: number): number =>
  mulDivRound(minor, rateMilli, HUNDRED_PERCENT);

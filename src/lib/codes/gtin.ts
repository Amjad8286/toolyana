/**
 * The last digit of a GS1 number, worked out from the ones before it. It is the same sum for a
 * product number of any length and for a pallet's (SSCC).
 */
export function checkDigit(digits: string): string {
  let sum = 0;
  // From the right, digits count three times and once in turn.
  for (let i = digits.length - 1, times = 3; i >= 0; i--, times = 4 - times)
    sum += Number(digits[i]) * times;
  return String((10 - (sum % 10)) % 10);
}

/** Whether a number ends with its right check digit. */
export const isValidGtin = (digits: string): boolean =>
  /^\d{2,}$/.test(digits) && checkDigit(digits.slice(0, -1)) === digits.at(-1);

/**
 * Whether a number, written with 14 digits, is one that a shop or a company gives out itself. It
 * means something else in the next shop.
 */
export function isOwnNumber(gtin: string): boolean {
  const short = /^0{6}([02])/.test(gtin); // 8 digits, starting with 0 or 2
  return short || /^.(02|04|2)/.test(gtin);
}

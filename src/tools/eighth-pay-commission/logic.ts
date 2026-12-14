export type CityClass = 'X' | 'Y' | 'Z';

export interface PayCommissionInput {
  /** Current basic pay under the 7th CPC (₹/month) */
  currentBasic: number;
  /** Current DA as a percentage, e.g. 63 */
  currentDaPercent: number;
  cityClass: CityClass;
  fitmentFactor: number;
  /** HRA rates assumed after revision, percent of basic */
  newHraRates?: Record<CityClass, number>;
  /** Months of arrears from the effective date (1 Jan 2026) */
  arrearMonths: number;
}

export interface PayCommissionResult {
  newBasic: number;
  current: { basic: number; da: number; hra: number; gross: number };
  revised: { basic: number; da: number; hra: number; gross: number };
  monthlyIncrease: number;
  increasePercent: number;
  arrears: number;
}

export const MIN_BASIC_7TH_CPC = 18_000;
export const CURRENT_DA_PERCENT = 63; // from 1 July 2026
export const FITMENT_PRESETS = [1.92, 2.28, 2.57, 2.86] as const;

/** 7th CPC HRA once DA crossed 50%: 30 / 20 / 10 percent. */
export function currentHraRate(city: CityClass, daPercent: number): number {
  const table: Record<CityClass, [number, number, number]> = {
    X: [24, 27, 30],
    Y: [16, 18, 20],
    Z: [8, 9, 10],
  };
  const [base, mid, high] = table[city];
  if (daPercent >= 50) return high;
  if (daPercent >= 25) return mid;
  return base;
}

export const DEFAULT_NEW_HRA: Record<CityClass, number> = { X: 24, Y: 16, Z: 8 };

const pct = (amount: number, percent: number) => Math.round((amount * percent) / 100);

export function calculatePayCommission(input: PayCommissionInput): PayCommissionResult {
  const basic = Math.max(0, Math.round(input.currentBasic || 0));
  const daPercent = Math.max(0, input.currentDaPercent || 0);
  const factor = Math.max(0, input.fitmentFactor || 0);
  const months = Math.max(0, Math.floor(input.arrearMonths || 0));
  const newHra = input.newHraRates ?? DEFAULT_NEW_HRA;

  const curDa = pct(basic, daPercent);
  const curHra = pct(basic, currentHraRate(input.cityClass, daPercent));
  const curGross = basic + curDa + curHra;

  const newBasic = Math.round(basic * factor);
  const revHra = pct(newBasic, newHra[input.cityClass]);
  const revGross = newBasic + revHra; // DA resets to 0%

  const monthlyIncrease = revGross - curGross;

  return {
    newBasic,
    current: { basic, da: curDa, hra: curHra, gross: curGross },
    revised: { basic: newBasic, da: 0, hra: revHra, gross: revGross },
    monthlyIncrease,
    increasePercent: curGross > 0 ? (monthlyIncrease / curGross) * 100 : 0,
    arrears: Math.max(0, monthlyIncrease) * months,
  };
}

/** Months from 1 Jan 2026 up to (and including) the given month. */
export function monthsSinceEffective(now: Date = new Date()): number {
  return Math.max(0, (now.getFullYear() - 2026) * 12 + now.getMonth() + 1);
}

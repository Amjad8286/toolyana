import { formatMoney } from '@/lib/calculator/format';
import type { AgeGroup } from './rates';
import type { GainKey, Regime } from './logic';

/** Paise as whole rupees: ₹10,96,654. */
export const rupees = (paise: number) => formatMoney(paise / 100, 'INR', { decimals: 0 });

/** Paise with their paise, for the working: ₹652.40. */
export const exact = (paise: number) => formatMoney(paise / 100, 'INR', { decimals: 'auto' });

/** For a sentence: "the new regime". */
export const REGIME_NAME: Record<Regime, string> = { new: 'new regime', old: 'old regime' };

export const AGE_OPTIONS: { value: AgeGroup; label: string }[] = [
  { value: 'under60', label: 'Under 60' },
  { value: '60to79', label: '60 to 79' },
  { value: '80plus', label: '80 or more' },
];

/** Gains by how they are taxed, for a table or the working. */
export const GAIN_NAME: Record<GainKey, string> = {
  listedShort: 'Listed shares and equity funds, short-term',
  long: 'Other long-term gains',
  listedLong: 'Listed shares and equity funds, long-term',
};

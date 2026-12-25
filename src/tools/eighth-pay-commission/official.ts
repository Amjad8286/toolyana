import type { PayInput } from './logic';
import { FACTOR_PRESETS, OFFICIAL, type FactorPreset, type Official } from './rates';

/** What follows from the official entry in `rates.ts`, for as far as there is one. */

/** How final the figures are. */
export type Stage = 'recommended' | 'approved' | 'notified';

export const stageOf = ({ approved, notified }: Official): Stage =>
  notified ? 'notified' : approved ? 'approved' : 'recommended';

/** One word for a factor of each stage. Only what is in the rules is called official. */
const TAGS: Record<Stage, string> = {
  recommended: 'Recommended',
  approved: 'Approved',
  notified: 'Official',
};

/** Whom a factor is for. */
export type Person = Pick<PayInput, 'mode' | 'level'>;

/** The official factor for a person, or null while there is none. */
export function officialFactor({ mode, level }: Person): number | null {
  if (!OFFICIAL) return null;
  if (mode === 'pensioner') return OFFICIAL.pensionFactor;
  const { factor } = OFFICIAL;
  return typeof factor === 'number' ? factor : factor[level];
}

/** The factors to tap: the official one first, and the others for comparison. */
export function presetsFor(person: Person): readonly FactorPreset[] {
  const value = officialFactor(person);
  if (!OFFICIAL || value === null) return FACTOR_PRESETS;
  return [
    { value, kind: 'official', tag: TAGS[stageOf(OFFICIAL)] },
    ...FACTOR_PRESETS.filter((preset) => preset.value !== value),
  ];
}

/**
 * The official factor can differ by level and for pensioners. Whoever had it before a change of
 * either has it after the change too; a factor of their own stays.
 */
export function followFactor(before: PayInput, after: PayInput): PayInput {
  if (after.factor !== before.factor || before.factor !== officialFactor(before)) return after;
  return { ...after, factor: officialFactor(after) ?? after.factor };
}

/** The first of a level's cells that is not below an amount, or its last one. */
export const cellFor = (cells: readonly number[], amount: number): number =>
  cells.find((cell) => cell >= amount) ?? cells.at(-1)!;

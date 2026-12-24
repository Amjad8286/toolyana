export type FilingStatus = 'single' | 'hoh' | 'mfj' | 'mfs';

export interface TipsOvertimeInput {
  filingStatus: FilingStatus;
  /** Modified adjusted gross income in USD */
  magi: number;
  qualifiedTips: number;
  /** Premium portion of overtime pay (the "half" in time-and-a-half) */
  overtimePremium: number;
  /** Marginal federal income tax rate, e.g. 0.22 */
  marginalRate: number;
}

export interface TipsOvertimeResult {
  eligible: boolean;
  /** The most that can be deducted before the phase-out: $25,000 of tips per return. */
  tipsLimit: number;
  /** $12,500, or $25,000 on a joint return. */
  overtimeLimit: number;
  /** Taken off each deduction (never below zero), after its limit. */
  phaseOutReduction: number;
  tipsDeduction: number;
  overtimeDeduction: number;
  totalDeduction: number;
  estimatedTaxSaved: number;
  notes: string[];
}

export const TIPS_CAP = 25_000;
export const OVERTIME_CAP_SINGLE = 12_500;
export const OVERTIME_CAP_JOINT = 25_000;
export const PHASE_OUT_START_SINGLE = 150_000;
export const PHASE_OUT_START_JOINT = 300_000;
/**
 * Each deduction is reduced by $100 for every full $1,000 of MAGI over the threshold. The
 * reduction comes off the smaller of the amount and its limit (Schedule 1-A, lines 9-15 and
 * 21-27), not off the limit.
 */
export const REDUCTION_PER_1000 = 100;

export const FEDERAL_BRACKETS = [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37] as const;

const clampMoney = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** The FLSA requires time and a half: only that half-time premium is qualified overtime. */
const FLSA_PREMIUM = 0.5;

/**
 * Qualified overtime premium from hours worked at an overtime multiplier (1.5 = time and a
 * half). Pay above time and a half, such as double time, counts only for the half-time part
 * federal law requires (Notice 2025-69).
 */
export function overtimePremiumFromHours(hours: number, regularRate: number, multiplier = 1.5) {
  const premium = Math.min(FLSA_PREMIUM, Math.max(0, multiplier - 1));
  return clampMoney(hours) * clampMoney(regularRate) * premium;
}

export function phaseOutReduction(magi: number, joint: boolean) {
  const start = joint ? PHASE_OUT_START_JOINT : PHASE_OUT_START_SINGLE;
  const excess = clampMoney(magi) - start;
  if (excess <= 0) return 0;
  return Math.floor(excess / 1000) * REDUCTION_PER_1000;
}

export function calculateTipsOvertime(input: TipsOvertimeInput): TipsOvertimeResult {
  const notes: string[] = [];
  const joint = input.filingStatus === 'mfj';

  if (input.filingStatus === 'mfs') {
    return {
      eligible: false,
      tipsLimit: 0,
      overtimeLimit: 0,
      phaseOutReduction: 0,
      tipsDeduction: 0,
      overtimeDeduction: 0,
      totalDeduction: 0,
      estimatedTaxSaved: 0,
      notes: ['Married couples must file a joint return to claim these deductions.'],
    };
  }

  const reduction = phaseOutReduction(input.magi, joint);
  const tipsLimit = TIPS_CAP;
  const overtimeLimit = joint ? OVERTIME_CAP_JOINT : OVERTIME_CAP_SINGLE;

  const tipsDeduction = Math.max(
    0,
    Math.min(clampMoney(input.qualifiedTips), tipsLimit) - reduction,
  );
  const overtimeDeduction = Math.max(
    0,
    Math.min(clampMoney(input.overtimePremium), overtimeLimit) - reduction,
  );
  const totalDeduction = tipsDeduction + overtimeDeduction;

  if (reduction > 0) {
    notes.push(
      `Your income is above the phase-out threshold, so each deduction is reduced by $${reduction.toLocaleString('en-US')}.`,
    );
  }
  if (clampMoney(input.qualifiedTips) > tipsLimit) {
    notes.push('Your tips are above the deduction limit; only the capped amount is deductible.');
  }
  if (clampMoney(input.overtimePremium) > overtimeLimit) {
    notes.push(
      'Your overtime premium is above the deduction limit; only the capped amount is deductible.',
    );
  }

  return {
    eligible: true,
    tipsLimit,
    overtimeLimit,
    phaseOutReduction: reduction,
    tipsDeduction,
    overtimeDeduction,
    totalDeduction,
    estimatedTaxSaved: Math.round(totalDeduction * clampMoney(input.marginalRate)),
    notes,
  };
}

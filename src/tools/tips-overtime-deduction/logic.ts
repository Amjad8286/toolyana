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
  tipsCap: number;
  overtimeCap: number;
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
/** Each cap is reduced by $100 for every full $1,000 of MAGI over the threshold. */
export const REDUCTION_PER_1000 = 100;

export const FEDERAL_BRACKETS = [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37] as const;

const clampMoney = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** Overtime premium from hours worked at an overtime multiplier (1.5 = time and a half). */
export function overtimePremiumFromHours(hours: number, regularRate: number, multiplier = 1.5) {
  return clampMoney(hours) * clampMoney(regularRate) * Math.max(0, multiplier - 1);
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
      tipsCap: 0,
      overtimeCap: 0,
      phaseOutReduction: 0,
      tipsDeduction: 0,
      overtimeDeduction: 0,
      totalDeduction: 0,
      estimatedTaxSaved: 0,
      notes: ['Married couples must file a joint return to claim these deductions.'],
    };
  }

  const reduction = phaseOutReduction(input.magi, joint);
  const tipsCap = Math.max(0, TIPS_CAP - reduction);
  const overtimeCap = Math.max(0, (joint ? OVERTIME_CAP_JOINT : OVERTIME_CAP_SINGLE) - reduction);

  const tipsDeduction = Math.min(clampMoney(input.qualifiedTips), tipsCap);
  const overtimeDeduction = Math.min(clampMoney(input.overtimePremium), overtimeCap);
  const totalDeduction = tipsDeduction + overtimeDeduction;

  if (reduction > 0) {
    notes.push(
      `Your income is above the phase-out threshold, so each limit is reduced by $${reduction.toLocaleString('en-US')}.`,
    );
  }
  if (clampMoney(input.qualifiedTips) > tipsCap) {
    notes.push('Your tips are above the deduction limit; only the capped amount is deductible.');
  }
  if (clampMoney(input.overtimePremium) > overtimeCap) {
    notes.push(
      'Your overtime premium is above the deduction limit; only the capped amount is deductible.',
    );
  }

  return {
    eligible: true,
    tipsCap,
    overtimeCap,
    phaseOutReduction: reduction,
    tipsDeduction,
    overtimeDeduction,
    totalDeduction,
    estimatedTaxSaved: Math.round(totalDeduction * clampMoney(input.marginalRate)),
    notes,
  };
}

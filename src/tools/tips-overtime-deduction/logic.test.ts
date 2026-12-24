import { describe, expect, it } from 'vitest';
import { calculateTipsOvertime, overtimePremiumFromHours, phaseOutReduction } from './logic';

describe('tips and overtime deduction', () => {
  it('allows full deduction under the threshold', () => {
    const r = calculateTipsOvertime({
      filingStatus: 'single',
      magi: 60_000,
      qualifiedTips: 12_000,
      overtimePremium: 3_000,
      marginalRate: 0.12,
    });
    expect(r.totalDeduction).toBe(15_000);
    expect(r.estimatedTaxSaved).toBe(1_800);
  });

  it('caps tips at $25,000 and single overtime at $12,500', () => {
    const r = calculateTipsOvertime({
      filingStatus: 'single',
      magi: 100_000,
      qualifiedTips: 40_000,
      overtimePremium: 20_000,
      marginalRate: 0.22,
    });
    expect(r.tipsDeduction).toBe(25_000);
    expect(r.overtimeDeduction).toBe(12_500);
  });

  it('uses the $25,000 overtime cap and $300k threshold for joint filers', () => {
    const r = calculateTipsOvertime({
      filingStatus: 'mfj',
      magi: 250_000,
      qualifiedTips: 0,
      overtimePremium: 30_000,
      marginalRate: 0.24,
    });
    expect(r.overtimeDeduction).toBe(25_000);
    expect(r.phaseOutReduction).toBe(0);
  });

  it('takes the phase-out from tips below the limit, not from the $25,000 limit', () => {
    // Schedule 1-A, lines 9-15: the smaller of tips or $25,000, minus $100 per full $1,000.
    const r = calculateTipsOvertime({
      filingStatus: 'single',
      magi: 200_000,
      qualifiedTips: 10_000,
      overtimePremium: 0,
      marginalRate: 0.24,
    });
    expect(r.tipsDeduction).toBe(5_000);
  });

  it('takes the phase-out from overtime below the limit', () => {
    const r = calculateTipsOvertime({
      filingStatus: 'single',
      magi: 160_000,
      qualifiedTips: 0,
      overtimePremium: 5_000,
      marginalRate: 0.24,
    });
    expect(r.overtimeDeduction).toBe(4_000);
  });

  it('phases out overtime above the limit from the limit', () => {
    const r = calculateTipsOvertime({
      filingStatus: 'single',
      magi: 162_500,
      qualifiedTips: 0,
      overtimePremium: 30_000,
      marginalRate: 0.24,
    });
    expect(r.overtimeDeduction).toBe(11_300);
  });

  it('phases out joint tips from $300,000 of MAGI', () => {
    const r = calculateTipsOvertime({
      filingStatus: 'mfj',
      magi: 350_000,
      qualifiedTips: 20_000,
      overtimePremium: 0,
      marginalRate: 0.32,
    });
    expect(r.tipsDeduction).toBe(15_000);
  });

  it('phases out $100 per full $1,000 over the threshold', () => {
    expect(phaseOutReduction(150_999, false)).toBe(0);
    expect(phaseOutReduction(151_000, false)).toBe(100);
    expect(phaseOutReduction(151_999, false)).toBe(100);
    expect(phaseOutReduction(160_500, false)).toBe(1_000);
    expect(phaseOutReduction(300_999, true)).toBe(0);
    expect(phaseOutReduction(301_000, true)).toBe(100);
    expect(phaseOutReduction(400_000, false)).toBe(25_000);
    const r = calculateTipsOvertime({
      filingStatus: 'single',
      magi: 400_000,
      qualifiedTips: 10_000,
      overtimePremium: 10_000,
      marginalRate: 0.35,
    });
    expect(r.totalDeduction).toBe(0);
  });

  it('is not available for married filing separately', () => {
    const r = calculateTipsOvertime({
      filingStatus: 'mfs',
      magi: 50_000,
      qualifiedTips: 5_000,
      overtimePremium: 0,
      marginalRate: 0.12,
    });
    expect(r.eligible).toBe(false);
    expect(r.totalDeduction).toBe(0);
  });

  it('computes overtime premium from hours', () => {
    expect(overtimePremiumFromHours(200, 20)).toBe(2_000);
    expect(overtimePremiumFromHours(200, 22, 1.5)).toBe(2_200);
  });

  it('counts only the half-time premium for double time (Notice 2025-69)', () => {
    expect(overtimePremiumFromHours(100, 30, 2)).toBe(1_500);
  });
});

import { describe, expect, it } from 'vitest';
import { calculatePayCommission, currentHraRate, monthsSinceEffective } from './logic';

describe('8th pay commission', () => {
  it('computes minimum pay at 2.57', () => {
    const r = calculatePayCommission({
      currentBasic: 18_000,
      currentDaPercent: 63,
      cityClass: 'X',
      fitmentFactor: 2.57,
      arrearMonths: 12,
    });
    expect(r.newBasic).toBe(46_260);
    expect(r.current.da).toBe(11_340);
    expect(r.current.hra).toBe(5_400);
    expect(r.current.gross).toBe(34_740);
    expect(r.revised.hra).toBe(11_102);
    expect(r.revised.gross).toBe(57_362);
    expect(r.monthlyIncrease).toBe(22_622);
    expect(r.arrears).toBe(22_622 * 12);
  });

  it('uses 7th CPC HRA slabs by DA', () => {
    expect(currentHraRate('Y', 63)).toBe(20);
    expect(currentHraRate('Z', 30)).toBe(9);
    expect(currentHraRate('X', 10)).toBe(24);
  });

  it('never returns negative arrears', () => {
    const r = calculatePayCommission({
      currentBasic: 50_000,
      currentDaPercent: 63,
      cityClass: 'X',
      fitmentFactor: 1.2,
      arrearMonths: 10,
    });
    expect(r.monthlyIncrease).toBeLessThan(0);
    expect(r.arrears).toBe(0);
  });

  it('counts months since Jan 2026', () => {
    expect(monthsSinceEffective(new Date(2026, 11, 14))).toBe(12);
    expect(monthsSinceEffective(new Date(2027, 2, 1))).toBe(15);
  });
});

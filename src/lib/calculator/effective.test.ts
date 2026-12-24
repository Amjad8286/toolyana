import { describe, expect, it } from 'vitest';
import { daysBetween, inForce, isStale, localIsoDate, type Dated } from './effective';

const SRC = { source: 'https://example.gov/rates', checked: '2026-12-24' };
const DA: Dated<number>[] = [
  { value: 58, effectiveFrom: '2025-07-01', effectiveTo: '2025-12-31', ...SRC },
  { value: 60, effectiveFrom: '2026-01-01', effectiveTo: '2026-06-30', ...SRC },
  { value: 63, effectiveFrom: '2026-07-01', ...SRC },
];

describe('inForce', () => {
  it('picks the entry in force the day before, the day of and the day after a change', () => {
    expect(inForce(DA, '2026-06-30')?.value).toBe(60);
    expect(inForce(DA, '2026-07-01')?.value).toBe(63);
    expect(inForce(DA, '2026-07-02')?.value).toBe(63);
  });

  it('treats the last day as still in force', () => {
    expect(inForce(DA, '2025-12-31')?.value).toBe(58);
    expect(inForce(DA, '2026-01-01')?.value).toBe(60);
  });

  it('finds nothing before the first entry', () => {
    expect(inForce(DA, '2025-06-30')).toBeUndefined();
  });

  it('prefers the later start when two entries overlap', () => {
    const overlap: Dated<string>[] = [
      { value: 'old', effectiveFrom: '2026-01-01', ...SRC },
      { value: 'new', effectiveFrom: '2027-01-01', ...SRC },
    ];
    expect(inForce(overlap, '2026-12-31')?.value).toBe('old');
    expect(inForce(overlap, '2027-01-01')?.value).toBe('new');
  });
});

describe('dates', () => {
  it('gives the local calendar date', () => {
    expect(localIsoDate(new Date(2026, 11, 25, 23, 59))).toBe('2026-12-25');
    expect(localIsoDate(new Date(2027, 0, 5))).toBe('2027-01-05');
  });

  it('counts days between two dates', () => {
    expect(daysBetween('2026-12-24', '2027-02-07')).toBe(45);
    expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30);
  });

  it('calls a check stale after 45 days', () => {
    expect(isStale('2026-12-24', '2027-02-07')).toBe(false);
    expect(isStale('2026-12-24', '2027-02-08')).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { countChanged } from './changed';

const defaults = { quantity: 1 as number | '', discount: 0 as number | '', lines: [] as number[] };

describe('countChanged', () => {
  it('counts the options that differ from their defaults', () => {
    expect(countChanged(defaults, defaults, ['quantity', 'discount', 'lines'])).toBe(0);
    expect(countChanged({ ...defaults, quantity: 3 }, defaults, ['quantity', 'discount'])).toBe(1);
    expect(
      countChanged({ quantity: 3, discount: 5, lines: [1] }, defaults, [
        'quantity',
        'discount',
        'lines',
      ]),
    ).toBe(3);
  });

  it('compares lists and records by their contents', () => {
    expect(countChanged({ ...defaults, lines: [] }, defaults, ['lines'])).toBe(0);
    expect(countChanged({ ...defaults, lines: [2] }, { ...defaults, lines: [2] }, ['lines'])).toBe(
      0,
    );
  });

  it('counts only the keys asked about', () => {
    expect(countChanged({ ...defaults, quantity: 9 }, defaults, ['discount'])).toBe(0);
  });

  it('treats an emptied field as changed', () => {
    expect(countChanged({ ...defaults, quantity: '' }, defaults, ['quantity'])).toBe(1);
  });
});

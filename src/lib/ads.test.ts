import { describe, expect, it } from 'vitest';
import { adBelowTool } from './ads';

describe('adBelowTool', () => {
  it('keeps the slot under the tool for calculators', () => {
    expect(adBelowTool('finance')).toBe(true);
  });

  it('leaves it out under tools with upload, process and download buttons', () => {
    expect(adBelowTool('image')).toBe(false);
    expect(adBelowTool('pdf')).toBe(false);
  });
});

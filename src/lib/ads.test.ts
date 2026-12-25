import { describe, expect, it } from 'vitest';
import { adBelowTool } from './ads';

describe('adBelowTool', () => {
  it('leaves it out under calculators, whose result and buttons end the tool', () => {
    expect(adBelowTool('finance')).toBe(false);
    expect(adBelowTool('construction')).toBe(false);
    expect(adBelowTool('developer')).toBe(false);
  });

  it('leaves it out under tools with upload, process and download buttons', () => {
    expect(adBelowTool('image')).toBe(false);
    expect(adBelowTool('pdf')).toBe(false);
    expect(adBelowTool('qr-barcode')).toBe(false);
  });
});

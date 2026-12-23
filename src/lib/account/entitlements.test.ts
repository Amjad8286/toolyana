import { describe, expect, it } from 'vitest';
import { canUseTool, limitFor, usageLevel, usagePercent } from './entitlements';

describe('entitlements', () => {
  it('lets every plan use free tools and only Pro use Pro tools', () => {
    expect(canUseTool('free', 'free')).toBe(true);
    expect(canUseTool('pro', 'free')).toBe(false);
    expect(canUseTool('pro', 'pro')).toBe(true);
  });
  it('reads plan limits', () => {
    expect(limitFor('free', 'batchFiles')).toBe(1);
    expect(limitFor('pro', 'batchFiles')).toBe(50);
  });
  it('reports usage levels', () => {
    expect(usageLevel(10, 20)).toBe('ok');
    expect(usageLevel(16, 20)).toBe('warning');
    expect(usageLevel(20, 20)).toBe('reached');
    expect(usageLevel(5, Infinity)).toBe('ok');
  });
  it('caps usage percent', () => {
    expect(usagePercent(5, 20)).toBe(25);
    expect(usagePercent(30, 20)).toBe(100);
    expect(usagePercent(5, Infinity)).toBe(0);
  });
  it('treats a limit of zero as used up', () => {
    expect(usageLevel(0, 0)).toBe('reached');
    expect(usagePercent(0, 0)).toBe(100);
  });
});

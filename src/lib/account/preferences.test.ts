import { describe, expect, it } from 'vitest';
import { parseDefaultRegion } from './preferences';

describe('parseDefaultRegion', () => {
  it('reads a saved region', () => {
    expect(parseDefaultRegion('IN')).toBe('IN');
    expect(parseDefaultRegion('Global')).toBe('Global');
  });
  it('falls back to all regions for anything else', () => {
    for (const raw of [null, '', 'in', 'EU', '"US"']) expect(parseDefaultRegion(raw)).toBe('all');
  });
});

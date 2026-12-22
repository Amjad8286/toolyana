import { describe, expect, it } from 'vitest';
import { cx } from './cx';

describe('cx', () => {
  it('joins the truthy parts with single spaces', () => {
    expect(cx('a', false, 'b', null, undefined, 'c')).toBe('a b c');
  });

  it('returns an empty string when no part is truthy', () => {
    expect(cx(false, null, undefined, '')).toBe('');
  });
});

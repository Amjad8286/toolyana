import { describe, expect, it } from 'vitest';
import { readingMinutes } from './reading-time';

describe('readingMinutes', () => {
  it('rounds up at 200 words a minute', () => expect(readingMinutes('word '.repeat(450))).toBe(3));
  it('is at least one minute', () => expect(readingMinutes('')).toBe(1));
});

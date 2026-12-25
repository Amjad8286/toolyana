import { describe, expect, it } from 'vitest';
import { readHex } from './hex';

describe('readHex', () => {
  it('takes a colour code as people write it', () => {
    expect(readHex('#1a2b3c')).toBe('#1a2b3c');
    expect(readHex(' 1A2B3C ')).toBe('#1a2b3c');
    expect(readHex('#0af')).toBe('#00aaff');
    expect(readHex('0AF')).toBe('#00aaff');
  });

  it('refuses anything else', () => {
    for (const typed of [
      '',
      '#',
      '#12',
      '#1234',
      '#12345',
      '#1234567',
      'red',
      '#ggg',
      'rgb(0,0,0)',
    ])
      expect(readHex(typed)).toBeNull();
  });
});

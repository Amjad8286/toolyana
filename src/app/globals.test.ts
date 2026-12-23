import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');

describe('globals.css', () => {
  it('never sets a shadow token to none', () => {
    // Tailwind puts shadow-* and ring-* into one box-shadow list, where `none` is invalid: a
    // field with shadow-card would lose its focus ring. Use 0 0 #0000 for "no shadow".
    expect(css).not.toMatch(/--[a-z-]*shadow:\s*none/);
  });

  it('keeps focused and linked-to elements clear of the sticky header', () => {
    expect(css).toMatch(/html\s*{[^}]*scroll-padding-top:/);
  });
});

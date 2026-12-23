import { describe, expect, it } from 'vitest';
import { neighbourAfterRemoval, rovingTarget } from './roving';

describe('neighbourAfterRemoval', () => {
  it('picks the next item, or the previous one when the last item goes', () => {
    expect(neighbourAfterRemoval(0, 3)).toBe(1);
    expect(neighbourAfterRemoval(1, 3)).toBe(2);
    expect(neighbourAfterRemoval(2, 3)).toBe(1);
  });

  it('returns null when nothing is left or the item is not in the list', () => {
    expect(neighbourAfterRemoval(0, 1)).toBeNull();
    expect(neighbourAfterRemoval(-1, 3)).toBeNull();
  });
});

describe('rovingTarget', () => {
  it('moves to the next item with ArrowRight and ArrowDown, wrapping at the end', () => {
    expect(rovingTarget('ArrowRight', 0, 3)).toBe(1);
    expect(rovingTarget('ArrowDown', 1, 3)).toBe(2);
    expect(rovingTarget('ArrowRight', 2, 3)).toBe(0);
  });

  it('moves to the previous item with ArrowLeft and ArrowUp, wrapping at the start', () => {
    expect(rovingTarget('ArrowLeft', 2, 3)).toBe(1);
    expect(rovingTarget('ArrowUp', 1, 3)).toBe(0);
    expect(rovingTarget('ArrowLeft', 0, 3)).toBe(2);
  });

  it('jumps to the first and last item with Home and End', () => {
    expect(rovingTarget('Home', 2, 3)).toBe(0);
    expect(rovingTarget('End', 0, 3)).toBe(2);
  });

  it('ignores other keys and empty groups', () => {
    expect(rovingTarget('Tab', 0, 3)).toBeNull();
    expect(rovingTarget('Enter', 0, 3)).toBeNull();
    expect(rovingTarget(' ', 0, 3)).toBeNull();
    expect(rovingTarget('ArrowRight', 0, 0)).toBeNull();
  });
});

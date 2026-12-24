import { describe, expect, it } from 'vitest';
import { HISTORY_LIMIT, MERGE_MS, changeKey, emptyHistory, record, redo, undo } from './history';

type S = { a: number; b: number };

describe('changeKey', () => {
  it('names the settings that changed, in a fixed order', () => {
    expect(changeKey({ a: 1, b: 2 }, { a: 1, b: 3 })).toBe('b');
    expect(changeKey({ a: 1, b: 2 }, { b: 3, a: 0 })).toBe('a,b');
    expect(changeKey({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe('');
  });
});

describe('history', () => {
  it('undoes and redoes one change at a time', () => {
    let h = emptyHistory<S>();
    h = record(h, { a: 0, b: 0 }, 'a', 0);
    h = record(h, { a: 1, b: 0 }, 'b', 5000);
    const first = undo(h, { a: 1, b: 1 })!;
    expect(first.value).toEqual({ a: 1, b: 0 });
    const second = undo(first.history, first.value)!;
    expect(second.value).toEqual({ a: 0, b: 0 });
    expect(undo(second.history, second.value)).toBeNull();
    const again = redo(second.history, second.value)!;
    expect(again.value).toEqual({ a: 1, b: 0 });
    expect(redo(redo(again.history, again.value)!.history, { a: 1, b: 1 })).toBeNull();
  });

  it('makes one step of a slider drag, but not of a pause or another slider', () => {
    let h = emptyHistory<S>();
    // A drag: many changes of a, each soon after the last.
    for (let i = 0; i < 20; i++) h = record(h, { a: i, b: 0 }, 'a', i * 30);
    expect(h.past).toEqual([{ a: 0, b: 0 }]);
    // b next: a step of its own, however soon.
    h = record(h, { a: 20, b: 0 }, 'b', 620);
    expect(h.past).toHaveLength(2);
    // b again after a pause: another step.
    h = record(h, { a: 20, b: 5 }, 'b', 620 + MERGE_MS + 1);
    expect(h.past).toHaveLength(3);
  });

  it('starts a new step after an undo, and forgets what could be redone', () => {
    let h = emptyHistory<S>();
    h = record(h, { a: 0, b: 0 }, 'a', 0);
    const back = undo(h, { a: 5, b: 0 })!;
    expect(back.history.future).toEqual([{ a: 5, b: 0 }]);
    // The same slider moved at once: still a new step, and redo has nothing left.
    const next = record(back.history, back.value, 'a', 10);
    expect(next.past).toEqual([{ a: 0, b: 0 }]);
    expect(next.future).toEqual([]);
    expect(redo(next, { a: 3, b: 0 })).toBeNull();
  });

  it('keeps only the latest steps', () => {
    let h = emptyHistory<S>();
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) h = record(h, { a: i, b: 0 }, `k${i}`, i);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    expect(h.past[0]).toEqual({ a: 10, b: 0 });
  });
});

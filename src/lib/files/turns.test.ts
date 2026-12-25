import { describe, expect, it } from 'vitest';
import { mapInTurns } from './turns';

const tick = (ms = 1) => new Promise((resolve) => setTimeout(resolve, ms));

describe('mapInTurns', () => {
  it('does a few at a time, and keeps the order', async () => {
    let now = 0;
    let most = 0;
    const result = await mapInTurns([5, 1, 3, 1, 2], 2, async (ms, i) => {
      most = Math.max(most, ++now);
      await tick(ms);
      now--;
      return `${i}:${ms}`;
    });
    expect(result).toEqual(['0:5', '1:1', '2:3', '3:1', '4:2']);
    expect(most).toBe(2);
    expect(await mapInTurns([], 2, () => Promise.reject(new Error()))).toEqual([]);
  });

  it('starts nothing more once one has failed', async () => {
    const started: number[] = [];
    const work = mapInTurns([0, 1, 2, 3, 4], 2, async (i) => {
      started.push(i);
      await tick();
      if (i === 1) throw new Error('no');
    });
    await expect(work).rejects.toThrow('no');
    await tick(10);
    expect(started.length).toBeLessThan(5);
  });
});

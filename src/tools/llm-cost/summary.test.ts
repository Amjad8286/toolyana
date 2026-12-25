import { describe, expect, it } from 'vitest';
import { calculateCost, type CostInput, type CostResult } from './logic';
import { EXAMPLE } from './state';
import { costText, perMillion, preciseUsd, usd } from './summary';

function result(input: Partial<CostInput> = {}): CostResult {
  const outcome = calculateCost({ ...EXAMPLE, ...input }, '2026-12-25');
  if (outcome.status !== 'ok') throw new Error(outcome.status);
  return outcome.result;
}

describe('money', () => {
  it('shows cents as dollars, with cents only when there are some', () => {
    expect(usd(44_400)).toBe('$444');
    expect(usd(1_480)).toBe('$14.80');
  });

  it('shows a request’s cost to four significant figures, never under two decimals', () => {
    expect(preciseUsd(14_800_000_000)).toBe('$0.0148');
    expect(preciseUsd(62_500_000_000)).toBe('$0.0625');
    expect(preciseUsd(1_215_000_000_000)).toBe('$1.215');
    expect(preciseUsd(30_000_000_000)).toBe('$0.03');
    expect(preciseUsd(100_000)).toBe('$0.0000001');
    expect(preciseUsd(1_234_567_800_000_000)).toBe('$1,234.57');
    expect(preciseUsd(0)).toBe('$0.00');
  });

  it('shows a price for a million tokens from millionths of a dollar', () => {
    expect(perMillion(2_000_000)).toBe('$2');
    expect(perMillion(100_000)).toBe('$0.10');
    expect(perMillion(125_000)).toBe('$0.125');
    expect(perMillion(37_500)).toBe('$0.0375');
  });
});

describe('costText', () => {
  it('gives the month, a request and where the money goes', () => {
    expect(costText(result())).toBe(
      [
        'LLM API cost: Claude Sonnet 5.6, prices of 25 December 2026',
        'A month: $444 (30,000 requests: 1,000 a day for 30 days)',
        'A request: $0.0148 · 1,000 requests: $14.80',
        'Input: 10,000 tokens (8,000 read from the cache); output: 1,000 tokens',
        'Uncached input: $120 a month',
        'Cache: $24 a month',
        'Output: $300 a month',
      ].join('\n'),
    );
  });

  it('says when Batch, the longer cache, long-context rates or rupees apply', () => {
    const text = costText(
      result({
        model: 'gpt-6.2-sol',
        inputTokens: 300_000,
        cachedShare: 0,
        writeShare: 10,
        longCache: true,
        batch: true,
        inrRate: 88.5,
      }),
    );
    expect(text).toContain('Batch API (half price)');
    expect(text).toContain('12-hour cache writes');
    expect(text).toContain('Over 272,000 input tokens: long-context rates for the whole request');
    expect(text).toContain(
      'In rupees at ₹88.5 to the dollar: ₹18,51,862.50 a month, ₹61.73 a request',
    );
  });
});

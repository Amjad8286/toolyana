import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import { calculateCost, type CostInput } from './logic';
import { EXAMPLE, LLM_ID, SCHEMA } from './state';

const decode = (hash: string) => decodeState(hash, LLM_ID, SCHEMA, EXAMPLE);

describe('LLM cost links', () => {
  it('opens on the first worked example', () => {
    const outcome = calculateCost(EXAMPLE, '2026-12-25');
    expect(outcome.status).toBe('ok');
    if (outcome.status === 'ok') {
      expect(outcome.result.request.total).toBe(14_800_000_000); // $0.0148
      expect(outcome.result.monthlyCents).toBe(44_400);
    }
  });

  it('round-trips every input', () => {
    const state: CostInput = {
      model: 'gemini-3.8-flash',
      inputTokens: 250_000,
      outputTokens: 4_096,
      requestsPerDay: 12_500,
      daysPerMonth: 22,
      cachedShare: 62.5,
      writeShare: 12.5,
      longCache: true,
      batch: true,
      inrRate: 88.4567,
    };
    const hash = encodeState(LLM_ID, SCHEMA, state);
    expect(hash).toMatch(/^c=llm&v=1&/);
    expect(decode(`#${hash}`)).toEqual({ state, rejected: [] });
  });

  it('carries only numbers and choices', () => {
    const keys = encodeState(LLM_ID, SCHEMA, EXAMPLE)
      .split('&')
      .map((pair) => pair.split('=')[0]);
    expect(keys).toEqual(['c', 'v', ...Object.keys(EXAMPLE)]);
  });

  it('keeps the example for values that are damaged, and says which', () => {
    const decoded = decode(
      '#c=llm&v=1&model=gpt-9&inputTokens=2.5&daysPerMonth=0&cachedShare=101&inrRate=0&batch=1',
    );
    expect(decoded?.state).toEqual({ ...EXAMPLE, batch: true });
    expect(decoded?.rejected).toEqual([
      'model',
      'inputTokens',
      'daysPerMonth',
      'cachedShare',
      'inrRate',
    ]);
  });

  it('ignores keys it doesn’t know, and links for other calculators', () => {
    expect(decode('#c=llm&v=1&text=secret&outputTokens=2000')?.state).toEqual({
      ...EXAMPLE,
      outputTokens: 2_000,
    });
    expect(decode('#c=gst&v=1&amount=100')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import {
  calculateCost,
  contextFit,
  estimateTokens,
  priceFor,
  requestCost,
  splitInput,
  textStats,
  type CostInput,
  type CostResult,
} from './logic';
import { MODELS, ROUGH, type Model } from './rates';

const TODAY = '2026-12-25';

const model = (id: string): Model => MODELS.find((m) => m.id === id)!;

/** Dollars to picodollars (millionths of a millionth), the unit a request's cost is kept in. */
const pico = (dollars: number) => Math.round(dollars * 1e12);

const BASE: CostInput = {
  model: 'claude-sonnet-5-6',
  inputTokens: 10_000,
  outputTokens: 1_000,
  requestsPerDay: 1_000,
  daysPerMonth: 30,
  cachedShare: 0,
  writeShare: 0,
  longCache: false,
  batch: false,
  inrRate: '',
};

function ok(input: Partial<CostInput>, today = TODAY): CostResult {
  const outcome = calculateCost({ ...BASE, ...input }, today);
  if (outcome.status !== 'ok') throw new Error(`no result: ${JSON.stringify(outcome)}`);
  return outcome.result;
}

describe('the worked examples', () => {
  it('Claude Sonnet 5.6: 10,000 input with 80% read from the cache, 1,000 output', () => {
    const r = ok({ cachedShare: 80 });
    expect(r.request.lines.uncached.tokens).toBe(2_000);
    expect(r.request.lines.cached.tokens).toBe(8_000);
    expect(r.request.total).toBe(pico(0.0148));
    expect(r.requestsPerMonth).toBe(30_000);
    expect(r.monthlyCents).toBe(44_400);
  });

  it('Claude Haiku 5.5: 120,000 uncached input and 1,000 output pay the higher prices', () => {
    const r = ok({ model: 'claude-haiku-5-5', inputTokens: 120_000 });
    expect(r.request.long).toBe(true);
    expect(r.request.total).toBe(pico(0.0625));
  });
});

describe('splitInput', () => {
  it('divides the input into read, written and uncached tokens that add up to it', () => {
    expect(splitInput(10_000, 80, 0)).toEqual({ uncached: 2_000, cached: 8_000, written: 0 });
    expect(splitInput(10_000, 70, 20)).toEqual({ uncached: 1_000, cached: 7_000, written: 2_000 });
  });

  it('rounds each share to a whole token and never goes over the input', () => {
    expect(splitInput(3, 50, 50)).toEqual({ uncached: 0, cached: 2, written: 1 });
    expect(splitInput(7, 33.3, 0)).toEqual({ uncached: 5, cached: 2, written: 0 });
  });
});

describe('requestCost', () => {
  const split = (input: number, cached = 0, written = 0) => splitInput(input, cached, written);
  const options = { batch: false, longCache: false };

  it('charges writes at the short retention, or the longer one at 2 × input', () => {
    const sonnet = model('claude-sonnet-5-6');
    const short = requestCost(sonnet, split(10_000, 80, 20), 1_000, options, TODAY);
    expect(short.total).toBe(pico(0.0158));
    const long = requestCost(
      sonnet,
      split(10_000, 80, 20),
      1_000,
      { ...options, longCache: true },
      TODAY,
    );
    expect(long.lines.written.price).toBe(4_000_000);
    expect(long.total).toBe(pico(0.0188));
  });

  it('halves every price in a batch, cache reads and writes too', () => {
    const r = requestCost(
      model('claude-sonnet-5-6'),
      split(10_000, 80),
      1_000,
      { ...options, batch: true },
      TODAY,
    );
    expect(r.total).toBe(pico(0.0074));
  });

  it('prices OpenAI requests over 272,000 input tokens at the long rates, all of them', () => {
    const sol = model('gpt-6.2-sol');
    const at = requestCost(sol, split(272_000), 1_000, options, TODAY);
    expect(at.long).toBe(false);
    expect(at.total).toBe(pico(0.554));
    const over = requestCost(sol, split(300_000), 1_000, options, TODAY);
    expect(over.long).toBe(true);
    expect(over.lines.output.price).toBe(15_000_000);
    expect(over.total).toBe(pico(1.215));
  });

  it('counts cached tokens towards the long-request limit', () => {
    const r = requestCost(model('gpt-6.2-sol'), split(280_000, 50), 0, options, TODAY);
    expect(r.long).toBe(true);
    // 140,000 × $4 + 140,000 × $0.20
    expect(r.total).toBe(pico(0.588));
  });

  it('moves Claude Haiku 5.5 to the higher prices above 100,000 tokens', () => {
    const haiku = model('claude-haiku-5-5');
    expect(requestCost(haiku, split(100_000), 0, options, TODAY).long).toBe(false);
    expect(requestCost(haiku, split(100_001), 0, options, TODAY).long).toBe(true);
  });

  it('uses the price in force on the day: Gemini 3.8 Flash doubles on 1 January 2027', () => {
    const flash = model('gemini-3.8-flash');
    expect(requestCost(flash, split(1_000_000), 0, options, '2026-12-31').total).toBe(pico(0.75));
    expect(requestCost(flash, split(1_000_000), 0, options, '2027-01-01').total).toBe(pico(1.5));
  });

  it('charges Gemini 4 cache writes at 1.25 × input from 12 January 2027, except in a batch', () => {
    const carbon = model('gemini-4-carbon');
    const written = split(10_000, 0, 100);
    expect(requestCost(carbon, written, 0, options, '2027-01-11').total).toBe(pico(0.04));
    expect(requestCost(carbon, written, 0, options, '2027-01-12').total).toBe(pico(0.05));
    expect(requestCost(carbon, written, 0, { ...options, batch: true }, '2027-01-12').total).toBe(
      pico(0.02),
    );
  });

  it('has no longer retention on Gemini, so writes stay at its one price', () => {
    const r = requestCost(
      model('gemini-4-neon'),
      split(10_000, 0, 100),
      0,
      { ...options, longCache: true },
      TODAY,
    );
    expect(r.longCacheApplies).toBe(false);
    expect(r.total).toBe(pico(0.03));
  });
});

describe('priceFor', () => {
  it('takes the first entry before any is in force, and the last after', () => {
    const flash = model('gemini-3.8-flash');
    expect(priceFor(flash, '2020-01-01').standard.input).toBe(0.75);
    expect(priceFor(flash, '2030-01-01').standard.input).toBe(1.5);
  });

  it('stores every price as a whole number of millionths of a dollar', () => {
    for (const m of MODELS)
      for (const entry of m.prices) {
        const tables = [entry.value, ...(entry.value.long ? [entry.value.long] : [])];
        for (const table of tables)
          for (const prices of [table.standard, table.batch])
            for (const price of Object.values(prices))
              if (price !== null)
                expect(Math.abs(price * 1e6 - Math.round(price * 1e6))).toBeLessThan(1e-6);
      }
  });

  it('keeps every batch price at half the standard one, except Gemini 4’s free batch writes', () => {
    for (const m of MODELS)
      for (const entry of m.prices) {
        const tables = [entry.value, ...(entry.value.long ? [entry.value.long] : [])];
        for (const { standard, batch } of tables) {
          expect(batch.input * 2).toBeCloseTo(standard.input, 9);
          expect(batch.cached * 2).toBeCloseTo(standard.cached, 9);
          expect(batch.output * 2).toBeCloseTo(standard.output, 9);
          if (standard.writeLong !== null)
            expect(batch.writeLong! * 2).toBeCloseTo(standard.writeLong, 9);
          if (m.id.startsWith('gemini-4') && entry.effectiveFrom >= '2027-01-12')
            expect(batch.write).toBe(batch.input);
          else expect(batch.write * 2).toBeCloseTo(standard.write, 9);
        }
      }
  });

  it('keeps OpenAI’s long rates at 2 × input and cache, 1.5 × output', () => {
    for (const m of MODELS.filter((x) => x.provider === 'openai')) {
      const { standard, long } = m.prices[0]!.value;
      expect(long!.standard.input).toBeCloseTo(standard.input * 2, 9);
      expect(long!.standard.cached).toBeCloseTo(standard.cached * 2, 9);
      expect(long!.standard.write).toBeCloseTo(standard.write * 2, 9);
      expect(long!.standard.output).toBeCloseTo(standard.output * 1.5, 9);
    }
  });

  it('prices Claude’s 1-hour cache write at 2 × input', () => {
    for (const m of MODELS.filter((x) => x.provider === 'anthropic')) {
      const { standard } = m.prices[0]!.value;
      expect(standard.writeLong).toBeCloseTo(standard.input * 2, 9);
    }
  });

  it('prices OpenAI’s 12-hour cache write at twice the 30-minute one (2.5 × input)', () => {
    // Not 2 × input, as the brief has it. The model pages: gpt-6.3-astra "A 12-hour cache write
    // costs $20 per million tokens" on $8 input; gpt-6.1-terra "$1.25 … for 30-minute retention and
    // $2.50 for 12-hour retention" on $1 input.
    for (const m of MODELS.filter((x) => x.provider === 'openai')) {
      const { standard } = m.prices[0]!.value;
      expect(standard.writeLong).toBeCloseTo(standard.write * 2, 9);
      expect(standard.writeLong).toBeCloseTo(standard.input * 2.5, 9);
    }
  });
});

describe('calculateCost', () => {
  it('splits a month’s cost into input, cache and output', () => {
    const r = ok({ cachedShare: 80 });
    // A request: input $0.004, cache $0.0008, output $0.01; 30,000 of them.
    expect(r.monthly).toEqual({ input: 12_000, cache: 2_400, output: 30_000 });
    expect(r.perThousandCents).toBe(1_480);
  });

  it('adds rupees at the rate typed, and none without one', () => {
    expect(ok({ cachedShare: 80 }).inr).toBeNull();
    // $444 at ₹88.50
    expect(ok({ cachedShare: 80, inrRate: 88.5 }).inr).toEqual({
      monthlyPaise: 3_929_400,
      perRequestPaise: 131,
    });
  });

  it('compares every model on the same work, cheapest first', () => {
    const r = ok({ cachedShare: 80 });
    expect(r.comparison).toHaveLength(MODELS.length);
    const fitting = r.comparison.filter((row) => row.fits);
    const costs = fitting.map((row) => row.monthlyCents);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    expect(r.cheapest).toBe(fitting[0]!.model.id);
    expect(r.comparison.find((row) => row.model.id === 'claude-sonnet-5-6')!.monthlyCents).toBe(
      44_400,
    );
  });

  it('compares each model on its own count of the same text', () => {
    // A text the counter makes 10,000 tokens for GPT and about 13,000 for Claude.
    const counts = { 'gpt-6.2-sol': 10_000, 'claude-sonnet-5-6': 13_000 };
    const outcome = calculateCost({ ...BASE, inputTokens: 13_000 }, TODAY, counts);
    if (outcome.status !== 'ok') throw new Error('no result');
    const row = (id: string) => outcome.result.comparison.find((r) => r.model.id === id)!;
    // gpt-6.2-sol: 10,000 × $2 + 1,000 × $10 a million = $0.03 a request; 30,000 a month: $900.
    expect(row('gpt-6.2-sol')).toMatchObject({ inputTokens: 10_000, monthlyCents: 90_000 });
    // claude-sonnet-5-6: 13,000 × $2 + 1,000 × $10 a million = $0.036; $1,080 a month.
    expect(row('claude-sonnet-5-6')).toMatchObject({ inputTokens: 13_000, monthlyCents: 108_000 });
    // A model with no count of its own takes the input as entered.
    expect(row('gemini-4-neon').inputTokens).toBe(13_000);
  });

  it('leaves a model out of the cheapest when the request doesn’t fit it', () => {
    // 1,041,000 in all: over Claude's 1,000,000, inside Gemini Flash's 1,048,576 input limit.
    const r = ok({ inputTokens: 1_040_000, outputTokens: 1_000 });
    const claude = r.comparison.find((row) => row.model.id === 'claude-haiku-5-5')!;
    expect(claude.fits).toBe(false);
    const flash = r.comparison.find((row) => row.model.id === 'gemini-3.5-flash-lite')!;
    expect(flash.fits).toBe(true);
    expect(r.comparison.at(-1)!.fits).toBe(false);
  });

  it('waits for the input, output, requests and days', () => {
    expect(calculateCost({ ...BASE, inputTokens: '' }, TODAY).status).toBe('empty');
    expect(calculateCost({ ...BASE, requestsPerDay: '' }, TODAY).status).toBe('empty');
  });

  it('treats empty shares as none', () => {
    expect(ok({ cachedShare: '', writeShare: '' }).request.lines.uncached.tokens).toBe(10_000);
  });

  it('rejects shares that add up to more than all of the input', () => {
    const outcome = calculateCost({ ...BASE, cachedShare: 80, writeShare: 30 }, TODAY);
    expect(outcome.status).toBe('invalid');
    if (outcome.status === 'invalid') expect(Object.keys(outcome.errors)).toEqual(['writeShare']);
  });

  it('rejects amounts out of range', () => {
    const outcome = calculateCost(
      { ...BASE, inputTokens: 20_000_000, daysPerMonth: 32, requestsPerDay: 1.5, inrRate: 0 },
      TODAY,
    );
    expect(outcome.status).toBe('invalid');
    if (outcome.status === 'invalid')
      expect(Object.keys(outcome.errors).sort()).toEqual(
        ['daysPerMonth', 'inputTokens', 'inrRate', 'requestsPerDay'].sort(),
      );
  });

  it('falls back to the default model for an unknown id', () => {
    expect(ok({ model: 'nope' }).request.model.id).toBe('claude-sonnet-5-6');
  });
});

describe('contextFit', () => {
  it('counts output inside the window for models that share it', () => {
    expect(contextFit(model('claude-sonnet-5-6'), 999_000, 1_000)).toBe(true);
    expect(contextFit(model('claude-sonnet-5-6'), 999_001, 1_000)).toBe(false);
  });

  it('keeps Gemini Flash’s input and output limits apart', () => {
    expect(contextFit(model('gemini-3.8-flash'), 1_048_576, 65_536)).toBe(true);
    expect(contextFit(model('gemini-3.8-flash'), 1_048_577, 0)).toBe(false);
  });
});

describe('textStats', () => {
  it('counts characters as Unicode code points and words between spaces', () => {
    expect(textStats('')).toEqual({ characters: 0, words: 0 });
    expect(textStats('Hello, world!')).toEqual({ characters: 13, words: 2 });
    // 2 spaces, 6 Devanagari code points, a space, an emoji, a line break, 2 spaces, 5 letters, 2 spaces.
    expect(textStats('  नमस्ते 🙂\n  dünya  ')).toEqual({ characters: 20, words: 3 });
  });
});

describe('estimateTokens', () => {
  const o200k = 1_000;

  it('takes the o200k_base count for GPT-6, as an estimate', () => {
    expect(estimateTokens('openai', o200k, 4_321)).toEqual({
      tokens: 1_000,
      low: 1_000,
      high: 1_000,
      accuracy: 'estimate',
    });
  });

  it('scales the o200k_base count for Claude, with a range', () => {
    const { factor, low, high } = ROUGH.anthropic;
    expect(estimateTokens('anthropic', o200k, 4_321)).toEqual({
      tokens: Math.round(o200k * factor),
      low: Math.round(o200k * low),
      high: Math.round(o200k * high),
      accuracy: 'rough',
    });
  });

  it('divides the characters for Gemini, with a range', () => {
    expect(estimateTokens('google', o200k, 4_000)).toEqual({
      tokens: 1_000,
      low: 800,
      high: 1_200,
      accuracy: 'rough',
    });
  });

  it('gives no tokens for no text', () => {
    expect(estimateTokens('google', 0, 0).tokens).toBe(0);
    expect(estimateTokens('anthropic', 0, 0).high).toBe(0);
  });
});

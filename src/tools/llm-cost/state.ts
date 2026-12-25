import { boolCodec, enumCodec, numberCodec, type Schema } from '@/lib/calculator/hash-state';
import type { CostInput } from './logic';
import {
  DEFAULT_MODEL,
  MAX_DAYS,
  MAX_INR_RATE,
  MAX_REQUESTS_PER_DAY,
  MAX_TOKENS,
  MODELS,
} from './rates';

/** The calculator's id in "Copy link" links: `#c=llm&v=1&…`. */
export const LLM_ID = 'llm';

/**
 * The example the calculator opens with: the first worked example (Claude Sonnet 5.6, 10,000
 * input tokens with 80% read from the cache, 1,000 output, 1,000 requests a day for 30 days).
 */
export const EXAMPLE: CostInput = {
  model: DEFAULT_MODEL,
  inputTokens: 10_000,
  outputTokens: 1_000,
  requestsPerDay: 1_000,
  daysPerMonth: 30,
  cachedShare: 80,
  writeShare: 0,
  longCache: false,
  batch: false,
  inrRate: '',
};

// What a "Copy link" carries: numbers and choices only, never the text in the counter.
export const SCHEMA: Schema<CostInput> = {
  model: enumCodec(MODELS.map((m) => m.id)),
  inputTokens: numberCodec({ max: MAX_TOKENS, decimals: 0 }),
  outputTokens: numberCodec({ max: MAX_TOKENS, decimals: 0 }),
  requestsPerDay: numberCodec({ max: MAX_REQUESTS_PER_DAY, decimals: 0 }),
  daysPerMonth: numberCodec({ min: 1, max: MAX_DAYS, decimals: 0 }),
  cachedShare: numberCodec({ max: 100, decimals: 1 }),
  writeShare: numberCodec({ max: 100, decimals: 1 }),
  longCache: boolCodec,
  batch: boolCodec,
  inrRate: numberCodec({ min: 0.0001, max: MAX_INR_RATE, decimals: 4 }),
};

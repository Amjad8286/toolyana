import type { Dated } from '@/lib/calculator/effective';

/**
 * Prices, context windows and token-count rules for the LLM token and cost calculator, with where
 * they come from. Checked against OpenAI's, Anthropic's and Google's own pricing and model pages
 * on 25 December 2026.
 *
 * Prices are US dollars per million tokens, as the providers print them. When one changes, close
 * the model's last entry with `effectiveTo` and add the new one with its start date: the visitor's
 * own date picks the entry. Move `CHECKED` on whenever the pages are checked again; the page warns
 * when it is more than 45 days old.
 */

export const CHECKED = '2026-12-25';

export const SOURCES = {
  openai: {
    label: 'OpenAI API pricing',
    href: 'https://developers.openai.com/api/docs/pricing',
  },
  anthropic: {
    label: 'Claude API pricing',
    href: 'https://platform.claude.com/docs/en/about-claude/pricing',
  },
  google: {
    label: 'Gemini API pricing',
    href: 'https://aistudio.google.com/docs/pricing',
  },
  openaiModels: {
    label: 'OpenAI model pages',
    href: 'https://developers.openai.com/api/docs/models',
  },
  anthropicModels: {
    label: 'Claude models overview',
    href: 'https://platform.claude.com/docs/en/about-claude/models/overview',
  },
  googleModels: {
    label: 'Gemini model pages',
    href: 'https://aistudio.google.com/docs/models',
  },
  googleCaching: {
    label: 'Gemini context caching',
    href: 'https://aistudio.google.com/docs/caching',
  },
  tiktoken: {
    label: 'tiktoken’s list of models and encodings',
    href: 'https://github.com/openai/tiktoken/blob/main/tiktoken/model.py',
  },
  anthropicTokens: {
    label: 'Claude token counting',
    href: 'https://platform.claude.com/docs/en/build-with-claude/token-counting',
  },
  googleTokens: {
    label: 'Gemini tokens',
    href: 'https://aistudio.google.com/docs/tokens',
  },
} as const;

export type Provider = 'openai' | 'anthropic' | 'google';

export const PROVIDERS: Record<Provider, { name: string; pricing: keyof typeof SOURCES }> = {
  openai: { name: 'OpenAI', pricing: 'openai' },
  anthropic: { name: 'Anthropic', pricing: 'anthropic' },
  google: { name: 'Google', pricing: 'google' },
};

/** US dollars per million tokens. */
export interface Prices {
  input: number;
  /** Reading input from the cache. */
  cached: number;
  /**
   * Writing input to the cache, with the shortest retention: 30 minutes on OpenAI, 5 minutes on
   * Claude. Gemini's implicit cache has no choice of retention.
   */
  write: number;
  /** Writing with the longer retention: 12 hours on OpenAI, 1 hour on Claude. None on Gemini. */
  writeLong: number | null;
  output: number;
}

export interface PriceTable {
  standard: Prices;
  /** The Batch API. */
  batch: Prices;
}

export interface ModelPricing extends PriceTable {
  /**
   * Dearer prices for a whole request (every input and output token in it) whose input, cached
   * tokens included, is over `above` tokens.
   */
  long?: PriceTable & { above: number };
}

export interface Model {
  id: string;
  name: string;
  provider: Provider;
  /** Context window in tokens, from the provider's model page. */
  context: number;
  /** The longest single response, in tokens. */
  maxOutput: number;
  /**
   * True when the window holds the output as well as the input (GPT-6, Claude, Gemini 4); false
   * when the input has the whole window and the output a limit of its own (Gemini Flash).
   */
  outputInContext: boolean;
  /**
   * Explicit caching also charges for storage by the hour (the Gemini Flash models). The fee is
   * left out of the total, and the page says so.
   */
  storageFee?: boolean;
  prices: readonly Dated<ModelPricing>[];
}

const OPENAI_SOURCE = SOURCES.openai.href;
const ANTHROPIC_SOURCE = SOURCES.anthropic.href;
const GOOGLE_SOURCE = SOURCES.google.href;

/** One price entry in force from when it was checked. */
const current = (value: ModelPricing, source: string): Dated<ModelPricing>[] => [
  { value, effectiveFrom: CHECKED, source, checked: CHECKED },
];

/** OpenAI: above 272,000 input tokens the long rates apply to the whole request. */
const OPENAI_LONG_ABOVE = 272_000;
/** Claude Haiku 5.5: a prompt over 100,000 tokens pays the higher prices for the whole request. */
const HAIKU_LONG_ABOVE = 100_000;

export const MODELS: readonly Model[] = [
  {
    id: 'gpt-6.3-astra',
    name: 'GPT-6.3 Astra',
    provider: 'openai',
    context: 1_050_000,
    maxOutput: 128_000,
    outputInContext: true,
    prices: current(
      {
        standard: { input: 8, cached: 0.4, write: 10, writeLong: 20, output: 40 },
        batch: { input: 4, cached: 0.2, write: 5, writeLong: 10, output: 20 },
        long: {
          above: OPENAI_LONG_ABOVE,
          standard: { input: 16, cached: 0.8, write: 20, writeLong: 40, output: 60 },
          batch: { input: 8, cached: 0.4, write: 10, writeLong: 20, output: 30 },
        },
      },
      OPENAI_SOURCE,
    ),
  },
  {
    id: 'gpt-6.2-sol',
    name: 'GPT-6.2 Sol',
    provider: 'openai',
    context: 1_050_000,
    maxOutput: 128_000,
    outputInContext: true,
    prices: current(
      {
        standard: { input: 2, cached: 0.1, write: 2.5, writeLong: 5, output: 10 },
        batch: { input: 1, cached: 0.05, write: 1.25, writeLong: 2.5, output: 5 },
        long: {
          above: OPENAI_LONG_ABOVE,
          standard: { input: 4, cached: 0.2, write: 5, writeLong: 10, output: 15 },
          batch: { input: 2, cached: 0.1, write: 2.5, writeLong: 5, output: 7.5 },
        },
      },
      OPENAI_SOURCE,
    ),
  },
  {
    id: 'gpt-6.1-terra',
    name: 'GPT-6.1 Terra',
    provider: 'openai',
    context: 1_050_000,
    maxOutput: 128_000,
    outputInContext: true,
    prices: current(
      {
        standard: { input: 1, cached: 0.05, write: 1.25, writeLong: 2.5, output: 5 },
        batch: { input: 0.5, cached: 0.025, write: 0.625, writeLong: 1.25, output: 2.5 },
        long: {
          above: OPENAI_LONG_ABOVE,
          standard: { input: 2, cached: 0.1, write: 2.5, writeLong: 5, output: 7.5 },
          batch: { input: 1, cached: 0.05, write: 1.25, writeLong: 2.5, output: 3.75 },
        },
      },
      OPENAI_SOURCE,
    ),
  },
  {
    id: 'gpt-6-luna',
    name: 'GPT-6 Luna',
    provider: 'openai',
    context: 1_050_000,
    maxOutput: 128_000,
    outputInContext: true,
    prices: current(
      {
        standard: { input: 0.1, cached: 0.01, write: 0.125, writeLong: 0.25, output: 0.5 },
        batch: { input: 0.05, cached: 0.005, write: 0.0625, writeLong: 0.125, output: 0.25 },
        long: {
          above: OPENAI_LONG_ABOVE,
          standard: { input: 0.2, cached: 0.02, write: 0.25, writeLong: 0.5, output: 0.75 },
          batch: { input: 0.1, cached: 0.01, write: 0.125, writeLong: 0.25, output: 0.375 },
        },
      },
      OPENAI_SOURCE,
    ),
  },
  {
    id: 'claude-fable-5-2',
    name: 'Claude Fable 5.2',
    provider: 'anthropic',
    context: 1_000_000,
    maxOutput: 128_000,
    outputInContext: true,
    prices: current(
      {
        standard: { input: 8, cached: 0.2, write: 10, writeLong: 16, output: 40 },
        batch: { input: 4, cached: 0.1, write: 5, writeLong: 8, output: 20 },
      },
      ANTHROPIC_SOURCE,
    ),
  },
  {
    id: 'claude-opus-5-6',
    name: 'Claude Opus 5.6',
    provider: 'anthropic',
    context: 1_000_000,
    maxOutput: 128_000,
    outputInContext: true,
    prices: current(
      {
        standard: { input: 4, cached: 0.2, write: 5, writeLong: 8, output: 20 },
        batch: { input: 2, cached: 0.1, write: 2.5, writeLong: 4, output: 10 },
      },
      ANTHROPIC_SOURCE,
    ),
  },
  {
    id: 'claude-sonnet-5-6',
    name: 'Claude Sonnet 5.6',
    provider: 'anthropic',
    context: 1_000_000,
    maxOutput: 128_000,
    outputInContext: true,
    prices: current(
      {
        standard: { input: 2, cached: 0.1, write: 2.5, writeLong: 4, output: 10 },
        batch: { input: 1, cached: 0.05, write: 1.25, writeLong: 2, output: 5 },
      },
      ANTHROPIC_SOURCE,
    ),
  },
  {
    id: 'claude-haiku-5-5',
    name: 'Claude Haiku 5.5',
    provider: 'anthropic',
    context: 1_000_000,
    maxOutput: 128_000,
    outputInContext: true,
    prices: current(
      {
        standard: { input: 0.1, cached: 0.01, write: 0.125, writeLong: 0.2, output: 0.5 },
        batch: { input: 0.05, cached: 0.005, write: 0.0625, writeLong: 0.1, output: 0.25 },
        long: {
          above: HAIKU_LONG_ABOVE,
          standard: { input: 0.5, cached: 0.05, write: 0.625, writeLong: 1, output: 2.5 },
          batch: { input: 0.25, cached: 0.025, write: 0.3125, writeLong: 0.5, output: 1.25 },
        },
      },
      ANTHROPIC_SOURCE,
    ),
  },
  {
    id: 'gemini-4-carbon',
    name: 'Gemini 4 Carbon',
    provider: 'google',
    context: 1_048_576,
    maxOutput: 65_536,
    outputInContext: true,
    prices: [
      // Implicit caching: no charge for writing to the cache yet.
      {
        value: {
          standard: { input: 4, cached: 0.2, write: 4, writeLong: null, output: 20 },
          batch: { input: 2, cached: 0.1, write: 2, writeLong: null, output: 10 },
        },
        effectiveFrom: CHECKED,
        effectiveTo: '2027-01-11',
        source: GOOGLE_SOURCE,
        checked: CHECKED,
      },
      // Cache writes at 1.25 × input from 12 January 2027; Batch jobs keep free writes.
      {
        value: {
          standard: { input: 4, cached: 0.2, write: 5, writeLong: null, output: 20 },
          batch: { input: 2, cached: 0.1, write: 2, writeLong: null, output: 10 },
        },
        effectiveFrom: '2027-01-12',
        source: SOURCES.googleCaching.href,
        checked: CHECKED,
      },
    ],
  },
  {
    id: 'gemini-4-neon',
    name: 'Gemini 4 Neon',
    provider: 'google',
    context: 1_048_576,
    maxOutput: 65_536,
    outputInContext: true,
    prices: [
      {
        value: {
          standard: { input: 3, cached: 0.15, write: 3, writeLong: null, output: 15 },
          batch: { input: 1.5, cached: 0.075, write: 1.5, writeLong: null, output: 7.5 },
        },
        effectiveFrom: CHECKED,
        effectiveTo: '2027-01-11',
        source: GOOGLE_SOURCE,
        checked: CHECKED,
      },
      {
        value: {
          standard: { input: 3, cached: 0.15, write: 3.75, writeLong: null, output: 15 },
          batch: { input: 1.5, cached: 0.075, write: 1.5, writeLong: null, output: 7.5 },
        },
        effectiveFrom: '2027-01-12',
        source: SOURCES.googleCaching.href,
        checked: CHECKED,
      },
    ],
  },
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'google',
    context: 1_048_576,
    maxOutput: 65_536,
    outputInContext: false,
    storageFee: true,
    prices: [
      {
        value: {
          standard: { input: 0.75, cached: 0.075, write: 0.75, writeLong: null, output: 3.75 },
          batch: { input: 0.375, cached: 0.0375, write: 0.375, writeLong: null, output: 1.875 },
        },
        effectiveFrom: CHECKED,
        effectiveTo: '2026-12-31',
        source: GOOGLE_SOURCE,
        checked: CHECKED,
      },
      {
        value: {
          standard: { input: 1.5, cached: 0.15, write: 1.5, writeLong: null, output: 7.5 },
          batch: { input: 0.75, cached: 0.075, write: 0.75, writeLong: null, output: 3.75 },
        },
        effectiveFrom: '2027-01-01',
        source: GOOGLE_SOURCE,
        checked: CHECKED,
      },
    ],
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash-Lite',
    provider: 'google',
    context: 1_048_576,
    maxOutput: 65_536,
    outputInContext: false,
    storageFee: true,
    prices: current(
      {
        standard: { input: 0.3, cached: 0.03, write: 0.3, writeLong: null, output: 2.5 },
        batch: { input: 0.15, cached: 0.015, write: 0.15, writeLong: null, output: 1.25 },
      },
      GOOGLE_SOURCE,
    ),
  },
];

export type ModelId = (typeof MODELS)[number]['id'];

export const DEFAULT_MODEL = 'claude-sonnet-5-6';

/**
 * How sure a token count is for each kind of model.
 * - exact: OpenAI's tiktoken lists the model with o200k_base, the encoding counted here.
 * - estimate: GPT-6 models. They are assumed to use o200k_base, but tiktoken doesn't list them.
 * - rough: Claude and Gemini, which have their own tokenizers and no public offline one.
 */
export type Accuracy = 'exact' | 'estimate' | 'rough';

export const ACCURACY: Record<Provider, Accuracy> = {
  openai: 'estimate',
  anthropic: 'rough',
  google: 'rough',
};

/** The models tiktoken lists with o200k_base, for which the count here is exact. */
export const EXACT_FOR = ['GPT-5', 'GPT-4.1', 'GPT-4o'] as const;

/**
 * Rough token counts for models without a public offline tokenizer, with the range shown.
 *
 * Claude: the o200k_base count × `factor`, with `low` and `high` as the range. Anthropic says its
 * current tokenizer (Claude Opus 4.7 and later) fits about 555,000 words in a million tokens, and
 * the one before it about 750,000, about 30% fewer tokens. On plain English (the licence texts in
 * public/licenses, 18,766 tokens), o200k_base fits 0.729 words a token: 0.729 ÷ 0.555 = 1.31.
 * Code and other languages vary more, hence the range.
 *
 * Gemini: characters ÷ `charsPerToken`, Google's own rule ("a token is equivalent to about 4
 * characters"), give or take `spread`.
 */
export const ROUGH = {
  anthropic: { factor: 1.3, low: 1.1, high: 1.5 },
  google: { charsPerToken: 4, spread: 0.2 },
} as const;

/** Where to get an exact count from each provider (each needs an API key, which this page never asks for). */
export const COUNTING: Record<Provider, { label: string; href: string }> = {
  openai: SOURCES.tiktoken,
  anthropic: SOURCES.anthropicTokens,
  google: SOURCES.googleTokens,
};

export const MAX_TOKENS = 10_000_000;
export const MAX_REQUESTS_PER_DAY = 10_000_000;
export const MAX_DAYS = 31;
export const MAX_INR_RATE = 1_000;

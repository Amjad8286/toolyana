import { inForce } from '@/lib/calculator/effective';
import { mulDivRound } from '@/lib/calculator/money';
import {
  ACCURACY,
  DEFAULT_MODEL,
  MAX_DAYS,
  MAX_INR_RATE,
  MAX_REQUESTS_PER_DAY,
  MAX_TOKENS,
  MODELS,
  ROUGH,
  type Accuracy,
  type Model,
  type ModelPricing,
  type Provider,
} from './rates';

/**
 * The cost of LLM API requests, in integers throughout. A price ($ per million tokens) is kept as
 * millionths of a dollar, so a token count × price is a request's cost in picodollars (10⁻¹² $),
 * exactly. Monthly totals, rupees and cents are each rounded once, at the end.
 */

/** The calculator's inputs; '' while a field is empty. */
export interface CostInput {
  model: string;
  inputTokens: number | '';
  /** Expected output, reasoning included. */
  outputTokens: number | '';
  requestsPerDay: number | '';
  daysPerMonth: number | '';
  /** Per cent of the input read from the cache. */
  cachedShare: number | '';
  /** Per cent of the input written to the cache. */
  writeShare: number | '';
  /** The longer cache retention: 12 hours on OpenAI, 1 hour on Claude. */
  longCache: boolean;
  /** The Batch API. */
  batch: boolean;
  /** Rupees for a dollar, to show the cost in rupees too. */
  inrRate: number | '';
}

/** A request's input tokens: read from the cache, written to it, and neither. */
export interface InputSplit {
  uncached: number;
  cached: number;
  written: number;
}

/**
 * Whole tokens: each share is rounded (to a tenth of a per cent first), and the uncached part is
 * what is left, so the three always add up to the input.
 */
export function splitInput(total: number, cachedShare: number, writeShare: number): InputSplit {
  const permille = (share: number) => Math.round(share * 10);
  const cached = Math.min(total, mulDivRound(total, permille(cachedShare), 1_000));
  const written = Math.min(total - cached, mulDivRound(total, permille(writeShare), 1_000));
  return { uncached: total - cached - written, cached, written };
}

/** The price entry in force on the date; before the first, the first; after the last, the last. */
export function priceFor(model: Model, isoDate: string): ModelPricing {
  const entry = inForce(model.prices, isoDate);
  if (entry) return entry.value;
  const first = model.prices[0]!;
  return isoDate < first.effectiveFrom ? first.value : model.prices[model.prices.length - 1]!.value;
}

export interface CostLine {
  tokens: number;
  /** Millionths of a dollar for a million tokens (dollars a million × 10⁶). */
  price: number;
  /** Picodollars (dollars × 10¹²). */
  cost: number;
}

export interface RequestCost {
  model: Model;
  /** The dearer prices for a long request applied (OpenAI over 272,000, Haiku over 100,000). */
  long: boolean;
  /** The longer cache retention was asked for and the model has one. */
  longCacheApplies: boolean;
  lines: { uncached: CostLine; cached: CostLine; written: CostLine; output: CostLine };
  /** Picodollars. */
  total: number;
}

const micro = (dollars: number) => Math.round(dollars * 1_000_000);

function costLine(tokens: number, dollars: number): CostLine {
  const price = micro(dollars);
  return { tokens, price, cost: tokens * price };
}

/** One request's cost at the prices in force on the date. */
export function requestCost(
  model: Model,
  split: InputSplit,
  outputTokens: number,
  options: { batch: boolean; longCache: boolean },
  isoDate: string,
): RequestCost {
  const pricing = priceFor(model, isoDate);
  const input = split.uncached + split.cached + split.written;
  const long = pricing.long !== undefined && input > pricing.long.above;
  const table = long && pricing.long ? pricing.long : pricing;
  const prices = options.batch ? table.batch : table.standard;
  const longCacheApplies = options.longCache && prices.writeLong !== null;
  const lines = {
    uncached: costLine(split.uncached, prices.input),
    cached: costLine(split.cached, prices.cached),
    written: costLine(
      split.written,
      longCacheApplies && prices.writeLong !== null ? prices.writeLong : prices.write,
    ),
    output: costLine(outputTokens, prices.output),
  };
  const total = lines.uncached.cost + lines.cached.cost + lines.written.cost + lines.output.cost;
  return { model, long, longCacheApplies, lines, total };
}

/** Whether a request this long, with this much output, fits the model at all. */
export const contextFit = (model: Model, input: number, output: number): boolean =>
  output <= model.maxOutput &&
  (model.outputInContext ? input + output <= model.context : input <= model.context);

/** round(product of the factors ÷ divisor), halves up, for non-negative whole numbers. */
function bigMulDiv(factors: number[], divisor: number): number {
  const product = factors.reduce((p, f) => p * BigInt(f), 1n);
  const d = BigInt(divisor);
  const quotient = product / d;
  return Number((product % d) * 2n >= d ? quotient + 1n : quotient);
}

/** Picodollars × a count, as whole cents. */
const centsOf = (pico: number, count: number) => bigMulDiv([pico, count], 10_000_000_000);

export interface CompareRow {
  model: Model;
  /** The model's own input tokens: its count of the text, when the text was counted. */
  inputTokens: number;
  fits: boolean;
  long: boolean;
  /** Picodollars. */
  perRequest: number;
  monthlyCents: number;
}

export interface CostResult {
  model: Model;
  /** The visitor's date the prices are for. */
  date: string;
  split: InputSplit;
  inputTokens: number;
  outputTokens: number;
  request: RequestCost;
  /** The request fits the chosen model's context window and output limit. */
  fits: boolean;
  requestsPerDay: number;
  daysPerMonth: number;
  requestsPerMonth: number;
  batch: boolean;
  /** Rupees for a dollar, as typed; null without one. */
  inrRate: number | null;
  monthlyCents: number;
  perThousandCents: number;
  /** A month's cost in cents: uncached input, cache reads and writes, output. */
  monthly: { input: number; cache: number; output: number };
  inr: { monthlyPaise: number; perRequestPaise: number } | null;
  /** Every model on the same work: the ones it fits, cheapest first, then the rest. */
  comparison: CompareRow[];
  /** The cheapest model the request fits, if any. */
  cheapest: string | null;
}

export type CostErrors = Partial<Record<keyof CostInput, string>>;

export type CostOutcome =
  | { status: 'empty' }
  | { status: 'invalid'; errors: CostErrors }
  | { status: 'ok'; result: CostResult };

const isWhole = (n: number, max: number, min = 0) => Number.isInteger(n) && n >= min && n <= max;
const tokensText = MAX_TOKENS.toLocaleString('en-US');

export const findModel = (id: string): Model =>
  MODELS.find((m) => m.id === id) ?? MODELS.find((m) => m.id === DEFAULT_MODEL)!;

function validate(input: CostInput): CostErrors {
  const errors: CostErrors = {};
  if (input.inputTokens !== '' && !isWhole(input.inputTokens, MAX_TOKENS))
    errors.inputTokens = `Enter a whole number of tokens up to ${tokensText}.`;
  if (input.outputTokens !== '' && !isWhole(input.outputTokens, MAX_TOKENS))
    errors.outputTokens = `Enter a whole number of tokens up to ${tokensText}.`;
  if (input.requestsPerDay !== '' && !isWhole(input.requestsPerDay, MAX_REQUESTS_PER_DAY))
    errors.requestsPerDay = `Enter a whole number of requests up to ${MAX_REQUESTS_PER_DAY.toLocaleString('en-US')}.`;
  if (input.daysPerMonth !== '' && !isWhole(input.daysPerMonth, MAX_DAYS, 1))
    errors.daysPerMonth = `Enter from 1 to ${MAX_DAYS} days.`;
  const share = (v: number | '') => (v === '' ? 0 : v);
  const shareOk = (v: number | '') => v === '' || (v >= 0 && v <= 100);
  if (!shareOk(input.cachedShare)) errors.cachedShare = 'Enter a share from 0 to 100%.';
  if (!shareOk(input.writeShare)) errors.writeShare = 'Enter a share from 0 to 100%.';
  else if (shareOk(input.cachedShare) && share(input.cachedShare) + share(input.writeShare) > 100)
    errors.writeShare = 'Reads and writes together can’t be more than all of the input.';
  if (input.inrRate !== '' && !(input.inrRate > 0 && input.inrRate <= MAX_INR_RATE))
    errors.inrRate = `Enter a rate above 0, up to ₹${MAX_INR_RATE.toLocaleString('en-IN')}.`;
  return errors;
}

/**
 * The cost at the prices in force on `today`. `counts` holds each model's own count of the
 * visitor's text, if counted: the comparison then puts every model on the same text, not the
 * same number.
 */
export function calculateCost(
  input: CostInput,
  today: string,
  counts: Partial<Record<string, number>> = {},
): CostOutcome {
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors };
  const { inputTokens, outputTokens, requestsPerDay, daysPerMonth } = input;
  if (inputTokens === '' || outputTokens === '' || requestsPerDay === '' || daysPerMonth === '')
    return { status: 'empty' };

  const model = findModel(input.model);
  const cachedShare = input.cachedShare === '' ? 0 : input.cachedShare;
  const writeShare = input.writeShare === '' ? 0 : input.writeShare;
  const split = splitInput(inputTokens, cachedShare, writeShare);
  const options = { batch: input.batch, longCache: input.longCache };
  const request = requestCost(model, split, outputTokens, options, today);
  const requestsPerMonth = requestsPerDay * daysPerMonth;
  const monthlyCents = centsOf(request.total, requestsPerMonth);
  const { lines } = request;
  const inputCents = centsOf(lines.uncached.cost, requestsPerMonth);
  const cacheCents = centsOf(lines.cached.cost + lines.written.cost, requestsPerMonth);

  const ratePaise = input.inrRate === '' ? null : Math.round(input.inrRate * 100);
  const inr =
    ratePaise === null
      ? null
      : {
          monthlyPaise: bigMulDiv([request.total, requestsPerMonth, ratePaise], 1_000_000_000_000),
          perRequestPaise: bigMulDiv([request.total, ratePaise], 1_000_000_000_000),
        };

  const rows: CompareRow[] = MODELS.map((m) => {
    const own = m.id === model.id ? inputTokens : (counts[m.id] ?? inputTokens);
    const cost = requestCost(
      m,
      own === inputTokens ? split : splitInput(own, cachedShare, writeShare),
      outputTokens,
      options,
      today,
    );
    return {
      model: m,
      inputTokens: own,
      fits: contextFit(m, own, outputTokens),
      long: cost.long,
      perRequest: cost.total,
      monthlyCents: centsOf(cost.total, requestsPerMonth),
    };
  });
  const comparison = [
    ...rows.filter((r) => r.fits).sort((a, b) => a.perRequest - b.perRequest),
    ...rows.filter((r) => !r.fits),
  ];

  return {
    status: 'ok',
    result: {
      model,
      date: today,
      split,
      inputTokens,
      outputTokens,
      request,
      fits: contextFit(model, inputTokens, outputTokens),
      requestsPerDay,
      daysPerMonth,
      requestsPerMonth,
      batch: input.batch,
      inrRate: input.inrRate === '' ? null : input.inrRate,
      monthlyCents,
      perThousandCents: centsOf(request.total, 1_000),
      monthly: {
        input: inputCents,
        cache: cacheCents,
        output: monthlyCents - inputCents - cacheCents,
      },
      inr,
      comparison,
      cheapest: comparison[0]?.fits ? comparison[0].model.id : null,
    },
  };
}

/** Characters (Unicode code points, as people count them) and words (runs between spaces). */
export function textStats(text: string): { characters: number; words: number } {
  const pairs = text.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g)?.length ?? 0;
  const trimmed = text.trim();
  return {
    characters: text.length - pairs,
    words: trimmed === '' ? 0 : trimmed.split(/\s+/u).length,
  };
}

export interface TokenEstimate {
  tokens: number;
  low: number;
  high: number;
  accuracy: Accuracy;
}

/**
 * A model's token count from the o200k_base count and the characters: the count itself for
 * OpenAI, the count × a factor for Claude, the characters ÷ 4 for Gemini (see ROUGH).
 */
export function estimateTokens(
  provider: Provider,
  o200k: number,
  characters: number,
): TokenEstimate {
  switch (provider) {
    case 'openai':
      return { tokens: o200k, low: o200k, high: o200k, accuracy: ACCURACY.openai };
    case 'anthropic': {
      const { factor, low, high } = ROUGH.anthropic;
      return {
        tokens: Math.round(o200k * factor),
        low: Math.round(o200k * low),
        high: Math.round(o200k * high),
        accuracy: ACCURACY.anthropic,
      };
    }
    case 'google': {
      const { charsPerToken, spread } = ROUGH.google;
      const tokens = Math.round(characters / charsPerToken);
      return {
        tokens,
        low: Math.round(tokens * (1 - spread)),
        high: Math.round(tokens * (1 + spread)),
        accuracy: ACCURACY.google,
      };
    }
  }
}

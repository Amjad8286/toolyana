import { formatDate, formatMoney, formatNumber } from '@/lib/calculator/format';
import { priceFor, type CostResult } from './logic';
import type { Provider } from './rates';

/** Cents as dollars, with cents only when there are some: $444 or $14.80. */
export const usd = (cents: number) => formatMoney(cents / 100, 'USD', { decimals: 'auto' });

/** Paise as rupees: ₹39,294 or ₹1.31. */
export const inr = (paise: number) => formatMoney(paise / 100, 'INR', { decimals: 'auto' });

/** Token counts and other whole numbers: 10,000. */
export const count = (n: number) => formatNumber(n, { maxDecimals: 0 });

const preciseFormats = new Map<number, Intl.NumberFormat>();

/**
 * A small amount from picodollars (10⁻¹² $), to four significant figures and at least two
 * decimals: $0.0148 a request, $1.215, $0.0000001. Display only: the sums are kept in integers.
 */
export function preciseUsd(pico: number): string {
  const dollars = pico / 1e12;
  if (!Number.isFinite(dollars) || dollars <= 0) return '$0.00';
  const decimals = Math.max(2, Math.min(12, 3 - Math.floor(Math.log10(dollars))));
  let format = preciseFormats.get(decimals);
  if (!format) {
    format = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: decimals,
    });
    preciseFormats.set(decimals, format);
  }
  return format.format(dollars);
}

/** A price for a million tokens, from millionths of a dollar: $2, $0.10, $0.125. */
export function perMillion(micro: number): string {
  const dollars = micro / 1e6;
  return Number.isInteger(dollars)
    ? formatMoney(dollars, 'USD', { decimals: 0 })
    : preciseUsd(micro * 1e6);
}

/** What the longer cache retention is called with each provider. */
export const LONG_CACHE: Partial<Record<Provider, string>> = {
  openai: '12-hour',
  anthropic: '1-hour',
};

/** "8,000 read from the cache, 2,000 written to it", or '' with no caching. */
export function cacheWords(result: CostResult): string {
  const { cached, written } = result.split;
  const parts = [
    cached > 0 ? `${count(cached)} read from the cache` : '',
    written > 0 ? `${count(written)} written to it` : '',
  ].filter(Boolean);
  if (parts.length === 2) return parts.join(', ');
  if (written > 0) return `${count(written)} written to the cache`;
  return parts[0] ?? '';
}

/** The result as plain lines for "Copy result": ready to paste into a message or a note. */
export function costText(result: CostResult): string {
  const { model, request } = result;
  const cache = cacheWords(result);
  const out = [
    `LLM API cost: ${model.name}, prices of ${formatDate(result.date)}`,
    `A month: ${usd(result.monthlyCents)} (${count(result.requestsPerMonth)} requests: ${count(
      result.requestsPerMonth / result.daysPerMonth,
    )} a day for ${count(result.daysPerMonth)} days)`,
    `A request: ${preciseUsd(request.total)} · 1,000 requests: ${usd(result.perThousandCents)}`,
    `Input: ${count(result.inputTokens)} tokens${cache ? ` (${cache})` : ''}; output: ${count(
      result.outputTokens,
    )} tokens`,
    `Uncached input: ${usd(result.monthly.input)} a month`,
  ];
  if (result.monthly.cache > 0) out.push(`Cache: ${usd(result.monthly.cache)} a month`);
  out.push(`Output: ${usd(result.monthly.output)} a month`);
  if (result.batch) out.push('Batch API (half price)');
  if (request.longCacheApplies) out.push(`${LONG_CACHE[model.provider]} cache writes`);
  if (request.long) {
    const above = priceFor(model, result.date).long!.above;
    out.push(`Over ${count(above)} input tokens: long-context rates for the whole request`);
  }
  if (result.inr) {
    out.push(
      `In rupees at ₹${formatNumber(result.inrRate, { maxDecimals: 4 })} to the dollar: ${inr(
        result.inr.monthlyPaise,
      )} a month, ${inr(result.inr.perRequestPaise)} a request`,
    );
  }
  return out.join('\n');
}

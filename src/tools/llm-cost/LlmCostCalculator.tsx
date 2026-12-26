'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { BreakdownBar } from '@/components/calculator/BreakdownBar';
import { LiveSummary } from '@/components/calculator/LiveSummary';
import { ResultActions } from '@/components/calculator/ResultActions';
import {
  BreakdownList,
  CalculatorLayout,
  CalculatorRoot,
  FormulaDetails,
  InputsNotice,
  InputsPanel,
  MoreOptions,
  ResultPanel,
  type BreakdownRow,
} from '@/components/calculator/Shell';
import { SourceNote } from '@/components/calculator/SourceNote';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import { useCalculatorState } from '@/components/calculator/useCalculatorState';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox, NumberField, SelectField } from '@/components/ui/fields';
import { countChanged, hasProblem } from '@/lib/calculator/changed';
import { localIsoDate } from '@/lib/calculator/effective';
import { formatDate, formatNumber } from '@/lib/calculator/format';
import {
  calculateCost,
  estimateTokens,
  findModel,
  priceFor,
  type CostErrors,
  type CostInput,
  type CostResult,
} from './logic';
import { ModelTable } from './ModelTable';
import {
  CHECKED,
  MODELS,
  PROVIDERS,
  SOURCES,
  type Model,
  type Prices,
  type Provider,
} from './rates';
import { EXAMPLE, LLM_ID, SCHEMA } from './state';
import {
  LONG_CACHE,
  cacheWords,
  costText,
  count,
  inr,
  perMillion,
  preciseUsd,
  usd,
} from './summary';
import type { Counted } from './tokenizer';
import { TokenCounterPanel } from './TokenCounterPanel';
import { useTokenCounter } from './useTokenCounter';

const SLUG = 'llm-token-cost-calculator';

const noSubscription = () => () => {};

const FIELD_NAMES: Partial<Record<keyof CostInput, string>> = {
  model: 'model',
  inputTokens: 'input tokens',
  outputTokens: 'output tokens',
  requestsPerDay: 'requests a day',
  daysPerMonth: 'days a month',
  cachedShare: 'cache reads',
  writeShare: 'cache writes',
  longCache: 'longer cache',
  batch: 'Batch API',
  inrRate: 'rupee rate',
};

const MORE_OPTIONS: (keyof CostInput)[] = ['writeShare', 'longCache', 'inrRate'];

const MODEL_OPTIONS = MODELS.map((m) => ({ value: m.id, label: m.name }));

const GROUP_NAME: Record<Provider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic (Claude)',
  google: 'Google (Gemini)',
};

const MODEL_GROUPS = (Object.keys(GROUP_NAME) as Provider[]).map((provider) => ({
  label: GROUP_NAME[provider],
  values: MODELS.filter((m) => m.provider === provider).map((m) => m.id),
}));

const PRICE_NAME: Record<'input' | 'cached' | 'write' | 'output', string> = {
  input: 'input',
  cached: 'cache reads',
  write: 'cache writes',
  output: 'output',
};

/** "Context window 1,000,000 tokens, up to 128,000 output tokens." */
function limitsHint(model: Model): string {
  return model.outputInContext
    ? `Context window ${count(model.context)} tokens, input and output together, with up to ${count(model.maxOutput)} output tokens.`
    : `Up to ${count(model.context)} input tokens and ${count(model.maxOutput)} output tokens.`;
}

/** The price table that applies: standard or Batch, at the visitor's date (short prompts). */
function pricesFor(model: Model, today: string, batch: boolean): Prices {
  const pricing = priceFor(model, today);
  return batch ? pricing.batch : pricing.standard;
}

/** The model's next price entry after today, if one is known. */
function nextEntry(model: Model, today: string) {
  return model.prices.find((entry) => entry.effectiveFrom > today) ?? null;
}

export default function LlmCostCalculator() {
  const calc = useCalculatorState({ id: LLM_ID, example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;

  // Prices are picked by the visitor's own date; the HTML is built with the checked date's.
  const today = useSyncExternalStore(
    noSubscription,
    () => localIsoDate(),
    () => CHECKED,
  );
  const counter = useTokenCounter();
  // The input tokens come from the counted text (until a number is typed), or were typed.
  const [fromText, setFromText] = useState(false);

  const model = findModel(state.model);
  const counted = counter.counted;
  const textTokens = (m: Model) =>
    counted && counted.tokens !== null
      ? estimateTokens(m.provider, counted.tokens, counted.characters).tokens
      : null;

  // Each new count fills the input tokens, while they come from the text.
  const [seenCount, setSeenCount] = useState<Counted | null>(null);
  if (counted !== seenCount) {
    setSeenCount(counted);
    const tokens = textTokens(model);
    if (fromText && tokens !== null && tokens !== state.inputTokens)
      update({ inputTokens: tokens });
  }

  const ownCounts = fromText && counted !== null && counted.tokens !== null;
  const counts = ownCounts
    ? Object.fromEntries(MODELS.map((m) => [m.id, textTokens(m) ?? 0]))
    : undefined;
  const outcome = calculateCost(state, today, counts);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors: CostErrors = outcome.status === 'invalid' ? outcome.errors : {};

  const chooseModel = (id: string) => {
    const next = findModel(id);
    const tokens = fromText ? textTokens(next) : null;
    update(tokens !== null ? { model: next.id, inputTokens: tokens } : { model: next.id });
  };

  const headlineLabel = 'Monthly cost';
  const headlineValue = result ? usd(result.monthlyCents) : '—';
  const prices = pricesFor(model, today, state.batch);
  const textCount = textTokens(model);

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof CostInput])
    .filter(Boolean)
    .join(', ');

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title="Your model and requests"
            isExample={calc.isExample}
            notice={
              rejected && (
                <InputsNotice>
                  Some values in the link couldn’t be used, so they show the example: {rejected}.
                </InputsNotice>
              )
            }
          >
            <SelectField
              id="llm-model"
              label="Model"
              value={model.id}
              onChange={chooseModel}
              options={MODEL_OPTIONS}
              groups={MODEL_GROUPS}
              hint={limitsHint(model)}
            />

            <TokenCounterPanel
              model={model}
              counter={counter}
              onTextInput={(empty) => setFromText(!empty)}
            />

            <NumberField
              id="llm-input"
              label="Input tokens a request"
              info="Everything you send: instructions, the conversation so far and any documents. Tokens read from the cache count too."
              value={state.inputTokens}
              step={1}
              onChange={(inputTokens) => {
                setFromText(false);
                update({ inputTokens });
              }}
              error={errors.inputTokens}
              hint={
                fromText && textCount !== null ? (
                  `From the text above: an estimate for ${model.name}. Type a number to use your own.`
                ) : textCount !== null ? (
                  <>
                    Your own number.{' '}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-my-1 px-2 text-accent"
                      onClick={() => {
                        setFromText(true);
                        update({ inputTokens: textCount });
                      }}
                    >
                      Use the text’s {count(textCount)}
                    </Button>
                  </>
                ) : undefined
              }
            />

            <NumberField
              id="llm-output"
              label="Output tokens a request, reasoning included"
              info="What the model writes back. Reasoning (thinking) tokens are billed as output, even when you don’t see them."
              value={state.outputTokens}
              step={1}
              onChange={(outputTokens) => update({ outputTokens })}
              error={errors.outputTokens}
              hint={`Up to ${count(model.maxOutput)} on ${model.name}.`}
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <NumberField
                id="llm-requests"
                label="Requests a day"
                value={state.requestsPerDay}
                step={1}
                onChange={(requestsPerDay) => update({ requestsPerDay })}
                error={errors.requestsPerDay}
              />
              <NumberField
                id="llm-days"
                label="Days a month"
                value={state.daysPerMonth}
                step={1}
                min={1}
                max={31}
                onChange={(daysPerMonth) => update({ daysPerMonth })}
                error={errors.daysPerMonth}
                hint="22 for working days only."
              />
            </div>

            <NumberField
              id="llm-cached"
              label="Share of the input read from the cache"
              info="With prompt caching, the start of a request that repeats an earlier one, such as a long system prompt, is read from the cache at a lower price."
              value={state.cachedShare}
              suffix="%"
              step={1}
              max={100}
              onChange={(cachedShare) => update({ cachedShare })}
              error={errors.cachedShare}
              hint={`Cache reads cost ${perMillion(Math.round(prices.cached * 1e6))} a million tokens instead of ${perMillion(Math.round(prices.input * 1e6))} on ${model.name}.`}
            />

            <Checkbox
              id="llm-batch"
              checked={state.batch}
              onChange={(batch) => update({ batch })}
              label={
                <>
                  Use the Batch API
                  <span className="block text-xs text-fg-subtle">
                    Half price, for requests processed in the background instead of answered
                    straight away.
                  </span>
                </>
              }
            />

            <MoreOptions
              title="Cache writes and rupees"
              changed={countChanged(state, EXAMPLE, MORE_OPTIONS)}
              problem={hasProblem(errors, MORE_OPTIONS)}
            >
              <NumberField
                id="llm-write"
                label="Share of the input written to the cache"
                info="The part of a request stored for later ones to read. A write costs a little more than plain input, once."
                value={state.writeShare}
                suffix="%"
                step={1}
                max={100}
                onChange={(writeShare) => update({ writeShare })}
                error={errors.writeShare}
                hint={writeHint(model, today, state.batch)}
              />
              <LongCacheBox model={model} prices={prices} state={state} update={update} />
              <NumberField
                id="llm-inr"
                label="Rupees to the dollar"
                prefix="₹"
                value={state.inrRate}
                step={0.01}
                onChange={(inrRate) => update({ inrRate })}
                error={errors.inrRate}
                hint="To see the cost in rupees too. Type the rate you want: this page doesn’t look one up."
              />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="llm-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            badges={
              <>
                {ownCounts && <Badge tone="warning">Estimate: tokens from your text</Badge>}
                {result?.batch && <Badge tone="accent">Batch</Badge>}
              </>
            }
            aside={
              result && (
                <>
                  {preciseUsd(result.request.total)} a request · {usd(result.perThousandCents)} per
                  1,000 requests
                  {result.inr && result.inrRate !== null && (
                    <span className="block">
                      {inr(result.inr.monthlyPaise)} a month, {inr(result.inr.perRequestPaise)} a
                      request, at ₹{formatNumber(result.inrRate, { maxDecimals: 4 })} to the dollar
                    </span>
                  )}
                </>
              )
            }
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see the cost.'
                : 'Enter the input and output tokens, the requests a day and the days a month to see the cost.'
            }
            explanation={result && <Explanation result={result} />}
            breakdown={result && <RequestBreakdown result={result} />}
            visual={
              result && (
                <div className="space-y-6">
                  <BreakdownBar
                    label="Where the month’s cost goes"
                    segments={[
                      {
                        key: 'input',
                        label: 'Input, not cached',
                        value: result.monthly.input,
                        display: usd(result.monthly.input),
                        tone: 'accent',
                      },
                      {
                        key: 'cache',
                        label: 'Cache reads and writes',
                        value: result.monthly.cache,
                        display: usd(result.monthly.cache),
                        tone: 'soft',
                      },
                      {
                        key: 'output',
                        label: 'Output',
                        value: result.monthly.output,
                        display: usd(result.monthly.output),
                        tone: 'warm',
                      },
                    ]}
                  />
                  <Notes result={result} today={today} />
                  <ModelTable
                    rows={result.comparison}
                    chosen={model.id}
                    cheapest={result.cheapest}
                    ownCounts={ownCounts}
                  />
                </div>
              )
            }
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? costText(result) : '')}
                shareHash={result ? calc.shareHash : undefined}
                isExample={calc.isExample}
                onReset={() => {
                  calc.reset();
                  setFromText(false);
                }}
                undoReset={calc.undoReset}
              />
            }
            formula={result && <Formula result={result} />}
            sources={<SourceNote what="Prices" checked={CHECKED} sources={sourcesFor(model)} />}
          />
        }
      />

      <StickyResultBar targetId="llm-result" label={headlineLabel} value={headlineValue} />
      <LiveSummary
        message={
          result
            ? `${headlineLabel} ${headlineValue}, ${preciseUsd(result.request.total)} a request, for ${count(result.inputTokens)} input tokens.`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

function sourcesFor(model: Model) {
  const own = PROVIDERS[model.provider].pricing;
  const pages = {
    openai: SOURCES.openaiModels,
    anthropic: SOURCES.anthropicModels,
    google: SOURCES.googleModels,
  };
  const others = (['openai', 'anthropic', 'google'] as const).filter((p) => p !== own);
  const list: { label: string; href: string }[] = [
    SOURCES[own],
    pages[model.provider],
    ...others.map((p) => SOURCES[p]),
  ];
  if (model.provider === 'google') list.push(SOURCES.googleCaching);
  return list;
}

/** What a cache write costs on the model, and any change to come. */
function writeHint(model: Model, today: string, batch: boolean): string {
  const p = pricesFor(model, today, batch);
  const ratio = formatNumber(p.write / p.input, { maxDecimals: 2 });
  const now =
    p.write === p.input
      ? `No surcharge on ${model.name}: writes cost the same as input.`
      : `Writes cost ${perMillion(Math.round(p.write * 1e6))} a million tokens on ${model.name}, ${ratio} × input.`;
  const next = nextEntry(model, today);
  if (!next) return now;
  const later = batch ? next.value.batch : next.value.standard;
  if (later.write === p.write) return now;
  return `${now} From ${formatDate(next.effectiveFrom)}: ${perMillion(Math.round(later.write * 1e6))}.`;
}

function LongCacheBox({
  model,
  prices,
  state,
  update,
}: {
  model: Model;
  prices: Prices;
  state: CostInput;
  update: (patch: Partial<CostInput>) => void;
}) {
  const name = LONG_CACHE[model.provider];
  return (
    <Checkbox
      id="llm-long-cache"
      checked={state.longCache}
      onChange={(longCache) => update({ longCache })}
      label={
        <>
          Keep the cache longer{name ? ` (${name})` : ''}
          <span className="block text-xs text-fg-subtle">
            {prices.writeLong !== null
              ? `Writes cost ${perMillion(Math.round(prices.writeLong * 1e6))} a million instead of ${perMillion(Math.round(prices.write * 1e6))}. The default lasts ${model.provider === 'openai' ? '30' : '5'} minutes.`
              : model.storageFee
                ? `Gemini keeps an explicit cache for as long as you pay its hourly storage fee, which isn’t in the total. This setting changes nothing here.`
                : `Gemini 4 caches by itself, with no longer option. This setting changes nothing here.`}
          </span>
        </>
      }
    />
  );
}

function Explanation({ result }: { result: CostResult }) {
  const cache = cacheWords(result);
  return (
    <>
      {count(result.requestsPerMonth)} requests a month ({count(result.requestsPerDay)} a day for{' '}
      {count(result.daysPerMonth)} days) to {result.model.name}, each with{' '}
      {count(result.inputTokens)} input tokens{cache && ` (${cache})`} and{' '}
      {count(result.outputTokens)} output tokens
      {result.batch ? ', through the Batch API' : ''}.
    </>
  );
}

function lineNote(tokens: number, price: number) {
  return `${count(tokens)} × ${perMillion(price)} a million`;
}

function RequestBreakdown({ result }: { result: CostResult }) {
  const { lines, longCacheApplies } = result.request;
  const longName = LONG_CACHE[result.model.provider];
  const rows: BreakdownRow[] = [
    {
      label: 'Input, not cached',
      note: lineNote(lines.uncached.tokens, lines.uncached.price),
      value: preciseUsd(lines.uncached.cost),
    },
  ];
  if (lines.cached.tokens > 0)
    rows.push({
      label: 'Cache reads',
      note: lineNote(lines.cached.tokens, lines.cached.price),
      value: preciseUsd(lines.cached.cost),
    });
  if (lines.written.tokens > 0)
    rows.push({
      label: `Cache writes${longCacheApplies && longName ? ` (${longName})` : ''}`,
      note: lineNote(lines.written.tokens, lines.written.price),
      value: preciseUsd(lines.written.cost),
    });
  rows.push(
    {
      label: 'Output',
      note: lineNote(lines.output.tokens, lines.output.price),
      value: preciseUsd(lines.output.cost),
    },
    { label: 'A request', value: preciseUsd(result.request.total), strong: true },
  );
  return <BreakdownList rows={rows} />;
}

function Notes({ result, today }: { result: CostResult; today: string }) {
  const { model, request } = result;
  const notes: ReactNode[] = [];
  if (!result.fits) {
    const tooMuchOutput = result.outputTokens > model.maxOutput;
    notes.push(
      <Alert key="fit" tone="danger">
        {tooMuchOutput
          ? `${model.name} writes at most ${count(model.maxOutput)} output tokens a request.`
          : model.outputInContext
            ? `${count(result.inputTokens + result.outputTokens)} tokens of input and output is more than ${model.name}’s ${count(model.context)}-token context window.`
            : `${count(result.inputTokens)} input tokens is more than ${model.name}’s ${count(model.context)}-token limit.`}{' '}
        A request this long would be refused, so the cost is only a guide.
      </Alert>,
    );
  }
  if (request.long) {
    const pricing = priceFor(model, result.date);
    const long = result.batch ? pricing.long!.batch : pricing.long!.standard;
    notes.push(
      <Alert key="long" tone="info">
        This request has more than {count(pricing.long!.above)} input tokens, cached ones included,
        so {PROVIDERS[model.provider].name} charges its long-prompt rates for all of it:{' '}
        {perMillion(Math.round(long.input * 1e6))} input and{' '}
        {perMillion(Math.round(long.output * 1e6))} output a million tokens.
      </Alert>,
    );
  }
  const next = nextEntry(model, today);
  if (next) {
    const now = result.batch ? priceFor(model, today).batch : priceFor(model, today).standard;
    const later = result.batch ? next.value.batch : next.value.standard;
    const changes = (['input', 'cached', 'write', 'output'] as const)
      .filter((key) => now[key] !== later[key])
      .map(
        (key) =>
          `${PRICE_NAME[key]} from ${perMillion(Math.round(now[key] * 1e6))} to ${perMillion(Math.round(later[key] * 1e6))}`,
      );
    if (changes.length > 0)
      notes.push(
        <Alert key="next" tone="info">
          {model.name}’s prices change on {formatDate(next.effectiveFrom)}:{' '}
          {changes.join(', ').replace(/, ([^,]*)$/, ' and $1')} a million tokens. The cost above
          uses today’s.
        </Alert>,
      );
  }
  if (model.storageFee && (result.split.cached > 0 || result.split.written > 0)) {
    notes.push(
      <Alert key="storage" tone="info">
        Explicit caching on {model.name} also charges for storage, by the hour. That fee isn’t in
        this total.
      </Alert>,
    );
  }
  return notes.length > 0 ? <div className="space-y-3">{notes}</div> : null;
}

function Formula({ result }: { result: CostResult }) {
  const { lines } = result.request;
  const working = (tokens: number, price: number) =>
    `${count(tokens)} × ${perMillion(price)} ÷ 1,000,000`;
  const steps: { label: ReactNode; working: ReactNode; result: ReactNode }[] = [
    {
      label: 'Input, not cached',
      working: working(lines.uncached.tokens, lines.uncached.price),
      result: preciseUsd(lines.uncached.cost),
    },
  ];
  if (lines.cached.tokens > 0)
    steps.push({
      label: 'Cache reads',
      working: working(lines.cached.tokens, lines.cached.price),
      result: preciseUsd(lines.cached.cost),
    });
  if (lines.written.tokens > 0)
    steps.push({
      label: 'Cache writes',
      working: working(lines.written.tokens, lines.written.price),
      result: preciseUsd(lines.written.cost),
    });
  steps.push(
    {
      label: 'Output',
      working: working(lines.output.tokens, lines.output.price),
      result: preciseUsd(lines.output.cost),
    },
    {
      label: 'A request',
      working: [lines.uncached, lines.cached, lines.written, lines.output]
        .filter((l) => l.tokens > 0)
        .map((l) => preciseUsd(l.cost))
        .join(' + '),
      result: preciseUsd(result.request.total),
    },
    {
      label: 'A month',
      working: `${preciseUsd(result.request.total)} × ${count(result.requestsPerMonth)} requests (${count(result.requestsPerDay)} × ${count(result.daysPerMonth)} days)`,
      result: usd(result.monthlyCents),
    },
  );
  if (result.inr && result.inrRate !== null)
    steps.push({
      label: 'In rupees',
      working: `${usd(result.monthlyCents)} × ₹${formatNumber(result.inrRate, { maxDecimals: 4 })}`,
      result: inr(result.inr.monthlyPaise),
    });
  return (
    <FormulaDetails steps={steps}>
      <p>
        Cost of a request = (uncached input × input price + cache reads × cache price + cache writes
        × write price + output × output price) ÷ 1,000,000. The three parts of the input add up to
        all of it.
      </p>
      <p>
        Prices are those in force on {formatDate(result.date)}, your device’s date. Where a model
        charges more for long prompts, the whole request pays the higher rates once its input,
        cached tokens included, passes the line. Each part is worked out exactly and rounded to the
        cent once, for the month.
      </p>
    </FormulaDetails>
  );
}

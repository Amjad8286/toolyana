'use client';

import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { BreakdownBar } from '@/components/calculator/BreakdownBar';
import { LiveSummary } from '@/components/calculator/LiveSummary';
import { ResultActions } from '@/components/calculator/ResultActions';
import {
  BreakdownList,
  CalcHeading,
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
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { Checkbox, ChoiceChips, MoneyField, NumberField, Segmented } from '@/components/ui/fields';
import { IconButton } from '@/components/ui/IconButton';
import { countChanged, hasProblem } from '@/lib/calculator/changed';
import { inForce, localIsoDate } from '@/lib/calculator/effective';
import { formatMoney, formatNumber, formatPercent } from '@/lib/calculator/format';
import {
  boolCodec,
  enumCodec,
  listCodec,
  numberCodec,
  recordCodec,
  type Schema,
} from '@/lib/calculator/hash-state';
import {
  calculateGst,
  MAX_LINES,
  type DiscountKind,
  type GstLine,
  type GstMode,
  type GstResult,
  type Supply,
} from './logic';
import {
  CHECKED,
  COMMON_ITEMS,
  OLD_SLABS_DATE,
  RATE_SETS,
  SOURCES,
  UTGST_TERRITORIES,
} from './rates';
import { halfRate, invoiceText, taxNames } from './summary';

const SLUG = 'gst-calculator';

interface GstState {
  mode: GstMode;
  amount: number | '';
  rate: number | '';
  /** The visitor chose "Custom" and types the rate. */
  custom: boolean;
  /** Show the rates from before 22 September 2025. */
  older: boolean;
  supply: Supply;
  /** A union territory without a legislature: UTGST in place of SGST. */
  territory: boolean;
  quantity: number | '';
  discount: number | '';
  discountKind: DiscountKind;
  itemised: boolean;
  lines: GstLine[];
}

const EXAMPLE: GstState = {
  mode: 'add',
  amount: 10_000,
  rate: 18,
  custom: false,
  older: false,
  supply: 'intra',
  territory: false,
  quantity: 1,
  discount: '',
  discountKind: 'percent',
  itemised: false,
  lines: [],
};

const lineCodec = recordCodec<GstLine>(
  {
    amount: numberCodec({ max: 1e12 }),
    rate: numberCodec({ max: 100, decimals: 3 }),
    quantity: numberCodec({ max: 1e6, decimals: 3 }),
  },
  ['amount', 'rate', 'quantity'],
);

// What a "Copy link" carries: numbers and choices only.
const SCHEMA: Schema<GstState> = {
  mode: enumCodec(['add', 'remove'] as const),
  amount: numberCodec({ max: 1e12 }),
  rate: numberCodec({ max: 100, decimals: 3 }),
  custom: boolCodec,
  older: boolCodec,
  supply: enumCodec(['intra', 'inter'] as const),
  territory: boolCodec,
  quantity: numberCodec({ max: 1e6, decimals: 3 }),
  discount: numberCodec({ max: 1e12 }),
  discountKind: enumCodec(['percent', 'amount'] as const),
  itemised: boolCodec,
  lines: listCodec(lineCodec, { max: MAX_LINES }),
};

const FIELD_NAMES: Partial<Record<keyof GstState, string>> = {
  mode: 'add or remove',
  amount: 'price',
  rate: 'rate',
  supply: 'supply type',
  quantity: 'quantity',
  discount: 'discount',
  lines: 'invoice lines',
};

const MORE_OPTIONS: (keyof GstState)[] = ['quantity', 'discount', 'territory', 'itemised'];

const noSubscription = () => () => {};

export default function GstCalculator() {
  const calc = useCalculatorState({ id: 'gst', example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;

  // The rates in force today, where the visitor is; the HTML is built with the checked date's.
  const today = useSyncExternalStore(
    noSubscription,
    () => localIsoDate(),
    () => CHECKED,
  );
  const rateSet = inForce(RATE_SETS, state.older ? OLD_SLABS_DATE : today)?.value ?? [];
  const [showSpecial, setShowSpecial] = useState(false);

  const outcome = calculateGst(state);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors = outcome.status === 'invalid' ? outcome.errors : {};

  // Paise only when some amount has them, so ₹10,000 doesn't read ₹10,000.00.
  const decimals: 0 | 2 =
    result &&
    [...Object.values(result.totals), ...result.lines.map((l) => l.unit)].some((v) => v % 100 !== 0)
      ? 2
      : 0;
  const money = (paise: number) => formatMoney(paise / 100, 'INR', { decimals });

  const headlineLabel = state.mode === 'add' ? 'Total with GST' : 'Price before GST';
  const headlineValue = result
    ? money(state.mode === 'add' ? result.totals.total : result.totals.taxable)
    : '—';

  const rateChoice = state.custom
    ? 'custom'
    : rateSet.some((r) => r.rate === state.rate)
      ? String(state.rate)
      : 'custom';
  const chosen = rateSet.find((r) => String(r.rate) === rateChoice);
  const specialShown = showSpecial || chosen?.group === 'special';
  const chips = [
    ...rateSet.filter((r) => r.group === 'main'),
    ...(specialShown ? rateSet.filter((r) => r.group === 'special') : []),
  ].map((r) => ({ value: String(r.rate), label: formatPercent(r.rate) }));
  const specialList = rateSet
    .filter((r) => r.group === 'special')
    .map((r) => formatPercent(r.rate))
    .join(', ');

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof GstState])
    .filter(Boolean)
    .join(', ');

  const rate = typeof state.rate === 'number' ? state.rate : null;
  const showRetailNote = !state.itemised && rate === 40;

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title={state.itemised ? 'Your invoice' : 'Price and rate'}
            isExample={calc.isExample}
            notice={
              rejected && (
                <InputsNotice>
                  Some values in the link couldn’t be used, so they show the example: {rejected}.
                </InputsNotice>
              )
            }
          >
            <div>
              <FieldLabel id="gst-mode" as="span" labelId="gst-mode-label" label="Your price" />
              <Segmented
                label="Your price"
                labelledBy="gst-mode-label"
                value={state.mode}
                onChange={(mode) => update({ mode })}
                options={[
                  { value: 'add', label: 'Add GST' },
                  { value: 'remove', label: 'Remove GST' },
                ]}
              />
              <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
                {state.mode === 'add'
                  ? 'Add: the price is before GST, and the tax goes on top.'
                  : 'Remove: the price already includes GST, and the tax comes out of it.'}
              </p>
            </div>

            {state.itemised ? (
              <InvoiceLines state={state} update={update} lineErrors={errors.lines ?? {}} />
            ) : (
              <>
                <MoneyField
                  id="gst-amount"
                  label={state.mode === 'add' ? 'Price before GST' : 'Price including GST'}
                  currency="INR"
                  value={state.amount}
                  onChange={(amount) => update({ amount })}
                  error={errors.amount}
                />

                <div>
                  <ChoiceChips
                    id="gst-rate"
                    label="GST rate"
                    info="The percentage set for the item in the GST rate notifications, by its HSN code (goods) or SAC code (services). The table under the calculator lists common ones."
                    value={rateChoice}
                    onChange={(v) =>
                      v === 'custom'
                        ? update({ custom: true })
                        : update({ custom: false, rate: Number(v) })
                    }
                    options={[...chips, { value: 'custom', label: 'Custom' }]}
                    hint={
                      rateChoice === 'custom'
                        ? 'Type the rate below.'
                        : chosen && `${formatPercent(chosen.rate)}: ${chosen.covers}.`
                    }
                  />
                  {/* Stays put when the special rates are chosen, so they can't be hidden then. */}
                  {chosen?.group !== 'special' && (
                    <button
                      type="button"
                      aria-expanded={specialShown}
                      aria-controls="gst-rate"
                      onClick={() => setShowSpecial((shown) => !shown)}
                      className="mt-2 inline-flex min-h-9 items-center gap-1 rounded-control px-1 text-sm font-semibold text-accent hover:underline pointer-coarse:min-h-11"
                    >
                      {specialShown ? 'Fewer rates' : `Special rates (${specialList})`}
                      <ChevronDown
                        aria-hidden="true"
                        className={cx(
                          'size-4 transition-transform duration-150 motion-reduce:transition-none',
                          specialShown && 'rotate-180',
                        )}
                      />
                    </button>
                  )}
                </div>

                {rateChoice === 'custom' && (
                  <NumberField
                    id="gst-custom-rate"
                    label="Custom rate"
                    suffix="%"
                    max={100}
                    value={state.rate}
                    onChange={(value) => update({ rate: value, custom: true })}
                    error={errors.rate}
                  />
                )}

                {showRetailNote && (
                  <Alert tone="info">
                    Pan masala, cigarettes and most tobacco are taxed on the retail sale price
                    printed on the pack, whatever they sell for (rule 31D, since 1 February 2026).
                    Adding 40% to a selling price doesn’t apply that rule. For those goods, choose
                    Remove GST and enter the printed price.
                  </Alert>
                )}

                <Checkbox
                  id="gst-older"
                  checked={state.older}
                  onChange={(older) => update({ older })}
                  label={
                    <>
                      Invoice dated before 22 September 2025
                      <span className="block text-xs text-fg-subtle">
                        Shows the old 12% and 28% rates.
                      </span>
                    </>
                  }
                />
              </>
            )}

            <div>
              <FieldLabel
                id="gst-supply"
                as="span"
                labelId="gst-supply-label"
                label="Where it’s supplied"
                info="Within a state, GST is split equally into CGST (central) and SGST (state), or UTGST in a union territory without a legislature. Between states, or on imports, it’s one charge: IGST (integrated)."
              />
              <Segmented
                label="Where it’s supplied"
                labelledBy="gst-supply-label"
                value={state.supply}
                onChange={(supply) => update({ supply })}
                options={[
                  { value: 'intra', label: 'Within the state' },
                  { value: 'inter', label: 'Between states' },
                ]}
              />
            </div>

            <MoreOptions
              changed={countChanged(state, EXAMPLE, MORE_OPTIONS)}
              problem={hasProblem(errors, MORE_OPTIONS)}
            >
              {!state.itemised && (
                <>
                  <NumberField
                    id="gst-quantity"
                    label="Quantity"
                    value={state.quantity}
                    onChange={(quantity) => update({ quantity })}
                    error={errors.quantity}
                    hint="The price is for one. Part quantities work too, such as 2.5 (kg)."
                  />
                  {state.mode === 'add' ? (
                    <div>
                      <NumberField
                        id="gst-discount"
                        label="Discount before GST"
                        prefix={state.discountKind === 'amount' ? '₹' : undefined}
                        suffix={state.discountKind === 'percent' ? '%' : undefined}
                        value={state.discount}
                        onChange={(discount) => update({ discount })}
                        error={errors.discount}
                      />
                      <div className="mt-2">
                        <Segmented
                          label="Discount in"
                          value={state.discountKind}
                          onChange={(discountKind) => update({ discountKind })}
                          options={[
                            { value: 'percent', label: 'Percent' },
                            { value: 'amount', label: 'Rupees' },
                          ]}
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-fg-muted">
                      A discount applies before tax, so it’s offered when adding GST to a price.
                    </p>
                  )}
                </>
              )}
              {state.supply === 'intra' && (
                <Checkbox
                  id="gst-territory"
                  checked={state.territory}
                  onChange={(territory) => update({ territory })}
                  label={
                    <>
                      Supplied in a union territory without a legislature (UTGST)
                      <span className="block text-xs text-fg-subtle">
                        {UTGST_TERRITORIES.join(', ')}. Delhi, Puducherry and Jammu and Kashmir
                        charge SGST.
                      </span>
                    </>
                  }
                />
              )}
              <Checkbox
                id="gst-itemised"
                checked={state.itemised}
                onChange={(itemised) =>
                  update((s) => ({
                    itemised,
                    lines:
                      itemised && s.lines.length === 0
                        ? [
                            {
                              amount: s.amount,
                              rate: s.rate === '' ? 18 : s.rate,
                              quantity: s.quantity,
                            },
                            { amount: '', rate: 5, quantity: 1 },
                          ]
                        : s.lines,
                  }))
                }
                label={
                  <>
                    Several lines at different rates
                    <span className="block text-xs text-fg-subtle">
                      Each line is rounded on its own, then totalled by rate.
                    </span>
                  </>
                }
              />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="gst-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see the GST.'
                : state.itemised
                  ? 'Enter a price on a line to see the GST.'
                  : 'Enter a price to see the GST.'
            }
            explanation={result && <Explanation result={result} money={money} />}
            breakdown={
              result && <Breakdown result={result} money={money} territory={state.territory} />
            }
            visual={
              result && (
                <BreakdownBar
                  label="Price and tax"
                  segments={[
                    {
                      key: 'taxable',
                      label: 'Price before GST',
                      value: result.totals.taxable,
                      display: money(result.totals.taxable),
                      tone: 'accent',
                    },
                    {
                      key: 'tax',
                      label: 'GST',
                      value: result.totals.tax,
                      display: money(result.totals.tax),
                      tone: 'warm',
                    },
                  ]}
                />
              )
            }
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() =>
                  result ? invoiceText(result, { territory: state.territory }) : ''
                }
                shareHash={result ? calc.shareHash : undefined}
                isExample={calc.isExample}
                onReset={calc.reset}
                undoReset={calc.undoReset}
              />
            }
            formula={
              result && <Formula result={result} money={money} territory={state.territory} />
            }
            sources={
              <SourceNote
                checked={CHECKED}
                sources={[
                  SOURCES.rates,
                  SOURCES.tobacco,
                  ...(showRetailNote ? [SOURCES.retailPrice] : []),
                  SOURCES.council,
                ]}
              />
            }
          />
        }
      />

      <section
        aria-labelledby="gst-common"
        className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6"
      >
        <CalcHeading id="gst-common" className="text-lg font-bold text-fg">
          Common GST rates
        </CalcHeading>
        <p className="mt-1 text-sm leading-6 text-fg-muted">
          In force since 1 February 2026. The rate depends on the exact item and its code, so check
          the entry for yours.
        </p>
        <CommonRates />
      </section>

      <StickyResultBar targetId="gst-result" label={headlineLabel} value={headlineValue} />
      <LiveSummary
        message={
          result
            ? `${headlineLabel} ${headlineValue}. GST ${money(result.totals.tax)}.`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

type Money = (paise: number) => string;

function Explanation({ result, money }: { result: GstResult; money: Money }) {
  const { totals, mode, byRate } = result;
  const rateText = byRate.length === 1 ? `${formatPercent(byRate[0]!.rate)} GST` : 'GST';
  return mode === 'add' ? (
    <>
      {money(totals.taxable)} plus {rateText} of {money(totals.tax)} makes{' '}
      <strong className="font-semibold text-fg">{money(totals.total)}</strong>.
    </>
  ) : (
    <>
      {money(totals.total)} includes {rateText} of {money(totals.tax)}, so the price before GST is{' '}
      <strong className="font-semibold text-fg">{money(totals.taxable)}</strong>.
    </>
  );
}

function Breakdown({
  result,
  money,
  territory,
}: {
  result: GstResult;
  money: Money;
  territory: boolean;
}) {
  const { totals, supply, mode, lines, byRate } = result;
  const [central, state] = taxNames(supply, territory);
  const single = lines.length === 1 && byRate.length === 1 ? lines[0]! : null;
  const rows: BreakdownRow[] = [];

  if (single && (single.quantity !== 1 || single.discount > 0) && mode === 'add') {
    rows.push({
      label: `Price × ${formatNumber(single.quantity, { maxDecimals: 3 })}`,
      value: money(single.gross),
    });
  }
  if (single && single.discount > 0) {
    rows.push({ label: 'Discount', value: `−${money(single.discount)}` });
  }
  rows.push({
    label: 'Taxable value',
    value: money(totals.taxable),
    note: mode === 'remove' ? 'The price before GST' : undefined,
  });
  if (supply === 'intra') {
    const at = single ? ` at ${halfRate(single.rate)}` : '';
    rows.push({ label: `${central}${at}`, value: money(totals.cgst), indent: true });
    rows.push({ label: `${state}${at}`, value: money(totals.sgst), indent: true });
  } else {
    const at = single ? ` at ${formatPercent(single.rate)}` : '';
    rows.push({ label: `${central}${at}`, value: money(totals.igst), indent: true });
  }
  rows.push({ label: 'Total GST', value: money(totals.tax) });
  if (totals.roundOff !== 0) {
    rows.push({
      label: 'Round-off',
      value: formatMoney(totals.roundOff / 100, 'INR', { decimals: 2, signed: true }),
      note: 'Paise left over from rounding each tax',
    });
  }
  rows.push({
    label: mode === 'add' ? 'Total with GST' : 'Total paid',
    value: money(totals.total),
    strong: true,
  });

  return (
    <div className="space-y-5">
      {!single && (
        <table className="w-full text-sm">
          <caption className="mb-2 text-left font-semibold text-fg">By rate</caption>
          <thead>
            <tr className="border-b border-line-strong/50 text-fg">
              <th scope="col" className="py-2 pr-2 text-left font-semibold">
                Rate
              </th>
              <th scope="col" className="py-2 pl-2 text-right font-semibold">
                Taxable
              </th>
              <th scope="col" className="py-2 pl-2 text-right font-semibold">
                GST
              </th>
            </tr>
          </thead>
          <tbody>
            {byRate.map((group) => (
              <tr key={group.rate} className="border-b border-line">
                <th scope="row" className="py-2 pr-2 text-left font-normal text-fg-muted">
                  {formatPercent(group.rate)}
                </th>
                <td className="py-2 pl-2 text-right tabular-nums">{money(group.taxable)}</td>
                <td className="py-2 pl-2 text-right tabular-nums">{money(group.tax)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <BreakdownList rows={rows} />
    </div>
  );
}

function Formula({
  result,
  money,
  territory,
}: {
  result: GstResult;
  money: Money;
  territory: boolean;
}) {
  const { mode, supply, lines } = result;
  const [central, state] = taxNames(supply, territory);
  const steps: { label: string; working: string; result: string }[] = [];

  if (lines.length === 1) {
    const line = lines[0]!;
    const rate = formatNumber(line.rate, { maxDecimals: 3 });
    const half = formatNumber(line.rate / 2, { maxDecimals: 4 });
    if (line.quantity !== 1) {
      steps.push({
        label: mode === 'add' ? 'Price × quantity' : 'Price including GST × quantity',
        working: `${money(line.unit)} × ${formatNumber(line.quantity, { maxDecimals: 3 })}`,
        result: money(line.gross),
      });
    }
    if (line.discount > 0) {
      steps.push({
        label: 'Taxable value, after the discount',
        working: `${money(line.gross)} − ${money(line.discount)}`,
        result: money(line.taxable),
      });
    }
    if (mode === 'remove') {
      steps.push({
        label: 'Price before GST (taxable value)',
        working: `${money(line.gross)} × 100 ÷ (100 + ${rate})`,
        result: money(line.taxable),
      });
    }
    if (supply === 'intra') {
      for (const [name, amount] of [
        [central, line.cgst],
        [state, line.sgst],
      ] as const) {
        steps.push({
          label: `${name} at ${half}%`,
          working: `${money(line.taxable)} × ${half} ÷ 100`,
          result: money(amount),
        });
      }
    } else {
      steps.push({
        label: `IGST at ${rate}%`,
        working: `${money(line.taxable)} × ${rate} ÷ 100`,
        result: money(line.igst),
      });
    }
    if (mode === 'add') {
      steps.push({
        label: 'Total with GST',
        working: `${money(line.taxable)} + ${money(line.tax)}`,
        result: money(line.total),
      });
    } else if (line.roundOff !== 0) {
      steps.push({
        label: 'Round-off',
        working: `${money(line.gross)} − (${money(line.taxable)} + ${money(line.tax)})`,
        result: formatMoney(line.roundOff / 100, 'INR', { decimals: 2, signed: true }),
      });
    }
  } else {
    lines.forEach((line, i) => {
      const rate = formatNumber(line.rate, { maxDecimals: 3 });
      steps.push({
        label: `Line ${i + 1} at ${rate}%`,
        working:
          mode === 'add'
            ? `${money(line.taxable)} × ${rate} ÷ 100`
            : `${money(line.gross)} − ${money(line.gross)} × 100 ÷ (100 + ${rate})`,
        result: `${money(line.tax)} GST`,
      });
    });
  }

  return (
    <FormulaDetails steps={steps}>
      <p>
        {supply === 'intra'
          ? `${central} and ${state} are each worked out at half the rate and rounded to the paisa on their own, so they always match.`
          : 'IGST is worked out at the full rate and rounded to the paisa.'}
        {lines.length > 1 &&
          ' Each line is rounded on its own, and the lines are then added up by rate.'}
      </p>
    </FormulaDetails>
  );
}

function InvoiceLines({
  state,
  update,
  lineErrors,
}: {
  state: GstState;
  update: (patch: Partial<GstState> | ((s: GstState) => Partial<GstState>)) => void;
  lineErrors: Record<number, { amount?: string; rate?: string; quantity?: string }>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const setLine = (i: number, patch: Partial<GstLine>) =>
    update((s) => ({ lines: s.lines.map((line, j) => (j === i ? { ...line, ...patch } : line)) }));

  function remove(i: number) {
    const left = state.lines.length - 1;
    update((s) => ({ lines: s.lines.filter((_, j) => j !== i) }));
    // Keep focus in the list: on the line that takes this one's place, or on "Add a line".
    requestAnimationFrame(() => {
      const next = root.current?.querySelector<HTMLElement>(
        left > 0 ? `#gst-line-${Math.min(i, left - 1)}-remove` : '#gst-add-line',
      );
      next?.focus();
    });
  }

  return (
    <div ref={root} className="space-y-3">
      {state.lines.map((line, i) => {
        const err = lineErrors[i] ?? {};
        return (
          <fieldset key={i} className="rounded-control border border-line p-4">
            {/* A legend has to come first in its fieldset; the visible title sits by the button. */}
            <legend className="sr-only">Line {i + 1}</legend>
            <div className="mb-3 flex items-center justify-between gap-2">
              <p aria-hidden="true" className="text-sm font-semibold text-fg">
                Line {i + 1}
              </p>
              <IconButton
                id={`gst-line-${i}-remove`}
                label={`Remove line ${i + 1}`}
                size="sm"
                disabled={state.lines.length <= 1}
                onClick={() => remove(i)}
                className="-my-1"
              >
                <Trash2 aria-hidden="true" />
              </IconButton>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem]">
              <MoneyField
                id={`gst-line-${i}-amount`}
                label={state.mode === 'add' ? 'Price before GST' : 'Price including GST'}
                currency="INR"
                words={false}
                value={line.amount}
                onChange={(amount) => setLine(i, { amount })}
                error={err.amount}
              />
              <div className="grid grid-cols-2 gap-3 sm:contents">
                <NumberField
                  id={`gst-line-${i}-quantity`}
                  label="Quantity"
                  value={line.quantity}
                  onChange={(quantity) => setLine(i, { quantity })}
                  error={err.quantity}
                />
                <NumberField
                  id={`gst-line-${i}-rate`}
                  label="Rate"
                  suffix="%"
                  max={100}
                  value={line.rate}
                  onChange={(rate) => setLine(i, { rate })}
                  error={err.rate}
                />
              </div>
            </div>
          </fieldset>
        );
      })}
      {state.lines.length < MAX_LINES && (
        <Button
          id="gst-add-line"
          variant="outline"
          size="sm"
          onClick={() =>
            update((s) => ({ lines: [...s.lines, { amount: '', rate: 18, quantity: 1 }] }))
          }
        >
          <Plus aria-hidden="true" />
          Add a line
        </Button>
      )}
    </div>
  );
}

function CommonRates() {
  const order = [0, 5, 18, 40, 3, 1.5, 0.25];
  const rows = [...COMMON_ITEMS].sort((a, b) => order.indexOf(a.rate) - order.indexOf(b.rate));
  return (
    <div className="relative -mx-1 mt-4 overflow-x-auto px-1">
      <table className="w-full text-sm">
        <caption className="sr-only">Common goods and services by GST rate, with sources</caption>
        <thead>
          <tr className="border-b border-line-strong/50 text-left text-fg">
            <th scope="col" className="py-2 pr-3 font-semibold">
              Goods or service
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">
              Rate
            </th>
            <th scope="col" className="py-2 font-semibold">
              Source
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.item} className="border-b border-line align-top">
              <th scope="row" className="py-2.5 pr-3 text-left font-normal text-fg">
                {row.item}
                {row.note && <span className="block text-xs text-fg-subtle">{row.note}</span>}
              </th>
              <td className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap text-fg tabular-nums">
                {formatPercent(row.rate)}
              </td>
              <td className="py-2.5 text-fg-muted">
                <a
                  href={SOURCES[row.source].href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cx(
                    'underline decoration-line-strong/60 underline-offset-2 hover:text-fg hover:decoration-fg',
                  )}
                >
                  {row.where}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

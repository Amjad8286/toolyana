'use client';

import { ChevronDown } from 'lucide-react';
import { useSyncExternalStore, type ReactNode } from 'react';
import { CalculatorLink } from '@/components/calculator/CalculatorLink';
import { CompareTable } from '@/components/calculator/CompareTable';
import { LiveSummary } from '@/components/calculator/LiveSummary';
import { ResultActions } from '@/components/calculator/ResultActions';
import {
  CalculatorLayout,
  CalculatorRoot,
  FormulaDetails,
  InputsNotice,
  InputsPanel,
  MoreOptions,
  ResultPanel,
} from '@/components/calculator/Shell';
import { SourceNote } from '@/components/calculator/SourceNote';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import { useCalculatorState } from '@/components/calculator/useCalculatorState';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { cx } from '@/components/ui/cx';
import { FieldLabel } from '@/components/ui/FieldLabel';
import {
  Checkbox,
  ChoiceChips,
  MoneyField,
  NumberField,
  Range,
  Segmented,
  SelectField,
} from '@/components/ui/fields';
import { countChanged, hasProblem } from '@/lib/calculator/changed';
import { localIsoDate } from '@/lib/calculator/effective';
import { formatDate, formatNumber } from '@/lib/calculator/format';
import {
  calculatePay,
  MATRIX,
  MAX_FACTOR,
  MIN_FACTOR,
  MONTHS,
  type MonthRow,
  type PayErrors,
  type PayInput,
  type PayResult,
  type PensionerResult,
} from './logic';
import {
  CHECKED,
  DA_KNOWN_UNTIL,
  LEVELS,
  OFFICIAL,
  SOURCES,
  STATUS,
  TA_CITIES,
  X_CITIES,
  type LevelKey,
  type SourceKey,
} from './rates';
import { followFactor, presetsFor, stageOf } from './official';
import { EXAMPLE, PAY_ID, SCHEMA } from './state';
import { factorLabel, inr, monthName, payText } from './summary';
import { ADJECTIVE, badge, factorText, hraHint, presetHint, startHint, statusText } from './words';

const SLUG = '8th-pay-commission-salary-calculator';

type Update = (patch: Partial<PayInput> | ((s: PayInput) => Partial<PayInput>)) => void;

const FIELD_NAMES: Partial<Record<keyof PayInput, string>> = {
  mode: 'employee or pensioner',
  level: 'pay level',
  cell: 'basic pay',
  basic: 'basic pay',
  city: 'city class',
  ta: 'Transport Allowance',
  scheme: 'pension scheme',
  otherDeductions: 'other deductions',
  pension: 'basic pension',
  factor: 'fitment factor',
  from: 'first month',
  to: 'last month',
  daAssumption: 'DA from 2027',
  newDa: 'new DA',
  hraAfter: 'HRA after the revision',
};

/** Once the new HRA is known, there is nothing to choose about it. */
const NEW_HRA = OFFICIAL?.hra ?? null;
const MORE_OPTIONS: (keyof PayInput)[] = [
  'daAssumption',
  'newDa',
  ...(NEW_HRA ? [] : (['hraAfter'] as const)),
];

const SCHEME_NAME = { nps: 'NPS', ups: 'UPS', gpf: 'GPF' } as const;

const noSubscription = () => () => {};

/** The first month the DA isn't ordered for, "January 2027". */
const ASSUMED_FROM = monthName(
  (() => {
    const [y, m] = DA_KNOWN_UNTIL.slice(0, 7).split('-').map(Number) as [number, number];
    return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  })(),
);

export default function PayCommissionCalculator() {
  const calc = useCalculatorState({ id: PAY_ID, example: EXAMPLE, schema: SCHEMA });
  const { state } = calc;
  const update: Update = (patch) =>
    calc.update((s) =>
      followFactor(s, { ...s, ...(typeof patch === 'function' ? patch(s) : patch) }),
    );

  // "Now" is the visitor's own date; the HTML is built with the checked date's.
  const today = useSyncExternalStore(
    noSubscription,
    () => localIsoDate(),
    () => CHECKED,
  );
  const outcome = calculatePay(state, today);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors: PayErrors = outcome.status === 'invalid' ? outcome.errors : {};
  const employee = state.mode === 'employee';

  const note = badge(result?.isOfficial ?? false);
  const headlineLabel = employee ? 'New basic pay' : 'New basic pension';
  const headlineValue = result
    ? inr(result.mode === 'employee' ? result.newBasic : result.newPension)
    : '—';

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof PayInput])
    .filter(Boolean)
    .join(', ');

  return (
    <CalculatorRoot id={SLUG}>
      <StatusBox />
      <CalculatorLayout
        inputs={
          <InputsPanel
            title={employee ? 'Your pay today' : 'Your pension today'}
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
              <FieldLabel id="pay-mode" as="span" labelId="pay-mode-label" label="You are" />
              <Segmented
                label="You are"
                labelledBy="pay-mode-label"
                value={state.mode}
                onChange={(mode) => update({ mode })}
                options={[
                  { value: 'employee', label: 'A serving employee' },
                  { value: 'pensioner', label: 'A pensioner' },
                ]}
              />
            </div>

            {employee ? (
              <EmployeeFields state={state} update={update} errors={errors} />
            ) : (
              <MoneyField
                id="pay-pension"
                label="Basic pension, a month"
                info="Your basic pension or family pension under the 7th CPC, before dearness relief and any commutation."
                currency="INR"
                decimals={0}
                value={state.pension}
                onChange={(pension) => update({ pension })}
                error={errors.pension}
              />
            )}

            <MoneyField
              id="pay-other"
              label={employee ? 'Other deductions, a month' : 'Deductions from pension, a month'}
              currency="INR"
              decimals={0}
              words={false}
              value={state.otherDeductions}
              onChange={(otherDeductions) => update({ otherDeductions })}
              error={errors.otherDeductions}
              hint={
                employee
                  ? 'Such as CGHS, group insurance and loan recoveries. Income tax comes later.'
                  : 'Such as a commutation recovery. Income tax comes later.'
              }
            />

            <FactorFields state={state} update={update} errors={errors} result={result} />

            <fieldset className="space-y-3">
              <legend className="mb-1 text-sm font-medium text-fg">Arrears</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SelectField
                  id="pay-from"
                  label="From"
                  value={state.from}
                  onChange={(from) => update({ from })}
                  options={MONTHS.map((m) => ({ value: m, label: monthName(m) }))}
                  error={errors.from}
                  hint={startHint()}
                />
                <SelectField
                  id="pay-to"
                  label="Up to"
                  value={state.to}
                  onChange={(to) => update({ to })}
                  options={MONTHS.map((m) => ({ value: m, label: monthName(m) }))}
                  error={errors.to}
                  hint="The last month before the new pay is paid."
                />
              </div>
              {employee && (
                <Checkbox
                  id="pay-include-hra"
                  checked={state.includeHra}
                  onChange={(includeHra) => update({ includeHra })}
                  label={
                    <>
                      Include HRA in the arrears
                      <span className="block text-xs text-fg-subtle">{hraHint()}</span>
                    </>
                  }
                />
              )}
            </fieldset>

            <MoreOptions
              changed={countChanged(state, EXAMPLE, MORE_OPTIONS)}
              problem={hasProblem(errors, MORE_OPTIONS)}
            >
              <NumberField
                id="pay-da-assumption"
                label={`${employee ? 'DA' : 'Dearness relief'} from ${ASSUMED_FROM}, assumed`}
                suffix="%"
                step={1}
                value={state.daAssumption}
                onChange={(daAssumption) => update({ daAssumption })}
                error={errors.daAssumption}
                hint={`Not announced yet. Used for arrears months from ${ASSUMED_FROM}; empty means 63%.`}
              />
              <NumberField
                id="pay-new-da"
                label={employee ? 'DA after the revision' : 'Dearness relief after the revision'}
                suffix="%"
                step={1}
                value={state.newDa}
                onChange={(newDa) => update({ newDa })}
                error={errors.newDa}
                hint="It restarts at 0% when new pay comes in, as it did in 2016."
              />
              {employee && !NEW_HRA && (
                <SelectField
                  id="pay-hra-after"
                  label="HRA after the revision"
                  value={state.hraAfter}
                  onChange={(hraAfter) => update({ hraAfter })}
                  options={[
                    { value: 'reset', label: 'Back to 24, 16 and 8%' },
                    { value: 'keep', label: 'Stays at 30, 20 and 10%' },
                  ]}
                  hint="In 2017 HRA went back to 24, 16 and 8% as DA restarted, rising again with DA."
                />
              )}
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="pay-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            badges={<Badge tone={note.tone}>{note.text}</Badge>}
            aside={
              result && (
                <>
                  a month at a fitment factor of {factorLabel(result)} · now{' '}
                  {inr(result.mode === 'employee' ? result.basic : result.pension)}
                </>
              )
            }
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see your projection.'
                : state.factor === ''
                  ? 'Enter a fitment factor to see your projection.'
                  : employee
                    ? 'Enter your basic pay to see your projection.'
                    : 'Enter your basic pension to see your projection.'
            }
            explanation={result && <Explanation result={result} />}
            breakdown={result && <Breakdown result={result} />}
            visual={result && <Arrears result={result} />}
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? payText(result) : '')}
                shareHash={result ? calc.shareHash : undefined}
                isExample={calc.isExample}
                onReset={calc.reset}
                undoReset={calc.undoReset}
              />
            }
            formula={result && <Formula result={result} />}
            sources={<SourceNote checked={CHECKED} sources={sourcesFor(state)} />}
          />
        }
      />

      <StickyResultBar targetId="pay-result" label={headlineLabel} value={headlineValue} />
      <LiveSummary
        message={
          result
            ? `${headlineLabel} ${headlineValue}. ${note.text}. Arrears ${inr(result.arrears)}.`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

function StatusBox() {
  return (
    <Alert tone="info" title={`Where things stand on ${formatDate(STATUS.asOf)}`}>
      {statusText()}
    </Alert>
  );
}

function sourcesFor(state: PayInput) {
  const keys: SourceKey[] = ['resolution'];
  if (state.mode === 'employee') {
    keys.push('da60', 'da63', 'matrix', 'hra');
    if (state.ta !== 'none') keys.push('ta');
    if (state.ta !== 'none' && (state.level === '1' || state.level === '2')) keys.push('ta2');
    keys.push(state.scheme);
  } else {
    keys.push('dr60', 'dr63');
  }
  return [...(OFFICIAL ? [OFFICIAL.source] : []), ...keys.map((key) => SOURCES[key])];
}

function EmployeeFields({
  state,
  update,
  errors,
}: {
  state: PayInput;
  update: Update;
  errors: PayErrors;
}) {
  const cells = MATRIX[state.level];
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField
          id="pay-level"
          label="Pay level"
          info="Your level in the 7th CPC pay matrix, shown on your pay slip."
          value={state.level}
          onChange={(level: LevelKey) =>
            update((s) => {
              // Keep the same pay when the new level has it; otherwise its first cell.
              const pay = s.cell > 0 ? MATRIX[s.level][s.cell - 1] : undefined;
              const at = pay === undefined ? -1 : MATRIX[level].indexOf(pay);
              return { level, cell: s.cell === 0 ? 0 : at >= 0 ? at + 1 : 1 };
            })
          }
          options={LEVELS.map((l) => ({ value: l.key, label: `Level ${l.key}` }))}
        />
        <SelectField
          id="pay-cell"
          label="Basic pay, a month"
          value={String(state.cell)}
          onChange={(cell) => update({ cell: Number(cell) })}
          options={[
            ...cells.map((pay, i) => ({
              value: String(i + 1),
              label: `${inr(pay)} (cell ${i + 1})`,
            })),
            { value: '0', label: 'Another amount' },
          ]}
          error={errors.cell}
        />
      </div>
      {state.cell === 0 && (
        <MoneyField
          id="pay-basic"
          label="Your basic pay, a month"
          currency="INR"
          decimals={0}
          value={state.basic}
          onChange={(basic) => update({ basic })}
          error={errors.basic}
          hint="As on your pay slip, without DA or allowances."
        />
      )}

      <div>
        <FieldLabel
          id="pay-city"
          as="span"
          labelId="pay-city-label"
          label="City class, for HRA"
          info={`X: ${X_CITIES.join(', ')}. Y: other big cities such as Jaipur, Lucknow and Patna. Z: everywhere else.`}
        />
        <Segmented
          label="City class, for HRA"
          labelledBy="pay-city-label"
          value={state.city}
          onChange={(city) => update({ city })}
          options={[
            { value: 'X', label: 'X' },
            { value: 'Y', label: 'Y' },
            { value: 'Z', label: 'Z' },
          ]}
        />
      </div>

      <SelectField
        id="pay-ta"
        label="Transport Allowance"
        info={`The higher rate is paid in ${TA_CITIES.length} cities: ${TA_CITIES.join(', ')}.`}
        value={state.ta}
        onChange={(ta) => update({ ta })}
        options={[
          { value: 'higher', label: `Higher rate: one of ${TA_CITIES.length} big cities` },
          { value: 'other', label: 'Standard rate: elsewhere' },
          { value: 'none', label: 'None: I have government transport' },
        ]}
      />

      <div>
        <FieldLabel
          id="pay-scheme"
          as="span"
          labelId="pay-scheme-label"
          label="Pension scheme"
          info="NPS and UPS take 10% of basic and DA from your pay. The old pension scheme has no contribution, but GPF takes at least 6% of basic."
        />
        <Segmented
          label="Pension scheme"
          labelledBy="pay-scheme-label"
          value={state.scheme}
          onChange={(scheme) => update({ scheme })}
          options={[
            { value: 'nps', label: 'NPS' },
            { value: 'ups', label: 'UPS' },
            { value: 'gpf', label: 'Old pension (GPF)' },
          ]}
        />
      </div>
    </>
  );
}

function FactorFields({
  state,
  update,
  errors,
  result,
}: {
  state: PayInput;
  update: Update;
  errors: PayErrors;
  result: PayResult | null;
}) {
  const factor = state.factor === '' ? null : state.factor;
  const presets = presetsFor(state);
  const preset = presets.find((p) => p.value === factor);
  const low = result?.lowFactor ?? null;
  return (
    <div className="space-y-3">
      <NumberField
        id="pay-factor"
        label="Fitment factor"
        info="The number your basic pay is multiplied by. The DA you get today is merged into it, so it has to be more than 1 + DA to raise your pay."
        step={0.01}
        min={MIN_FACTOR}
        max={MAX_FACTOR}
        value={state.factor}
        onChange={(value) => update({ factor: value })}
        error={errors.factor}
      />
      <Range
        id="pay-factor-range"
        label="Adjust the fitment factor"
        min={1.5}
        max={4}
        step={0.01}
        value={Math.min(4, Math.max(1.5, factor ?? 2.57))}
        onChange={(value) => update({ factor: value })}
        valueLabel={factor === null ? '—' : factorText(factor)}
      />
      <ChoiceChips
        id="pay-presets"
        label="Presets"
        value={preset ? String(preset.value) : ''}
        onChange={(value) => update({ factor: Number(value) })}
        options={presets.map((p) => ({
          value: String(p.value),
          label: (
            <span className="flex flex-col items-start leading-tight">
              <span>{factorText(p.value)}</span>
              <span className="text-[0.6875rem] font-medium opacity-80">{p.tag}</span>
            </span>
          ),
          ariaLabel: `${factorText(p.value)}, ${p.tag}`,
        }))}
        hint={presetHint(state)}
      />
      {result && low && (
        <Alert tone="warning">
          At {factorText(result.factor)}, the new{' '}
          {result.mode === 'employee' ? 'basic pay' : 'pension'} is less than today’s{' '}
          {result.mode === 'employee' ? 'basic pay and DA' : 'pension and dearness relief'},{' '}
          {inr(low.todayPay)}. A factor of at least {formatNumber(low.needed)} keeps it where it is.
        </Alert>
      )}
    </div>
  );
}

const pct = (n: number) => `${formatNumber(n)}%`;

function Explanation({ result }: { result: PayResult }) {
  const at =
    OFFICIAL && result.isOfficial
      ? `At the ${ADJECTIVE[stageOf(OFFICIAL)]} fitment factor of ${factorText(result.factor)}`
      : `At a fitment factor of ${factorText(result.factor)}`;
  if (result.mode === 'employee') {
    const more = result.gain >= 0;
    return (
      <>
        {at}, your basic pay of {inr(result.basic)}{' '}
        {result.newBasic === result.multiplied
          ? 'becomes'
          : `comes to ${inr(result.multiplied)}, and the new pay matrix makes it`}{' '}
        {inr(result.newBasic)}. DA{' '}
        {result.newDa === 0 ? 'restarts at 0%' : `starts again at ${pct(result.newDa)}`}, so your
        gross pay goes from {inr(result.now.gross)} to {inr(result.projected.gross)} a month:{' '}
        <strong className="font-semibold text-fg">
          {inr(Math.abs(result.gain))} {more ? 'more' : 'less'}
        </strong>
        .
      </>
    );
  }
  const more = result.gain >= 0;
  return (
    <>
      {at}, your basic pension of {inr(result.pension)} becomes {inr(result.newPension)}. With
      dearness relief {result.newDa === 0 ? 'back at 0%' : `at ${pct(result.newDa)}`}, your pension
      goes from {inr(result.now.total)} to {inr(result.projected.total)} a month:{' '}
      <strong className="font-semibold text-fg">
        {inr(Math.abs(result.gain))} {more ? 'more' : 'less'}
      </strong>
      .
    </>
  );
}

const minus = (n: number) => (n > 0 ? `−${inr(n)}` : inr(0));

function Breakdown({ result }: { result: PayResult }) {
  if (result.mode === 'pensioner') return <PensionBreakdown result={result} />;
  const { now, projected } = result;
  const latest = result.daNow.latest ? ' (latest order)' : '';
  const rows: { label: ReactNode; values: ReactNode[]; strong?: boolean }[] = [
    { label: 'Basic pay', values: [inr(now.basic), inr(projected.basic)] },
    {
      label: 'DA',
      values: [
        <>
          {inr(now.da)}{' '}
          <span className="text-xs text-fg-subtle">
            at {pct(now.daPercent)}
            {latest}
          </span>
        </>,
        <>
          {inr(projected.da)}{' '}
          <span className="text-xs text-fg-subtle">at {pct(projected.daPercent)}</span>
        </>,
      ],
    },
    {
      label: `HRA, ${result.city} city`,
      values: [
        <>
          {inr(now.hra)}{' '}
          <span className="text-xs text-fg-subtle">
            {now.hraFloor ? 'minimum' : `at ${now.hraPercent}%`}
          </span>
        </>,
        <>
          {inr(projected.hra)}{' '}
          <span className="text-xs text-fg-subtle">
            {projected.hraFloor ? 'minimum' : `at ${projected.hraPercent}%`}
          </span>
        </>,
      ],
    },
  ];
  if (now.ta > 0) {
    rows.push({
      label: 'Transport Allowance, with its DA',
      values: [inr(now.ta + now.taDa), inr(projected.ta + projected.taDa)],
    });
  }
  rows.push({ label: 'Gross pay', values: [inr(now.gross), inr(projected.gross)], strong: true });
  rows.push({
    label: `Your ${SCHEME_NAME[result.scheme]}`,
    values: [minus(now.contribution), minus(projected.contribution)],
  });
  if (now.other > 0) {
    rows.push({ label: 'Other deductions', values: [minus(now.other), minus(projected.other)] });
  }
  rows.push({
    label: 'In hand, before income tax',
    values: [inr(now.inHand), inr(projected.inHand)],
    strong: true,
  });
  return (
    <div className="space-y-4">
      <CompareTable
        caption="Now and projected, a month"
        columns={['Now', 'Projected']}
        rows={rows}
      />
      <Gain amount={result.gain} inHand={result.gainInHand} />
      <p className="text-sm leading-6 text-fg-muted">
        For the income tax on this pay, try the{' '}
        <CalculatorLink slug="in-hand-salary-calculator">in-hand salary calculator</CalculatorLink>.
      </p>
    </div>
  );
}

function Gain({ amount, inHand }: { amount: number; inHand?: number }) {
  const more = amount >= 0;
  return (
    <p
      className={cx(
        'rounded-control px-4 py-3 text-sm leading-6',
        more ? 'bg-success-soft text-on-success-soft' : 'bg-warning-soft text-on-warning-soft',
      )}
    >
      <span className="font-semibold">
        Real {more ? 'gain' : 'loss'} after DA is merged: {inr(Math.abs(amount))} a month
      </span>
      {inHand !== undefined && <> ({inr(Math.abs(inHand))} in hand)</>}
    </p>
  );
}

function PensionBreakdown({ result }: { result: PensionerResult }) {
  const { now, projected } = result;
  const latest = result.daNow.latest ? ' (latest order)' : '';
  const rows: { label: ReactNode; values: ReactNode[]; strong?: boolean }[] = [
    { label: 'Basic pension', values: [inr(now.pension), inr(projected.pension)] },
    {
      label: 'Dearness relief',
      values: [
        <>
          {inr(now.dr)}{' '}
          <span className="text-xs text-fg-subtle">
            at {pct(now.drPercent)}
            {latest}
          </span>
        </>,
        <>
          {inr(projected.dr)}{' '}
          <span className="text-xs text-fg-subtle">at {pct(projected.drPercent)}</span>
        </>,
      ],
    },
    { label: 'Pension a month', values: [inr(now.total), inr(projected.total)], strong: true },
  ];
  if (now.other > 0) {
    rows.push({ label: 'Deductions', values: [minus(now.other), minus(projected.other)] });
    rows.push({
      label: 'In hand, before income tax',
      values: [inr(now.inHand), inr(projected.inHand)],
      strong: true,
    });
  }
  return (
    <div className="space-y-4">
      <CompareTable
        caption="Now and projected, a month"
        columns={['Now', 'Projected']}
        rows={rows}
      />
      <Gain amount={result.gain} />
    </div>
  );
}

function Arrears({ result }: { result: PayResult }) {
  const what =
    result.mode === 'pensioner'
      ? 'pension and dearness relief'
      : result.includeHra
        ? 'basic pay, DA and HRA'
        : 'basic pay and DA';
  const chosen = result.views.findIndex((v) => v.factor === result.factor);
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-fg-muted">
          Arrears, {monthName(result.from, 'short')} to {monthName(result.to, 'short')}
        </p>
        <p className="mt-0.5 font-display text-2xl font-extrabold text-fg tabular-nums">
          {inr(result.arrears)}
        </p>
        <p className="mt-1 text-sm leading-6 text-fg-muted">
          The new {what} less what was paid, month by month at the{' '}
          {result.mode === 'employee' ? 'DA' : 'relief'} in force then, over {result.months.length}{' '}
          {result.months.length === 1 ? 'month' : 'months'}.
          {result.assumedMonths > 0 &&
            ` From ${ASSUMED_FROM} it uses your assumed ${pct(result.daAssumption)}.`}
        </p>
        <MonthTable result={result} />
      </div>
      <CompareTable
        caption="Three fitment factors side by side"
        columns={result.views.map((v) => factorText(v.factor))}
        best={chosen >= 0 ? chosen : undefined}
        bestLabel="Chosen"
        rows={[
          {
            label: result.mode === 'employee' ? 'New basic' : 'New pension',
            values: result.views.map((v) => inr(v.newBasic)),
          },
          {
            label: result.mode === 'employee' ? 'Gross a month' : 'With relief',
            values: result.views.map((v) => inr(v.gross)),
          },
          {
            label: 'Gain a month',
            values: result.views.map((v) => (v.gain < 0 ? `−${inr(-v.gain)}` : inr(v.gain))),
          },
          { label: 'Arrears', values: result.views.map((v) => inr(v.arrears)), strong: true },
        ]}
      />
      <p className="text-xs leading-5 text-fg-subtle">
        {result.mode === 'employee'
          ? `${matrixNote(result.inMatrix)}NPS and income tax are taken from arrears too.`
          : 'Income tax is taken from arrears too.'}
      </p>
    </div>
  );
}

/** What the new pay matrix does to a result, where it isn't in it. */
function matrixNote(inMatrix: boolean): string {
  if (inMatrix) return '';
  return OFFICIAL?.matrix
    ? 'With a factor for comparison, new pay is pay × factor, without a cell of the new pay matrix. '
    : 'Your real new pay will be the matching or next higher cell of the new pay matrix, once there is one. ';
}

function MonthTable({ result }: { result: PayResult }) {
  const first = result.months[0]!.newPay;
  const last = result.months.at(-1)!.newPay;
  return (
    <details className="group mt-3 rounded-control border border-line">
      <summary className="flex min-h-11 list-none items-center justify-between gap-3 rounded-control px-4 py-2 text-sm font-semibold text-fg transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none [&::-webkit-details-marker]:hidden">
        Month by month
        <span className="ml-auto text-xs font-normal text-fg-subtle">
          {result.months.length} {result.months.length === 1 ? 'month' : 'months'}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-fg-subtle transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="border-t border-line px-3 py-3 sm:px-4">
        <p className="mb-2 text-xs leading-5 text-fg-subtle">
          New pay counted:{' '}
          {first === last || !NEW_HRA
            ? `${inr(last)} a month throughout.`
            : `${inr(first)} a month at first, and ${inr(last)} from ${monthName(NEW_HRA.from.slice(0, 7))}, when the new HRA starts.`}
          {result.assumedMonths > 0 &&
            ` * ${result.mode === 'employee' ? 'DA' : 'Relief'} you assumed: not ordered yet.`}
        </p>
        <div className="relative -mx-1 overflow-x-auto px-1">
          <table className="w-full border-collapse text-[0.8125rem] sm:text-sm">
            <caption className="sr-only">Arrears month by month</caption>
            <thead>
              <tr className="border-b border-line-strong/50 text-fg">
                <th scope="col" className="py-2 pr-2 text-left font-semibold">
                  Month
                </th>
                <th scope="col" className="py-2 pl-2 text-right font-semibold sm:pl-3">
                  {result.mode === 'employee' ? 'DA' : 'Relief'}
                </th>
                <th scope="col" className="py-2 pl-2 text-right font-semibold sm:pl-3">
                  Old pay
                </th>
                <th scope="col" className="py-2 pl-2 text-right font-semibold sm:pl-3">
                  Arrears
                </th>
              </tr>
            </thead>
            <tbody>
              {result.months.map((m: MonthRow) => (
                <tr key={m.month} className="border-b border-line">
                  <th
                    scope="row"
                    className="py-1.5 pr-2 text-left font-normal whitespace-nowrap text-fg-muted"
                  >
                    {monthName(m.month, 'short')}
                  </th>
                  <td className="py-1.5 pl-2 text-right whitespace-nowrap text-fg tabular-nums sm:pl-3">
                    {pct(m.percent)}
                    {m.assumed && (
                      <>
                        <span aria-hidden="true">*</span>
                        <span className="sr-only"> (assumed)</span>
                      </>
                    )}
                  </td>
                  <td className="py-1.5 pl-2 text-right whitespace-nowrap text-fg tabular-nums sm:pl-3">
                    {inr(m.oldPay)}
                  </td>
                  <td className="py-1.5 pl-2 text-right whitespace-nowrap text-fg tabular-nums sm:pl-3">
                    {inr(m.arrears)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}

/** Months with the same arrears, as "6 × ₹34,338". */
function groupedArrears(months: MonthRow[]): string {
  const groups: { arrears: number; count: number }[] = [];
  for (const m of months) {
    const last = groups.at(-1);
    if (last && last.arrears === m.arrears) last.count += 1;
    else groups.push({ arrears: m.arrears, count: 1 });
  }
  return groups
    .map((g) => (g.count > 1 ? `${g.count} × ${inr(g.arrears)}` : inr(g.arrears)))
    .join(' + ');
}

function Formula({ result }: { result: PayResult }) {
  const steps: { label: ReactNode; working: ReactNode; result: ReactNode }[] = [];
  const factor = factorText(result.factor);
  if (result.mode === 'employee') {
    const { now, projected } = result;
    steps.push({
      label: 'New basic pay',
      working: !result.inMatrix
        ? `${inr(result.basic)} × ${factor}, to the rupee`
        : `${inr(result.basic)} × ${factor} = ${inr(result.multiplied)}, then the ${result.newBasic < result.multiplied ? 'last' : 'next'} cell in Level ${result.level}`,
      result: inr(result.newBasic),
    });
    steps.push({
      label: 'DA today',
      working: `${pct(now.daPercent)} of ${inr(now.basic)}`,
      result: inr(now.da),
    });
    steps.push({
      label: 'HRA today',
      working: now.hraFloor
        ? `the ${result.city}-city minimum`
        : `${now.hraPercent}% of ${inr(now.basic)}`,
      result: inr(now.hra),
    });
    steps.push({
      label: 'HRA projected',
      working: projected.hraFloor
        ? `the ${result.city}-city minimum`
        : `${projected.hraPercent}% of ${inr(projected.basic)}`,
      result: inr(projected.hra),
    });
    if (now.ta > 0) {
      steps.push({
        label: 'Transport Allowance today',
        working: `${inr(now.ta)} + ${pct(now.daPercent)} DA`,
        result: inr(now.ta + now.taDa),
      });
    }
    const base = result.scheme === 'gpf' ? 'basic' : 'basic and DA';
    steps.push({
      label: `Your ${SCHEME_NAME[result.scheme]}, today and projected`,
      working: `${result.scheme === 'gpf' ? '6%' : '10%'} of ${base}${result.scheme === 'gpf' ? ', to the rupee' : ', rounded up'}`,
      result: `${inr(now.contribution)} and ${inr(projected.contribution)}`,
    });
  } else {
    steps.push({
      label: 'New basic pension',
      working: `${inr(result.pension)} × ${factor}, to the rupee`,
      result: inr(result.newPension),
    });
    steps.push({
      label: 'Dearness relief today',
      working: `${pct(result.now.drPercent)} of ${inr(result.pension)}, rounded up`,
      result: inr(result.now.dr),
    });
  }
  const seen = new Set<string>();
  for (const m of result.months) {
    // Months with the same DA differ when the new HRA starts between them.
    const kind = `${m.percent} ${m.newPay}`;
    if (seen.has(kind) || m.arrears === 0) continue;
    seen.add(kind);
    steps.push({
      label: `Arrears for a month at ${pct(m.percent)} ${result.mode === 'employee' ? 'DA' : 'relief'}${m.assumed ? ' (assumed)' : ''}${m.newPay !== result.months[0]!.newPay ? ', with the new HRA' : ''}`,
      working: `${inr(m.newPay)} − ${inr(m.oldPay)}`,
      result: inr(m.arrears),
    });
  }
  steps.push({
    label: `Arrears, ${monthName(result.from, 'short')} to ${monthName(result.to, 'short')}`,
    working: groupedArrears(result.months) || 'no months',
    result: inr(result.arrears),
  });
  return (
    <FormulaDetails steps={steps}>
      <p>
        DA of 50 paise or more is paid as the next rupee, and less is dropped; dearness relief
        rounds any fraction up. NPS and UPS take 10% of basic and DA, rounded up to the rupee.
      </p>
      <p>
        Your basic pay is kept the same over the months: an annual increment in July would raise old
        and new pay alike. A month where the new pay is lower counts as nothing, not as a recovery.
      </p>
    </FormulaDetails>
  );
}

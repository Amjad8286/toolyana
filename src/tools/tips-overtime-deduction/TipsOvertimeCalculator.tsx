'use client';

import type { ReactNode } from 'react';
import { CompareTable } from '@/components/calculator/CompareTable';
import { LimitMeter } from '@/components/calculator/LimitMeter';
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
import { FieldLabel } from '@/components/ui/FieldLabel';
import { Checkbox, MoneyField, NumberField, Segmented, SelectField } from '@/components/ui/fields';
import { countChanged } from '@/lib/calculator/changed';
import { formatNumber } from '@/lib/calculator/format';
import {
  calculateTips,
  type BracketLine,
  type DeductionLine,
  type OvertimeMethod,
  type TipsErrors,
  type TipsInput,
  type TipsResult,
} from './logic';
import {
  CHECKED,
  DEDUCTIONS,
  SOURCES,
  TAX_YEAR_LIST,
  YEAR_SOURCE,
  yearRules,
  type FilingStatus,
  type SourceKey,
} from './rates';
import { EXAMPLE, SCHEMA, TIPS_ID } from './state';
import { BLOCKED_REASON, DEDUCTION_NAME, STATUS_NAME, entered, tipsText, usd } from './summary';

const SLUG = 'no-tax-on-tips-overtime-calculator';

type Update = (patch: Partial<TipsInput> | ((s: TipsInput) => Partial<TipsInput>)) => void;

const FIELD_NAMES: Partial<Record<keyof TipsInput, string>> = {
  year: 'tax year',
  status: 'filing status',
  magi: 'MAGI',
  tips: 'tips',
  otMethod: 'overtime method',
  otHours: 'overtime hours',
  otRate: 'hourly rate',
  otPremium: 'overtime premium',
  otHalf: 'time-and-a-half pay',
  otDouble: 'double-time pay',
  otW2: 'W-2 code TT',
  carInterest: 'car loan interest',
  itemized: 'itemized deductions',
  otherDeductions: 'other deductions',
};

const OTHER_DEDUCTIONS: (keyof TipsInput)[] = ['carInterest', 'senior', 'spouseSenior'];
const MORE_OPTIONS: (keyof TipsInput)[] = ['itemized', 'otherDeductions'];

const STATUS_OPTIONS: { value: FilingStatus; label: string }[] = [
  { value: 'single', label: 'Single' },
  { value: 'mfj', label: 'Married filing jointly' },
  { value: 'hoh', label: 'Head of household' },
  { value: 'mfs', label: 'Married filing separately' },
];

const METHOD_OPTIONS: { value: OvertimeMethod; label: string }[] = [
  { value: 'hours', label: 'Hours and my regular rate' },
  { value: 'premium', label: 'The overtime premium only' },
  { value: 'half', label: 'Total time-and-a-half pay' },
  { value: 'double', label: 'Total double-time pay' },
  { value: 'w2', label: 'Form W-2, box 12, code TT' },
];

const US_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "Born before January 2, 1962", from the year's Schedule 1-A date. */
const bornBefore = (iso: string) => `Born before ${US_DATE.format(new Date(`${iso}T00:00:00Z`))}`;

/** Why a deduction can't be claimed, under its meter. */
const BLOCKED_NOTE: Record<NonNullable<DeductionLine['blocked']>, string> = {
  separate: 'Married filing separately can’t claim it. Filing jointly could.',
  ssn: 'It needs a valid Social Security number.',
  occupation: 'Your job has to be on the IRS list of tipped occupations.',
  voluntary: 'Only voluntary tips count, not set service charges.',
  flsa: 'Only overtime the Fair Labor Standards Act requires counts.',
};

export default function TipsOvertimeCalculator() {
  const calc = useCalculatorState({ id: TIPS_ID, example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;

  const outcome = calculateTips(state);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors: TipsErrors = outcome.status === 'invalid' ? outcome.errors : {};
  const rules = yearRules(state.year);

  const headlineLabel = 'Estimated federal tax saved';
  const headlineValue = result ? usd(result.saved) : '—';

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof TipsInput])
    .filter(Boolean)
    .join(', ');

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title="Your income, tips and overtime"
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
              <FieldLabel
                id="tips-year"
                as="span"
                labelId="tips-year-label"
                label="Tax year"
                info="The deductions run from 2025 to 2028. Each year has its own tax brackets and standard deduction."
              />
              <Segmented
                label="Tax year"
                labelledBy="tips-year-label"
                value={state.year}
                onChange={(year) => update({ year })}
                options={TAX_YEAR_LIST.map((year) => ({ value: year, label: year }))}
              />
              {rules.estimate && (
                <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
                  {state.year} brackets aren’t published yet, so this uses {Number(state.year) - 1}
                  ’s as an estimate.
                </p>
              )}
              {state.year === '2025' && (
                <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
                  2025 W-2s don’t show tips or overtime on their own: use your pay slips or a
                  statement from your employer.
                </p>
              )}
            </div>

            <SelectField
              id="tips-status"
              label="Filing status"
              value={state.status}
              onChange={(status) => update({ status })}
              options={STATUS_OPTIONS}
              hint={
                state.status === 'mfs'
                  ? 'Filing separately, you can’t claim the tips, overtime or age 65 deductions.'
                  : undefined
              }
            />

            <MoneyField
              id="tips-magi"
              label="Modified adjusted gross income (MAGI)"
              info="Your adjusted gross income (Form 1040, line 11b), plus any foreign or Puerto Rico income you excluded. Your tips and overtime pay are part of it."
              currency="USD"
              decimals={0}
              value={state.magi}
              onChange={(magi) => update({ magi })}
              error={errors.magi}
              hint="For most people, the same as adjusted gross income."
            />

            <MoneyField
              id="tips-tips"
              label="Qualified tips for the year"
              info="Cash and card tips from customers, including tips shared with you. A 2026 or later W-2 shows them in box 12 with code TP; tips you reported yourself are on Form 4137."
              currency="USD"
              decimals={0}
              value={state.tips}
              onChange={(tips) => update({ tips })}
              error={errors.tips}
            />

            <OvertimeFields state={state} update={update} errors={errors} result={result} />

            <fieldset className="space-y-1">
              <legend className="mb-2 text-sm font-medium text-fg">Check you qualify</legend>
              <Checkbox
                id="tips-job"
                checked={state.tippedJob}
                onChange={(tippedJob) => update({ tippedJob })}
                label={
                  <>
                    My job is on the IRS list of tipped occupations
                    <span className="block text-xs text-fg-subtle">
                      Such as servers, bartenders and hairstylists.
                    </span>
                  </>
                }
              />
              <Checkbox
                id="tips-voluntary"
                checked={state.voluntaryTips}
                onChange={(voluntaryTips) => update({ voluntaryTips })}
                label={
                  <>
                    The tips were voluntary
                    <span className="block text-xs text-fg-subtle">
                      Given by choice: not a set service charge.
                    </span>
                  </>
                }
              />
              <Checkbox
                id="tips-flsa"
                checked={state.flsaOvertime}
                onChange={(flsaOvertime) => update({ flsaOvertime })}
                label={
                  <>
                    Federal law requires my overtime pay
                    <span className="block text-xs text-fg-subtle">
                      Time and a half for hours over 40 a week (FLSA). Overtime only a contract or
                      state law requires doesn’t count.
                    </span>
                  </>
                }
              />
              <Checkbox
                id="tips-ssn"
                checked={state.validSsn}
                onChange={(validSsn) => update({ validSsn })}
                label={
                  <>
                    Valid Social Security number
                    <span className="block text-xs text-fg-subtle">
                      Valid for work, for whoever earned the tips or overtime or is 65 or over.
                    </span>
                  </>
                }
              />
            </fieldset>

            <MoreOptions
              title="Other deductions on the same form"
              changed={countChanged(state, EXAMPLE, OTHER_DEDUCTIONS)}
            >
              <MoneyField
                id="tips-car"
                label="Interest on a new car loan"
                info="Schedule 1-A, part IV: up to $10,000 of interest a year, reported on Form 1098-VLI."
                currency="USD"
                decimals={0}
                value={state.carInterest}
                onChange={(carInterest) => update({ carInterest })}
                error={errors.carInterest}
                hint="A new vehicle (a used one doesn’t qualify) with final assembly in the US, and a loan taken out after 2024."
              />
              <div className="space-y-1">
                <Checkbox
                  id="tips-senior"
                  checked={state.senior}
                  onChange={(senior) => update({ senior })}
                  label={
                    <>
                      I’m 65 or over
                      <span className="block text-xs text-fg-subtle">
                        {bornBefore(rules.seniorBornBefore)}.
                      </span>
                    </>
                  }
                />
                {state.status === 'mfj' && (
                  <Checkbox
                    id="tips-spouse-senior"
                    checked={state.spouseSenior}
                    onChange={(spouseSenior) => update({ spouseSenior })}
                    label="My spouse is 65 or over"
                  />
                )}
              </div>
            </MoreOptions>

            <MoreOptions changed={countChanged(state, EXAMPLE, MORE_OPTIONS)}>
              <MoneyField
                id="tips-itemized"
                label="Itemized deductions"
                info="Mortgage interest, state and local taxes, gifts to charity and the like, from Schedule A."
                currency="USD"
                decimals={0}
                value={state.itemized}
                onChange={(itemized) => update({ itemized })}
                error={errors.itemized}
                hint={`Used only when more than your standard deduction, ${usd(
                  result ? result.standardDeduction : rules.standardDeduction[state.status] * 100,
                )}.`}
              />
              <MoneyField
                id="tips-other"
                label="Other deductions from taxable income"
                currency="USD"
                decimals={0}
                value={state.otherDeductions}
                onChange={(otherDeductions) => update({ otherDeductions })}
                error={errors.otherDeductions}
                hint="Such as the qualified business income deduction."
              />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="tips-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            badges={
              result?.estimate && (
                <Badge tone="warning">Estimate: {Number(result.year) - 1} brackets</Badge>
              )
            }
            aside={
              result && (
                <>
                  Total deduction {usd(result.total)} · {result.year}, {STATUS_NAME[result.status]}
                </>
              )
            }
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see your saving.'
                : 'Enter your MAGI to see how much federal income tax you’d save.'
            }
            explanation={result && <Explanation result={result} />}
            breakdown={result && <Breakdown result={result} />}
            visual={
              result && (
                <div className="space-y-5">
                  <Meters result={result} />
                  <Notes result={result} />
                </div>
              )
            }
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? tipsText(result) : '')}
                shareHash={result ? calc.shareHash : undefined}
                isExample={calc.isExample}
                onReset={calc.reset}
                undoReset={calc.undoReset}
              />
            }
            formula={result && <Formula result={result} state={state} />}
            sources={<SourceNote checked={CHECKED} sources={sourcesFor(state, result)} />}
          />
        }
      />

      <StickyResultBar targetId="tips-result" label="Estimated tax saved" value={headlineValue} />
      <LiveSummary
        message={
          result
            ? `${headlineLabel} ${headlineValue}. Total deduction ${usd(result.total)}.`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

function sourcesFor(state: TipsInput, result: TipsResult | null) {
  const keys: SourceKey[] = ['schedule1a', YEAR_SOURCE[state.year]];
  // 2025's standard deduction is the one Rev. Proc. 2025-32 restated after the OBBBA raised it.
  if (state.year === '2025') keys.push('rp2026');
  const line = (key: DeductionLine['key']) => result?.deductions.find((d) => d.key === key);
  if (line('tips')?.amount) keys.push('occupations');
  if (line('overtime')?.amount) keys.push('notice');
  return keys.map((key) => SOURCES[key]);
}

function OvertimeFields({
  state,
  update,
  errors,
  result,
}: {
  state: TipsInput;
  update: Update;
  errors: TipsErrors;
  result: TipsResult | null;
}) {
  const method = state.otMethod;
  const premium = result?.overtimePremium ?? null;
  return (
    <div className="space-y-3">
      <SelectField
        id="tips-ot-method"
        label="How does your pay slip show overtime?"
        info="Only the extra half-time pay federal law requires counts, not your regular pay for those hours. IRS Notice 2025-69 sets out these ways to work it out."
        value={method}
        onChange={(otMethod) => update({ otMethod })}
        options={METHOD_OPTIONS}
      />
      {method === 'hours' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberField
            id="tips-ot-hours"
            label="Overtime hours in the year"
            value={state.otHours}
            onChange={(otHours) => update({ otHours })}
            min={0}
            step={1}
            error={errors.otHours}
          />
          <MoneyField
            id="tips-ot-rate"
            label="Regular hourly rate"
            currency="USD"
            words={false}
            value={state.otRate}
            onChange={(otRate) => update({ otRate })}
            error={errors.otRate}
          />
        </div>
      )}
      {method === 'premium' && (
        <MoneyField
          id="tips-ot-premium"
          label="Overtime premium for the year"
          currency="USD"
          decimals={0}
          value={state.otPremium}
          onChange={(otPremium) => update({ otPremium })}
          error={errors.otPremium}
          hint="Only the extra half: at $22 an hour, $11 for each overtime hour."
        />
      )}
      {method === 'half' && (
        <MoneyField
          id="tips-ot-half"
          label="Total time-and-a-half pay for the year"
          currency="USD"
          decimals={0}
          value={state.otHalf}
          onChange={(otHalf) => update({ otHalf })}
          error={errors.otHalf}
          hint="All you were paid for those hours. A third of it is the premium."
        />
      )}
      {method === 'double' && (
        <MoneyField
          id="tips-ot-double"
          label="Total double-time pay for the year"
          currency="USD"
          decimals={0}
          value={state.otDouble}
          onChange={(otDouble) => update({ otDouble })}
          error={errors.otDouble}
          hint="All you were paid for those hours. A quarter of it is the half-time premium federal law requires."
        />
      )}
      {method === 'w2' && (
        <MoneyField
          id="tips-ot-w2"
          label="Form W-2, box 12, code TT"
          currency="USD"
          decimals={0}
          value={state.otW2}
          onChange={(otW2) => update({ otW2 })}
          error={errors.otW2}
          hint={
            state.year === '2025'
              ? '2025 W-2s don’t have code TT: choose another way.'
              : 'Your employer’s figure for qualified overtime. Add up the codes if you had more than one job.'
          }
        />
      )}
      {premium !== null && method !== 'premium' && method !== 'w2' && (
        <p className="text-sm text-fg-muted">
          Qualified overtime premium:{' '}
          <span className="font-semibold text-fg tabular-nums">{usd(premium)}</span>
        </p>
      )}
    </div>
  );
}

function Explanation({ result }: { result: TipsResult }) {
  const { total, before, after, saved } = result;
  if (total === 0) {
    const reason = result.deductions.some((d) => d.blocked)
      ? 'what you entered can’t be claimed (see below)'
      : result.phaseOutTotal > 0
        ? 'the income phase-out takes it all'
        : 'nothing you entered qualifies yet';
    return <>You have no deduction to take: {reason}.</>;
  }
  if (saved === 0) {
    return (
      <>
        You can deduct {usd(total)}, but your taxable income is already {usd(before.taxable)}, so it
        saves no federal income tax.
      </>
    );
  }
  return (
    <>
      Deducting {usd(total)} lowers your taxable income from {usd(before.taxable)} to{' '}
      {usd(after.taxable)}, so your federal income tax falls from {usd(before.tax)} to{' '}
      <strong className="font-semibold text-fg">{usd(after.tax)}</strong>.
    </>
  );
}

function Breakdown({ result }: { result: TipsResult }) {
  const { before, after } = result;
  return (
    <CompareTable
      caption={`Federal income tax, ${result.year}`}
      columns={['Without', 'With the deductions']}
      best={result.saved > 0 ? 1 : undefined}
      bestLabel="Lower"
      rows={[
        { label: 'Taxable income', values: [usd(before.taxable), usd(after.taxable)] },
        { label: 'Top tax rate', values: [`${before.rate}%`, `${after.rate}%`] },
        { label: 'Federal income tax', values: [usd(before.tax), usd(after.tax)], strong: true },
      ]}
    />
  );
}

function Notes({ result }: { result: TipsResult }) {
  return (
    <div className="space-y-4">
      {result.estimate && (
        <Alert tone="warning">
          {result.year} brackets and standard deduction aren’t published yet. This uses{' '}
          {Number(result.year) - 1}’s, so the tax figures are an estimate.
        </Alert>
      )}
      <Alert tone="info">
        Social Security and Medicare tax still apply to your tips and overtime. This lowers the
        income tax you owe; it isn’t a refund, unless more was withheld from your pay than you owe.
      </Alert>
    </div>
  );
}

function lostNote(line: DeductionLine, joint: boolean): ReactNode {
  const law = DEDUCTIONS.value;
  if (line.key === 'senior') {
    const threshold = joint ? law.senior.threshold.joint : law.senior.threshold.single;
    return `${usd(line.phaseOut)} lost to the income phase-out: ${law.senior.percent}% of MAGI over ${usd(threshold * 100)}${line.persons === 2 ? ', for each of you' : ''}.`;
  }
  const rule = line.key === 'car' ? law.car : line.key === 'tips' ? law.tips : law.overtime;
  const threshold = joint ? rule.threshold.joint : rule.threshold.single;
  const per = rule.rounding === 'up' ? '$1,000 (or part of $1,000)' : 'full $1,000';
  return `${usd(line.phaseOut)} lost to the income phase-out: ${usd(rule.perThousand * 100)} for each ${per} of MAGI over ${usd(threshold * 100)}.`;
}

function MeterLine({ line, joint }: { line: DeductionLine; joint: boolean }) {
  const name =
    line.key === 'senior' && line.persons === 2
      ? 'Age 65 or over, both of you'
      : DEDUCTION_NAME[line.key];
  if (line.blocked) {
    return (
      <LimitMeter
        label={name}
        value="Not claimable"
        used={0}
        limit={0}
        note={BLOCKED_NOTE[line.blocked]}
      />
    );
  }
  const notes: string[] = [];
  if (line.amount > line.limit) {
    notes.push(`${usd(line.amount - line.limit)} is over the limit.`);
  }
  return (
    <LimitMeter
      label={name}
      value={
        <>
          {usd(line.deduction)}
          <span className="font-normal text-fg-muted"> of {usd(line.limit)}</span>
        </>
      }
      used={line.deduction}
      lost={line.phaseOut}
      limit={line.limit}
      note={
        line.phaseOut > 0 || notes.length > 0 ? (
          <>
            {line.phaseOut > 0 && lostNote(line, joint)} {notes.join(' ')}
          </>
        ) : undefined
      }
    />
  );
}

function Meters({ result }: { result: TipsResult }) {
  const shown = result.deductions.filter(entered);
  if (shown.length === 0) return null;
  return (
    <div role="group" aria-labelledby="tips-meters-title" className="space-y-4">
      <p id="tips-meters-title" className="text-sm font-semibold text-fg">
        Your deductions
      </p>
      {shown.map((line) => (
        <MeterLine key={line.key} line={line} joint={result.joint} />
      ))}
      {result.phaseOutTotal > 0 && (
        <p className="text-sm text-fg-muted">
          Lost to the income phase-outs:{' '}
          <span className="font-semibold text-fg tabular-nums">{usd(result.phaseOutTotal)}</span>
        </p>
      )}
    </div>
  );
}

const bracketWorking = (lines: BracketLine[]) =>
  lines.length === 0
    ? 'no taxable income'
    : lines.map((l) => `${l.rate}% of ${usd(l.to - l.from)}`).join(' + ');

function overtimeWorking(state: TipsInput): string {
  switch (state.otMethod) {
    case 'hours':
      return `${formatNumber(Number(state.otHours) || 0)} hours × ${usd(Math.round((Number(state.otRate) || 0) * 100))} × ½`;
    case 'premium':
      return 'the premium you entered';
    case 'half':
      return `${usd(Math.round((Number(state.otHalf) || 0) * 100))} ÷ 3`;
    case 'double':
      return `${usd(Math.round((Number(state.otDouble) || 0) * 100))} ÷ 4`;
    case 'w2':
      return 'W-2 box 12, code TT';
  }
}

function lineWorking(line: DeductionLine): string {
  if (line.blocked) return `not claimable: ${BLOCKED_REASON[line.blocked]}`;
  const start =
    line.key === 'senior'
      ? `${usd(line.amount)}`
      : `the smaller of ${usd(line.amount)} and ${usd(line.limit)}`;
  if (line.phaseOut === 0) return start;
  const law = DEDUCTIONS.value;
  if (line.key === 'senior') {
    const each = line.persons === 2 ? ', for each of you' : '';
    return `${start} − ${usd(line.phaseOut)} (${law.senior.percent}% of ${usd(line.over)} over the line${each})`;
  }
  const per = law[line.key].perThousand * 100;
  return `${start} − ${usd(line.phaseOut)} (${line.steps} × ${usd(per)})`;
}

function Formula({ result, state }: { result: TipsResult; state: TipsInput }) {
  const { before, after } = result;
  const steps: { label: ReactNode; working: ReactNode; result: ReactNode }[] = [];
  const overtime = result.deductions.find((d) => d.key === 'overtime')!;
  if (overtime.amount > 0 && state.otMethod !== 'premium') {
    steps.push({
      label: 'Qualified overtime premium',
      working: overtimeWorking(state),
      result: usd(result.overtimePremium),
    });
  }
  for (const line of result.deductions.filter(entered)) {
    steps.push({
      label: `${DEDUCTION_NAME[line.key]} deduction`,
      working: lineWorking(line),
      result: usd(line.deduction),
    });
  }
  steps.push({
    label: 'Schedule 1-A total (Form 1040, line 13a)',
    working:
      result.deductions
        .filter(entered)
        .map((d) => usd(d.deduction))
        .join(' + ') || 'nothing entered',
    result: usd(result.total),
  });
  const deductionName = result.itemizing
    ? 'itemized deductions'
    : result.extra65 > 0
      ? `standard deduction (${usd(result.baseStandard)} + ${usd(result.extra65)} for age 65)`
      : 'standard deduction';
  steps.push({
    label: 'Taxable income without them',
    working: `${usd(result.magi)} − ${usd(result.deductionUsed)} ${deductionName}${
      result.otherDeductions > 0 ? ` − ${usd(result.otherDeductions)} other deductions` : ''
    }`,
    result: usd(before.taxable),
  });
  steps.push({
    label: 'Tax without them',
    working: bracketWorking(before.lines),
    result: usd(before.tax),
  });
  steps.push({
    label: 'Taxable income with them',
    working: `${usd(before.taxable)} − ${usd(result.total)}`,
    result: usd(after.taxable),
  });
  steps.push({
    label: 'Tax with them',
    working: bracketWorking(after.lines),
    result: usd(after.tax),
  });
  steps.push({
    label: 'Tax saved',
    working: `${usd(before.tax)} − ${usd(after.tax)}`,
    result: usd(result.saved),
  });

  return (
    <FormulaDetails steps={steps}>
      <p>
        We take your MAGI as your adjusted gross income, and work the tax from the {result.year}{' '}
        rate schedules for {STATUS_NAME[result.status]} filers, to the cent. Below $100,000 of
        taxable income, the IRS Tax Table works from the middle of each $50 band, so the tax on your
        return can differ by a few dollars.
      </p>
      <p>
        Not covered: tax credits such as the Child Tax Credit, the alternative minimum tax, lower
        rates on capital gains and dividends, and state income tax.
      </p>
    </FormulaDetails>
  );
}

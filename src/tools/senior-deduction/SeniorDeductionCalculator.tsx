'use client';

import type { ReactNode } from 'react';
import { BreakdownBar, type BarSegment } from '@/components/calculator/BreakdownBar';
import { CalculatorLink } from '@/components/calculator/CalculatorLink';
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
  TablePanel,
} from '@/components/calculator/Shell';
import { SourceNote } from '@/components/calculator/SourceNote';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import {
  DeductionFields,
  FilingStatusField,
  MagiField,
  TaxNotes,
  TaxYearField,
  taxSteps,
} from '@/components/calculator/UsTax';
import { useCalculatorState } from '@/components/calculator/useCalculatorState';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Checkbox, NumberField } from '@/components/ui/fields';
import { countChanged, hasProblem } from '@/lib/calculator/changed';
import { CHECKED, DEDUCTIONS, yearRules, yearSources, type TaxYear } from '@/lib/us-tax/rates';
import { usd, usDate } from '@/lib/us-tax/text';
import {
  asksJan1,
  calculateSenior,
  MAX_BORN,
  MIN_BORN,
  type SeniorErrors,
  type SeniorInput,
  type SeniorResult,
} from './logic';
import { SOURCES, type SourceKey } from './rates';
import { EXAMPLE, SCHEMA, SENIOR_ID } from './state';
import { blockedReason, laterReason, seniorText } from './summary';

const SLUG = 'senior-deduction-calculator';

type Update = (patch: Partial<SeniorInput>) => void;

const FIELD_NAMES: Partial<Record<keyof SeniorInput, string>> = {
  year: 'tax year',
  status: 'filing status',
  magi: 'MAGI',
  born: 'your year of birth',
  spouseBorn: 'your spouse’s year of birth',
  itemized: 'itemized deductions',
  otherDeductions: 'other deductions',
};

const MORE_OPTIONS: (keyof SeniorInput)[] = ['itemized', 'otherDeductions'];

const RULE = DEDUCTIONS.value.senior;
const threshold = (joint: boolean) =>
  usd((joint ? RULE.threshold.joint : RULE.threshold.single) * 100);
/** The income where nothing is left of each $6,000. */
const endsAt = (joint: boolean) =>
  usd(
    ((joint ? RULE.threshold.joint : RULE.threshold.single) +
      (RULE.perPerson * 100) / RULE.percent) *
      100,
  );

export default function SeniorDeductionCalculator() {
  const calc = useCalculatorState({ id: SENIOR_ID, example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;

  const outcome = calculateSenior(state);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors: SeniorErrors = outcome.status === 'invalid' ? outcome.errors : {};
  const joint = state.status === 'mfj';

  const headlineLabel = `Senior deduction, ${state.year}`;
  const headlineValue = result ? usd(result.line.deduction) : '—';

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof SeniorInput])
    .filter(Boolean)
    .join(', ');

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title="Your age and income"
            isExample={calc.isExample}
            notice={
              rejected && (
                <InputsNotice>
                  Some values in the link couldn’t be used, so they show the example: {rejected}.
                </InputsNotice>
              )
            }
          >
            <TaxYearField
              id="senior-year"
              value={state.year}
              onChange={(year) => update({ year })}
              info="The law gives this deduction for tax years 2025 to 2028 only."
            >
              <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
                65 or over for {state.year} means born before{' '}
                {usDate(yearRules(state.year).seniorBornBefore)}.
              </p>
            </TaxYearField>
            <FilingStatusField
              id="senior-status"
              value={state.status}
              onChange={(status) => update({ status })}
              hint={
                state.status === 'mfs'
                  ? 'Married people have to file a joint return to claim it.'
                  : undefined
              }
            />
            <div className={joint ? 'grid grid-cols-1 gap-5 sm:grid-cols-2' : undefined}>
              <PersonFields who="you" state={state} update={update} errors={errors} />
              {joint && <PersonFields who="spouse" state={state} update={update} errors={errors} />}
            </div>
            <MagiField
              id="senior-magi"
              value={state.magi}
              onChange={(magi) => update({ magi })}
              error={errors.magi}
              more="It takes in pensions, IRA and 401(k) withdrawals, and only the taxable part of your Social Security."
              hint="Adjusted gross income, for most people. Count only the taxable part of Social Security."
            />
            <MoreOptions
              changed={countChanged(state, EXAMPLE, MORE_OPTIONS)}
              problem={hasProblem(errors, MORE_OPTIONS)}
            >
              <DeductionFields
                idPrefix="senior"
                itemized={state.itemized}
                otherDeductions={state.otherDeductions}
                onChange={update}
                errors={errors}
                standardDeduction={
                  result?.base.standardDeduction ??
                  yearRules(state.year).standardDeduction[state.status] * 100
                }
              />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="senior-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            badges={
              result?.estimate && (
                <Badge tone="warning">Estimate: {Number(state.year) - 1} brackets</Badge>
              )
            }
            aside={result && <>Estimated federal tax saved {usd(result.change.saved)}</>}
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see your deduction.'
                : 'Enter your year of birth and your MAGI to see what you can deduct.'
            }
            explanation={result && <Explanation result={result} />}
            breakdown={result && <OffYourIncome result={result} />}
            visual={
              result && (
                <div className="space-y-5">
                  <IncomeCut result={result} />
                  <Notes result={result} />
                </div>
              )
            }
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? seniorText(result) : '')}
                shareHash={result ? calc.shareHash : undefined}
                isExample={calc.isExample}
                onReset={calc.reset}
                undoReset={calc.undoReset}
              />
            }
            formula={result && <Formula result={result} />}
            sources={<SourceNote checked={CHECKED} sources={sourcesFor(state.year)} />}
          />
        }
        after={result && result.byIncome.length > 0 ? <ByIncome result={result} /> : undefined}
      />

      <StickyResultBar targetId="senior-result" label={headlineLabel} value={headlineValue} />
      <LiveSummary
        message={
          result
            ? `${headlineLabel}: ${headlineValue}. Estimated federal tax saved ${usd(result.change.saved)}.`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

function sourcesFor(year: TaxYear) {
  const keys: SourceKey[] = ['law', 'schedule1a', ...yearSources(year)];
  return keys.map((key) => SOURCES[key]);
}

/** A person's year of birth, never the date: January 1 is asked about only where it matters. */
function PersonFields({
  who,
  state,
  update,
  errors,
}: {
  who: 'you' | 'spouse';
  state: SeniorInput;
  update: Update;
  errors: SeniorErrors;
}) {
  const you = who === 'you';
  const born = you ? state.born : state.spouseBorn;
  return (
    <div className="space-y-1">
      <NumberField
        id={`senior-${who}-born`}
        label={you ? 'Your year of birth' : 'Your spouse’s year of birth'}
        value={born}
        onChange={(value) => update(you ? { born: value } : { spouseBorn: value })}
        min={MIN_BORN}
        max={MAX_BORN}
        step={1}
        error={you ? errors.born : errors.spouseBorn}
        hint={you ? 'The year only, not the date.' : 'Blank counts as under 65.'}
      />
      {asksJan1(born, state.year) && (
        <Checkbox
          id={`senior-${who}-jan1`}
          checked={you ? state.jan1 : state.spouseJan1}
          onChange={(jan1) => update(you ? { jan1 } : { spouseJan1: jan1 })}
          label={
            <>
              {you ? 'I was' : 'My spouse was'} born on January 1, {born}
              <span className="block text-xs text-fg-subtle">
                The IRS counts you as 65 the day before your birthday.
              </span>
            </>
          }
        />
      )}
      <Checkbox
        id={`senior-${who}-ssn`}
        checked={you ? state.ssn : state.spouseSsn}
        onChange={(ssn) => update(you ? { ssn } : { spouseSsn: ssn })}
        label={
          you
            ? 'My Social Security number is on the return'
            : 'My spouse’s Social Security number is on the return'
        }
      />
    </div>
  );
}

function Explanation({ result }: { result: SeniorResult }) {
  const { people, counted, line, change, base, joint } = result;
  const reason = blockedReason(result);
  const later = people.filter((p) => !p.senior).map(laterReason);
  if (result.blocked) return <>You can’t claim it: {reason}.</>;
  if (counted === 0) return <>{later.join(' ')}</>;

  const notes = [
    ...later,
    ...(people.some((p) => p.senior && !p.ssn)
      ? ['One of you has no Social Security number on the return, so only one $6,000 counts.']
      : []),
  ].join(' ');
  if (line.deduction === 0) {
    return (
      <>
        At your income nothing is left of it: it shrinks above {threshold(joint)} of MAGI and is
        gone at {endsAt(joint)}. {notes}
      </>
    );
  }
  const off = base.deductionUsed + base.otherDeductions + line.deduction;
  return (
    <>
      {usd(off)} comes off your income in all.{' '}
      {change.before.tax === 0 ? (
        <>You already owe no federal income tax without this deduction, so it saves nothing.</>
      ) : (
        <>
          Your federal income tax falls from {usd(change.before.tax)} to{' '}
          <strong className="font-semibold text-fg">{usd(change.after.tax)}</strong>.
        </>
      )}{' '}
      {notes}
    </>
  );
}

/** The standard deduction, the usual extra at 65 and this one, as one stack. */
function OffYourIncome({ result: { base, line } }: { result: SeniorResult }) {
  const segment = (
    key: string,
    label: string,
    value: number,
    tone: BarSegment['tone'],
  ): BarSegment => ({ key, label, value, display: usd(value), tone });
  const segments = [
    ...(base.itemizing
      ? [segment('itemized', 'Itemized deductions', base.itemized, 'slate')]
      : [
          segment('standard', 'Standard deduction', base.baseStandard, 'slate'),
          segment('extra', 'Usual extra at 65', base.extra65, 'soft'),
        ]),
    segment('senior', 'Senior deduction', line.deduction, 'accent'),
    segment('other', 'Other deductions', base.otherDeductions, 'green'),
  ].filter((s) => s.value > 0);
  // One part alone is no breakdown.
  if (segments.length < 2) return null;
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  return <BreakdownBar label={`Off your income: ${usd(total)}`} segments={segments} />;
}

function IncomeCut({ result: { line, counted, joint } }: { result: SeniorResult }) {
  if (counted === 0 || line.phaseOut === 0) return null;
  return (
    <LimitMeter
      label="Left after the income limit"
      value={
        <>
          {usd(line.deduction)}
          <span className="font-normal text-fg-muted"> of {usd(line.amount)}</span>
        </>
      }
      used={line.deduction}
      lost={line.phaseOut}
      limit={line.amount}
      note={`Your MAGI is ${usd(line.over)} over ${threshold(joint)}. ${
        counted > 1
          ? `Each person’s ${usd(RULE.perPerson * 100)}`
          : `The ${usd(RULE.perPerson * 100)}`
      } shrinks by ${RULE.percent}% of that.`}
    />
  );
}

function ByIncome({ result: { byIncome, counted, joint } }: { result: SeniorResult }) {
  return (
    <TablePanel
      title={counted > 1 ? 'What you both get at other incomes' : 'What you get at other incomes'}
      note={`It shrinks above ${threshold(joint)} of MAGI and is gone at ${endsAt(joint)}. The tax saved uses the same filing status and deductions.`}
    >
      <CompareTable
        caption="Senior deduction and tax saved by MAGI"
        hideCaption
        columns={['Deduction', 'Tax saved']}
        rows={byIncome.map((row) => ({
          label: (
            <span className="inline-flex flex-wrap items-center gap-x-2">
              {usd(row.magi)}
              {row.own && <Badge tone="accent">You</Badge>}
            </span>
          ),
          values: [usd(row.deduction), usd(row.saved)],
          strong: row.own,
        }))}
      />
    </TablePanel>
  );
}

function Notes({ result }: { result: SeniorResult }): ReactNode {
  const { year, estimate } = result;
  return (
    <div className="space-y-4">
      {estimate && (
        <Alert tone="warning">
          The $6,000 is set in the law for {year}, but its brackets and standard deduction aren’t
          published yet. This uses {Number(year) - 1}’s, so the tax figures are an estimate.
        </Alert>
      )}
      <p className="text-sm leading-6 text-fg-muted">
        <strong className="font-semibold text-fg">It isn’t “no tax on Social Security”.</strong>{' '}
        Benefits are taxed the same way as before, and up to 85% of them can still be taxable. This
        lowers the income you pay tax on, whether or not you get benefits yet.
      </p>
      <p className="text-xs leading-5 text-fg-subtle">
        Tips, overtime or a new-car loan as well? The{' '}
        <CalculatorLink slug="no-tax-on-tips-overtime-calculator">
          tips and overtime calculator
        </CalculatorLink>{' '}
        works out all four deductions together.
      </p>
    </div>
  );
}

function Formula({ result }: { result: SeniorResult }) {
  const { year, line, counted, joint, base, change, magi } = result;
  const reason = blockedReason(result);
  const each = usd(RULE.perPerson * 100);
  const cut = counted > 0 ? line.phaseOut / counted : 0;
  return (
    <FormulaDetails
      steps={[
        {
          label: `People who can claim it for ${year}`,
          working: `born before ${usDate(yearRules(year).seniorBornBefore)}, with a Social Security number on the return`,
          result: String(counted),
        },
        ...(reason
          ? []
          : [
              {
                label: 'Income cut for each person',
                working:
                  line.over > 0
                    ? `${RULE.percent}% of ${usd(line.over)} (MAGI over ${threshold(joint)}), up to ${each}`
                    : `MAGI is not over ${threshold(joint)}`,
                result: usd(cut),
              },
            ]),
        {
          label: 'Deduction (Schedule 1-A, part V)',
          working: reason
            ? `not claimable: ${reason}`
            : `${counted} × ${cut > 0 ? `(${each} − ${usd(cut)})` : each}`,
          result: usd(line.deduction),
        },
        ...taxSteps(change, base, magi, line.deduction, 'it'),
      ]}
    >
      <TaxNotes year={year} status={result.status} />
    </FormulaDetails>
  );
}

'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { BreakdownBar, type BarSegment, type BarTone } from '@/components/calculator/BreakdownBar';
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
import { cx } from '@/components/ui/cx';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { Checkbox, MoneyField, NumberField, Segmented, SelectField } from '@/components/ui/fields';
import { countChanged } from '@/lib/calculator/changed';
import { localIsoDate } from '@/lib/calculator/effective';
import { formatMoney, formatPercent } from '@/lib/calculator/format';
import {
  calculateSalary,
  type RegimeResult,
  type SalaryErrors,
  type SalaryInput,
  type SalaryResult,
} from './logic';
import {
  BIG_CITIES,
  CHECKED,
  PF_CEILINGS,
  PF_PERCENT,
  SOURCES,
  STATES,
  type SourceKey,
  type StateKey,
} from './rates';
import { EXAMPLE, SALARY_ID, SCHEMA } from './state';
import { REGIME_NAME, rupees, salaryText } from './summary';

const SLUG = 'in-hand-salary-calculator';

type Update = (patch: Partial<SalaryInput> | ((s: SalaryInput) => Partial<SalaryInput>)) => void;

const FIELD_NAMES: Partial<Record<keyof SalaryInput, string>> = {
  mode: 'start from',
  ctc: 'CTC',
  slipBasic: 'basic pay',
  slipHra: 'HRA',
  slipOther: 'other allowances',
  regime: 'tax regime',
  state: 'state',
  ptCustom: 'professional tax',
  basicPercent: 'basic share',
  hraPercent: 'HRA share',
  variable: 'variable pay',
  pfBasis: 'PF basis',
  vpf: 'voluntary PF',
  npsPercent: 'employer NPS',
  otherDeductions: 'other deductions',
  age: 'age',
  rent: 'rent',
  investments: '80C investments',
  healthSelf: 'health insurance',
  healthParents: 'parents’ health insurance',
  ownNps: 'your NPS',
  homeLoan: 'home-loan interest',
};

const MORE_OPTIONS: (keyof SalaryInput)[] = [
  'basicPercent',
  'hraPercent',
  'variable',
  'countVariable',
  'employerPfInCtc',
  'gratuityInCtc',
  'pfBasis',
  'vpf',
  'npsPercent',
  'govEmployer',
  'otherDeductions',
  'age',
  'wageRule',
];

const OLD_OPTIONS: (keyof SalaryInput)[] = [
  'rent',
  'bigCity',
  'investments',
  'healthSelf',
  'healthParents',
  'parentsSenior',
  'ownNps',
  'homeLoan',
];

const PT_SOURCE: Partial<Record<StateKey, SourceKey>> = {
  maharashtra: 'ptMaharashtra',
  karnataka: 'ptKarnataka',
  telangana: 'ptTelangana',
  gujarat: 'ptGujarat',
  odisha: 'ptOdisha',
};

const noSubscription = () => () => {};

/** Paise with their paise, for the working: ₹652.40. */
const exact = (paise: number) => formatMoney(paise / 100, 'INR', { decimals: 'auto' });
const minus = (paise: number) => (paise > 0 ? `−${rupees(paise)}` : rupees(0));

export default function SalaryCalculator() {
  const calc = useCalculatorState({ id: SALARY_ID, example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;

  // The PF ceiling and tax year in force today, where the visitor is; the HTML is built with the
  // checked date's.
  const today = useSyncExternalStore(
    noSubscription,
    () => localIsoDate(),
    () => CHECKED,
  );
  const outcome = calculateSalary(state, today);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors: SalaryErrors = outcome.status === 'invalid' ? outcome.errors : {};
  const chosen = result?.chosen ?? null;

  const headlineLabel = 'In-hand a month';
  const headlineValue = chosen ? rupees(chosen.inHandMonth * 100) : '—';

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof SalaryInput])
    .filter(Boolean)
    .join(', ');

  const verdict = result && (
    <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
      {result.better
        ? `For these figures, the ${REGIME_NAME[result.better]} leaves you ${rupees(result.saving * 100)} a year more.`
        : 'For these figures, both regimes come to the same tax.'}
    </p>
  );

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title="Your salary"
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
                id="sal-mode"
                as="span"
                labelId="sal-mode-label"
                label="Start from"
                info="CTC (cost to company) is everything your employer spends on you in a year: your pay, its share of PF, gratuity and any variable pay. A pay slip shows your pay a month, before deductions."
              />
              <Segmented
                label="Start from"
                labelledBy="sal-mode-label"
                value={state.mode}
                onChange={(mode) => update({ mode })}
                options={[
                  { value: 'ctc', label: 'Yearly CTC' },
                  { value: 'slip', label: 'Pay slip' },
                ]}
              />
            </div>

            {state.mode === 'ctc' ? (
              <MoneyField
                id="sal-ctc"
                label="Yearly CTC"
                currency="INR"
                value={state.ctc}
                onChange={(ctc) => update({ ctc })}
                error={errors.ctc}
              />
            ) : (
              <>
                <MoneyField
                  id="sal-slip-basic"
                  label="Basic pay, a month"
                  info="Basic pay and any dearness allowance (DA), as on your pay slip."
                  currency="INR"
                  value={state.slipBasic}
                  onChange={(slipBasic) => update({ slipBasic })}
                  error={errors.slipBasic}
                />
                <MoneyField
                  id="sal-slip-hra"
                  label="HRA, a month"
                  info="House rent allowance: part of your pay for rent. In the old regime, part of it can be tax-free."
                  currency="INR"
                  value={state.slipHra}
                  onChange={(slipHra) => update({ slipHra })}
                  error={errors.slipHra}
                />
                <MoneyField
                  id="sal-slip-other"
                  label="Other allowances, a month"
                  currency="INR"
                  value={state.slipOther}
                  onChange={(slipOther) => update({ slipOther })}
                  error={errors.slipOther}
                  hint="Special allowance, LTA, conveyance and the rest, before deductions."
                />
              </>
            )}

            <div>
              <FieldLabel
                id="sal-regime"
                as="span"
                labelId="sal-regime-label"
                label="Tax regime"
                info="The new regime (section 202, earlier 115BAC) is the default: lower rates, fewer deductions. The old regime keeps deductions such as HRA, 80C and 80D. You choose when you file your return."
              />
              <Segmented
                label="Tax regime"
                labelledBy="sal-regime-label"
                value={state.regime}
                onChange={(regime) => update({ regime })}
                options={[
                  { value: 'new', label: 'New regime' },
                  { value: 'old', label: 'Old regime' },
                ]}
              />
              {verdict}
            </div>

            <div className="space-y-3">
              <SelectField
                id="sal-state"
                label="State, for professional tax"
                info="A state tax on jobs, taken from your pay each month. Not every state charges it, and none can charge more than ₹2,500 a year."
                value={state.state}
                onChange={(key) => update({ state: key })}
                options={STATES.map((s) => ({ value: s.key, label: s.name }))}
                hint={
                  state.state === 'other'
                    ? 'Andhra Pradesh, West Bengal, Tamil Nadu and others: enter the amount from your pay slip.'
                    : undefined
                }
              />
              {state.state === 'maharashtra' && (
                <Checkbox
                  id="sal-women"
                  checked={state.women}
                  onChange={(women) => update({ women })}
                  label={
                    <>
                      Woman
                      <span className="block text-xs text-fg-subtle">
                        Maharashtra charges women only above ₹25,000 a month.
                      </span>
                    </>
                  }
                />
              )}
              {state.state === 'other' && (
                <MoneyField
                  id="sal-pt"
                  label="Professional tax, a year"
                  currency="INR"
                  words={false}
                  value={state.ptCustom}
                  onChange={(ptCustom) => update({ ptCustom })}
                  error={errors.ptCustom}
                  hint="Often ₹200 a month. Your pay slip shows it."
                />
              )}
            </div>

            {state.regime === 'old' ? (
              <fieldset className="space-y-5">
                <legend className="mb-4 font-semibold text-fg">Old regime deductions</legend>
                <OldRegimeFields state={state} update={update} errors={errors} result={result} />
              </fieldset>
            ) : (
              <MoreOptions
                title="Old regime deductions, to compare"
                changed={countChanged(state, EXAMPLE, OLD_OPTIONS)}
              >
                <OldRegimeFields state={state} update={update} errors={errors} result={result} />
              </MoreOptions>
            )}

            <MoreOptions changed={countChanged(state, EXAMPLE, MORE_OPTIONS)}>
              <MoreFields state={state} update={update} errors={errors} />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="sal-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            aside={
              result &&
              chosen && (
                <>
                  {rupees(chosen.inHandYear)} a year · {REGIME_NAME[chosen.regime]}, tax year{' '}
                  {result.taxYear}
                </>
              )
            }
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see your in-hand pay.'
                : state.mode === 'ctc'
                  ? 'Enter your yearly CTC to see your in-hand pay.'
                  : 'Enter your basic pay to see your in-hand pay.'
            }
            explanation={result && <Explanation result={result} />}
            breakdown={
              result && (
                <Breakdown
                  result={result}
                  oldUntouched={countChanged(state, EXAMPLE, OLD_OPTIONS) === 0}
                />
              )
            }
            visual={result && <CtcBar result={result} />}
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? salaryText(result) : '')}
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

      <StickyResultBar targetId="sal-result" label={headlineLabel} value={headlineValue} />
      <LiveSummary
        message={
          result && chosen
            ? `${headlineLabel} ${headlineValue}. ${rupees(chosen.inHandYear)} a year, ${REGIME_NAME[chosen.regime]}.`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

function sourcesFor(state: SalaryInput, result: SalaryResult | null) {
  const keys: SourceKey[] = ['act', 'financeAct', 'pfCeiling'];
  if (state.mode === 'ctc' && state.wageRule) keys.push('wages');
  if (result?.esi.covered) keys.push('esiRates', 'esiCeiling');
  if (state.regime === 'old' || (result && result.regimes.old.hraExemption > 0)) {
    keys.push('hraRule');
  }
  const pt = PT_SOURCE[state.state];
  if (pt) keys.push(pt);
  return keys.map((key) => SOURCES[key]);
}

function OldRegimeFields({
  state,
  update,
  errors,
  result,
}: {
  state: SalaryInput;
  update: Update;
  errors: SalaryErrors;
  result: SalaryResult | null;
}) {
  const pf = result ? result.pf.employee + result.pf.vpf : null;
  return (
    <>
      <div className="space-y-3">
        <MoneyField
          id="sal-rent"
          label="Rent, a month"
          info="For HRA: the lowest of the HRA you get, your rent less 10% of basic, and 50% of basic in the eight big cities (40% elsewhere) is tax-free."
          currency="INR"
          words={false}
          value={state.rent}
          onChange={(rent) => update({ rent })}
          error={errors.rent}
        />
        <Checkbox
          id="sal-big-city"
          checked={state.bigCity}
          onChange={(bigCity) => update({ bigCity })}
          label={
            <>
              I rent in one of the eight big cities
              <span className="block text-xs text-fg-subtle">{BIG_CITIES.join(', ')}.</span>
            </>
          }
        />
      </div>
      <MoneyField
        id="sal-investments"
        label="80C investments, a year"
        info="Section 123 of the Income-tax Act, 2025 (earlier 80C): PPF, ELSS funds, life insurance, tuition fees, home-loan principal and the like, up to ₹1,50,000 with your PF."
        currency="INR"
        value={state.investments}
        onChange={(investments) => update({ investments })}
        error={errors.investments}
        hint={
          pf !== null && pf > 0
            ? `Your PF, ${rupees(pf)} a year, already counts. Add the rest.`
            : 'Your PF already counts. Add the rest.'
        }
      />
      <MoneyField
        id="sal-health-self"
        label="Health insurance for you and family, a year"
        info="Section 126 (earlier 80D): up to ₹25,000, or ₹50,000 from age 60."
        currency="INR"
        words={false}
        value={state.healthSelf}
        onChange={(healthSelf) => update({ healthSelf })}
        error={errors.healthSelf}
      />
      <div className="space-y-3">
        <MoneyField
          id="sal-health-parents"
          label="Health insurance for parents, a year"
          info="Section 126 (earlier 80D): up to ₹25,000 more, or ₹50,000 when they are 60 or older."
          currency="INR"
          words={false}
          value={state.healthParents}
          onChange={(healthParents) => update({ healthParents })}
          error={errors.healthParents}
        />
        <Checkbox
          id="sal-parents-senior"
          checked={state.parentsSenior}
          onChange={(parentsSenior) => update({ parentsSenior })}
          label="My parents are 60 or older"
        />
      </div>
      <MoneyField
        id="sal-own-nps"
        label="Your own NPS, a year"
        info="Section 124(3) (earlier 80CCD(1B)): up to ₹50,000, on top of the ₹1,50,000 limit."
        currency="INR"
        words={false}
        value={state.ownNps}
        onChange={(ownNps) => update({ ownNps })}
        error={errors.ownNps}
      />
      <MoneyField
        id="sal-home-loan"
        label="Home-loan interest, a year"
        info="Section 22(2) (earlier 24(b)): interest on a loan for the home you live in, up to ₹2,00,000."
        currency="INR"
        value={state.homeLoan}
        onChange={(homeLoan) => update({ homeLoan })}
        error={errors.homeLoan}
      />
    </>
  );
}

function MoreFields({
  state,
  update,
  errors,
}: {
  state: SalaryInput;
  update: Update;
  errors: SalaryErrors;
}) {
  const ceiling = PF_CEILINGS.at(-1)!.value;
  return (
    <>
      {state.mode === 'ctc' && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <NumberField
            id="sal-basic"
            label="Basic pay, % of CTC"
            info="Your basic pay (with any DA) as a share of the fixed CTC, from your offer letter."
            suffix="%"
            max={100}
            value={state.basicPercent}
            onChange={(basicPercent) => update({ basicPercent })}
            error={errors.basicPercent}
          />
          <NumberField
            id="sal-hra"
            label="HRA, % of basic"
            info="House rent allowance as a share of basic pay. It only changes the tax in the old regime."
            suffix="%"
            max={100}
            value={state.hraPercent}
            onChange={(hraPercent) => update({ hraPercent })}
            error={errors.hraPercent}
          />
        </div>
      )}
      <div className="space-y-3">
        <MoneyField
          id="sal-variable"
          label="Variable pay in the CTC, a year"
          info="A bonus or performance pay that is part of your CTC. It usually comes as a lump sum, so the monthly figure leaves it out."
          currency="INR"
          value={state.variable}
          onChange={(variable) => update({ variable })}
          error={errors.variable}
        />
        <Checkbox
          id="sal-count-variable"
          checked={state.countVariable}
          onChange={(countVariable) => update({ countVariable })}
          label="Count variable pay as paid in full"
        />
      </div>
      <div className="space-y-1">
        <Checkbox
          id="sal-pf-in-ctc"
          checked={state.employerPfInCtc}
          onChange={(employerPfInCtc) => update({ employerPfInCtc })}
          label="Employer PF is part of my CTC"
        />
        <Checkbox
          id="sal-gratuity-in-ctc"
          checked={state.gratuityInCtc}
          onChange={(gratuityInCtc) => update({ gratuityInCtc })}
          label="Gratuity is part of my CTC"
        />
      </div>
      <div>
        <FieldLabel
          id="sal-pf-basis"
          as="span"
          labelId="sal-pf-basis-label"
          label="PF worked out on"
          info={`Most employers take 12% of the wage up to the ceiling of ${rupees(ceiling * 100)} a month. Some take it on the full basic, which builds more PF and leaves less in hand.`}
        />
        <Segmented
          label="PF worked out on"
          labelledBy="sal-pf-basis-label"
          value={state.pfBasis}
          onChange={(pfBasis) => update({ pfBasis })}
          options={[
            { value: 'ceiling', label: `Up to ${rupees(ceiling * 100)} a month` },
            { value: 'full', label: 'Full basic' },
          ]}
        />
      </div>
      <MoneyField
        id="sal-vpf"
        label="Voluntary PF, a month"
        info="Extra PF you choose to pay on top of the 12%. It comes out of your in-hand pay and counts towards 80C."
        currency="INR"
        words={false}
        value={state.vpf}
        onChange={(vpf) => update({ vpf })}
        error={errors.vpf}
      />
      <div className="space-y-3">
        <NumberField
          id="sal-nps"
          label="Employer NPS, % of basic"
          info="Your employer’s NPS contribution, part of your CTC. Up to 14% of basic is tax-free in the new regime; in the old regime 14% for government employers and 10% for others."
          suffix="%"
          max={100}
          value={state.npsPercent}
          onChange={(npsPercent) => update({ npsPercent })}
          error={errors.npsPercent}
        />
        {state.npsPercent !== '' && state.npsPercent > 0 && (
          <Checkbox
            id="sal-gov"
            checked={state.govEmployer}
            onChange={(govEmployer) => update({ govEmployer })}
            label="My employer is a Central or State Government"
          />
        )}
        {state.npsPercent !== '' && state.npsPercent > 0 && state.govEmployer && (
          <p className="text-sm leading-6 text-fg-muted">
            In Central Government service? The{' '}
            <CalculatorLink slug="8th-pay-commission-salary-calculator">
              8th Pay Commission calculator
            </CalculatorLink>{' '}
            projects how the next pay revision could change your pay.
          </p>
        )}
      </div>
      <MoneyField
        id="sal-other"
        label="Other deductions, a month"
        currency="INR"
        words={false}
        value={state.otherDeductions}
        onChange={(otherDeductions) => update({ otherDeductions })}
        error={errors.otherDeductions}
        hint="Such as group insurance, a meal card or a loan from your employer."
      />
      <div>
        <FieldLabel
          id="sal-age"
          as="span"
          labelId="sal-age-label"
          label="Your age"
          info="In the old regime, tax starts at ₹3 lakh from age 60 and ₹5 lakh from 80, and health insurance limits rise. The new regime is the same at every age."
        />
        <Segmented
          label="Your age"
          labelledBy="sal-age-label"
          value={state.age}
          onChange={(age) => update({ age })}
          options={[
            { value: 'under60', label: 'Under 60' },
            { value: '60to79', label: '60 to 79' },
            { value: '80plus', label: '80 or more' },
          ]}
        />
      </div>
      {state.mode === 'ctc' && (
        <Checkbox
          id="sal-wage-rule"
          checked={state.wageRule}
          onChange={(wageRule) => update({ wageRule })}
          label={
            <>
              Apply the 50% wage rule
              <span className="block text-xs text-fg-subtle">
                PF and gratuity on at least half your pay, as the labour codes require. Employers
                differ, so you can turn it off.
              </span>
            </>
          }
        />
      )}
    </>
  );
}

function Explanation({ result }: { result: SalaryResult }) {
  const { chosen, pf, pt } = result;
  const tax = chosen.year.tax;
  const parts = [
    `${rupees(pf.employee + pf.vpf)} PF`,
    ...(result.esi.employee > 0 ? [`${rupees(result.esi.employee)} ESI`] : []),
    ...(pt.yearly > 0 ? [`${rupees(pt.yearly)} professional tax`] : []),
    ...(result.otherDeductions > 0 ? [`${rupees(result.otherDeductions)} other deductions`] : []),
    tax > 0 ? `${rupees(tax)} income tax` : 'no income tax',
  ];
  const list =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]!;
  return (
    <>
      {result.mode === 'ctc' ? `From a CTC of ${rupees(result.ctc)}, your` : 'Your'} pay before
      deductions is {rupees(chosen.year.gross + chosen.year.variable)} a year. After {list} in the{' '}
      {REGIME_NAME[chosen.regime]}, you take home{' '}
      <strong className="font-semibold text-fg">{rupees(chosen.inHandYear)}</strong>.
    </>
  );
}

function Breakdown({ result, oldUntouched }: { result: SalaryResult; oldUntouched: boolean }) {
  const { regimes, better, notes, chosen } = result;
  const best = better === 'new' ? 0 : better === 'old' ? 1 : undefined;
  const cols: RegimeResult[] = [regimes.new, regimes.old];
  return (
    <div className="space-y-6">
      <PayTable result={result} />
      <div>
        <CompareTable
          caption="New or old regime, a year"
          columns={['New regime', 'Old regime']}
          best={best}
          rows={[
            { label: 'Taxable income', values: cols.map((r) => rupees(r.totalIncome * 100)) },
            { label: 'Income tax', values: cols.map((r) => rupees(r.tax.total * 100)) },
            {
              label: 'In-hand a month',
              values: cols.map((r) => rupees(r.inHandMonth * 100)),
              strong: true,
            },
          ]}
        />
        <p className="mt-2 text-sm leading-6 text-fg-muted">
          {better
            ? `The ${REGIME_NAME[better]} saves you ${rupees(result.saving * 100)} a year.`
            : 'Both regimes come to the same tax.'}
          {chosen.regime === 'new' &&
            oldUntouched &&
            ' The old regime here counts only your PF: add your rent and deductions under “Old regime deductions, to compare” for a fair comparison.'}
        </p>
      </div>
      <Notes result={result} />
      {notes.outdated && (
        <Alert tone="warning">
          These are the rules for tax year {result.taxYear}. The next year’s rates haven’t been
          added yet, so check them before you rely on this.
        </Alert>
      )}
    </div>
  );
}

function PayTable({ result }: { result: SalaryResult }) {
  const { chosen, pt, mode } = result;
  const { month, year } = chosen;
  const rows: { label: ReactNode; month: string; year: string; strong?: boolean; show: boolean }[] =
    [
      { label: 'Basic pay', month: rupees(month.basic), year: rupees(year.basic), show: true },
      { label: 'HRA', month: rupees(month.hra), year: rupees(year.hra), show: year.hra > 0 },
      {
        label: mode === 'ctc' ? 'Special allowance' : 'Other allowances',
        month: rupees(month.special),
        year: rupees(year.special),
        show: year.special > 0,
      },
      {
        label: 'Gross pay',
        month: rupees(month.gross),
        year: rupees(year.gross),
        strong: true,
        show: true,
      },
      {
        label: 'Variable pay',
        month: '—',
        year: rupees(year.variable),
        show: year.variable > 0,
      },
      {
        label: 'Your PF',
        month: minus(month.employeePf),
        year: minus(year.employeePf),
        show: true,
      },
      {
        label: 'Voluntary PF',
        month: minus(month.vpf),
        year: minus(year.vpf),
        show: year.vpf > 0,
      },
      { label: 'ESI', month: minus(month.esi), year: minus(year.esi), show: year.esi > 0 },
      {
        label: (
          <>
            Professional tax
            {pt.february !== pt.monthly && (
              <span className="block text-xs text-fg-subtle">
                {rupees(pt.monthly)} a month, {rupees(pt.february)} in February
              </span>
            )}
          </>
        ),
        month: minus(month.pt),
        year: minus(year.pt),
        show: true,
      },
      {
        label: 'Other deductions',
        month: minus(month.other),
        year: minus(year.other),
        show: year.other > 0,
      },
      { label: 'Income tax', month: minus(month.tax), year: minus(year.tax), show: true },
      {
        label: 'In-hand pay',
        month: rupees(month.inHand),
        year: rupees(year.inHand),
        strong: true,
        show: true,
      },
    ];
  return (
    <div>
      <div className="relative -mx-1 overflow-x-auto px-1">
        <table className="w-full border-collapse text-sm">
          <caption className="mb-2 text-left font-semibold text-fg">A month and a year</caption>
          <thead>
            <tr className="border-b border-line-strong/50">
              <td className="py-2 pr-3" />
              <th
                scope="col"
                className="py-2 pl-3 text-right font-semibold whitespace-nowrap text-fg"
              >
                A month
              </th>
              <th
                scope="col"
                className="py-2 pl-3 text-right font-semibold whitespace-nowrap text-fg"
              >
                A year
              </th>
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((row) => row.show)
              .map((row, i) => (
                <tr
                  key={i}
                  className={cx(
                    'border-b border-line align-top',
                    row.strong && 'border-line-strong/50',
                  )}
                >
                  <th
                    scope="row"
                    className={cx(
                      'py-2 pr-3 text-left',
                      row.strong ? 'font-semibold text-fg' : 'font-normal text-fg-muted',
                    )}
                  >
                    {row.label}
                  </th>
                  <td
                    className={cx(
                      'py-2 pl-3 text-right whitespace-nowrap tabular-nums',
                      row.strong ? 'font-semibold text-fg' : 'text-fg',
                    )}
                  >
                    {row.month}
                  </td>
                  <td
                    className={cx(
                      'py-2 pl-3 text-right whitespace-nowrap tabular-nums',
                      row.strong ? 'font-semibold text-fg' : 'text-fg',
                    )}
                  >
                    {row.year}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-5 text-fg-subtle">
        A month is a twelfth of the year, to the rupee.
        {year.variable > 0 &&
          ` Variable pay comes as a lump sum, about ${rupees(chosen.variableAfterTax)} after the tax it adds, so the month leaves it out.`}
      </p>
    </div>
  );
}

function Notes({ result }: { result: SalaryResult }) {
  const { notes, wage, chosen, pf, esi } = result;
  const old = PF_CEILINGS.filter((c) => c.value < pf.ceiling).at(-1);
  return (
    <>
      {notes.rebateLine && chosen.regime === 'new' && (
        <Alert tone="info">
          Your taxable income is {rupees(notes.rebateLine.over * 100)} over ₹12 lakh. Up to the line
          the rebate takes the tax to nil; just above it, marginal relief limits the tax to the
          income over the line, plus 4% cess. So most of a small raise here goes in tax, until
          taxable income passes about ₹12.7 lakh.
        </Alert>
      )}
      {wage.raised && (
        <Alert tone="info">
          Your basic, {rupees(wage.basic)} a year, is under half your pay, so PF and gratuity are
          worked out on {rupees(wage.used)}, as the labour codes’ 50% wage rule requires. If your
          employer doesn’t apply it yet, turn it off in More options.
        </Alert>
      )}
      {notes.retirementOver > 0 && (
        <Alert tone="warning">
          Your employer’s PF and NPS come to {rupees(pf.employer + result.nps.employer)} a year,{' '}
          {rupees(notes.retirementOver)} over the ₹7,50,000 limit. The excess is taxed as part of
          your salary (section 17(1)(h), earlier 17(2)(vii)), and is included here.
        </Alert>
      )}
      {esi.covered && (
        <Alert tone="info">
          Your pay is under the ESI limit of ₹21,000 a month, so 0.75% of it goes to ESI health
          insurance, and your employer adds 3.25% from your CTC.
        </Alert>
      )}
      {notes.pfMixedYear && old && (
        <p className="text-xs leading-5 text-fg-subtle">
          The PF wage ceiling rose from {rupees(old.value * 100)} to {rupees(pf.ceiling * 100)} a
          month on 17 September 2026. If you were employed before then, this tax year’s PF mixes{' '}
          {rupees(old.value * PF_PERCENT)} and {rupees(pf.ceiling * PF_PERCENT)} a month; this shows
          a full year at the current {rupees(pf.employeeMonthly)}.
        </p>
      )}
    </>
  );
}

const SEGMENT_TONES: BarTone[] = ['green', 'soft', 'slate'];

function CtcBar({ result }: { result: SalaryResult }) {
  const { chosen, pf, gratuity, pt, esi, nps, variable } = result;
  const parts: Omit<BarSegment, 'tone'>[] = [
    { key: 'pf', label: 'Your PF', value: pf.employee + pf.vpf, display: '' },
    {
      key: 'employer-pf',
      label: 'Employer PF',
      value: pf.employerInCtc ? pf.employer : 0,
      display: '',
    },
    {
      key: 'gratuity',
      label: 'Gratuity',
      value: gratuity.inCtc ? gratuity.amount : 0,
      display: '',
    },
    { key: 'pt', label: 'Professional tax', value: pt.yearly, display: '' },
    {
      key: 'esi',
      label: 'ESI, yours and your employer’s',
      value: esi.employee + esi.employer,
      display: '',
    },
    { key: 'nps', label: 'Employer NPS', value: nps.employer, display: '' },
    { key: 'other', label: 'Other deductions', value: result.otherDeductions, display: '' },
    {
      key: 'variable',
      label: 'Variable pay, not counted',
      value: variable.amount > 0 && !variable.counted ? variable.amount : 0,
      display: '',
    },
  ].filter((s) => s.value > 0);
  const segments: BarSegment[] = [
    {
      key: 'in-hand',
      label: 'In-hand pay',
      value: chosen.inHandYear,
      display: rupees(chosen.inHandYear),
      tone: 'accent',
    },
    {
      key: 'tax',
      label: 'Income tax',
      value: chosen.year.tax,
      display: rupees(chosen.year.tax),
      tone: 'warm',
    },
    ...parts.map((s, i) => ({ ...s, display: rupees(s.value), tone: SEGMENT_TONES[i % 3]! })),
  ];
  return <BreakdownBar label="Where your CTC goes, a year" segments={segments} />;
}

function Formula({ result, state }: { result: SalaryResult; state: SalaryInput }) {
  const { chosen, pf, wage, gratuity, nps, esi, pt, mode } = result;
  const tax = chosen.tax;
  const steps: { label: ReactNode; working: ReactNode; result: ReactNode }[] = [];

  if (mode === 'ctc') {
    const fixed = result.fixedCtc;
    if (result.variable.amount > 0) {
      steps.push({
        label: 'Fixed CTC',
        working: `${rupees(result.ctc)} − ${rupees(result.variable.amount)} variable pay`,
        result: rupees(fixed),
      });
    }
    steps.push({
      label: 'Basic pay',
      working: `${rupees(fixed)} × ${formatPercent(Number(state.basicPercent), 2)}`,
      result: rupees(wage.basic),
    });
    if (wage.raised && wage.floor !== null) {
      steps.push({
        label: 'PF and gratuity wage, at least half of pay',
        working: gratuity.inCtc ? `${rupees(fixed)} ÷ (2 + 15 ÷ 312)` : `${rupees(fixed)} ÷ 2`,
        result: rupees(wage.used),
      });
    }
  }
  steps.push({
    label: 'Your PF, a year',
    working:
      state.pfBasis === 'ceiling'
        ? `12% × the lower of ${rupees(pf.wageMonthly)} and the ${rupees(pf.ceiling * 100)} ceiling, a month × 12`
        : `12% × ${rupees(pf.wageMonthly)} a month × 12`,
    result: rupees(pf.employee),
  });
  if (pf.employerInCtc || mode === 'slip') {
    steps.push({
      label: 'Employer PF, a year',
      working: 'the same 12%',
      result: rupees(pf.employer),
    });
  }
  steps.push({
    label: 'Gratuity, a year',
    working: `${rupees(wage.used)} × 15 ÷ 26 ÷ 12`,
    result: rupees(gratuity.amount),
  });
  if (nps.employer > 0) {
    steps.push({
      label: 'Employer NPS, a year',
      working: `${rupees(wage.basic)} × ${formatPercent(Number(state.npsPercent), 2)}`,
      result: rupees(nps.employer),
    });
  }
  if (esi.covered) {
    steps.push({
      label: 'ESI, a month',
      working: `0.75% and 3.25% of ${rupees(result.pay.grossMonthly)}, rounded up`,
      result: `${rupees(esi.employeeMonthly)} and ${rupees(esi.employerMonthly)}`,
    });
  }
  if (mode === 'ctc') {
    const off = [
      ...(pf.employerInCtc ? [rupees(pf.employer)] : []),
      ...(gratuity.inCtc ? [rupees(gratuity.amount)] : []),
      ...(nps.employer > 0 ? [rupees(nps.employer)] : []),
      ...(esi.employer > 0 ? [rupees(esi.employer)] : []),
    ];
    steps.push({
      label: 'Gross pay, a year',
      working: [rupees(result.fixedCtc), ...off].join(' − '),
      result: rupees(result.pay.gross),
    });
  } else {
    steps.push({
      label: 'Gross pay, a year',
      working: `${rupees(result.pay.grossMonthly)} × 12`,
      result: rupees(result.pay.gross),
    });
  }

  const less: string[] = [];
  if (chosen.hraExemption > 0) less.push(`${rupees(chosen.hraExemption)} HRA`);
  less.push(`${rupees(chosen.standardDeduction)} standard deduction`);
  if (chosen.professionalTax > 0) less.push(`${rupees(chosen.professionalTax)} professional tax`);
  if (chosen.homeLoan > 0) less.push(`${rupees(chosen.homeLoan)} home-loan interest`);
  const d = chosen.deductions;
  if (d.investments > 0) less.push(`${rupees(d.investments)} 80C`);
  if (d.health > 0) less.push(`${rupees(d.health)} 80D`);
  if (d.ownNps > 0) less.push(`${rupees(d.ownNps)} your NPS`);
  if (d.employerNps > 0) less.push(`${rupees(d.employerNps)} employer NPS`);
  const additions = [
    ...(chosen.year.variable > 0 ? [`${rupees(chosen.year.variable)} variable`] : []),
    ...(nps.employer > 0 ? [`${rupees(nps.employer)} employer NPS`] : []),
    ...(chosen.perquisite > 0 ? [`${rupees(chosen.perquisite)} over the ₹7.5 lakh limit`] : []),
  ];
  steps.push({
    label: `Taxable income, ${REGIME_NAME[chosen.regime]}`,
    working: `${[rupees(result.pay.gross), ...additions].join(' + ')} − ${less.join(' − ')}, rounded to ₹10`,
    result: rupees(chosen.totalIncome * 100),
  });
  steps.push({
    label: 'Tax on the slabs',
    working:
      tax.lines
        .filter((l) => l.rate > 0)
        .map((l) => `${l.rate}% of ${rupees((l.to - l.from) * 100)}`)
        .join(' + ') || 'nothing in the taxed slabs',
    result: exact(tax.slabTax),
  });
  if (tax.rebate > 0) {
    steps.push({
      label: tax.rebateRelief
        ? 'Rebate, section 156 (earlier 87A): tax limited to the income over ₹12 lakh'
        : 'Rebate, section 156 (earlier 87A)',
      working: `${exact(tax.slabTax)} − ${exact(tax.rebate)}`,
      result: exact(tax.afterRebate),
    });
  }
  if (tax.surcharge > 0) {
    steps.push({
      label: `Surcharge at ${tax.surchargeRate}%${tax.surchargeRelief > 0 ? ', after marginal relief' : ''}`,
      working: `${tax.surchargeRate}% of ${exact(tax.afterRebate)}${tax.surchargeRelief > 0 ? ` − ${exact(tax.surchargeRelief)}` : ''}`,
      result: exact(tax.surcharge),
    });
  }
  if (tax.cess > 0) {
    steps.push({
      label: 'Health and education cess',
      working: `4% of ${exact(tax.afterRebate + tax.surcharge)}`,
      result: exact(tax.cess),
    });
  }
  steps.push({
    label: 'Income tax, a year',
    working: `${exact(tax.exact)}, rounded to ₹10`,
    result: rupees(tax.total * 100),
  });
  const deducted = [
    rupees(pf.employee + pf.vpf),
    ...(esi.employee > 0 ? [rupees(esi.employee)] : []),
    rupees(pt.yearly),
    ...(result.otherDeductions > 0 ? [rupees(result.otherDeductions)] : []),
    rupees(chosen.year.tax),
  ];
  steps.push({
    label: 'In-hand, a year',
    working: `${[rupees(chosen.year.gross), ...(chosen.year.variable > 0 ? [rupees(chosen.year.variable)] : [])].join(' + ')} − ${deducted.join(' − ')}`,
    result: rupees(chosen.inHandYear),
  });
  steps.push({
    label: 'In-hand, a month',
    working:
      chosen.year.variable > 0
        ? 'the year without variable pay, ÷ 12'
        : `${rupees(chosen.inHandYear)} ÷ 12`,
    result: rupees(chosen.inHandMonth * 100),
  });

  return (
    <FormulaDetails steps={steps}>
      <p>
        Amounts are worked out to the paisa and shown to the rupee. Taxable income and tax are
        rounded to the nearest ₹10 (section 516). PF is 12% of the wage, rounded to the rupee each
        month.
      </p>
      {mode === 'ctc' && (
        <p>
          The 50% wage rule comes from the Code on Wages, 2019: wages are basic, DA and retaining
          allowance, and if other pay (HRA, conveyance, employer PF and the like) is more than half
          of all pay, the excess is added to them. Gratuity is outside the test. Variable pay is
          left out of it here, as how the codes treat it isn’t settled and employers differ.
        </p>
      )}
      <p>
        Not covered: other income, capital gains, perquisites such as a company car, and deductions
        such as 80E and 80G. ESI uses gross pay and the ₹21,000 limit (₹25,000 for a person with a
        disability).
      </p>
    </FormulaDetails>
  );
}

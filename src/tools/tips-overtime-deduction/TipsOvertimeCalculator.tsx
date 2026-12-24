'use client';

import { useMemo, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import {
  NumberField,
  Panel,
  PanelTitle,
  ResultHero,
  ResultRow,
  Segmented,
  SelectField,
  num,
} from '@/components/ui/fields';
import {
  FEDERAL_BRACKETS,
  calculateTipsOvertime,
  overtimePremiumFromHours,
  type FilingStatus,
} from './logic';

const usd = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export default function TipsOvertimeCalculator() {
  const [filingStatus, setFilingStatus] = useState<FilingStatus>('single');
  const [magi, setMagi] = useState<number | ''>(65000);
  const [tips, setTips] = useState<number | ''>(8000);
  const [otMode, setOtMode] = useState<'amount' | 'hours'>('hours');
  const [otPremium, setOtPremium] = useState<number | ''>(2000);
  const [otHours, setOtHours] = useState<number | ''>(200);
  const [otRate, setOtRate] = useState<number | ''>(22);
  const [otMultiplier, setOtMultiplier] = useState<'1.5' | '2'>('1.5');
  const [rate, setRate] = useState('0.22');

  const premium =
    otMode === 'amount'
      ? num(otPremium)
      : overtimePremiumFromHours(num(otHours), num(otRate), Number(otMultiplier));

  const result = useMemo(
    () =>
      calculateTipsOvertime({
        filingStatus,
        magi: num(magi),
        qualifiedTips: num(tips),
        overtimePremium: premium,
        marginalRate: Number(rate),
      }),
    [filingStatus, magi, tips, premium, rate],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Panel className="space-y-5 lg:col-span-3">
        <SelectField<FilingStatus>
          id="filing"
          label="Filing status"
          value={filingStatus}
          onChange={setFilingStatus}
          options={[
            { value: 'single', label: 'Single' },
            { value: 'hoh', label: 'Head of household' },
            { value: 'mfj', label: 'Married filing jointly' },
            { value: 'mfs', label: 'Married filing separately' },
          ]}
        />
        <NumberField
          id="magi"
          label="Modified adjusted gross income (MAGI)"
          prefix="$"
          value={magi}
          onChange={setMagi}
        />
        <NumberField
          id="tips"
          label="Qualified tips received this year"
          prefix="$"
          value={tips}
          onChange={setTips}
          hint="Cash and card tips reported on your W-2, 1099 or Form 4137."
        />

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-fg">Overtime</span>
            <Segmented
              label="Overtime input"
              value={otMode}
              onChange={setOtMode}
              options={[
                { value: 'hours', label: 'Hours × rate' },
                { value: 'amount', label: 'Premium amount' },
              ]}
            />
          </div>
          {otMode === 'amount' ? (
            <NumberField
              id="ot-premium"
              label="Overtime premium paid"
              prefix="$"
              value={otPremium}
              onChange={setOtPremium}
              hint='Only the extra part counts, e.g. the "half" in time and a half.'
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <NumberField
                id="ot-hours"
                label="Overtime hours"
                value={otHours}
                onChange={setOtHours}
                suffix="hrs"
              />
              <NumberField
                id="ot-rate"
                label="Regular hourly rate"
                prefix="$"
                value={otRate}
                onChange={setOtRate}
              />
              <SelectField<'1.5' | '2'>
                id="ot-mult"
                label="Overtime rate"
                value={otMultiplier}
                onChange={setOtMultiplier}
                options={[
                  { value: '1.5', label: 'Time and a half' },
                  { value: '2', label: 'Double time' },
                ]}
              />
              {otMultiplier === '2' && (
                <p className="text-xs leading-5 text-fg-subtle sm:col-span-3">
                  Even at double time, only the half-time premium that federal law requires
                  counts: half your regular rate for each hour.
                </p>
              )}
            </div>
          )}
        </div>

        <SelectField
          id="bracket"
          label="Your federal tax bracket"
          value={rate}
          onChange={setRate}
          options={FEDERAL_BRACKETS.map((b) => ({
            value: String(b),
            label: `${Math.round(b * 100)}%`,
          }))}
        />
      </Panel>

      <Panel className="lg:sticky lg:top-24 lg:col-span-2 lg:self-start">
        <PanelTitle>Your estimate</PanelTitle>
        {result.eligible ? (
          <>
            <ResultHero value={usd(result.totalDeduction)} caption="total deduction" />
            <div className="mt-3 divide-y divide-line">
              <ResultRow label="Tips deduction" value={usd(result.tipsDeduction)} />
              <ResultRow label="Overtime deduction" value={usd(result.overtimeDeduction)} />
              <ResultRow label="Overtime premium counted" value={usd(premium)} />
              <ResultRow
                label="Est. federal tax saved"
                value={usd(result.estimatedTaxSaved)}
                strong
              />
            </div>
          </>
        ) : (
          <p className="text-fg">Not eligible with this filing status.</p>
        )}
        {result.notes.length > 0 && (
          <Alert tone="warning" className="mt-4">
            <ul className="space-y-1">
              {result.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </Alert>
        )}
      </Panel>
    </div>
  );
}

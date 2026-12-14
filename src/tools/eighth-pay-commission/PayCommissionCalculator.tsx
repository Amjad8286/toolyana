'use client';

import { useMemo, useState } from 'react';
import { NumberField, Panel, ResultRow, SelectField, num } from '@/components/ui/fields';
import {
  CURRENT_DA_PERCENT,
  DEFAULT_NEW_HRA,
  FITMENT_PRESETS,
  calculatePayCommission,
  currentHraRate,
  monthsSinceEffective,
  type CityClass,
} from './logic';

const inr = (n: number) =>
  n.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export default function PayCommissionCalculator() {
  const [basic, setBasic] = useState<number | ''>(35400);
  const [da, setDa] = useState<number | ''>(CURRENT_DA_PERCENT);
  const [city, setCity] = useState<CityClass>('X');
  const [preset, setPreset] = useState<string>('2.57');
  const [customFactor, setCustomFactor] = useState<number | ''>(2.0);
  const [months, setMonths] = useState<number | ''>(() => monthsSinceEffective());
  const [newHra, setNewHra] = useState<number | ''>(DEFAULT_NEW_HRA.X);

  const factor = preset === 'custom' ? num(customFactor) : Number(preset);

  const onCity = (c: CityClass) => {
    setCity(c);
    setNewHra(DEFAULT_NEW_HRA[c]);
  };

  const r = useMemo(
    () =>
      calculatePayCommission({
        currentBasic: num(basic),
        currentDaPercent: num(da),
        cityClass: city,
        fitmentFactor: factor,
        arrearMonths: num(months),
        newHraRates: { ...DEFAULT_NEW_HRA, [city]: num(newHra) },
      }),
    [basic, da, city, factor, months, newHra],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Panel className="space-y-5 lg:col-span-3">
        <NumberField
          id="basic"
          label="Current basic pay (7th CPC)"
          prefix="₹"
          value={basic}
          onChange={setBasic}
          hint="Level 1 starts at ₹18,000. Check your latest pay slip."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField id="da" label="Current DA" suffix="%" value={da} onChange={setDa} />
          <SelectField<CityClass>
            id="city"
            label="City class (for HRA)"
            value={city}
            onChange={onCity}
            options={[
              { value: 'X', label: 'X city (metro)' },
              { value: 'Y', label: 'Y city' },
              { value: 'Z', label: 'Z city / rural' },
            ]}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            id="factor"
            label="Fitment factor"
            value={preset}
            onChange={setPreset}
            options={[
              ...FITMENT_PRESETS.map((f) => ({
                value: String(f),
                label: `${f}${f === 2.57 ? ' (same as 7th CPC)' : ''}`,
              })),
              { value: 'custom', label: 'Custom…' },
            ]}
          />
          {preset === 'custom' && (
            <NumberField
              id="custom-factor"
              label="Custom fitment factor"
              step={0.01}
              value={customFactor}
              onChange={setCustomFactor}
            />
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            id="months"
            label="Months of arrears"
            value={months}
            onChange={setMonths}
            step={1}
            hint="Counted from 1 January 2026."
          />
          <NumberField
            id="new-hra"
            label="HRA after revision"
            suffix="%"
            value={newHra}
            onChange={setNewHra}
            hint={`Currently ${currentHraRate(city, num(da))}% for ${city} cities.`}
          />
        </div>
      </Panel>

      <Panel className="lg:col-span-2 lg:self-start">
        <h2 className="mb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">
          New basic pay
        </h2>
        <p className="text-brand-700 text-4xl font-extrabold tabular-nums">{inr(r.newBasic)}</p>
        <p className="mb-4 text-sm text-slate-500">at fitment factor {factor || 0}</p>

        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="py-1 font-medium">Per month</th>
              <th className="py-1 text-right font-medium">Now</th>
              <th className="py-1 text-right font-medium">8th CPC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            <tr>
              <td className="py-1.5">Basic</td>
              <td className="text-right">{inr(r.current.basic)}</td>
              <td className="text-right">{inr(r.revised.basic)}</td>
            </tr>
            <tr>
              <td className="py-1.5">DA</td>
              <td className="text-right">{inr(r.current.da)}</td>
              <td className="text-right">{inr(0)}</td>
            </tr>
            <tr>
              <td className="py-1.5">HRA</td>
              <td className="text-right">{inr(r.current.hra)}</td>
              <td className="text-right">{inr(r.revised.hra)}</td>
            </tr>
            <tr className="font-semibold text-slate-900">
              <td className="py-1.5">Gross</td>
              <td className="text-right">{inr(r.current.gross)}</td>
              <td className="text-right">{inr(r.revised.gross)}</td>
            </tr>
          </tbody>
        </table>

        <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
          <ResultRow
            label="Monthly hike"
            value={`${inr(r.monthlyIncrease)} (${r.increasePercent.toFixed(1)}%)`}
          />
          <ResultRow label={`Arrears (${num(months)} months)`} value={inr(r.arrears)} strong />
        </div>
      </Panel>
    </div>
  );
}
